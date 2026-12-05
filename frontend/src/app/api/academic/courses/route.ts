import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { sanitizeString, authenticateRequest } from '@/lib/security';

export async function GET(request: Request) {
  try {
    const auth = await authenticateRequest(request);
    if (!auth.authorized) {
      return NextResponse.json(
        { success: false, message: auth.error || 'No autorizado', data: [] },
        { status: auth.statusCode || 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const grade = searchParams.get('grade');
    const level = searchParams.get('level');

    if (!sql) {
      return NextResponse.json({ success: true, data: [] });
    }

    await (sql as any).query(`
      CREATE TABLE IF NOT EXISTS academic_grades (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(100) UNIQUE NOT NULL,
        level VARCHAR(30) NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await (sql as any).query(`
      CREATE TABLE IF NOT EXISTS courses (
        id VARCHAR(64) PRIMARY KEY,
        grade_name VARCHAR(100) NOT NULL,
        course_name VARCHAR(100) NOT NULL,
        level VARCHAR(30) NOT NULL,
        teacher_name VARCHAR(150),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    let query = `
      SELECT c.id, c.grade_name as "gradeName", c.course_name as "courseName",
             c.level, c.teacher_name as "teacherName", c.created_at as "createdAt"
      FROM courses c
      INNER JOIN academic_grades g ON LOWER(TRIM(g.name)) = LOWER(TRIM(c.grade_name))
      WHERE 1=1
    `;
    const params: any[] = [];

    if (grade && grade !== 'TODOS') {
      params.push(grade);
      query += ` AND c.grade_name = $${params.length}`;
    }
    if (level && level !== 'TODOS') {
      params.push(level);
      query += ` AND c.level = $${params.length}`;
    }

    query += ` ORDER BY c.grade_name ASC, c.course_name ASC;`;

    const rows = await (sql as any).query(query, params);
    return NextResponse.json({ success: true, data: rows || [] });
  } catch (err: any) {
    console.error('Error al listar cursos:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await authenticateRequest(request, ['DOCENTE', 'ADMIN']);
    if (!auth.authorized) {
      return NextResponse.json(
        { success: false, message: auth.error || 'No autorizado para crear cursos.' },
        { status: auth.statusCode || 401 }
      );
    }

    const clientIp = getClientIp(request);
    const rateCheck = checkRateLimit(`courses_${clientIp}`, 60, 60);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { success: false, message: 'Demasiadas solicitudes. Espera un momento.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { gradeName, courseName, courses, level = 'PRIMARIA', teacherName } = body;

    const cleanGrade = sanitizeString(gradeName, 100);

    if (!cleanGrade) {
      return NextResponse.json(
        { success: false, message: 'El grado es obligatorio.' },
        { status: 400 }
      );
    }

    if (!sql) {
      return NextResponse.json({ success: false, message: 'Base de datos no disponible' }, { status: 503 });
    }

    await (sql as any).query(`
      CREATE TABLE IF NOT EXISTS courses (
        id VARCHAR(64) PRIMARY KEY,
        grade_name VARCHAR(100) NOT NULL,
        course_name VARCHAR(100) NOT NULL,
        level VARCHAR(30) NOT NULL,
        teacher_name VARCHAR(150),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // CASO A: CREACIÓN EN LOTE (BULK) DE CURSOS
    if (Array.isArray(courses)) {
      const createdList: any[] = [];
      const skippedList: string[] = [];

      for (const item of courses) {
        const cName = typeof item === 'string' ? item.trim() : String(item.courseName || '').trim();
        const tName = typeof item === 'object' ? item.teacherName : teacherName;
        if (!cName) continue;

        // Comprobar si ya existe
        const existing = await (sql as any).query(`
          SELECT id FROM courses WHERE LOWER(TRIM(grade_name)) = LOWER($1) AND LOWER(TRIM(course_name)) = LOWER($2);
        `, [cleanGrade, cName]);

        if (existing && existing.length > 0) {
          skippedList.push(cName);
          continue;
        }

        const courseId = `crs-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
        await (sql as any).query(`
          INSERT INTO courses (id, grade_name, course_name, level, teacher_name)
          VALUES ($1, $2, $3, $4, $5);
        `, [courseId, cleanGrade, cName, level, tName || null]);

        createdList.push({
          id: courseId,
          gradeName: cleanGrade,
          courseName: cName,
          level,
          teacherName: tName || null,
        });
      }

      return NextResponse.json({
        success: true,
        message: `¡Se añadieron ${createdList.length} curso(s) a ${cleanGrade}!${
          skippedList.length > 0 ? ` (${skippedList.length} ya existían)` : ''
        }`,
        data: createdList,
        createdCount: createdList.length,
        skippedCount: skippedList.length,
      });
    }

    // CASO B: CREACIÓN INDIVIDUAL DE CURSO
    const cleanCourse = String(courseName || '').trim();
    if (!cleanCourse) {
      return NextResponse.json(
        { success: false, message: 'Nombre del curso es obligatorio.' },
        { status: 400 }
      );
    }

    // Verificar si ya existe este curso para este grado
    const existing = await (sql as any).query(`
      SELECT id FROM courses WHERE LOWER(TRIM(grade_name)) = LOWER($1) AND LOWER(TRIM(course_name)) = LOWER($2);
    `, [cleanGrade, cleanCourse]);

    if (existing && existing.length > 0) {
      return NextResponse.json(
        { success: false, message: `El curso "${cleanCourse}" ya está registrado para el grado ${cleanGrade}.` },
        { status: 400 }
      );
    }

    const courseId = `crs-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    await (sql as any).query(`
      INSERT INTO courses (id, grade_name, course_name, level, teacher_name)
      VALUES ($1, $2, $3, $4, $5);
    `, [courseId, cleanGrade, cleanCourse, level, teacherName || null]);

    const newCourse = {
      id: courseId,
      gradeName: cleanGrade,
      courseName: cleanCourse,
      level,
      teacherName: teacherName || null,
      createdAt: new Date().toISOString(),
    };

    return NextResponse.json({
      success: true,
      message: `¡Curso "${cleanCourse}" agregado exitosamente al grado ${cleanGrade}!`,
      data: newCourse,
    });
  } catch (err: any) {
    console.error('Error al crear curso:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const auth = await authenticateRequest(request, ['DOCENTE', 'ADMIN']);
    if (!auth.authorized) {
      return NextResponse.json(
        { success: false, message: auth.error || 'No autorizado para editar cursos.' },
        { status: auth.statusCode || 401 }
      );
    }

    const body = await request.json();
    const { id, courseName, teacherName } = body;
    const cleanName = sanitizeString(courseName, 100);
    const cleanTeacher = teacherName ? sanitizeString(teacherName, 150) : null;

    if (!id || !cleanName) {
      return NextResponse.json(
        { success: false, message: 'ID y nombre del curso son obligatorios.' },
        { status: 400 }
      );
    }

    if (sql) {
      await (sql as any).query(
        `UPDATE courses SET course_name = $1, teacher_name = $2 WHERE id = $3;`,
        [cleanName, cleanTeacher, id]
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Curso actualizado correctamente.',
      data: { id, courseName: cleanName, teacherName: cleanTeacher },
    });
  } catch (err: any) {
    console.error('Error al editar curso:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await authenticateRequest(request, ['DOCENTE', 'ADMIN']);
    if (!auth.authorized) {
      return NextResponse.json(
        { success: false, message: auth.error || 'No autorizado para eliminar cursos.' },
        { status: auth.statusCode || 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, message: 'ID del curso requerido' }, { status: 400 });
    }

    if (sql) {
      await (sql as any).query(`DELETE FROM courses WHERE id = $1;`, [id]);
    }

    return NextResponse.json({ success: true, message: 'Curso eliminado del grado' });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

