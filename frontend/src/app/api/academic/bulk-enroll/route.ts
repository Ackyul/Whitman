import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { authenticateRequest, isValidDni, sanitizeString } from '@/lib/security';

export async function POST(request: Request) {
  try {
    const auth = await authenticateRequest(request, ['DOCENTE', 'ADMIN']);
    if (!auth.authorized) {
      return NextResponse.json(
        { success: false, message: auth.error || 'No autorizado para matrícula masiva.' },
        { status: auth.statusCode || 401 }
      );
    }

    if (!sql) {
      return NextResponse.json(
        { success: false, message: 'Base de datos no configurada.' },
        { status: 503 }
      );
    }

    const body = await request.json();
    const list = Array.isArray(body.students) ? body.students : [];
    if (list.length === 0) {
      return NextResponse.json(
        { success: false, message: 'La lista de alumnos está vacía.' },
        { status: 400 }
      );
    }

    const year = new Date().getFullYear();
    let enrolledCount = 0;
    const errors: string[] = [];

    for (const item of list) {
      const cleanDni = String(item.dni || '').trim();
      const cleanName = sanitizeString(item.name || '', 150);
      if (!cleanDni || !cleanName || !isValidDni(cleanDni)) {
        errors.push(`Fila omitida (DNI o nombre inválido): ${cleanDni || 'sin DNI'}`);
        continue;
      }

      const level = item.level || 'ACADEMIA';
      const gradeOrClass = item.gradeOrClass || 'Sin Asignar';
      const studentPassword = String(item.password || cleanDni).trim();
      const studentCode = `WLM-${year}-${Math.floor(1000 + Math.random() * 9000)}`;
      const userId = `u-alu-${Date.now()}-${Math.floor(Math.random() * 100000)}`;

      try {
        const existing = await (sql as any).query(
          `SELECT id FROM users WHERE TRIM(dni) = $1 AND role = 'ALUMNO' LIMIT 1;`,
          [cleanDni]
        );

        if (existing && existing.length > 0) {
          await (sql as any).query(
            `UPDATE users SET name = $1, level = $2, grade_or_class = $3, active = true WHERE id = $4;`,
            [cleanName, level, gradeOrClass, existing[0].id]
          );
        } else {
          await (sql as any).query(
            `INSERT INTO users (
               id, dni, student_code, name, email, role, level, grade_or_class,
               mother_dni, mother_name, mother_phone,
               father_dni, father_name, father_phone,
               parent_dni, parent_name, parent_phone,
               active, password
             ) VALUES ($1,$2,$3,$4,$5,'ALUMNO',$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,true,$17);`,
            [
              userId,
              cleanDni,
              studentCode,
              cleanName,
              item.email?.trim() || `${cleanDni}@willman.edu.pe`,
              level,
              gradeOrClass,
              item.motherDni?.trim() || null,
              item.motherName?.trim() || null,
              item.motherPhone?.trim() || null,
              item.fatherDni?.trim() || null,
              item.fatherName?.trim() || null,
              item.fatherPhone?.trim() || null,
              item.parentDni?.trim() || item.motherDni?.trim() || item.fatherDni?.trim() || null,
              item.parentName?.trim() || item.motherName?.trim() || item.fatherName?.trim() || null,
              item.parentPhone?.trim() || item.motherPhone?.trim() || item.fatherPhone?.trim() || null,
              studentPassword,
            ]
          );
        }
        enrolledCount++;
      } catch (rowErr: any) {
        errors.push(`DNI ${cleanDni}: ${rowErr.message || 'Error al guardar'}`);
      }
    }

    return NextResponse.json({
      success: enrolledCount > 0,
      message: `Se guardaron ${enrolledCount} alumno(s) en la base de datos.${
        errors.length > 0 ? ` (${errors.length} con error)` : ''
      }`,
      enrolledCount,
      errors,
    });
  } catch (err: any) {
    console.error('Error en POST /api/academic/bulk-enroll:', err);
    return NextResponse.json(
      { success: false, message: err.message || 'Error en matrícula masiva' },
      { status: 500 }
    );
  }
}
