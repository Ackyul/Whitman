import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { identifier, userId, role, sessionToken } = body;
    const cleanId = String(identifier || '').trim();
    const cleanUserId = String(userId || '').trim();
    const cleanRole = String(role || '').trim();
    const cleanToken = String(sessionToken || '').trim();

    if (!cleanToken || (!cleanId && !cleanUserId)) {
      return NextResponse.json(
        { valid: false, message: 'Identificador y token requeridos' },
        { status: 400 }
      );
    }

    if (!sql) {
      return NextResponse.json({ valid: true });
    }

    // Asegurar columna
    await (sql as any).query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS current_session_token VARCHAR(128);
    `);

    // 1. Buscar primero por el ID exacto del usuario activo (Primary Key)
    let rows: any[] = [];
    if (cleanUserId) {
      rows = await (sql as any).query(`
        SELECT id, dni, current_session_token as "currentSessionToken", role, active
        FROM users
        WHERE id = $1
        LIMIT 1;
      `, [cleanUserId]);
    }

    // 2. Si no se encontró por ID o no se envió ID, buscar por DNI + Rol específico (evitar colisión multi-rol)
    if ((!rows || rows.length === 0) && cleanId) {
      if (cleanRole) {
        rows = await (sql as any).query(`
          SELECT id, dni, current_session_token as "currentSessionToken", role, active
          FROM users
          WHERE TRIM(dni) = $1 AND role = $2
          LIMIT 1;
        `, [cleanId, cleanRole]);
      }

      // 3. Fallback: buscar si el token coincide con alguna de las filas de este DNI (caso multi-rol)
      if (!rows || rows.length === 0) {
        rows = await (sql as any).query(`
          SELECT id, dni, current_session_token as "currentSessionToken", role, active
          FROM users
          WHERE TRIM(dni) = $1 AND current_session_token = $2
          LIMIT 1;
        `, [cleanId, cleanToken]);
      }

      // 4. Si aún no, buscar por DNI solo
      if (!rows || rows.length === 0) {
        rows = await (sql as any).query(`
          SELECT id, dni, current_session_token as "currentSessionToken", role, active
          FROM users
          WHERE TRIM(dni) = $1
          LIMIT 1;
        `, [cleanId]);
      }
    }

    if (!rows || rows.length === 0) {
      // Si es un padre virtual o usuario sin fila exacta en users, permitir sesión
      return NextResponse.json({ valid: true });
    }

    const user = rows[0];
    const serverToken = user.currentSessionToken;

    // Si no hay token guardado aún en el servidor para este usuario, registrar el actual
    if (!serverToken) {
      await (sql as any).query(`
        UPDATE users SET current_session_token = $1 WHERE id = $2;
      `, [cleanToken, user.id]);
      return NextResponse.json({ valid: true });
    }

    // Si coincide con este usuario, la sesión es 100% válida
    if (serverToken === cleanToken) {
      return NextResponse.json({ valid: true });
    }

    // Si no coincide en este registro específico, verificar si este mismo DNI tiene ese token
    // en cualquiera de sus otros roles (por ejemplo si alternó entre modo Docente y Alumno)
    if (user.dni) {
      const matchAnyRole = await (sql as any).query(`
        SELECT id FROM users
        WHERE TRIM(dni) = $1 AND current_session_token = $2
        LIMIT 1;
      `, [user.dni.trim(), cleanToken]);

      if (matchAnyRole && matchAnyRole.length > 0) {
        return NextResponse.json({ valid: true });
      }
    }

    // Si definitivamente el token de este registro cambió porque se inició sesión en otro dispositivo:
    return NextResponse.json({
      valid: false,
      reason: 'CONCURRENT_LOGIN',
      message: 'Se ha iniciado sesión desde otro dispositivo. Por seguridad, esta sesión ha finalizado.',
    });
  } catch (err: any) {
    console.error('Error verificando sesión:', err);
    // En caso de fallo transitorio de BD o red, nunca desloguear agresivamente
    return NextResponse.json({ valid: true });
  }
}
