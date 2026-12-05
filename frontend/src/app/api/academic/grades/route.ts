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
      await (sql as any).query(`
        CREATE TABLE IF NOT EXISTS academic_grades (
          id VARCHAR(64) PRIMARY KEY,
          name VARCHAR(100) UNIQUE NOT NULL,
          level VARCHAR(30) NOT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);

      const rows = await (sql as any).query(`
        SELECT id, name, level FROM academic_grades ORDER BY level, name;
      `);

      return NextResponse.json({ success: true, data: rows || [] });
    } catch (err: any) {
      console.error('Error en academic_grades:', err);
    }
  }

  return NextResponse.json({ success: true, data: [] });
}

export async function POST(request: Request) {
  try {
    const auth = await authenticateRequest(request, ['DOCENTE', 'ADMIN']);
    if (!auth.authorized) {
      return NextResponse.json(
        { success: false, message: auth.error || 'No autorizado para crear grados.' },
        { status: auth.statusCode || 401 }
      );
    }

    const { name, level = 'PRIMARIA' } = await request.json();
    const cleanName = String(name || '').trim();
    if (!cleanName) {
      return NextResponse.json({ success: false, message: 'El nombre del grado es obligatorio' }, { status: 400 });
    }

    const id = `grd-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    if (sql) {
      await (sql as any).query(`
        CREATE TABLE IF NOT EXISTS academic_grades (
          id VARCHAR(64) PRIMARY KEY,
          name VARCHAR(100) UNIQUE NOT NULL,
          level VARCHAR(30) NOT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);

      await (sql as any).query(
        `INSERT INTO academic_grades (id, name, level) VALUES ($1, $2, $3)
         ON CONFLICT (name) DO UPDATE SET level = EXCLUDED.level;`,
        [id, cleanName, level]
      );
    }

    return NextResponse.json({
      success: true,
      message: `¡Grado "${cleanName}" creado correctamente!`,
      data: { id, name: cleanName, level },
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await authenticateRequest(request, ['DOCENTE', 'ADMIN']);
    if (!auth.authorized) {
      return NextResponse.json(
        { success: false, message: auth.error || 'No autorizado para eliminar grados.' },
        { status: auth.statusCode || 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const name = searchParams.get('name');
    const all = searchParams.get('all');

    if (sql) {
      if (all === 'true') {
        await (sql as any).query(`DELETE FROM academic_grades;`);
        await (sql as any).query(`DELETE FROM academic_classes;`);
        try {
          await (sql as any).query(`DELETE FROM courses;`);
        } catch {}
        await (sql as any).query(
          `UPDATE users SET grade_or_class = 'Sin Asignar' WHERE role = 'ALUMNO';`
        );
        return NextResponse.json({
          success: true,
          message: 'Todos los grados, aulas y cursos asociados han sido eliminados correctamente',
        });
      }

      if (!id && !name) {
        return NextResponse.json({ success: false, message: 'ID o nombre de grado requerido' }, { status: 400 });
      }

      // Desvincular alumnos asignados a este grado y eliminar aulas y cursos asociados
      const targetName = name || (await (sql as any).query(`SELECT name FROM academic_grades WHERE id = $1;`, [id]))?.[0]?.name;
      if (targetName) {
        await (sql as any).query(
          `UPDATE users SET grade_or_class = 'Sin Asignar' WHERE role = 'ALUMNO' AND grade_or_class ILIKE $1;`,
          [`%${targetName}%`]
        );

        // Eliminar aulas y cursos asociados al grado
        await (sql as any).query(`DELETE FROM academic_classes WHERE grade = $1;`, [targetName]);
        try {
          await (sql as any).query(
            `DELETE FROM courses WHERE LOWER(TRIM(grade_name)) = LOWER(TRIM($1));`,
            [targetName]
          );
        } catch {}
      }

      if (id) {
        await (sql as any).query(`DELETE FROM academic_grades WHERE id = $1;`, [id]);
      } else if (name) {
        await (sql as any).query(`DELETE FROM academic_grades WHERE name = $1;`, [name]);
      }
    }

    return NextResponse.json({ success: true, message: `Grado eliminado correctamente` });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
