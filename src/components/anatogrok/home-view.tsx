'use client';

// Vista de inicio: hero + tarjetas de modos + estadísticas locales.

import { motion } from 'framer-motion';
import { Timer, Dumbbell, BookOpen, Trophy, Target, Flame, Database, RefreshCw } from 'lucide-react';
import { useAppStore, bestScore, avgScore } from '@/store/app-store';
import { sounds, unlockAudio } from '@/lib/sounds';
import { useQuestionBank } from '@/hooks/use-question-bank';
import { THEME_INFO } from '@/lib/constants';
import type { AppMode } from '@/lib/types';
import { cn } from '@/lib/utils';

const MODE_CARDS: {
  mode: AppMode;
  icon: typeof Timer;
  title: string;
  desc: string;
  accent: 'cyan' | 'magenta' | 'green';
  tags: string[];
}[] = [
  {
    mode: 'exam',
    icon: Timer,
    title: 'Modo Examen',
    desc: 'Simulacro cronometrado EC4: countdown de 5s, 10 preguntas aleatorias (4+3+3) y 40 segundos por pantalla con etapas de color. Revisión y porcentaje solo al final.',
    accent: 'cyan',
    tags: ['40s/pregunta', '4+3+3', 'auto-avance'],
  },
  {
    mode: 'practice',
    icon: Dumbbell,
    title: 'Modo Práctica',
    desc: 'Sin cronómetro. Filtra por tema, responde a tu ritmo y valida cada pregunta de inmediato con retroalimentación instantánea (correcta / parcial / incorrecta).',
    accent: 'magenta',
    tags: ['sin timer', 'validación inmediata', 'por tema'],
  },
  {
    mode: 'study',
    icon: BookOpen,
    title: 'Zona de Estudio',
    desc: 'Solucionario completo con galería por tema (zoom y pan en cada imagen), teoría de alto rendimiento y protips de examen para cada región anatómica.',
    accent: 'green',
    tags: ['solucionario', 'teoría', 'protips'],
  },
];

export function HomeView() {
  const setMode = useAppStore((s) => s.setMode);
  const examHistory = useAppStore((s) => s.examHistory);
  const { items, source, isLoading, isError, refetch } = useQuestionBank();

  const go = (m: AppMode) => {
    unlockAudio();
    sounds.click();
    setMode(m);
  };

  const themeCounts = items.reduce<Record<string, number>>((acc, q) => {
    acc[q.theme] = (acc[q.theme] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-10 pt-8 sm:px-6">
      {/* Hero */}
      <motion.section
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="text-center"
      >
        <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.45em] text-neon-magenta/70 sm:text-xs">
          Evaluación Continua 4 · Anatomía General
        </p>
        <h1 className="font-mono text-4xl font-bold tracking-tight sm:text-6xl">
          <span className="text-neon-cyan text-glow-cyan">ANATO</span>
          <span className="text-neon-magenta text-glow-magenta">GROK</span>
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-sm text-muted-foreground sm:text-base">
          Plataforma interactiva de simulacro con banco de imágenes sincronizado desde Google Drive.
          Validación inteligente de respuestas: ignora tildes y mayúsculas, tolera errores tipográficos
          (Levenshtein ≤ 2) y detecta respuestas parcialmente específicas.
        </p>

        {/* Estado del banco */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <span
            className={cn(
              'inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-[10px]',
              isLoading
                ? 'border-neon-yellow/40 bg-neon-yellow/10 text-neon-yellow'
                : isError
                  ? 'border-neon-red/40 bg-neon-red/10 text-neon-red'
                  : 'border-neon-green/40 bg-neon-green/10 text-neon-green',
            )}
          >
            <Database className="h-3 w-3" />
            {isLoading
              ? 'sincronizando banco…'
              : isError
                ? 'error de sincronización'
                : `banco: ${items.length} imágenes · fuente: ${source === 'drive' ? 'Google Drive (en vivo)' : 'caché local'}`}
          </span>
          {isError && (
            <button
              type="button"
              onClick={() => refetch()}
              className="inline-flex items-center gap-1.5 rounded-full border border-neon-cyan/40 bg-neon-cyan/10 px-3 py-1 font-mono text-[10px] text-neon-cyan hover:bg-neon-cyan/20 transition-colors"
            >
              <RefreshCw className="h-3 w-3" /> reintentar
            </button>
          )}
        </div>
      </motion.section>

      {/* Tarjetas de modos */}
      <section className="mt-10 grid gap-4 sm:mt-14 md:grid-cols-3" aria-label="Modos de la plataforma">
        {MODE_CARDS.map((card, i) => {
          const Icon = card.icon;
          return (
            <motion.button
              key={card.mode}
              type="button"
              onClick={() => go(card.mode)}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12 + i * 0.1, duration: 0.45 }}
              whileHover={{ y: -4 }}
              whileTap={{ scale: 0.985 }}
              className={cn(
                'glass-card glass-card-hover group relative overflow-hidden rounded-2xl p-5 text-left sm:p-6',
                card.accent === 'cyan' && 'hover:border-neon-cyan/60',
                card.accent === 'magenta' && 'hover:border-neon-magenta/60',
                card.accent === 'green' && 'hover:border-neon-green/60',
              )}
            >
              {/* Glow decorativo */}
              <div
                aria-hidden
                className={cn(
                  'absolute -right-10 -top-10 h-28 w-28 rounded-full blur-2xl opacity-20 transition-opacity group-hover:opacity-40',
                  card.accent === 'cyan' && 'bg-neon-cyan',
                  card.accent === 'magenta' && 'bg-neon-magenta',
                  card.accent === 'green' && 'bg-neon-green',
                )}
              />
              <div
                className={cn(
                  'mb-4 flex h-11 w-11 items-center justify-center rounded-xl border',
                  card.accent === 'cyan' && 'border-neon-cyan/40 bg-neon-cyan/10 text-neon-cyan box-glow-cyan',
                  card.accent === 'magenta' && 'border-neon-magenta/40 bg-neon-magenta/10 text-neon-magenta box-glow-magenta',
                  card.accent === 'green' && 'border-neon-green/40 bg-neon-green/10 text-neon-green',
                )}
              >
                <Icon className="h-5.5 w-5.5" />
              </div>
              <h2 className="font-mono text-lg font-bold text-foreground">{card.title}</h2>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">{card.desc}</p>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {card.tags.map((t) => (
                  <span
                    key={t}
                    className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[9px] text-muted-foreground"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </motion.button>
          );
        })}
      </section>

      {/* Stats + distribución */}
      <section className="mt-8 grid gap-4 lg:grid-cols-5" aria-label="Estadísticas locales">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.45 }}
          className="glass-card rounded-2xl p-5 lg:col-span-3"
        >
          <h3 className="mb-4 flex items-center gap-2 font-mono text-xs uppercase tracking-[0.25em] text-neon-cyan/80">
            <Trophy className="h-3.5 w-3.5" /> Tu rendimiento (guardado en este dispositivo)
          </h3>
          <div className="grid grid-cols-3 gap-3">
            <Stat
              icon={<Target className="h-4 w-4" />}
              value={examHistory.length ? `${bestScore(examHistory)}%` : '—'}
              label="Mejor puntaje"
            />
            <Stat
              icon={<Flame className="h-4 w-4" />}
              value={examHistory.length ? `${avgScore(examHistory)}%` : '—'}
              label="Promedio"
            />
            <Stat
              icon={<Timer className="h-4 w-4" />}
              value={`${examHistory.length}`}
              label="Intentos de examen"
            />
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.55 }}
          className="glass-card rounded-2xl p-5 lg:col-span-2"
        >
          <h3 className="mb-4 font-mono text-xs uppercase tracking-[0.25em] text-neon-magenta/80">
            Distribución del examen
          </h3>
          <ul className="space-y-2.5">
            {Object.entries(THEME_INFO).map(([key, info]) => (
              <li key={key} className="flex items-center justify-between gap-2 text-xs">
                <span className="text-muted-foreground">{info.label}</span>
                <span className="font-mono font-bold text-neon-cyan">
                  {isLoading ? '…' : `${themeCounts[key] ?? 0} img · ${info.examQuota} en examen`}
                </span>
              </li>
            ))}
          </ul>
        </motion.div>
      </section>
    </div>
  );
}

function Stat({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  return (
    <div className="rounded-xl border border-white/8 bg-black/30 p-3 text-center">
      <div className="mx-auto mb-1.5 flex h-8 w-8 items-center justify-center rounded-lg bg-neon-cyan/10 text-neon-cyan">
        {icon}
      </div>
      <p className="font-mono text-xl font-bold text-foreground">{value}</p>
      <p className="mt-0.5 text-[10px] text-muted-foreground">{label}</p>
    </div>
  );
}
