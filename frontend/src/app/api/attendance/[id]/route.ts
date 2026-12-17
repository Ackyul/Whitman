import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { authenticateRequest, sanitizeString } from '@/lib/security';

const ALLOWED_STATUSES = ['PRESENTE', 'TARDANZA', 'FALTA', 'JUSTIFICADO'] as const;

export async function PATCH(
  request: Request,
  context: { params: { id: string } | Promise<{ id: string }> }
) {
  try {
    const auth = await authenticateRequest(request, ['DOCENTE', 'ADMIN']);
    if (!auth.authorized) {
      return NextResponse.json(
        { success: false, message: auth.error || 'No autorizado para modificar asistencia.' },
        { status: auth.statusCode || 401 }
      );
    }

    const resolvedParams = await Promise.resolve(context.params);
    const id = String(resolvedParams?.id || '').trim();
    if (!id) {
      return NextResponse.json(
        { success: false, message: 'ID de registro requerido.' },
        { status: 400 }
      );
    }

    const body = await request.json();
    const status = String(body?.status || '').trim().toUpperCase();
    const notes = body?.notes ? sanitizeString(String(body.notes), 500) : undefined;

    if (!ALLOWED_STATUSES.includes(status as any)) {
      return NextResponse.json(
        { success: false, message: 'Estado de asistencia inválido.' },
        { status: 400 }
      );
    }

    if (!sql) {
      return NextResponse.json(
        { success: false, message: 'Base de datos no configurada.' },
        { status: 500 }
      );
    }

    const rows = notes
      ? await (sql as any).query(
          `UPDATE attendance
           SET status = $1, notes = $2
           WHERE id = $3
           RETURNING id, user_id as "userId", user_name as "userName", user_dni as "userDni",
                     level, grade_or_class as "gradeOrClass",
                     TO_CHAR(date, 'YYYY-MM-DD') as date,
                     time, COALESCE(exit_time, '') as "exitTime", status, method, notes;`,
          [status, notes, id]
        )
      : await (sql as any).query(
          `UPDATE attendance
           SET status = $1
           WHERE id = $2
           RETURNING id, user_id as "userId", user_name as "userName", user_dni as "userDni",
                     level, grade_or_class as "gradeOrClass",
                     TO_CHAR(date, 'YYYY-MM-DD') as date,
                     time, COALESCE(exit_time, '') as "exitTime", status, method, notes;`,
          [status, id]
        );

    if (!rows || rows.length === 0) {
      return NextResponse.json(
        { success: false, message: 'Registro de asistencia no encontrado.' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Asistencia actualizada correctamente.',
      data: rows[0],
    });
  } catch (err: any) {
    console.error('Error actualizando asistencia:', err);
    return NextResponse.json(
      { success: false, message: err?.message || 'Error al actualizar asistencia.' },
      { status: 500 }
    );
  }
}
