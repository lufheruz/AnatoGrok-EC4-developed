// ── AnatoGrok · Store global (zustand + persist en localStorage) ───────────
// Guarda: modo seleccionado, historial de exámenes, progreso de práctica,
// preferencias de sonido y mejores puntajes.

'use client';

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { AppMode, ExamRecord, ValidationLevel } from '@/lib/types';
import { setSoundEnabled } from '@/lib/sounds';

export interface PracticeAnswerState {
  answers: Record<string, string>;
  level: ValidationLevel;
  savedAt: string;
}

interface PracticeState {
  filter: 'all' | string;
  index: number;
  validated: Record<string, PracticeAnswerState>;
}

interface AppState {
  mode: AppMode;
  soundEnabled: boolean;
  examHistory: ExamRecord[];
  practice: PracticeState;

  setMode: (m: AppMode) => void;
  toggleSound: () => void;
  addExamRecord: (r: ExamRecord) => void;
  clearExamHistory: () => void;
  setPracticeFilter: (f: 'all' | string) => void;
  setPracticeIndex: (i: number) => void;
  savePracticeAnswer: (questionId: string, state: PracticeAnswerState) => void;
  clearPracticeAnswer: (questionId: string) => void;
  resetPractice: () => void;
}

const PRACTICE_INITIAL: PracticeState = { filter: 'all', index: 0, validated: {} };

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      mode: 'home',
      soundEnabled: true,
      examHistory: [],
      practice: PRACTICE_INITIAL,

      setMode: (m) => set({ mode: m }),

      toggleSound: () => {
        const next = !get().soundEnabled;
        setSoundEnabled(next);
        set({ soundEnabled: next });
      },

      addExamRecord: (r) =>
        set((s) => ({ examHistory: [r, ...s.examHistory].slice(0, 20) })),

      clearExamHistory: () => set({ examHistory: [] }),

      setPracticeFilter: (f) => set({ practice: { ...get().practice, filter: f, index: 0 } }),

      setPracticeIndex: (i) => set({ practice: { ...get().practice, index: Math.max(0, i) } }),

      savePracticeAnswer: (questionId, state) =>
        set((s) => ({
          practice: { ...s.practice, validated: { ...s.practice.validated, [questionId]: state } },
        })),

      clearPracticeAnswer: (questionId) =>
        set((s) => {
          const validated = { ...s.practice.validated };
          delete validated[questionId];
          return { practice: { ...s.practice, validated } };
        }),

      resetPractice: () => set({ practice: PRACTICE_INITIAL }),
    }),
    {
      name: 'anatogrok:v1',
      storage: createJSONStorage(() => localStorage),
      onRehydrateStorage: () => (state) => {
        // sincronizar el flag de sonido con el módulo de audio
        if (state) setSoundEnabled(state.soundEnabled);
      },
    },
  ),
);

/** Mejor puntaje histórico (0 si no hay intentos). */
export function bestScore(history: ExamRecord[]): number {
  return history.reduce((best, r) => Math.max(best, r.scorePct), 0);
}

/** Promedio histórico. */
export function avgScore(history: ExamRecord[]): number {
  if (!history.length) return 0;
  return Math.round(history.reduce((a, r) => a + r.scorePct, 0) / history.length);
}
