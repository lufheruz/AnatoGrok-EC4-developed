// ── AnatoGrok · Hook del banco de preguntas ────────────────────────────────
// Carga /api/questions con TanStack Query. La API sincroniza en vivo con la
// carpeta pública de Google Drive y degrada al manifest local si la red falla.

'use client';

import { useQuery } from '@tanstack/react-query';
import type { QuestionBank } from '@/lib/types';

async function fetchBank(): Promise<QuestionBank> {
  const res = await fetch('/api/questions', { cache: 'no-store' });
  if (!res.ok) throw new Error('No se pudo cargar el banco de preguntas');
  return (await res.json()) as QuestionBank;
}

export function useQuestionBank() {
  const query = useQuery<QuestionBank>({
    queryKey: ['question-bank'],
    queryFn: fetchBank,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  return {
    ...query,
    items: query.data?.items ?? [],
    source: query.data?.source ?? null,
    isLoading: query.isLoading,
    isError: query.isError,
  };
}

/** Fisher-Yates shuffle puro. */
export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Selección aleatoria del examen: 4 Músculos + 3 Regiones + 3 Cavidad Oral. */
export function pickExamQuestions<T extends { theme: string }>(
  items: T[],
  distribution: { theme: string; count: number }[],
): T[] {
  const picked: T[] = [];
  for (const { theme, count } of distribution) {
    const pool = shuffle(items.filter((i) => i.theme === theme));
    picked.push(...pool.slice(0, count));
  }
  return shuffle(picked);
}
