// ── AnatoGrok · Motor de validación inteligente ────────────────────────────
// REGLAS:
//  · Case-insensitive.
//  · Ignora tildes (normalización Unicode NFD + strip de diacríticos).
//  · Tolerancia tipográfica: distancia de Levenshtein ≤ 2 → CORRECTA.
//  · PARCIAL: falta especificidad anatómica menor (ej. "nervio" vs
//    "nervio peroneo profundo", "músculo" vs "músculo depresor del ángulo…").
//  · INCORRECTA: sin relación conceptual → muestra la respuesta correcta y
//    una recomendación de estudio basada en el tema.
//  · Los guiones ("-") y comas (",") del usuario se aceptan como válidos:
//    se normalizan suavemente (nunca invalidan la respuesta).

import type { SubQuestion, Theme, ValidationLevel, ValidationResult, SubAnswerResult } from './types';
import { THEME_INFO } from './constants';

/** Quita tildes/diacríticos manteniendo la letra base (ñ → n para comparar). */
export function stripDiacritics(s: string): string {
  return s.normalize('NFD').replace(/\p{Diacritic}/gu, '').normalize('NFC');
}

/** Normalización para comparación: minúsculas, sin tildes, puntuación → espacio. */
export function normalizeForComparison(s: string): string {
  return stripDiacritics(s)
    .toLowerCase()
    .replace(/[.,;:!?¿¡()[\]{}"'«»]/g, ' ')
    .replace(/[-_/]/g, ' ') // guiones y comas del usuario no rompen la comparación
    .replace(/\s+/g, ' ')
    .trim();
}

const STOPWORDS = new Set([
  'el', 'la', 'los', 'las', 'de', 'del', 'al', 'un', 'una', 'unos', 'unas',
  'y', 'e', 'o', 'u', 'que', 'en', 'por', 'para', 'con', 'sin', 'es', 'son',
  'su', 'sus', 'se', 'a', 'como', 'mas', 'the', 'of',
]);

/** Distancia de Levenshtein clásica (DP con fila única). */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  const prev = new Array(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(
        prev[j] + 1,        // eliminación
        prev[j - 1] + 1,    // inserción
        diag + (a[i - 1] === b[j - 1] ? 0 : 1), // sustitución
      );
      diag = tmp;
    }
  }
  return prev[b.length];
}

/** ¿Coinciden dos tokens con tolerancia tipográfica? */
function tokensMatch(userTok: string, correctTok: string): boolean {
  if (userTok === correctTok) return true;
  const min = Math.min(userTok.length, correctTok.length);
  if (min >= 5 && levenshtein(userTok, correctTok) <= 1) return true;
  if (min >= 8 && levenshtein(userTok, correctTok) <= 2) return true;
  // plural/singular simple
  if (userTok + 's' === correctTok || correctTok + 's' === userTok) return true;
  if (userTok + 'es' === correctTok || correctTok + 'es' === userTok) return true;
  return false;
}

interface TokenAnalysis {
  recall: number;     // fracción de tokens de la respuesta correcta cubiertos
  precision: number;  // fracción de tokens del usuario que están en la correcta
  missing: string[];  // tokens de especificidad que faltan
  extra: string[];    // tokens extra del usuario
}

function analyzeTokens(normUser: string, normCorrect: string): TokenAnalysis {
  const userTokens = normUser.split(' ').filter((t) => t && !STOPWORDS.has(t));
  const correctTokens = normCorrect.split(' ').filter((t) => t && !STOPWORDS.has(t));

  if (userTokens.length === 0 || correctTokens.length === 0) {
    return { recall: 0, precision: 0, missing: correctTokens, extra: userTokens };
  }

  const used = new Set<number>();
  let matched = 0;
  for (const ut of userTokens) {
    for (let i = 0; i < correctTokens.length; i++) {
      if (!used.has(i) && tokensMatch(ut, correctTokens[i])) {
        used.add(i);
        matched++;
        break;
      }
    }
  }
  const missing = correctTokens.filter((_, i) => !used.has(i));
  const extra = userTokens.filter(
    (ut) => !correctTokens.some((ct) => tokensMatch(ut, ct)),
  );
  return {
    recall: matched / correctTokens.length,
    precision: matched / userTokens.length,
    missing,
    extra,
  };
}

export interface SubValidation {
  level: ValidationLevel;
  score: number;
  message: string;
  detail?: string;
}

/** Valida una sub-pregunta individual. */
export function validateSubAnswer(
  userInput: string,
  correctAnswer: string,
  theme: Theme,
): SubValidation {
  const normU = normalizeForComparison(userInput ?? '');
  const normC = normalizeForComparison(correctAnswer ?? '');
  const info = THEME_INFO[theme];

  if (!normU) {
    return {
      level: 'INCORRECTA',
      score: 0,
      message: 'Sin respuesta',
      detail: 'No se registró respuesta (tiempo agotado o campo vacío).',
    };
  }

  if (!normC) {
    // Respuesta desconocida en el banco → no penalizar al usuario
    return {
      level: 'CORRECTA',
      score: 1,
      message: 'Registrada',
      detail: 'Esta pregunta no tiene respuesta catalogada en el banco.',
    };
  }

  // 1) Coincidencia exacta tras normalizar (case + tildes + puntuación)
  if (normU === normC) {
    return {
      level: 'CORRECTA',
      score: 1,
      message: 'Correcta — coincidencia exacta',
      detail: 'Se aceptó aunque difiera en mayúsculas o tildes.',
    };
  }

  // 2) Tolerancia tipográfica: Levenshtein ≤ 2 sobre el string completo
  const lev = levenshtein(normU, normC);
  if (lev <= 2 && Math.min(normU.length, normC.length) >= 4) {
    return {
      level: 'CORRECTA',
      score: 1,
      message: 'Correcta — con errores tipográficos menores',
      detail: `Distancia de Levenshtein ${lev} (≤ 2): se tolera el error de tipeo.`,
    };
  }

  // 3) Análisis de tokens (especificidad anatómica)
  const t = analyzeTokens(normU, normC);

  // El usuario cubrió todo el contenido y añadió contexto extra (no falta especificidad)
  if (t.recall === 1 && t.precision >= 0.6) {
    return {
      level: 'CORRECTA',
      score: 1,
      message: 'Correcta — con contexto adicional',
      detail: 'Incluye todos los términos clave de la respuesta (y algo más).',
    };
  }

  // Caso canónico de PARCIAL: el usuario dice solo el término genérico
  if (t.precision === 1 && t.recall < 1) {
    return {
      level: 'PARCIAL',
      score: 0.5,
      message: 'Parcial — falta especificidad anatómica',
      detail: `Falta(n): ${t.missing.join(', ')}. ${info.partialHint}`,
    };
  }

  if (t.recall >= 0.5 && t.precision >= 0.4) {
    return {
      level: 'PARCIAL',
      score: 0.5,
      message: 'Parcial — coincidencia parcial de términos',
      detail: `Cubres ${Math.round(t.recall * 100)}% de la respuesta. Términos faltantes: ${t.missing.join(', ') || '—'}.`,
    };
  }

  // 4) Sin relación conceptual
  return {
    level: 'INCORRECTA',
    score: 0,
    message: 'Incorrecta — sin relación conceptual',
    detail: `La respuesta correcta era: "${correctAnswer}".`,
  };
}

/** Valida todas las sub-preguntas de una imagen y agrega el resultado. */
export function validateQuestion(
  userInputs: Record<string, string>,
  subQuestions: SubQuestion[],
  theme: Theme,
  timedOut = false,
): ValidationResult {
  const perQuestion: SubAnswerResult[] = subQuestions.map((sq) => {
    const raw = (userInputs?.[sq.id] ?? '').trim();
    const sub = validateSubAnswer(raw, sq.answer, theme);
    return {
      subId: sq.id,
      question: sq.text,
      color: sq.color,
      userAnswer: raw,
      correctAnswer: sq.answer,
      level: timedOut && !raw ? 'INCORRECTA' : sub.level,
      message: timedOut && !raw ? 'Incorrecta — tiempo agotado' : sub.message,
      detail: timedOut && !raw ? 'Se agotaron los 40 segundos; se marca como incorrecta.' : sub.detail,
      recommendation:
        sub.level === 'INCORRECTA' ? THEME_INFO[theme].recommendation : undefined,
    };
  });

  const correct = perQuestion.filter((r) => r.level === 'CORRECTA').length;
  const partial = perQuestion.filter((r) => r.level === 'PARCIAL').length;
  const score = perQuestion.reduce((acc, r) => acc + (r.level === 'CORRECTA' ? 1 : r.level === 'PARCIAL' ? 0.5 : 0), 0);
  const total = perQuestion.length || 1;

  let level: ValidationLevel = 'INCORRECTA';
  let message = 'Incorrecta';
  if (score === total) { level = 'CORRECTA'; message = '¡Correcta!'; }
  else if (score > 0) { level = 'PARCIAL'; message = 'Parcial'; }

  return {
    level,
    score: score / total,
    message,
    recommendation: level === 'INCORRECTA' ? THEME_INFO[theme].recommendation : undefined,
    perQuestion,
  };
}
