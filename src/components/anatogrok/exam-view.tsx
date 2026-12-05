'use client';

// ── MODO EXAMEN ─────────────────────────────────────────────────────────────
// 1) Intro con reglas → 2) Countdown animado 5s (círculo neón cian) →
// 3) 10 preguntas aleatorias (4 Músculos + 3 Regiones + 3 Cavidad Oral):
//    imagen con zoom/pan, sub-preguntas (a, b…), timer 40s con 3 etapas de
//    color + beeps, auto-avance al agotarse el tiempo (marca incorrecta) →
// 4) Revisión final: % de acierto, respuestas, niveles y retroalimentación.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, ChevronRight, RotateCcw, Home, BookOpen, Timer as TimerIcon, CheckCircle2, AlertTriangle, XCircle, ZoomIn } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { useAppStore } from '@/store/app-store';
import { useQuestionBank, pickExamQuestions } from '@/hooks/use-question-bank';
import { validateQuestion } from '@/lib/validator';
import { sounds, unlockAudio } from '@/lib/sounds';
import { EXAM_DISTRIBUTION, EXAM_SECONDS_PER_QUESTION, THEME_INFO, markColorHex } from '@/lib/constants';
import type { QuestionItem, ValidationResult, ExamRecord } from '@/lib/types';
import { CountdownGate } from './countdown-gate';
import { ExamTimer } from './exam-timer';
import { ZoomPanImage } from './zoom-pan-image';
import { LevelBadge, MarkChip } from './feedback';
import { cn } from '@/lib/utils';

type Phase = 'intro' | 'countdown' | 'running' | 'results';

interface AnsweredQuestion {
  item: QuestionItem;
  userInputs: Record<string, string>;
  timedOut: boolean;
  result: ValidationResult;
}

export function ExamView() {
  const { items, isLoading, isError } = useQuestionBank();
  const addExamRecord = useAppStore((s) => s.addExamRecord);
  const setMode = useAppStore((s) => s.setMode);
  const examHistory = useAppStore((s) => s.examHistory);

  const [phase, setPhase] = useState<Phase>('intro');
  const [examQuestions, setExamQuestions] = useState<QuestionItem[]>([]);
  const [idx, setIdx] = useState(0);
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [answered, setAnswered] = useState<AnsweredQuestion[]>([]);
  const [results, setResults] = useState<AnsweredQuestion[]>([]);
  const [zoomIdx, setZoomIdx] = useState<number | null>(null);

  const advancingRef = useRef(false);
  const savedRef = useRef(false);

  const current = examQuestions[idx];

  const startExam = useCallback(() => {
    if (items.length === 0) return;
    const picked = pickExamQuestions(items, EXAM_DISTRIBUTION);
    // Protección: si un tema tiene menos imágenes que la cuota, se rellena aleatoriamente
    if (picked.length < 10) {
      const rest = items.filter((i) => !picked.includes(i));
      picked.push(...rest.slice(0, 10 - picked.length));
    }
    setExamQuestions(picked.slice(0, 10));
    setIdx(0);
    setInputs({});
    setAnswered([]);
    setResults([]);
    savedRef.current = false;
    unlockAudio();
    setPhase('countdown');
  }, [items]);

  const finishExam = useCallback(
    (finalAnswered: AnsweredQuestion[]) => {
      const withResults = finalAnswered.map((a) => ({
        ...a,
        result: validateQuestion(a.userInputs, a.item.questions, a.item.theme, a.timedOut),
      }));
      setResults(withResults);
      setPhase('results');
      sounds.finish();
    },
    [],
  );

  const advance = useCallback(
    (timedOut = false) => {
      if (advancingRef.current) return;
      advancingRef.current = true;
      const item = examQuestions[idx];
      if (item) {
        const entry: AnsweredQuestion = { item, userInputs: { ...inputs }, timedOut, result: null as unknown as ValidationResult };
        const nextAnswered = [...answered, entry];
        setAnswered(nextAnswered);
        if (idx + 1 >= examQuestions.length) {
          setTimeout(() => finishExam(nextAnswered), 120);
        } else {
          setTimeout(() => {
            setIdx(idx + 1);
            setInputs({});
            advancingRef.current = false;
          }, 150);
        }
      } else {
        advancingRef.current = false;
      }
    },
    [examQuestions, idx, inputs, answered, finishExam],
  );

  const handleTimeUp = useCallback(() => {
    advance(true);
  }, [advance]);

  const handleNext = useCallback(() => {
    if (phase !== 'running') return;
    sounds.click();
    advance(false);
  }, [phase, advance]);

  // Guardar historial al llegar a resultados
  useEffect(() => {
    if (phase !== 'results' || savedRef.current || results.length === 0) return;
    savedRef.current = true;
    const correct = results.filter((r) => r.result.level === 'CORRECTA').length;
    const partial = results.filter((r) => r.result.level === 'PARCIAL').length;
    const incorrect = results.length - correct - partial;
    const score = Math.round(
      (results.reduce((acc, r) => acc + r.result.score, 0) / results.length) * 100,
    );
    const record: ExamRecord = {
      date: new Date().toISOString(),
      scorePct: score,
      correct,
      partial,
      incorrect,
      total: results.length,
      timedOut: results.filter((r) => r.timedOut).length,
    };
    addExamRecord(record);
  }, [phase, results, addExamRecord]);

  // Reset advancing al montar/cambiar de fase
  useEffect(() => {
    advancingRef.current = false;
  }, [idx, phase]);

  // ── INTRO ────────────────────────────────────────────────────────────
  if (phase === 'intro') {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card rounded-2xl p-6 sm:p-8"
        >
          <div className="mb-5 flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-neon-cyan/40 bg-neon-cyan/10 text-neon-cyan box-glow-cyan">
              <TimerIcon className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-mono text-xl font-bold text-glow-cyan text-neon-cyan">MODO EXAMEN</h1>
              <p className="text-xs text-muted-foreground">Simulacro cronometrado EC4</p>
            </div>
          </div>

          <ul className="space-y-3 text-sm text-muted-foreground">
            <Rule icon={<TimerIcon className="h-4 w-4" />}>
              Cuenta regresiva inicial de <b className="text-foreground">5 segundos</b> y{' '}
              <b className="text-foreground">{EXAM_SECONDS_PER_QUESTION}s por pregunta</b> (verde → amarillo → rojo).
            </Rule>
            <Rule icon={<CheckCircle2 className="h-4 w-4" />}>
              <b className="text-foreground">10 preguntas aleatorias</b>: 4 de Músculos Faciales y
              Masticatorios, 3 de Regiones Profundas de la Cara y 3 de Cavidad Oral.
            </Rule>
            <Rule icon={<AlertTriangle className="h-4 w-4" />}>
              Si el tiempo llega a 0, <b className="text-foreground">avanza automáticamente y marca
              como incorrecta</b>. Sin regreso a preguntas anteriores.
            </Rule>
            <Rule icon={<BookOpen className="h-4 w-4" />}>
              La <b className="text-foreground">revisión y el puntaje</b> solo aparecen al final.
            </Rule>
          </ul>

          <div className="mt-6 rounded-xl border border-neon-magenta/25 bg-neon-magenta/5 p-4">
            <p className="text-xs leading-relaxed text-muted-foreground">
              <b className="text-neon-magenta">Tip de validación:</b> escribe el término anatómico
              completo. Las tildes y mayúsculas no importan, se toleran hasta 2 errores de tipeo y
              las respuestas genéricas («nervio», «músculo») puntúan como PARCIAL.
            </p>
          </div>

          <div className="mt-7 flex flex-col gap-2">
            <Button
              size="lg"
              className="btn-neon h-12 w-full font-mono text-base"
              onClick={startExam}
              disabled={isLoading || isError || items.length === 0}
            >
              <Play className="mr-2 h-5 w-5" />
              {isLoading ? 'Sincronizando banco…' : isError ? 'Banco no disponible' : 'INICIAR EXAMEN'}
            </Button>
            <p className="text-center font-mono text-[10px] text-muted-foreground">
              historial: {examHistory.length} intentos · mejor: {examHistory.length ? Math.max(...examHistory.map((h) => h.scorePct)) : 0}%
            </p>
          </div>
        </motion.div>
      </div>
    );
  }

  // ── COUNTDOWN ─────────────────────────────────────────────────────────
  if (phase === 'countdown') {
    return (
      <div className="relative">
        <CountdownGate onComplete={() => setPhase('running')} />
      </div>
    );
  }

  // ── RESULTS ──────────────────────────────────────────────────────────
  if (phase === 'results') {
    const correct = results.filter((r) => r.result.level === 'CORRECTA').length;
    const partial = results.filter((r) => r.result.level === 'PARCIAL').length;
    const incorrect = results.length - correct - partial;
    const score = Math.round((results.reduce((a, r) => a + r.result.score, 0) / results.length) * 100);
    const verdict =
      score >= 90 ? { t: 'NIVEL ÉLITE', c: 'text-neon-green' }
      : score >= 70 ? { t: 'DOMINIO SÓLIDO', c: 'text-neon-cyan' }
      : score >= 50 ? { t: 'EN PROGRESO', c: 'text-neon-yellow' }
      : { t: 'REFUERZA LOS TEMAS', c: 'text-neon-red' };

    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">
        {/* Score */}
        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="glass-card rounded-2xl p-6 text-center sm:p-8">
          <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-muted-foreground">Resultado del simulacro</p>
          <CountUp to={score} className="my-3 block font-mono text-6xl font-bold text-glow-cyan text-neon-cyan sm:text-7xl" suffix="%" />
          <p className={cn('font-mono text-sm font-bold tracking-[0.3em]', verdict.c)} style={{ textShadow: '0 0 12px currentColor' }}>
            {verdict.t}
          </p>
          <div className="mx-auto mt-6 grid max-w-lg grid-cols-3 gap-3">
            <ScoreStat icon={<CheckCircle2 className="h-4 w-4" />} value={correct} label="Correctas" className="text-neon-green" />
            <ScoreStat icon={<AlertTriangle className="h-4 w-4" />} value={partial} label="Parciales" className="text-neon-yellow" />
            <ScoreStat icon={<XCircle className="h-4 w-4" />} value={incorrect} label="Incorrectas" className="text-neon-red" />
          </div>
          <p className="mt-4 font-mono text-[10px] text-muted-foreground">
            puntaje = correctas×1 + parciales×0.5 · {results.filter((r) => r.timedOut).length} preguntas con tiempo agotado
          </p>
          <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
            <Button className="btn-neon" onClick={() => setPhase('intro')}>
              <RotateCcw className="mr-2 h-4 w-4" /> Repetir examen
            </Button>
            <Button className="btn-neon-magenta" onClick={() => { sounds.click(); setMode('study'); }}>
              <BookOpen className="mr-2 h-4 w-4" /> Ir a Zona de Estudio
            </Button>
            <Button variant="outline" className="border-white/15 bg-white/5 hover:bg-white/10" onClick={() => { sounds.click(); setMode('home'); }}>
              <Home className="mr-2 h-4 w-4" /> Inicio
            </Button>
          </div>
        </motion.div>

        {/* Revisión */}
        <h2 className="mb-4 mt-10 font-mono text-xs uppercase tracking-[0.35em] text-neon-cyan/70">
          Revisión detallada
        </h2>
        <div className="space-y-4">
          {results.map((r, i) => (
            <ReviewCard key={r.item.id} n={i + 1} answered={r} onZoom={() => setZoomIdx(i)} />
          ))}
        </div>

        {/* Dialog zoom */}
        <Dialog open={zoomIdx !== null} onOpenChange={(o) => !o && setZoomIdx(null)}>
          <DialogContent className="max-w-3xl border-neon-cyan/30 bg-[#070b14]/95 p-0 sm:rounded-2xl">
            {zoomIdx !== null && results[zoomIdx] && (
              <>
                <DialogHeader className="px-5 pt-5">
                  <DialogTitle className="font-mono text-sm text-neon-cyan">
                    Pregunta {zoomIdx + 1} · {THEME_INFO[results[zoomIdx].item.theme].label}
                  </DialogTitle>
                  <DialogDescription className="sr-only">
                    Vista ampliada de la imagen de la pregunta.
                  </DialogDescription>
                </DialogHeader>
                <div className="p-4">
                  <ZoomPanImage
                    src={results[zoomIdx].item.imageUrl}
                    alt={`Imagen de la pregunta ${zoomIdx + 1}`}
                    heightClass="h-[50vh] sm:h-[60vh]"
                    priority
                  />
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // ── RUNNING ──────────────────────────────────────────────────────────
  if (!current) {
    return <div className="p-10 text-center text-muted-foreground">Cargando preguntas…</div>;
  }

  const themeInfo = THEME_INFO[current.theme];
  const subAnswered = current.questions.filter((q) => (inputs[q.id] ?? '').trim()).length;

  return (
    <div className="mx-auto w-full max-w-6xl px-3 pb-8 pt-4 sm:px-6">
      {/* Barra superior: progreso + timer */}
      <div className="mb-4 flex items-center gap-3 sm:gap-4">
        <ExamTimer questionKey={`${current.id}-${idx}`} onTimeUp={handleTimeUp} />
        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <p className="truncate font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
              <span className="text-neon-cyan">PREGUNTA {idx + 1}</span>
              <span className="text-muted-foreground/50">/{examQuestions.length}</span>
              <span className="mx-2 text-neon-cyan/30">·</span>
              <span className={themeInfo.accent}>
                <span className="hidden sm:inline">{themeInfo.label}</span>
                <span className="sm:hidden">{themeInfo.short}</span>
              </span>
            </p>
            <p className="shrink-0 font-mono text-[10px] text-muted-foreground">
              {subAnswered}/{current.questions.length} resp.
            </p>
          </div>
          <div className="relative h-2.5 overflow-hidden rounded-full border border-neon-cyan/20 bg-black/40">
            <motion.div
              className="absolute inset-y-0 left-0 rounded-full"
              style={{
                background: 'linear-gradient(90deg, #00f0ff, #ff2bd6)',
                boxShadow: '0 0 12px rgba(0,240,255,0.5)',
              }}
              animate={{ width: `${((idx + 1) / examQuestions.length) * 100}%` }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
            />
          </div>
        </div>
      </div>

      {/* Cuerpo: imagen + preguntas */}
      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <AnimatePresence mode="popLayout">
          <motion.div
            key={current.id}
            initial={{ opacity: 0, x: -18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 18 }}
            transition={{ duration: 0.3 }}
          >
            <ZoomPanImage
              src={current.imageUrl}
              alt={`Imagen anatómica de la pregunta ${idx + 1} del tema ${themeInfo.label}`}
              heightClass="h-[38vh] sm:h-[44vh] lg:h-[52vh]"
              priority
            />
            <p className="mt-2 truncate font-mono text-[9px] text-muted-foreground/50" title={current.originalName}>
              {current.originalName}
            </p>
          </motion.div>
        </AnimatePresence>

        <motion.div
          key={`${current.id}-q`}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.05 }}
          className="glass-card rounded-2xl p-4 sm:p-5"
        >
          <h2 className="mb-4 font-mono text-xs uppercase tracking-[0.3em] text-neon-magenta/80">
            Responde las preguntas
          </h2>
          <div className="space-y-4">
            {current.questions.map((sq) => (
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
                  placeholder={`Respuesta ${sq.id})…`}
                  className="border-neon-cyan/25 bg-black/40 font-mono text-sm focus-visible:ring-neon-cyan/50"
                  autoComplete="off"
                  aria-label={`Respuesta de la sub-pregunta ${sq.id}: ${sq.text}`}
                />
              </div>
            ))}
          </div>
          <p className="mt-4 text-[10px] leading-relaxed text-muted-foreground/70">
            Se aceptan diferencias de tildes/mayúsculas y hasta 2 errores tipográficos. Los guiones y
            comas son válidos dentro de tu respuesta.
          </p>
        </motion.div>
      </div>

      {/* Acción (sticky: acompaña el scroll sin tapar el footer) */}
      <div className="sticky bottom-0 z-30 -mx-3 mt-4 border-t border-neon-cyan/15 bg-[#05070d]/92 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:-mx-6 lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0 lg:pb-[0.75rem] lg:backdrop-blur-none">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 lg:pb-0">
          <p className="hidden font-mono text-[10px] text-muted-foreground sm:block">
            aviso: la revisión aparece solo al final
          </p>
          <Button size="lg" className="btn-neon h-12 flex-1 font-mono text-sm sm:flex-none sm:px-10" onClick={handleNext}>
            {idx + 1 >= examQuestions.length ? 'FINALIZAR Y VER RESULTADOS' : 'SIGUIENTE'}
            <ChevronRight className="ml-1.5 h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

// ── Sub-componentes ──────────────────────────────────────────────────────

function Rule({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 shrink-0 text-neon-cyan/80">{icon}</span>
      <span className="leading-relaxed">{children}</span>
    </li>
  );
}

function ScoreStat({ icon, value, label, className }: { icon: React.ReactNode; value: number; label: string; className: string }) {
  return (
    <div className="rounded-xl border border-white/8 bg-black/30 p-3">
      <div className={cn('mx-auto mb-1 flex h-7 w-7 items-center justify-center rounded-lg bg-black/40', className)}>{icon}</div>
      <p className={cn('font-mono text-2xl font-bold', className)}>{value}</p>
      <p className="text-[10px] text-muted-foreground">{label}</p>
    </div>
  );
}

function CountUp({ to, className, suffix = '' }: { to: number; className?: string; suffix?: string }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const dur = 1100;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setV(Math.round(to * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return (
    <span className={className} aria-live="polite">
      {v}
      {suffix}
    </span>
  );
}

function ReviewCard({ n, answered, onZoom }: { n: number; answered: AnsweredQuestion; onZoom: () => void }) {
  const { item, result } = answered;
  const themeInfo = THEME_INFO[item.theme];
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(n * 0.05, 0.4) }}
      className={cn(
        'glass-card overflow-hidden rounded-2xl',
        result.level === 'CORRECTA' && 'border-neon-green/30',
        result.level === 'PARCIAL' && 'border-neon-yellow/30',
        result.level === 'INCORRECTA' && 'border-neon-red/30',
      )}
    >
      <div className="flex flex-col gap-4 p-4 sm:flex-row sm:p-5">
        {/* Miniatura */}
        <button
          type="button"
          onClick={onZoom}
          className="group relative h-36 w-full shrink-0 overflow-hidden rounded-xl border border-neon-cyan/20 sm:h-32 sm:w-48"
          aria-label={`Ampliar imagen de la pregunta ${n}`}
        >
          <img
            src={item.imageUrl}
            alt={`Miniatura de la pregunta ${n}`}
            loading="lazy"
            className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
          />
          <span className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
            <ZoomIn className="h-6 w-6 text-neon-cyan" />
          </span>
        </button>

        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-muted-foreground">#{n}</span>
            <LevelBadge level={result.level} />
            <span className={cn('text-xs', themeInfo.accent)}>{themeInfo.label}</span>
            {answered.timedOut && (
              <span className="rounded-full border border-neon-red/40 bg-neon-red/10 px-2 py-0.5 font-mono text-[9px] text-neon-red">
                TIEMPO AGOTADO
              </span>
            )}
          </div>

          {result.perQuestion.map((pq) => (
            <div key={pq.subId} className="rounded-lg border border-white/8 bg-black/25 p-3">
              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10px] font-bold text-neon-cyan">{pq.subId})</span>
                <span className="text-xs text-foreground">{pq.question}</span>
                {pq.color && (
                  <span className="inline-flex items-center gap-1 font-mono text-[9px]" style={{ color: markColorHex(pq.color) }}>
                    <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: markColorHex(pq.color) }} />
                    {pq.color}
                  </span>
                )}
              </div>
              <div className="grid gap-1 text-xs sm:grid-cols-2">
                <p>
                  <span className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">tu respuesta: </span>
                  <span className={pq.userAnswer ? 'text-foreground' : 'italic text-muted-foreground/50'}>
                    {pq.userAnswer || '— sin respuesta —'}
                  </span>
                </p>
                <p>
                  <span className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">correcta: </span>
                  <span className="font-medium text-neon-cyan">{pq.correctAnswer}</span>
                </p>
              </div>
              <p className="mt-1.5 text-[10px] leading-relaxed text-muted-foreground">
                <LevelBadge level={pq.level} />{' '}
                <span className="ml-1">{pq.detail ?? pq.message}</span>
              </p>
            </div>
          ))}

          {result.level !== 'CORRECTA' && result.recommendation && (
            <div className="rounded-lg border border-neon-magenta/25 bg-neon-magenta/5 p-3">
              <p className="text-[10px] leading-relaxed text-muted-foreground">
                <b className="text-neon-magenta">Recomendación de estudio · {themeInfo.short}: </b>
                {result.recommendation}
              </p>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
