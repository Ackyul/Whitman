import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { isValidDni, sanitizeString, authenticateRequest } from '@/lib/security';

async function ensureUserColumns() {
  if (!sql) return;
  const cols = [
    `ALTER TABLE users ADD COLUMN IF NOT EXISTS student_code VARCHAR(50);`,
    `ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(30);`,
    `ALTER TABLE users ADD COLUMN IF NOT EXISTS mother_dni VARCHAR(20);`,
    `ALTER TABLE users ADD COLUMN IF NOT EXISTS mother_name VARCHAR(150);`,
    `ALTER TABLE users ADD COLUMN IF NOT EXISTS mother_phone VARCHAR(30);`,
    `ALTER TABLE users ADD COLUMN IF NOT EXISTS father_dni VARCHAR(20);`,
    `ALTER TABLE users ADD COLUMN IF NOT EXISTS father_name VARCHAR(150);`,
    `ALTER TABLE users ADD COLUMN IF NOT EXISTS father_phone VARCHAR(30);`,
    `ALTER TABLE users ADD COLUMN IF NOT EXISTS parent_dni VARCHAR(20);`,
    `ALTER TABLE users ADD COLUMN IF NOT EXISTS parent_name VARCHAR(150);`,
    `ALTER TABLE users ADD COLUMN IF NOT EXISTS parent_phone VARCHAR(30);`,
    `ALTER TABLE users ADD COLUMN IF NOT EXISTS parent_relationship VARCHAR(50);`,
    `ALTER TABLE users ADD COLUMN IF NOT EXISTS password VARCHAR(150);`,
  ];
  for (const stmt of cols) {
    try {
      await (sql as any).query(stmt);
    } catch {
      // Ignorar si ya existe
    }
  }
}

export async function POST(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const rateCheck = checkRateLimit(`enroll_${clientIp}`, 60, 60);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { success: false, message: 'Demasiadas solicitudes. Espera un momento.' },
        { status: 429 }
      );
    }

    const auth = await authenticateRequest(request, ['DOCENTE', 'ADMIN']);
    if (!auth.authorized) {
      return NextResponse.json(
        { success: false, message: auth.error || 'No autorizado para matricular alumnos.' },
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
    const {
      dni,
      name,
      level = 'ACADEMIA',
      gradeOrClass = 'Sin Asignar',
      phone,
      email,
      password,
      motherDni,
      motherName,
      motherPhone,
      fatherDni,
      fatherName,
      fatherPhone,
      parentDni,
      parentName,
      parentPhone,
      parentRelationship,
    } = body;

    const cleanDni = String(dni || '').trim();
    const cleanName = sanitizeString(name, 150);
    const studentPassword = String(password || cleanDni).trim();

    if (!cleanDni || !cleanName) {
      return NextResponse.json(
        { success: false, message: 'El DNI y Nombre del alumno son obligatorios.' },
        { status: 400 }
      );
    }

    if (!isValidDni(cleanDni)) {
      return NextResponse.json(
        { success: false, message: 'Formato de DNI de alumno inválido.' },
        { status: 400 }
      );
    }

    await ensureUserColumns();

    const year = new Date().getFullYear();
    const rand = Math.floor(1000 + Math.random() * 9000);
    const studentCode = `WLM-${year}-${rand}`;
    const userId = `u-alu-${Date.now()}-${Math.floor(Math.random() * 10000)}`;

    const effectiveParentDni = parentDni?.trim() || motherDni?.trim() || fatherDni?.trim() || null;
    const effectiveParentName =
      parentName?.trim() ||
      motherName?.trim() ||
      fatherName?.trim() ||
      (effectiveParentDni ? `Apoderado de ${cleanName}` : null);
    const effectiveParentPhone = parentPhone?.trim() || motherPhone?.trim() || fatherPhone?.trim() || null;
    const effectiveRelationship =
      parentRelationship?.trim() ||
      (motherDni ? 'Madre' : fatherDni ? 'Padre' : parentDni ? 'Apoderado' : null);

    const newUser = {
      id: userId,
      dni: cleanDni,
      studentCode,
      name: cleanName,
      email: email?.trim() || `${cleanDni}@willman.edu.pe`,
      role: 'ALUMNO',
      level,
      gradeOrClass,
      phone: phone?.trim() || null,
      motherDni: motherDni?.trim() || null,
      motherName: motherName?.trim() || null,
      motherPhone: motherPhone?.trim() || null,
      fatherDni: fatherDni?.trim() || null,
      fatherName: fatherName?.trim() || null,
      fatherPhone: fatherPhone?.trim() || null,
      parentDni: effectiveParentDni,
      parentName: effectiveParentName,
      parentPhone: effectiveParentPhone,
      parentRelationship: effectiveRelationship,
      active: true,
      createdAt: new Date().toISOString(),
    };

    // Buscar si ya existe un ALUMNO con ese DNI (evita depender de ON CONFLICT compuesto)
    const existing = await (sql as any).query(
      `SELECT id, student_code as "studentCode" FROM users WHERE TRIM(dni) = $1 AND role = 'ALUMNO' LIMIT 1;`,
      [cleanDni]
    );

    if (existing && existing.length > 0) {
      const existingId = existing[0].id;
      newUser.id = existingId;
      newUser.studentCode = existing[0].studentCode || studentCode;

      await (sql as any).query(
        `UPDATE users SET
           name = $1,
           level = $2,
           grade_or_class = $3,
           phone = COALESCE($4, phone),
           mother_dni = COALESCE($5, mother_dni),
           mother_name = COALESCE($6, mother_name),
           mother_phone = COALESCE($7, mother_phone),
           father_dni = COALESCE($8, father_dni),
           father_name = COALESCE($9, father_name),
           father_phone = COALESCE($10, father_phone),
           parent_dni = COALESCE($11, parent_dni),
           parent_name = COALESCE($12, parent_name),
           parent_phone = COALESCE($13, parent_phone),
           parent_relationship = COALESCE($14, parent_relationship),
           password = COALESCE($15, password),
           active = true
         WHERE id = $16;`,
        [
          newUser.name,
          newUser.level,
          newUser.gradeOrClass,
          newUser.phone,
          newUser.motherDni,
          newUser.motherName,
          newUser.motherPhone,
          newUser.fatherDni,
          newUser.fatherName,
          newUser.fatherPhone,
          newUser.parentDni,
          newUser.parentName,
          newUser.parentPhone,
          newUser.parentRelationship,
          studentPassword,
          existingId,
        ]
      );
    } else {
      await (sql as any).query(
        `INSERT INTO users (
           id, dni, student_code, name, email, role, level, grade_or_class, phone,
           mother_dni, mother_name, mother_phone,
           father_dni, father_name, father_phone,
           parent_dni, parent_name, parent_phone, parent_relationship,
           active, password
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21);`,
        [
          newUser.id,
          newUser.dni,
          newUser.studentCode,
          newUser.name,
          newUser.email,
          newUser.role,
          newUser.level,
          newUser.gradeOrClass,
          newUser.phone,
          newUser.motherDni,
          newUser.motherName,
          newUser.motherPhone,
          newUser.fatherDni,
          newUser.fatherName,
          newUser.fatherPhone,
          newUser.parentDni,
          newUser.parentName,
          newUser.parentPhone,
          newUser.parentRelationship,
          newUser.active,
          studentPassword,
        ]
      );
    }

    return NextResponse.json({
      success: true,
      message: `¡Alumno ${newUser.name} matriculado con código ${newUser.studentCode}!`,
      data: { user: newUser },
    });
  } catch (err: any) {
    console.error('Error en POST /api/academic/enroll:', err);
    return NextResponse.json(
      { success: false, message: err.message || 'Error al guardar alumno en la base de datos' },
      { status: 500 }
    );
  }
}
