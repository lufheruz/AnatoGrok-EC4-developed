'use client';

// Timer circular de 40s con 3 etapas de color y beeps sutiles:
// · verde  (40s → 20s)  · amarillo (20s → 10s)  · rojo (10s → 0s)
// Beeps al cambiar de etapa + ticks en los últimos 3 segundos.
// Al llegar a 0 dispara onTimeUp (avanza y marca incorrecta).
// Implementación con deadline absoluto (sin drift, sin side-effects en updaters).

import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { sounds } from '@/lib/sounds';
import { EXAM_SECONDS_PER_QUESTION } from '@/lib/constants';
import { cn } from '@/lib/utils';

type Stage = 'green' | 'yellow' | 'red';

const STAGE_META: Record<Stage, { color: string; label: string; glow: string }> = {
  green: { color: '#34e89e', label: 'verde', glow: 'rgba(52,232,158,0.5)' },
  yellow: { color: '#ffd166', label: 'amarillo', glow: 'rgba(255,209,102,0.5)' },
  red: { color: '#ff3b5c', label: 'rojo', glow: 'rgba(255,59,92,0.5)' },
};

const stageOf = (s: number): Stage => (s > 20 ? 'green' : s > 10 ? 'yellow' : 'red');

interface ExamTimerProps {
  /** Identificador de la pregunta actual (cambia → reinicia el cronómetro). */
  questionKey: string | number;
  paused?: boolean;
  onTimeUp: () => void;
}

export function ExamTimer({ questionKey, paused = false, onTimeUp }: ExamTimerProps) {
  const [remaining, setRemaining] = useState(EXAM_SECONDS_PER_QUESTION);
  const [stage, setStage] = useState<Stage>('green');

  const deadlineRef = useRef<number>(Date.now() + EXAM_SECONDS_PER_QUESTION * 1000);
  const firedRef = useRef(false);
  const lastStageRef = useRef<Stage>('green');
  const lastTickRef = useRef<number>(EXAM_SECONDS_PER_QUESTION + 1);
  const onTimeUpRef = useRef(onTimeUp);
  useEffect(() => { onTimeUpRef.current = onTimeUp; }, [onTimeUp]);

  // Reinicio por pregunta
  useEffect(() => {
    deadlineRef.current = Date.now() + EXAM_SECONDS_PER_QUESTION * 1000;
    firedRef.current = false;
    lastStageRef.current = 'green';
    lastTickRef.current = EXAM_SECONDS_PER_QUESTION + 1;
    setRemaining(EXAM_SECONDS_PER_QUESTION);
    setStage('green');
  }, [questionKey]);

  // Cuenta regresiva (deadline absoluto: precisa y sin acumulación de drift)
  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      const rem = Math.max(0, (deadlineRef.current - Date.now()) / 1000);
      setRemaining(rem);

      const nextStage = stageOf(rem);
      if (nextStage !== lastStageRef.current) {
        lastStageRef.current = nextStage;
        setStage(nextStage);
        if (nextStage === 'yellow') sounds.timerYellow();
        if (nextStage === 'red') sounds.timerRed();
      }

      if (rem <= 3 && rem > 0) {
        const sec = Math.ceil(rem);
        if (sec < lastTickRef.current) {
          lastTickRef.current = sec;
          sounds.timerFinalTick();
        }
      }

      if (rem <= 0 && !firedRef.current) {
        firedRef.current = true;
        sounds.timeUp();
        onTimeUpRef.current();
      }
    }, 100);
    return () => clearInterval(id);
  }, [paused, questionKey]);

  const meta = STAGE_META[stage];
  const progress = remaining / EXAM_SECONDS_PER_QUESTION;
  const R = 34;
  const CIRC = 2 * Math.PI * R;
  const display = Math.ceil(remaining);

  return (
    <div
      className="relative flex h-24 w-24 shrink-0 items-center justify-center"
      role="timer"
      aria-label={`Tiempo restante: ${display} segundos, etapa ${meta.label}`}
    >
      <svg viewBox="0 0 84 84" className="h-24 w-24 -rotate-90">
        <circle cx="42" cy="42" r={R} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="5" />
        <motion.circle
          cx="42"
          cy="42"
          r={R}
          fill="none"
          stroke={meta.color}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={CIRC}
          animate={{ strokeDashoffset: CIRC * (1 - progress) }}
          transition={{ duration: 0.12, ease: 'linear' }}
          style={{ filter: `drop-shadow(0 0 8px ${meta.glow})` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <motion.span
          key={display}
          initial={{ scale: display <= 3 ? 1.3 : 1, opacity: display <= 3 ? 0.5 : 1 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.18 }}
          className={cn(
            'font-mono text-2xl font-bold leading-none',
            display <= 10 ? 'text-neon-red' : display <= 20 ? 'text-neon-yellow' : 'text-neon-green',
          )}
        >
          {display}
        </motion.span>
        <span className="font-mono text-[8px] uppercase tracking-widest" style={{ color: meta.color }}>
          seg
        </span>
      </div>
      {/* Pulso de alerta en etapa roja */}
      {stage === 'red' && (
        <motion.div
          className="absolute inset-0 rounded-full"
          animate={{ boxShadow: ['0 0 0 0 rgba(255,59,92,0.4)', '0 0 0 12px rgba(255,59,92,0)'] }}
          transition={{ duration: 1, repeat: Infinity, ease: 'easeOut' }}
        />
      )}
    </div>
  );
}
