// ── AnatoGrok · API /api/questions ─────────────────────────────────────────
// Devuelve el banco de preguntas. Estrategia:
//  1) Intenta sincronizar EN VIVO la carpeta pública de Google Drive (parseo
//     de nombres con la nomenclatura oficial) → source: 'drive'.
//  2) Si la red/Drive falla, responde con el manifest local (mismo contenido,
//     imágenes optimizadas en /anatomy) → source: 'local'.
// El resultado se cachea en memoria 5 minutos.

import { NextResponse } from 'next/server';
import { readFile } from 'fs/promises';
import path from 'path';
import { entriesToItems, fetchDriveEntries } from '@/lib/drive';
import { parseFileName } from '@/lib/parser';
import { THEMES, type QuestionBank, type QuestionItem } from '@/lib/types';

export const dynamic = 'force-dynamic';

interface ManifestEntry {
  id: string;
  driveId: string;
  originalName: string;
  localPath: string | null;
}

let cache: { at: number; bank: QuestionBank } | null = null;
const CACHE_TTL = 5 * 60 * 1000;

async function loadManifest(): Promise<ManifestEntry[]> {
  const raw = await readFile(path.join(process.cwd(), 'src/data/manifest.json'), 'utf-8');
  return JSON.parse(raw) as ManifestEntry[];
}

function manifestToItems(manifest: ManifestEntry[]): QuestionItem[] {
  const items: QuestionItem[] = [];
  for (const m of manifest) {
    const parsed = parseFileName(m.originalName);
    if (!parsed || parsed.subQuestions.length === 0) continue;
    if (!THEMES.includes(parsed.theme)) continue;
    items.push({
      id: m.id,
      theme: parsed.theme,
      number: parsed.number ?? 0,
      originalName: m.originalName,
      driveId: m.driveId,
      localPath: m.localPath,
      imageUrl: m.localPath ?? `/api/image?id=${encodeURIComponent(m.driveId)}`,
      questions: parsed.subQuestions,
    });
  }
  items.sort((a, b) => a.theme.localeCompare(b.theme) || a.number - b.number);
  return items;
}

async function buildBank(): Promise<QuestionBank> {
  const manifest = await loadManifest();
  const localMap = new Map<string, string>();
  for (const m of manifest) if (m.localPath) localMap.set(m.driveId, m.localPath);

  // 1) Sync en vivo con la carpeta pública de Drive
  const entries = await fetchDriveEntries();
  if (entries && entries.length > 0) {
    const items = entriesToItems(entries, localMap);
    if (items.length > 0) {
      return { source: 'drive', syncedAt: new Date().toISOString(), items };
    }
  }

  // 2) Fallback: manifest local
  return {
    source: 'local',
    syncedAt: new Date().toISOString(),
    items: manifestToItems(manifest),
  };
}

export async function GET() {
  try {
    if (cache && Date.now() - cache.at < CACHE_TTL) {
      return NextResponse.json(cache.bank);
    }
    const bank = await buildBank();
    cache = { at: Date.now(), bank };
    return NextResponse.json(bank);
  } catch (err) {
    console.error('[api/questions] error:', err);
    return NextResponse.json(
      { error: 'No se pudo cargar el banco de preguntas' },
      { status: 500 },
    );
  }
}
