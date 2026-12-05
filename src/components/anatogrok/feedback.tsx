'use client';

// Badges de nivel de validación y chips de color de marca.

import { motion } from 'framer-motion';
import { CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import type { ValidationLevel } from '@/lib/types';
import { markColorHex } from '@/lib/constants';
import { cn } from '@/lib/utils';

const LEVEL_META: Record<
  ValidationLevel,
  { label: string; className: string; icon: typeof CheckCircle2 }
> = {
  CORRECTA: { label: 'CORRECTA', className: 'text-neon-green', icon: CheckCircle2 },
  PARCIAL: { label: 'PARCIAL', className: 'text-neon-yellow', icon: AlertTriangle },
  INCORRECTA: { label: 'INCORRECTA', className: 'text-neon-red', icon: XCircle },
};

export function LevelBadge({ level, size = 'sm' }: { level: ValidationLevel; size?: 'sm' | 'md' }) {
  const meta = LEVEL_META[level];
  const Icon = meta.icon;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono font-bold tracking-wider',
        size === 'sm' ? 'text-[10px]' : 'text-xs',
        level === 'CORRECTA' && 'border-neon-green/40 bg-neon-green/10 text-neon-green',
        level === 'PARCIAL' && 'border-neon-yellow/40 bg-neon-yellow/10 text-neon-yellow',
        level === 'INCORRECTA' && 'border-neon-red/40 bg-neon-red/10 text-neon-red',
      )}
      style={{ textShadow: '0 0 8px currentColor' }}
    >
      <Icon className={size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
      {meta.label}
    </span>
  );
}

export function MarkChip({ color, label }: { color: string; label?: string }) {
  const hex = markColorHex(color);
  return (
    <span className="mark-chip" style={{ color: hex }}>
      <span
        aria-hidden
        className="inline-block h-2 w-2 rounded-full"
        style={{ background: hex, boxShadow: `0 0 6px ${hex}` }}
      />
      {label ?? `Marca ${color}`}
    </span>
  );
}

/** Línea de comparación respuesta del usuario vs correcta. */
export function AnswerCompare({
  userAnswer,
  correctAnswer,
  level,
  children,
}: {
  userAnswer: string;
  correctAnswer: string;
  level: ValidationLevel;
  children?: React.ReactNode;
}) {
  const hasUser = userAnswer.trim().length > 0;
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-2 rounded-lg border border-white/8 bg-black/30 p-3"
    >
      <div className="grid gap-2 sm:grid-cols-2">
        <div>
          <p className="mb-1 font-mono text-[9px] uppercase tracking-[0.25em] text-muted-foreground">
            Tu respuesta
          </p>
          <p className={cn('text-sm', hasUser ? 'text-foreground' : 'text-muted-foreground/50 italic')}>
            {hasUser ? userAnswer : '— vacío —'}
          </p>
        </div>
        <div>
          <p className="mb-1 font-mono text-[9px] uppercase tracking-[0.25em] text-muted-foreground">
            Respuesta correcta
          </p>
          <p className="text-sm font-medium text-neon-cyan" style={{ textShadow: '0 0 10px rgba(0,240,255,0.4)' }}>
            {correctAnswer}
          </p>
        </div>
      </div>
      {children}
      <LevelBadge level={level} />
    </motion.div>
  );
}
