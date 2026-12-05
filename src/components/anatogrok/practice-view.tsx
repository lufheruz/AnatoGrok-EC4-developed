'use client';

// ── MODO PRÁCTICA ───────────────────────────────────────────────────────────
// Sin cronómetro: filtro por tema, avance manual, validación INMEDIATA al
// presionar "Validar" con retroalimentación (correcta / parcial / incorrecta).
// El progreso (respuestas validadas y posición) se guarda en localStorage.

import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, ShieldCheck, RotateCcw, Filter, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAppStore } from '@/store/app-store';
import { useQuestionBank } from '@/hooks/use-question-bank';
import { validateQuestion } from '@/lib/validator';
import { sounds, unlockAudio } from '@/lib/sounds';
import { THEME_INFO, markColorHex } from '@/lib/constants';
import { THEMES, type QuestionItem, type ValidationResult } from '@/lib/types';
import { ZoomPanImage } from './zoom-pan-image';
import { LevelBadge, MarkChip } from './feedback';
import { cn } from '@/lib/utils';

export function PracticeView() {
  const { items, isLoading, isError } = useQuestionBank();
  const practice = useAppStore((s) => s.practice);
  const setPracticeFilter = useAppStore((s) => s.setPracticeFilter);
  const setPracticeIndex = useAppStore((s) => s.setPracticeIndex);
  const resetPractice = useAppStore((s) => s.resetPractice);

  const filtered = useMemo(() => {
    if (practice.filter === 'all') return items;
    return items.filter((i) => i.theme === practice.filter);
  }, [items, practice.filter]);

  // Clamp del índice si el banco cambia
  const idx = Math.min(practice.index, Math.max(0, filtered.length - 1));
  const current: QuestionItem | undefined = filtered[idx];
  const saved = current ? practice.validated[current.id] : undefined;

  const go = (dir: 1 | -1) => {
    sounds.click();
    const next = idx + dir;
    if (next >= 0 && next < filtered.length) setPracticeIndex(next);
  };

  const validatedCount = filtered.filter((i) => practice.validated[i.id]).length;
  const themeInfo = current ? THEME_INFO[current.theme] : null;

  if (isLoading) {
    return <LoadingShell label="Sincronizando banco de preguntas…" />;
  }
  if (isError || !current) {
    return <LoadingShell label="No hay preguntas disponibles." error />;
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-3 pb-10 pt-4 sm:px-6">
      {/* Filtros por tema */}
      <section className="mb-4" aria-label="Filtro por tema">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
            <Filter className="h-3 w-3" /> Tema:
          </span>
          <FilterChip
            active={practice.filter === 'all'}
            onClick={() => { sounds.click(); setPracticeFilter('all'); }}
            label={`Todos (${items.length})`}
          />
          {THEMES.map((t) => (
            <FilterChip
              key={t}
              active={practice.filter === t}
              onClick={() => { sounds.click(); setPracticeFilter(t); }}
              label={`${THEME_INFO[t].short} (${items.filter((i) => i.theme === t).length})`}
            />
          ))}
          <button
            type="button"
            onClick={() => { sounds.click(); resetPractice(); }}
            className="ml-auto flex items-center gap-1 rounded-full border border-neon-red/30 bg-neon-red/5 px-3 py-1 font-mono text-[10px] text-neon-red/80 transition-colors hover:bg-neon-red/15"
          >
            <RotateCcw className="h-3 w-3" /> reiniciar progreso
          </button>
        </div>
      </section>

      {/* Estado de avance */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-xs text-muted-foreground">
          <span className="text-neon-cyan">PREGUNTA {idx + 1}</span>
          <span className="text-muted-foreground/50">/{filtered.length}</span>
          <span className="mx-2 text-neon-cyan/30">·</span>
          <span className={themeInfo?.accent}>{themeInfo?.label}</span>
        </p>
        <p className="font-mono text-[10px] text-muted-foreground">
          {validatedCount}/{filtered.length} validadas
          {saved && <span className="ml-2 text-neon-yellow">· ya respondida</span>}
        </p>
      </div>

      {/* Progreso (dots) */}
      <div className="mb-4 flex flex-wrap gap-1.5" role="progressbar" aria-label="Progreso del modo práctica">
        {filtered.map((q, i) => {
          const v = practice.validated[q.id];
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => { sounds.click(); setPracticeIndex(i); }}
              aria-label={`Ir a la pregunta ${i + 1}${v ? ` (validada: ${v.level})` : ''}`}
              className={cn(
                'h-2 rounded-full transition-all',
                i === idx ? 'w-6' : 'w-2 hover:w-3',
                v?.level === 'CORRECTA' && 'bg-neon-green/80',
                v?.level === 'PARCIAL' && 'bg-neon-yellow/80',
                v?.level === 'INCORRECTA' && 'bg-neon-red/70',
                !v && 'bg-white/15',
              )}
            />
          );
        })}
      </div>

      {/* Cuerpo */}
      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <AnimatePresence mode="popLayout">
          <motion.div
            key={current.id}
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 16 }}
            transition={{ duration: 0.28 }}
          >
            <ZoomPanImage
              src={current.imageUrl}
              alt={`Imagen anatómica del tema ${themeInfo?.label}, pregunta ${current.number}`}
              heightClass="h-[38vh] sm:h-[44vh] lg:h-[52vh]"
              priority
            />
            <p className="mt-2 truncate font-mono text-[9px] text-muted-foreground/50" title={current.originalName}>
              {current.originalName}
            </p>
          </motion.div>
        </AnimatePresence>

        {/* Panel de preguntas con estado propio (se reinicia por key) */}
        <QuestionPanel key={current.id} item={current} savedLevel={saved?.level} />
      </div>

      {/* Navegación manual */}
      <div className="mt-5 flex items-center justify-between gap-3">
        <Button
          variant="outline"
          size="lg"
          className="h-11 border-white/15 bg-white/5 hover:bg-white/10 font-mono text-xs"
          onClick={() => go(-1)}
          disabled={idx === 0}
        >
          <ChevronLeft className="mr-1 h-4 w-4" /> ANTERIOR
        </Button>
        <span className="font-mono text-[10px] text-muted-foreground">
          avance manual · sin cronómetro
        </span>
        <Button
          size="lg"
          className="btn-neon h-11 font-mono text-xs"
          onClick={() => go(1)}
          disabled={idx + 1 >= filtered.length}
        >
          SIGUIENTE <ChevronRight className="ml-1 h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

// ── Panel de preguntas (estado local por pregunta, remount via key) ───────

function QuestionPanel({ item, savedLevel }: { item: QuestionItem; savedLevel?: string }) {
  const savePracticeAnswer = useAppStore((s) => s.savePracticeAnswer);
  const clearPracticeAnswer = useAppStore((s) => s.clearPracticeAnswer);
  const themeInfo = THEME_INFO[item.theme];

  const [inputs, setInputs] = useState<Record<string, string>>(() => {
    const savedEntry = useAppStore.getState().practice.validated[item.id];
    return savedEntry?.answers ?? {};
  });
  const [feedback, setFeedback] = useState<ValidationResult | null>(() => {
    const savedEntry = useAppStore.getState().practice.validated[item.id];
    return savedEntry ? validateQuestion(savedEntry.answers, item.questions, item.theme) : null;
  });

  const handleValidate = () => {
    if (feedback) return;
    unlockAudio();
    const result = validateQuestion(inputs, item.questions, item.theme);
    if (result.level === 'CORRECTA') sounds.correct();
    else if (result.level === 'PARCIAL') sounds.partial();
    else sounds.incorrect();
    setFeedback(result);
    savePracticeAnswer(item.id, {
      answers: { ...inputs },
      level: result.level,
      savedAt: new Date().toISOString(),
    });
  };

  const handleReset = () => {
    sounds.click();
    clearPracticeAnswer(item.id);
    setInputs({});
    setFeedback(null);
  };

  const allEmpty = item.questions.every((q) => !(inputs[q.id] ?? '').trim());

  return (
    <div className="glass-card rounded-2xl p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-mono text-xs uppercase tracking-[0.3em] text-neon-magenta/80">
          Responde y valida
        </h2>
        {feedback && <LevelBadge level={feedback.level} />}
      </div>

      <div className="space-y-4">
        {item.questions.map((sq) => {
          const subFb = feedback?.perQuestion.find((p) => p.subId === sq.id);
          return (
            <div key={sq.id}>
              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-md border border-neon-cyan/30 bg-neon-cyan/10 font-mono text-xs font-bold text-neon-cyan">
                  {sq.id}
                </span>
                <span className="text-sm font-medium text-foreground">{sq.text}</span>
                {sq.color && <MarkChip color={sq.color} />}
              </div>
              <Input
                value={inputs[sq.id] ?? ''}
                onChange={(e) => setInputs((p) => ({ ...p, [sq.id]: e.target.value }))}
                disabled={!!feedback}
                placeholder={`Respuesta ${sq.id})…`}
                className={cn(
                  'border-neon-cyan/25 bg-black/40 font-mono text-sm focus-visible:ring-neon-cyan/50',
                  subFb && subFb.level === 'CORRECTA' && 'border-neon-green/50 text-neon-green',
                  subFb && subFb.level === 'PARCIAL' && 'border-neon-yellow/50 text-neon-yellow',
                  subFb && subFb.level === 'INCORRECTA' && 'border-neon-red/50 text-neon-red',
                )}
                autoComplete="off"
                aria-label={`Respuesta de la sub-pregunta ${sq.id}: ${sq.text}`}
              />
              {subFb && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="mt-2 overflow-hidden"
                >
                  <div className="rounded-lg border border-white/8 bg-black/30 p-2.5 text-xs">
                    <p className="leading-relaxed text-muted-foreground">
                      <span
                        className={cn(
                          'mr-1.5 font-mono font-bold',
                          subFb.level === 'CORRECTA' && 'text-neon-green',
                          subFb.level === 'PARCIAL' && 'text-neon-yellow',
                          subFb.level === 'INCORRECTA' && 'text-neon-red',
                        )}
                      >
                        {subFb.subId})
                      </span>
                      {subFb.detail ?? subFb.message}
                    </p>
                    {subFb.level !== 'CORRECTA' && (
                      <p className="mt-1 text-foreground">
                        <span className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">correcta: </span>
                        <span className="font-medium text-neon-cyan">{sq.answer}</span>
                      </p>
                    )}
                  </div>
                </motion.div>
              )}
            </div>
          );
        })}
      </div>

      {/* Acciones */}
      <div className="mt-5 flex flex-wrap gap-2">
        {!feedback ? (
          <Button
            size="lg"
            className="btn-neon h-11 flex-1 font-mono text-sm"
            onClick={handleValidate}
            disabled={allEmpty}
          >
            <ShieldCheck className="mr-2 h-4 w-4" />
            {allEmpty ? 'ESCRIBE TU RESPUESTA…' : 'VALIDAR'}
          </Button>
        ) : (
          <Button size="lg" variant="outline" className="h-11 flex-1 border-white/15 bg-white/5 hover:bg-white/10 font-mono text-xs" onClick={handleReset}>
            <RotateCcw className="mr-2 h-4 w-4" /> reintentar
          </Button>
        )}
        {savedLevel && (
          <span className="self-center font-mono text-[10px] text-muted-foreground/60">
            guardada en este dispositivo
          </span>
        )}
      </div>

      {feedback?.recommendation && (
        <div className="mt-4 rounded-lg border border-neon-magenta/25 bg-neon-magenta/5 p-3">
          <p className="text-[10px] leading-relaxed text-muted-foreground">
            <b className="text-neon-magenta">Recomendación de estudio · {themeInfo.short}: </b>
            {feedback.recommendation}
          </p>
        </div>
      )}

      {!feedback && (
        <p className="mt-3 flex items-start gap-1.5 text-[10px] leading-relaxed text-muted-foreground/70">
          <Info className="mt-0.5 h-3 w-3 shrink-0" />
          Validación sin timer: tildes y mayúsculas ignoradas, tolerancia Levenshtein ≤ 2, respuestas
          genéricas = PARCIAL, guiones y comas aceptados.
        </p>
      )}
    </div>
  );
}

function FilterChip({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'rounded-full border px-3 py-1 font-mono text-[10px] transition-all',
        active
          ? 'border-neon-cyan/60 bg-neon-cyan/15 text-neon-cyan shadow-[0_0_10px_rgba(0,240,255,0.25)]'
          : 'border-white/10 bg-white/5 text-muted-foreground hover:border-neon-cyan/30 hover:text-foreground',
      )}
    >
      {label}
    </button>
  );
}

function LoadingShell({ label, error = false }: { label: string; error?: boolean }) {
  return (
    <div className="flex min-h-[50vh] items-center justify-center p-8">
      <p className={cn('font-mono text-sm', error ? 'text-neon-red' : 'text-neon-cyan animate-pulse')}>{label}</p>
    </div>
  );
}
