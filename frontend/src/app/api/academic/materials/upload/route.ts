import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { authenticateRequest, sanitizeString } from '@/lib/security';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';

const MAX_FILE_SIZE_BYTES = 4 * 1024 * 1024; // 4 MB (límite seguro para serverless Vercel + Neon)

const ALLOWED_MIME_PREFIXES = [
  'application/pdf',
  'image/',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.',
  'application/vnd.ms-powerpoint',
  'application/vnd.ms-excel',
  'text/plain',
];

async function ensureMaterialFilesTable() {
  if (!sql) return;
  await (sql as any).query(`
    CREATE TABLE IF NOT EXISTS course_material_files (
      id VARCHAR(64) PRIMARY KEY,
      filename VARCHAR(255) NOT NULL,
      mime_type VARCHAR(120) NOT NULL,
      size_bytes INT NOT NULL,
      content_base64 TEXT NOT NULL,
      uploaded_by VARCHAR(150),
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

export async function POST(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const rateCheck = checkRateLimit(`upload_${clientIp}`, 30, 60);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { success: false, message: 'Demasiadas subidas seguidas. Espera un momento.' },
        { status: 429 }
      );
    }

    const auth = await authenticateRequest(request, ['DOCENTE', 'ADMIN']);
    if (!auth.authorized) {
      return NextResponse.json(
        { success: false, message: auth.error || 'Solo docentes pueden subir archivos.' },
        { status: auth.statusCode || 401 }
      );
    }

    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file || typeof file.arrayBuffer !== 'function') {
      return NextResponse.json(
        { success: false, message: 'No se recibió ningún archivo.' },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        {
          success: false,
          message: 'El archivo supera los 4 MB. Para archivos más pesados usa un enlace de Google Drive.',
        },
        { status: 400 }
      );
    }

    const mimeType = file.type || 'application/octet-stream';
    const isAllowedType = ALLOWED_MIME_PREFIXES.some((prefix) => mimeType.startsWith(prefix));
    if (!isAllowedType) {
      return NextResponse.json(
        {
          success: false,
          message: 'Formato no permitido. Sube PDF, Word, PowerPoint, Excel o imágenes.',
        },
        { status: 400 }
      );
    }

    if (!sql) {
      return NextResponse.json(
        { success: false, message: 'Base de datos no disponible.' },
        { status: 503 }
      );
    }

    await ensureMaterialFilesTable();

    const buffer = Buffer.from(await file.arrayBuffer());
    const base64 = buffer.toString('base64');
    const cleanFilename = sanitizeString(file.name || 'archivo', 200) || 'archivo';
    const fileId = `mat_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

    await (sql as any).query(
      `INSERT INTO course_material_files (id, filename, mime_type, size_bytes, content_base64, uploaded_by)
       VALUES ($1, $2, $3, $4, $5, $6);`,
      [fileId, cleanFilename, mimeType, file.size, base64, auth.user?.name || 'Docente']
    );

    return NextResponse.json({
      success: true,
      data: {
        id: fileId,
        title: cleanFilename,
        url: `/api/academic/materials/${fileId}`,
        mimeType,
        size: file.size,
      },
    });
  } catch (err: any) {
    console.error('Error al subir material:', err);
    return NextResponse.json(
      { success: false, message: err.message || 'Error al subir archivo.' },
      { status: 500 }
    );
  }
}
