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
        return NextResponse.json({ success: true, message: 'Todos los grados y aulas han sido eliminados correctamente' });
      }

      if (!id && !name) {
        return NextResponse.json({ success: false, message: 'ID o nombre de grado requerido' }, { status: 400 });
      }

      // Verificar si hay alumnos asignados a este grado
      const targetName = name || (await (sql as any).query(`SELECT name FROM academic_grades WHERE id = $1;`, [id]))?.[0]?.name;
      if (targetName) {
        const studentCheck = await (sql as any).query(
          `SELECT COUNT(*) as count FROM users WHERE role = 'ALUMNO' AND grade_or_class LIKE $1;`,
          [`%${targetName}%`]
        );
        const count = Number(studentCheck?.[0]?.count || 0);
        if (count > 0) {
          return NextResponse.json(
            {
              success: false,
              message: `No se puede eliminar "${targetName}" porque tiene ${count} alumno(s) matriculado(s). Primero mueve o elimina a los alumnos.`,
            },
            { status: 400 }
          );
        }

        // Eliminar también aulas asociadas al grado
        await (sql as any).query(`DELETE FROM academic_classes WHERE grade = $1;`, [targetName]);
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
