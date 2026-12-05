import { NextResponse } from 'next/server';
import { authenticateRequest, sanitizeString } from '@/lib/security';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { isR2Configured, createR2PresignedPutUrl } from '@/lib/r2';

const MAX_R2_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB en Cloudflare R2

const ALLOWED_MIME_PREFIXES = [
  'application/pdf',
  'image/',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.',
  'application/vnd.ms-powerpoint',
  'application/vnd.ms-excel',
  'text/plain',
];

export async function POST(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const rateCheck = checkRateLimit(`presign_${clientIp}`, 40, 60);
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

    // Si R2 todavía no está configurado en Vercel, usar respaldo en Neon (hasta 4 MB)
    if (!isR2Configured()) {
      return NextResponse.json({ success: true, mode: 'neon' });
    }

    const body = await request.json();
    const rawName = sanitizeString(body.filename || 'archivo', 180) || 'archivo';
    const contentType = String(body.contentType || 'application/octet-stream').trim();
    const size = Number(body.size || 0);

    if (size > MAX_R2_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { success: false, message: 'El archivo supera el límite de 50 MB.' },
        { status: 400 }
      );
    }

    const isAllowedType = ALLOWED_MIME_PREFIXES.some((prefix) => contentType.startsWith(prefix));
    if (!isAllowedType) {
      return NextResponse.json(
        { success: false, message: 'Formato no permitido. Sube PDF, Word, PowerPoint, Excel o imágenes.' },
        { status: 400 }
      );
    }

    // Limpiar nombre de archivo para key segura en R2
    const safeSlug = rawName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .slice(0, 120);

    const fileId = `mat_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    const key = `materiales/${fileId}_${safeSlug}`;

    const signed = createR2PresignedPutUrl({ key, contentType });

    return NextResponse.json({
      success: true,
      mode: 'r2',
      data: {
        id: fileId,
        title: rawName,
        uploadUrl: signed.uploadUrl,
        publicUrl: signed.publicUrl,
        key: signed.key,
      },
    });
  } catch (err: any) {
    console.error('Error generando URL prefirmada de R2:', err);
    return NextResponse.json(
      { success: false, message: err.message || 'Error preparando subida a R2.' },
      { status: 500 }
    );
  }
}
