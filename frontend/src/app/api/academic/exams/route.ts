import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { sanitizeString, authenticateRequest } from '@/lib/security';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';

async function ensureExamsTable() {
  if (!sql) return;
  await (sql as any).query(`
    CREATE TABLE IF NOT EXISTS academic_exams (
      id VARCHAR(64) PRIMARY KEY,
      name VARCHAR(150) NOT NULL,
      exam_type VARCHAR(40) NOT NULL DEFAULT 'RANKING',
      grade_name VARCHAR(100) DEFAULT 'TODOS',
      exam_date DATE DEFAULT CURRENT_DATE,
      created_by VARCHAR(150),
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const gradeName = searchParams.get('gradeName');

    if (!sql) {
      return NextResponse.json({ success: true, data: [] });
    }

    await ensureExamsTable();

    let query = `
      SELECT id, name, exam_type as "examType", grade_name as "gradeName",
             TO_CHAR(exam_date, 'YYYY-MM-DD') as "examDate",
             created_by as "createdBy", created_at as "createdAt"
      FROM academic_exams
      WHERE 1=1
    `;
    const params: any[] = [];

    if (gradeName && gradeName !== 'TODOS') {
      params.push(gradeName.trim().toLowerCase());
      query += ` AND (LOWER(TRIM(grade_name)) = $${params.length} OR grade_name = 'TODOS' OR grade_name IS NULL)`;
    }

    query += ` ORDER BY exam_date DESC, created_at DESC;`;

    const rows = await (sql as any).query(query, params);
    return NextResponse.json({ success: true, data: rows || [] });
  } catch (err: any) {
    console.error('Error al listar exámenes:', err);
    return NextResponse.json({ success: false, message: err.message, data: [] }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const rateCheck = checkRateLimit(`exams_${clientIp}`, 30, 60);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { success: false, message: 'Demasiadas solicitudes. Espera un momento.' },
        { status: 429 }
      );
    }

    const auth = await authenticateRequest(request, ['DOCENTE', 'ADMIN']);
    if (!auth.authorized) {
      return NextResponse.json(
        { success: false, message: auth.error || 'No autorizado.' },
        { status: auth.statusCode || 401 }
      );
    }

    const isDirectorOrCoord =
      !auth.user ||
      auth.user.role === 'ADMIN' ||
      auth.user.hierarchy === 'DIRECTOR' ||
      auth.user.hierarchy === 'COORDINADOR';

    if (!isDirectorOrCoord) {
      return NextResponse.json(
        { success: false, message: 'Solo Dirección o Coordinación puede crear exámenes.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const cleanName = sanitizeString(body.name, 150);
    const cleanType = sanitizeString(body.examType || 'RANKING', 40).toUpperCase();
    const cleanGrade = sanitizeString(body.gradeName || 'TODOS', 100) || 'TODOS';
    const examDate = body.examDate || new Date().toISOString().split('T')[0];

    if (!cleanName) {
      return NextResponse.json(
        { success: false, message: 'El nombre del examen es obligatorio.' },
        { status: 400 }
      );
    }

    if (!sql) {
      return NextResponse.json({ success: false, message: 'Base de datos no disponible' }, { status: 503 });
    }

    await ensureExamsTable();

    const existing = await (sql as any).query(
      `SELECT id FROM academic_exams WHERE LOWER(TRIM(name)) = LOWER($1) AND LOWER(TRIM(grade_name)) = LOWER($2);`,
      [cleanName, cleanGrade]
    );
    if (existing && existing.length > 0) {
      return NextResponse.json(
        { success: false, message: `Ya existe un examen llamado "${cleanName}".` },
        { status: 400 }
      );
    }

    const id = `exm-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    await (sql as any).query(
      `INSERT INTO academic_exams (id, name, exam_type, grade_name, exam_date, created_by)
       VALUES ($1, $2, $3, $4, $5, $6);`,
      [id, cleanName, cleanType, cleanGrade, examDate, auth.user?.name || 'Dirección']
    );

    return NextResponse.json({
      success: true,
      message: `Examen "${cleanName}" creado.`,
      data: {
        id,
        name: cleanName,
        examType: cleanType,
        gradeName: cleanGrade,
        examDate,
        createdBy: auth.user?.name || 'Dirección',
      },
    });
  } catch (err: any) {
    console.error('Error al crear examen:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await authenticateRequest(request, ['DOCENTE', 'ADMIN']);
    if (!auth.authorized) {
      return NextResponse.json(
        { success: false, message: auth.error || 'No autorizado.' },
        { status: auth.statusCode || 401 }
      );
    }

    const isDirectorOrCoord =
      !auth.user ||
      auth.user.role === 'ADMIN' ||
      auth.user.hierarchy === 'DIRECTOR' ||
      auth.user.hierarchy === 'COORDINADOR';

    if (!isDirectorOrCoord) {
      return NextResponse.json(
        { success: false, message: 'Solo Dirección o Coordinación puede eliminar exámenes.' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, message: 'ID de examen requerido.' }, { status: 400 });
    }

    if (sql) {
      await ensureExamsTable();
      await (sql as any).query(`DELETE FROM academic_exams WHERE id = $1;`, [id]);
    }

    return NextResponse.json({ success: true, message: 'Examen eliminado.' });
  } catch (err: any) {
    console.error('Error al eliminar examen:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
