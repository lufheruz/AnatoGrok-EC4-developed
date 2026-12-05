// ── AnatoGrok · API /api/image ─────────────────────────────────────────────
// Proxy de imágenes de Google Drive con prioridad local:
//  1) Si el archivo está en el cache local (public/anatomy) → servirlo directo.
//  2) Si no → descargar desde Drive (usercontent) y streamear la respuesta.
// Soporta lazy loading del lado del cliente (rango/cache del navegador).

import { NextRequest, NextResponse } from 'next/server';
import { readFile, stat } from 'fs/promises';
import path from 'path';
import manifest from '@/data/manifest.json';

export const dynamic = 'force-dynamic';

interface ManifestEntry {
  id: string;
  driveId: string;
  originalName: string;
  localPath: string | null;
}

const typedManifest = manifest as ManifestEntry[];
const byDriveId = new Map<string, ManifestEntry>();
for (const m of typedManifest) if (m.driveId) byDriveId.set(m.driveId, m);

const DRIVE_ID_RE = /^[A-Za-z0-9_-]{10,}$/;

const MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id') ?? '';
  if (!DRIVE_ID_RE.test(id)) {
    return NextResponse.json({ error: 'id inválido' }, { status: 400 });
  }

  // 1) Copia local optimizada
  const entry = byDriveId.get(id);
  if (entry?.localPath) {
    try {
      const filePath = path.join(process.cwd(), 'public', entry.localPath.replace(/^\//, ''));
      await stat(filePath);
      const buf = await readFile(filePath);
      const ext = path.extname(filePath).toLowerCase();
      return new NextResponse(new Uint8Array(buf), {
        headers: {
          'Content-Type': MIME[ext] ?? 'image/jpeg',
          'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
        },
      });
    } catch {
      // continúa al proxy de Drive
    }
  }

  // 2) Proxy directo desde Google Drive
  try {
    const url = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(id)}&export=download`;
    const res = await fetch(url, {
      signal: AbortSignal.timeout(15000),
      headers: { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36' },
    });
    if (!res.ok || !res.body) {
      return NextResponse.json({ error: 'No se pudo obtener la imagen de Drive' }, { status: 502 });
    }
    const contentType = res.headers.get('content-type') ?? 'image/jpeg';
    if (!contentType.startsWith('image/')) {
      return NextResponse.json({ error: 'Drive no devolvió una imagen' }, { status: 502 });
    }
    return new NextResponse(res.body, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
      },
    });
  } catch (err) {
    console.error('[api/image] error:', err);
    return NextResponse.json({ error: 'Error al proxear imagen' }, { status: 502 });
  }
}
