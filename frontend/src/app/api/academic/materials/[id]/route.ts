import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function GET(
  _request: Request,
  context: { params: { id: string } }
) {
  try {
    const id = String(context.params?.id || '').trim();
    if (!id || !/^[a-zA-Z0-9_-]{6,64}$/.test(id)) {
      return new NextResponse('Archivo inválido', { status: 400 });
    }

    if (!sql) {
      return new NextResponse('Servicio no disponible', { status: 503 });
    }

    const rows = await (sql as any).query(
      `SELECT filename, mime_type as "mimeType", content_base64 as "contentBase64"
       FROM course_material_files
       WHERE id = $1
       LIMIT 1;`,
      [id]
    );

    if (!rows || rows.length === 0) {
      return new NextResponse('Archivo no encontrado', { status: 404 });
    }

    const file = rows[0];
    const buffer = Buffer.from(file.contentBase64, 'base64');
    const safeName = String(file.filename || 'material').replace(/["\r\n]/g, '_');

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': file.mimeType || 'application/octet-stream',
        'Content-Disposition': `inline; filename="${safeName}"`,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err: any) {
    console.error('Error al servir material:', err);
    return new NextResponse('Error al cargar archivo', { status: 500 });
  }
}
