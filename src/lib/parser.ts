// ── AnatoGrok · Parser de nomenclatura de archivos ─────────────────────────
// Convierte nombres de archivo de Google Drive en preguntas estructuradas.
//
// Convenciones soportadas (de forma robusta y auto-detectada):
//  1) Real (banco actual):  TEMA_P{n}_a_{PregA}({ColorA})_b_{PregB}({ColorB})_a_{RespA}_b_{RespB}.png
//     → las preguntas (con color entre paréntesis) van primero, luego las respuestas.
//  2) Spec única:           TEMA_P{n}_{letra}_{Tipo}({Color})_{Respuesta}.png
//     → respuesta inline después del color.
//  3) Spec múltiple:        TEMA_P{n}_a_{PregA}({ColorA})_{RespA}_b_{PregB}({ColorB})_{RespB}.png
//     → respuesta inline después de cada color.
//
// REGLA CRÍTICA: la respuesta se separa SOLO por guiones bajos ("_"). Los
// guiones ("-"), comas (","), "y", "e" y cualquier otro literal dentro de la
// respuesta se preservan intactos (nunca se tratan como separadores lógicos).
// La conversión "_"→" " es únicamente de presentación.

import { THEMES, type SubQuestion, type Theme } from './types';

const COLOR_SEGMENT = /^\(([^)]+)\)$/;
const LETTER_MARKERS = new Set(['a', 'b', 'c', 'A', 'B', 'C']);
const PNUM_RE = /^P(\d+)_?/;

export interface ParsedFileName {
  theme: Theme;
  number: number | null;
  subQuestions: SubQuestion[];
  warnings: string[];
}

/** Une segmentos con espacios preservando guiones/comas/literales internos. */
const joinWords = (tokens: string[]): string =>
  tokens.join(' ').replace(/\s+/g, ' ').trim();

const isColorToken = (tok: string): boolean => COLOR_SEGMENT.test(tok);

export function parseFileName(rawName: string): ParsedFileName | null {
  if (!rawName) return null;
  let name = rawName.trim();

  // Quitar extensión (png/jpg/jpeg…)
  const dot = name.lastIndexOf('.');
  if (dot > 0) name = name.slice(0, dot);
  if (!name) return null;

  // Des-escapear entidades HTML por si vinieran de un scrape del Drive
  name = name
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");

  // Prefijo de tema (los temas contienen "_" en su nombre)
  let theme: Theme | null = null;
  for (const t of THEMES) {
    if (name === t || name.startsWith(t + '_')) {
      theme = t;
      name = name === t ? '' : name.slice(t.length + 1);
      break;
    }
  }
  if (!theme) return null;

  const warnings: string[] = [];

  // Número de pregunta P##
  let number: number | null = null;
  const pm = name.match(PNUM_RE);
  if (pm) {
    number = parseInt(pm[1], 10);
    name = name.slice(pm[0].length);
  } else {
    warnings.push('Número de pregunta (P##) no encontrado');
  }

  // Segmentar: SOLO "_" es separador lógico
  const tokens = name.split('_').filter((s) => s.length > 0);
  if (tokens.length === 0) {
    return { theme, number, subQuestions: [], warnings: ['Archivo sin contenido'] };
  }

  // ── Agrupado por letra marcadora (a/b/c) ─────────────────────────────
  interface Group {
    letter: string;
    tokens: string[];
  }
  const groups: Group[] = [];
  let current: Group | null = null;

  for (const tok of tokens) {
    if (LETTER_MARKERS.has(tok)) {
      if (current && current.tokens.length > 0) groups.push(current);
      else if (current) groups.push(current); // grupo vacío (degenerado)
      current = { letter: tok.toLowerCase(), tokens: [] };
    } else if (current) {
      current.tokens.push(tok);
    }
  }
  if (current) groups.push(current);

  // ── Clasificación y ensamblado por letra ─────────────────────────────
  const map = new Map<string, SubQuestion>();
  const order: string[] = [];

  for (const g of groups) {
    const colorIdx = g.tokens.findIndex((t) => isColorToken(t));

    if (colorIdx === -1) {
      // Grupo-respuesta (convención real: respuestas al final)
      const existing = map.get(g.letter);
      if (existing) {
        if (!existing.answer) existing.answer = joinWords(g.tokens);
      } else {
        // Apareció respuesta sin pregunta: fallback tolerante
        map.set(g.letter, {
          id: g.letter,
          text: joinWords(g.tokens) || 'Identifica la estructura marcada',
          color: '',
          answer: '',
        });
        order.push(g.letter);
        warnings.push(`Pregunta "${g.letter}" sin color ni pregunta explícita`);
      }
    } else {
      // Grupo-pregunta (con color) — puede traer respuesta inline (spec 1/2)
      const color = g.tokens[colorIdx].replace(COLOR_SEGMENT, '$1');
      const questionText = joinWords(g.tokens.slice(0, colorIdx));
      const inlineAnswer = joinWords(g.tokens.slice(colorIdx + 1));

      const existing = map.get(g.letter);
      if (existing) {
        // Letra repetida: si la pregunta ya existe, esto refina la respuesta
        if (!existing.answer && inlineAnswer) existing.answer = inlineAnswer;
        else if (!existing.answer) existing.answer = joinWords(g.tokens.slice(colorIdx + 1));
        if (!existing.text && questionText) existing.text = questionText;
        if (!existing.color && color) existing.color = color;
      } else {
        map.set(g.letter, {
          id: g.letter,
          text: questionText || 'Identifica la estructura marcada',
          color,
          answer: inlineAnswer,
        });
        order.push(g.letter);
      }
    }
  }

  const subQuestions = order.map((l) => map.get(l)!).filter((q) => q.text || q.answer);
  for (const q of subQuestions) {
    if (!q.answer) warnings.push(`Pregunta "${q.id}" sin respuesta detectada`);
  }

  return { theme, number, subQuestions, warnings };
}
