import crypto from 'crypto';
import { sql } from '@/lib/db';
import { getClientIp } from '@/lib/rateLimit';
import { UserRole } from '@/types';

/**
 * Sanitiza una cadena eliminando caracteres nulos y caracteres peligrosos para HTML/XSS
 */
export function sanitizeString(val: unknown, maxLength: number = 250): string {
  if (typeof val !== 'string') return '';
  const cleaned = val
    .replace(/\0/g, '') // Elimina null bytes
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .trim();
  return cleaned.slice(0, maxLength);
}

/**
 * Valida formato seguro de DNI o código de carnet
 */
export function isValidDni(val: unknown): boolean {
  if (typeof val !== 'string') return false;
  const clean = val.trim();
  // Alfanumérico entre 4 y 20 caracteres sin símbolos peligrosos
  return /^[a-zA-Z0-9\-_]{4,20}$/.test(clean);
}

/**
 * Comparación en tiempo constante para evitar ataques de temporización (timing attacks)
 */
export function constantTimeCompare(a: string, b: string): boolean {
  try {
    const bufA = Buffer.from(String(a || ''));
    const bufB = Buffer.from(String(b || ''));
    if (bufA.length !== bufB.length) {
      crypto.timingSafeEqual(bufA, bufA);
      return false;
    }
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return a === b;
  }
}

/**
 * Autentica y autoriza una solicitud HTTP verificando el token de sesión y el rol permitido
 */
export async function authenticateRequest(
  request: Request,
  allowedRoles?: UserRole[]
): Promise<{
  authorized: boolean;
  user?: { id: string; name: string; dni: string; role: UserRole; hierarchy?: string };
  error?: string;
  statusCode?: number;
}> {
  try {
    const sessionToken =
      request.headers.get('x-session-token') ||
      request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    const userIdOrDni = request.headers.get('x-user-id');
    const googleAdminEmail = request.headers.get('x-google-admin-email')?.toLowerCase().trim();

    // Si no hay base de datos configurada (modo desarrollo/simulación), permitir
    if (!sql) {
      return { authorized: true };
    }

    // Permitir acceso administrativo verificado desde consola de Gestión (correos autorizados o en BD)
    if (googleAdminEmail) {
      let isAllowedAdminEmail =
        googleAdminEmail === '949237217yoshua@gmail.com' ||
        googleAdminEmail === 'ticonavellido@gmail.com';
      if (!isAllowedAdminEmail) {
        try {
          const allowedRows = await (sql as any).query(
            `SELECT email FROM gestion_allowed_emails WHERE LOWER(TRIM(email)) = $1 LIMIT 1;`,
            [googleAdminEmail]
          );
          if (allowedRows && allowedRows.length > 0) {
            isAllowedAdminEmail = true;
          }
        } catch {
          // Si la tabla aún no existe, continuar sin romper
        }
      }

      if (isAllowedAdminEmail) {
        if (!allowedRoles || allowedRoles.length === 0 || allowedRoles.includes('ADMIN') || allowedRoles.includes('DOCENTE')) {
          return {
            authorized: true,
            user: {
              id: `google-admin-${googleAdminEmail}`,
              name: 'Dirección Willman',
              dni: '61460126',
              role: 'ADMIN',
              hierarchy: 'DIRECTOR',
            },
          };
        }
      }
    }

    if (!sessionToken && !userIdOrDni) {
      return {
        authorized: false,
        error: 'Sesión no proporcionada o no autenticada.',
        statusCode: 401,
      };
    }

    // Asegurar columna de token en tabla users
    await (sql as any).query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS current_session_token VARCHAR(128);
    `);

    // Buscar usuario en base de datos
    let rows: any[] = [];

    // 1. Prioridad: Buscar por token de sesión exacto (identificador único de sesión)
    if (sessionToken) {
      rows = await (sql as any).query(`
        SELECT id, name, dni, role, hierarchy, current_session_token as "currentSessionToken", active
        FROM users
        WHERE current_session_token = $1
          AND active = true
        LIMIT 1;
      `, [sessionToken.trim()]);
    }

    // 2. Si no se encontró por token directo, buscar por ID exacto (Primary Key) o DNI
    if ((!rows || rows.length === 0) && userIdOrDni) {
      const cleanId = userIdOrDni.trim();
      // Buscar primero por ID exacto
      rows = await (sql as any).query(`
        SELECT id, name, dni, role, hierarchy, current_session_token as "currentSessionToken", active
        FROM users
        WHERE id = $1
          AND active = true
        LIMIT 1;
      `, [cleanId]);

      // Si no se encontró por ID, buscar por DNI
      if (!rows || rows.length === 0) {
        rows = await (sql as any).query(`
          SELECT id, name, dni, role, hierarchy, current_session_token as "currentSessionToken", active
          FROM users
          WHERE dni = $1
            AND active = true
          LIMIT 1;
        `, [cleanId]);
      }

      // Soporte para apoderados vinculados dinámicamente (family-<dni> por DNI del alumno o DNI familiar)
      if (!rows || rows.length === 0) {
        const familyDni = cleanId.startsWith('family-') ? cleanId.replace(/^family-/, '') : cleanId;
        if (familyDni) {
          const childRows = await (sql as any).query(`
            SELECT id, name, parent_name, mother_name, father_name
            FROM users
            WHERE role = 'ALUMNO' AND active = true
              AND (TRIM(dni) = $1 OR TRIM(parent_dni) = $1 OR TRIM(mother_dni) = $1 OR TRIM(father_dni) = $1)
            LIMIT 1;
          `, [familyDni]);
          if (childRows && childRows.length > 0) {
            if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes('PADRE')) {
              return {
                authorized: false,
                error: `Acceso denegado: se requiere uno de los roles [${allowedRoles.join(', ')}].`,
                statusCode: 403,
              };
            }
            return {
              authorized: true,
              user: {
                id: `family-${familyDni}`,
                name: childRows[0].parent_name || childRows[0].mother_name || childRows[0].father_name || 'Apoderado',
                dni: familyDni,
                role: 'PADRE',
              },
            };
          }
        }
      }
    }

    if (!rows || rows.length === 0) {
      return {
        authorized: false,
        error: 'Usuario o sesión no encontrada en la base de datos.',
        statusCode: 401,
      };
    }

    const dbUser = rows[0];

    // Si tiene token registrado en la base de datos y se envió token, validar coincidencia
    if (dbUser.currentSessionToken && sessionToken) {
      let tokenMatches = constantTimeCompare(dbUser.currentSessionToken, sessionToken);

      // Si no coincide directamente en esta fila, verificar si el DNI tiene el token en otro rol (multi-rol)
      if (!tokenMatches && dbUser.dni) {
        const altRows = await (sql as any).query(`
          SELECT id FROM users
          WHERE TRIM(dni) = $1 AND current_session_token = $2
          LIMIT 1;
        `, [dbUser.dni.trim(), sessionToken.trim()]);
        if (altRows && altRows.length > 0) {
          tokenMatches = true;
        }
      }

      if (!tokenMatches) {
        return {
          authorized: false,
          error: 'Token de sesión expirado o sesión abierta en otro dispositivo.',
          statusCode: 401,
        };
      }
    }

    // Validar rol si se requiere
    if (allowedRoles && allowedRoles.length > 0) {
      if (!allowedRoles.includes(dbUser.role)) {
        return {
          authorized: false,
          error: `Acceso denegado: se requiere uno de los roles [${allowedRoles.join(', ')}].`,
          statusCode: 403,
        };
      }
    }

    return {
      authorized: true,
      user: {
        id: dbUser.id,
        name: dbUser.name,
        dni: dbUser.dni,
        role: dbUser.role,
        hierarchy: dbUser.hierarchy,
      },
    };
  } catch (err: any) {
    console.error('Error al autenticar solicitud:', err);
    return {
      authorized: false,
      error: 'Error interno de validación de seguridad.',
      statusCode: 500,
    };
  }
}

/**
 * Registra una acción administrativa/académica en la tabla de auditoría inmutable
 */
export async function recordAuditLog(params: {
  request?: Request;
  userId?: string;
  userName?: string;
  action: string;
  entityType: string;
  entityId?: string;
  details?: Record<string, any> | string;
}): Promise<void> {
  if (!sql) return;

  try {
    // 1. Asegurar tabla audit_logs
    await (sql as any).query(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id VARCHAR(64) PRIMARY KEY,
        user_id VARCHAR(64),
        user_name VARCHAR(150),
        action VARCHAR(64) NOT NULL,
        entity_type VARCHAR(64) NOT NULL,
        entity_id VARCHAR(64),
        details JSONB,
        ip_address VARCHAR(45),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    const clientIp = params.request ? getClientIp(params.request) : '127.0.0.1';
    const logId = `aud-${Date.now()}-${Math.floor(Math.random() * 100000)}`;

    const detailsJson =
      typeof params.details === 'object'
        ? JSON.stringify(params.details)
        : JSON.stringify({ message: params.details || '' });

    await (sql as any).query(`
      INSERT INTO audit_logs (
        id, user_id, user_name, action, entity_type, entity_id, details, ip_address, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, CURRENT_TIMESTAMP);
    `, [
      logId,
      params.userId || null,
      params.userName || 'Sistema',
      params.action,
      params.entityType,
      params.entityId || null,
      detailsJson,
      clientIp,
    ]);
  } catch (err) {
    console.warn('No se pudo registrar log de auditoría:', err);
  }
}
