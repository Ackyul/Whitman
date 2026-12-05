import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { authenticateRequest } from '@/lib/security';

export async function GET(request: Request) {
  const auth = await authenticateRequest(request);
  if (!auth.authorized) {
    return NextResponse.json(
      { success: false, message: auth.error || 'No autorizado', data: [] },
      { status: auth.statusCode || 401 }
    );
  }

  if (sql) {
    try {
      const rows = await (sql as any).query(`
        SELECT id, dni, student_code as "studentCode", name, email, role,
               hierarchy, hierarchy_title as "hierarchyTitle",
               level, grade_or_class as "gradeOrClass",
               mother_dni as "motherDni", mother_name as "motherName", mother_phone as "motherPhone",
               father_dni as "fatherDni", father_name as "fatherName", father_phone as "fatherPhone",
               parent_dni as "parentDni", parent_name as "parentName", parent_phone as "parentPhone",
               active, created_at as "createdAt"
        FROM users
        ORDER BY created_at DESC;
      `);
      return NextResponse.json({ success: true, data: rows || [] });
    } catch (err) {
      console.error('Error consultando usuarios en Neon:', err);
    }
  }

  return NextResponse.json({ success: true, data: [] });
}

