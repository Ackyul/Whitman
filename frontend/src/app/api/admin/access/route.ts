import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { sanitizeString } from '@/lib/security';

const MASTER_ADMIN_EMAIL = '949237217yoshua@gmail.com';
const DEFAULT_ALLOWED_EMAILS = ['949237217yoshua@gmail.com', 'ticonavellido@gmail.com', 'secwillman01@gmail.com'];

async function ensureAccessTable() {
  if (!sql) return;
  await (sql as any).query(`
    CREATE TABLE IF NOT EXISTS gestion_allowed_emails (
      email VARCHAR(180) PRIMARY KEY,
      name VARCHAR(150),
      added_by VARCHAR(180),
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

function getRequesterEmail(request: Request): string {
  const gEmail = request.headers.get('x-google-admin-email');
  return String(gEmail || '').toLowerCase().trim();
}

async function isMasterRequester(request: Request): Promise<boolean> {
  const gEmail = getRequesterEmail(request);
  if (gEmail === MASTER_ADMIN_EMAIL) return true;

  // También verificar si la sesión actual de usuario pertenece al correo maestro
  const sessionToken = request.headers.get('x-session-token');
  const userId = request.headers.get('x-user-id');
  if (!sql) return true;

  if (sessionToken) {
    const rows = await (sql as any).query(
      `SELECT email FROM users WHERE current_session_token = $1 AND active = true LIMIT 1;`,
      [sessionToken.trim()]
    );
    if (rows?.[0]?.email && String(rows[0].email).toLowerCase().trim() === MASTER_ADMIN_EMAIL) {
      return true;
    }
  }
  if (userId) {
    const rows = await (sql as any).query(
      `SELECT email FROM users WHERE (id = $1 OR dni = $1) AND active = true LIMIT 1;`,
      [userId.trim()]
    );
    if (rows?.[0]?.email && String(rows[0].email).toLowerCase().trim() === MASTER_ADMIN_EMAIL) {
      return true;
    }
  }

  return false;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const checkEmail = searchParams.get('email')?.toLowerCase().trim();

    if (sql) {
      await ensureAccessTable();
    }

    // Modo 1: verificación puntual de si un correo tiene acceso a /gestion
    if (checkEmail) {
      if (checkEmail === MASTER_ADMIN_EMAIL) {
        return NextResponse.json({ success: true, allowed: true, isMaster: true });
      }
      if (DEFAULT_ALLOWED_EMAILS.includes(checkEmail)) {
        return NextResponse.json({ success: true, allowed: true, isMaster: false });
      }
      if (!sql) {
        return NextResponse.json({ success: true, allowed: false, isMaster: false });
      }
      const rows = await (sql as any).query(
        `SELECT email FROM gestion_allowed_emails WHERE LOWER(TRIM(email)) = $1 LIMIT 1;`,
        [checkEmail]
      );
      return NextResponse.json({
        success: true,
        allowed: Boolean(rows && rows.length > 0),
        isMaster: false,
      });
    }

    // Modo 2: listar todos los correos autorizados (solo administrador principal)
    const master = await isMasterRequester(request);
    if (!master) {
      return NextResponse.json(
        { success: false, message: 'Solo el administrador principal puede ver la lista de accesos.' },
        { status: 403 }
      );
    }

    if (!sql) {
      return NextResponse.json({ success: true, data: [] });
    }

    const rows = await (sql as any).query(`
      SELECT email, COALESCE(name, '') as name, COALESCE(added_by, '') as "addedBy",
             TO_CHAR(created_at, 'YYYY-MM-DD') as "createdAt"
      FROM gestion_allowed_emails
      ORDER BY created_at DESC;
    `);

    return NextResponse.json({ success: true, data: rows || [] });
  } catch (err: any) {
    console.error('Error en /api/admin/access GET:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const master = await isMasterRequester(request);
    if (!master) {
      return NextResponse.json(
        { success: false, message: 'Solo el administrador principal puede añadir accesos.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const cleanEmail = String(body.email || '').toLowerCase().trim();
    const cleanName = sanitizeString(body.name || '', 150);

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return NextResponse.json(
        { success: false, message: 'Ingresa un correo electrónico válido.' },
        { status: 400 }
      );
    }

    if (cleanEmail === MASTER_ADMIN_EMAIL) {
      return NextResponse.json(
        { success: false, message: 'Ese correo ya es el administrador principal.' },
        { status: 400 }
      );
    }

    if (sql) {
      await ensureAccessTable();
      await (sql as any).query(
        `INSERT INTO gestion_allowed_emails (email, name, added_by)
         VALUES ($1, $2, $3)
         ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name;`,
        [cleanEmail, cleanName, MASTER_ADMIN_EMAIL]
      );
    }

    return NextResponse.json({
      success: true,
      message: `Acceso otorgado a ${cleanEmail}.`,
      data: { email: cleanEmail, name: cleanName },
    });
  } catch (err: any) {
    console.error('Error en /api/admin/access POST:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const master = await isMasterRequester(request);
    if (!master) {
      return NextResponse.json(
        { success: false, message: 'Solo el administrador principal puede quitar accesos.' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const email = searchParams.get('email')?.toLowerCase().trim();

    if (!email) {
      return NextResponse.json({ success: false, message: 'Correo requerido.' }, { status: 400 });
    }

    if (email === MASTER_ADMIN_EMAIL) {
      return NextResponse.json(
        { success: false, message: 'No se puede revocar el correo principal.' },
        { status: 400 }
      );
    }

    if (sql) {
      await ensureAccessTable();
      await (sql as any).query(
        `DELETE FROM gestion_allowed_emails WHERE LOWER(TRIM(email)) = $1;`,
        [email]
      );
    }

    return NextResponse.json({ success: true, message: `Acceso revocado para ${email}.` });
  } catch (err: any) {
    console.error('Error en /api/admin/access DELETE:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
