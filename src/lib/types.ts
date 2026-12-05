// ── AnatoGrok · Tipos core ────────────────────────────────────────────────

export const THEMES = [
  'MUSCULOS_FACIALES_Y_MASTICATORIOS',
  'REGIONES_PROFUNDAS_DE_LA_CARA',
  'CAVIDAD_ORAL',
] as const;

export type Theme = (typeof THEMES)[number];

export interface SubQuestion {
  /** Letra identificador (a, b, c…) */
  id: string;
  /** Texto de la pregunta, ej. "Nombre" */
  text: string;
  /** Color de la marca en la imagen, ej. "Rojo" */
  color: string;
  /** Respuesta correcta (se preservan guiones y comas) */
  answer: string;
}

export interface QuestionItem {
  /** Identificador estable: TEMA_P## */
  id: string;
  theme: Theme;
  /** Número de pregunta dentro del tema */
  number: number;
  /** Nombre original del archivo en Drive */
  originalName: string;
  /** ID del archivo en Google Drive */
  driveId: string;
  /** Ruta local optimizada (si existe en cache) */
  localPath: string | null;
  /** URL servible de la imagen */
  imageUrl: string;
  /** Sub-preguntas (a, b, c…) */
  questions: SubQuestion[];
}

export interface QuestionBank {
  /** 'drive' = sincronizado en vivo · 'local' = manifest de respaldo */
  source: 'drive' | 'local';
  syncedAt: string;
  items: QuestionItem[];
}

export type ValidationLevel = 'CORRECTA' | 'PARCIAL' | 'INCORRECTA';

export interface SubAnswerResult {
  subId: string;
  question: string;
  color: string;
  userAnswer: string;
  correctAnswer: string;
  level: ValidationLevel;
  message: string;
  detail?: string;
  recommendation?: string;
}

export interface ValidationResult {
  level: ValidationLevel;
  /** 1 · 0.5 · 0 */
  score: number;
  message: string;
  detail?: string;
  recommendation?: string;
  perQuestion: SubAnswerResult[];
}

export interface ExamRecord {
  date: string;
  scorePct: number;
  correct: number;
  partial: number;
  incorrect: number;
  total: number;
  timedOut: number;
}

export type AppMode = 'home' | 'exam' | 'practice' | 'study';
