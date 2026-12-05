// ── AnatoGrok · Conector de Google Drive (solo servidor) ───────────────────
// Consume la carpeta pública compartida y extrae los (id, nombre) de archivo.
// No requiere autenticación: la carpeta está compartida como "cualquiera con
// el enlace". Si la red falla, la app degrada al manifest local.

import { parseFileName } from './parser';
import { THEMES, type QuestionItem } from './types';

export const DRIVE_FOLDER_ID = '174O187p82pUWbNMV4xbddHBAYvxLzb4Y';
const FOLDER_URL = `https://drive.google.com/drive/folders/${DRIVE_FOLDER_ID}`;
const IMAGE_NAME_RE = /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9_(),. -]+\.(?:png|jpe?g|PNG|JPE?G)/;

export interface DriveEntry {
  driveId: string;
  name: string;
}

/** Descarga y parsea el HTML de la carpeta pública. */
export async function fetchDriveEntries(timeoutMs = 9000): Promise<DriveEntry[] | null> {
  try {
    const res = await fetch(FOLDER_URL, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36',
        'Accept-Language': 'es-419,es;q=0.9,en;q=0.8',
      },
      signal: AbortSignal.timeout(timeoutMs),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const html = await res.text();

    const entries: DriveEntry[] = [];
    const rows = html.split('<tr data-selectable data-id="');
    for (const row of rows.slice(1)) {
      const id = row.slice(0, row.indexOf('"'));
      if (!id || id.includes('_gd')) continue;
      const m = row.match(IMAGE_NAME_RE);
      if (!m) continue;
      let name = m[0].trim();
      // des-escapear entidades HTML comunes
      name = name.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
      entries.push({ driveId: id, name });
    }
    return entries;
  } catch {
    return null;
  }
}

/** Convierte entradas de Drive en items del banco (parseando la nomenclatura). */
export function entriesToItems(
  entries: DriveEntry[],
  localMap: Map<string, string>,
): QuestionItem[] {
  const items: QuestionItem[] = [];
  for (const e of entries) {
    const parsed = parseFileName(e.name);
    if (!parsed || parsed.subQuestions.length === 0) continue;
    if (!THEMES.includes(parsed.theme)) continue;
    const id = `${parsed.theme}_P${String(parsed.number ?? 0).padStart(2, '0')}`;
    const localPath = localMap.get(e.driveId) ?? null;
    items.push({
      id: `${id}_${e.driveId.slice(0, 6)}`,
      theme: parsed.theme,
      number: parsed.number ?? 0,
      originalName: e.name,
      driveId: e.driveId,
      localPath,
      imageUrl: localPath ?? `/api/image?id=${encodeURIComponent(e.driveId)}`,
      questions: parsed.subQuestions,
    });
  }
  // Orden estable: tema → número
  items.sort((a, b) => a.theme.localeCompare(b.theme) || a.number - b.number);
  return items;
}
