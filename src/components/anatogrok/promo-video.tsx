'use client';

// ── AnatoGrok · Presentación cinematográfica (1:12) ─────────────────────────
// Overlay de pantalla completa con 11 escenas sincronizadas por un reloj rAF
// de 72 segundos, música tecnológica sintetizada (promo-music) y transiciones
// fluidas. Al terminar (o al pulsar SALTAR / Escape) el overlay se desmonta
// y toda la plataforma vuelve a su forma normal.
//
// Guion:
//  0:00–0:04  Logo tecnológico + "Tu aliado en el estudio de Anatomía"
//  0:04–0:10  Pantalla principal: 50 Muestras · 3 Modos · 87 Preguntas + Iniciar Examen
//  0:10–0:16  Los 3 modos + "Practica, evalúa y aprende a tu ritmo"
//  0:16–0:25  Galería del repositorio con etiquetas neón por tema
//  0:25–0:32  Pregunta en acción + "Observa la imagen, analiza y responde"
//  0:32–0:40  Teoría Esencial: músculos masticatorios en tarjetas neón
//  0:40–0:47  Resultados: círculo 30% → 50% → 100% + Nuevo Examen
//  0:47–0:54  Solución y análisis de la respuesta
//  0:54–1:02  Ruta de aprendizaje con cascada de imágenes subiendo
//  1:02–1:08  CTA: beneficios + INGRESA AHORA con cursor animado
//  1:08–1:12  Cierre: logo con pulso + ESTUDIA • PRACTICA • APRUEBA + ECG

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Timer,
  Dumbbell,
  BookOpen,
  Play,
  X,
  Volume2,
  VolumeX,
  Brain,
  Layers,
  Zap,
  CheckCircle2,
  MousePointerClick,
  Dna,
  ImageIcon,
  ListChecks,
  ChevronRight,
  RotateCcw,
  Activity,
} from 'lucide-react';
import manifest from '@/data/manifest.json';
import { parseFileName } from '@/lib/parser';
import { promoMusic } from '@/lib/promo-music';
import { cn } from '@/lib/utils';

// ── Datos (manifest local · determinista) ───────────────────────────────────

interface ManifestEntry {
  id: string;
  driveId: string;
  originalName: string;
  localPath: string | null;
}

const ENTRIES = manifest as ManifestEntry[];
const MUS = ENTRIES.filter((e) => e.originalName.startsWith('MUSCULOS'));
const REG = ENTRIES.filter((e) => e.originalName.startsWith('REGIONES'));
const CAV = ENTRIES.filter((e) => e.originalName.startsWith('CAVIDAD'));

const imgUrl = (e: ManifestEntry) => `/api/image?id=${e.driveId}`;

type ThemeKey = 'mus' | 'reg' | 'cav';
const themeOf = (name: string): ThemeKey =>
  name.startsWith('MUSCULOS') ? 'mus' : name.startsWith('REGIONES') ? 'reg' : 'cav';

const THEME_HEX: Record<ThemeKey, string> = {
  mus: '#00f0ff',
  reg: '#ff2bd6',
  cav: '#34e89e',
};

const THEME_BORDER: Record<ThemeKey, string> = {
  mus: 'border-neon-cyan/45',
  reg: 'border-neon-magenta/45',
  cav: 'border-neon-green/45',
};

const THEME_CHIP: Record<ThemeKey, string> = {
  mus: 'Masticación y Mímica',
  reg: 'Regiones Profundas',
  cav: 'Cavidad Oral',
};

/** Escena de pregunta: M. temporal (P03) · Escena de solución: geniogloso (P01). */
const QUESTION_IMG = MUS[2];
const SOLUTION_IMG = CAV[0];
const qParsed = parseFileName(QUESTION_IMG.originalName);
const qSub = qParsed?.subQuestions.find((s) => s.answer) ?? null;
const TYPED_ANSWER = qSub?.answer ?? 'Músculo temporal';

const GALLERY_IMGS: ManifestEntry[] = [
  MUS[2],
  REG[0],
  CAV[0],
  MUS[3],
  REG[1],
  CAV[1],
  MUS[4],
  REG[2],
  CAV[2],
];

const PATH_COLS: { theme: ThemeKey; items: ManifestEntry[] }[] = [
  { theme: 'mus', items: [MUS[6], MUS[10], MUS[14], MUS[18]] },
  { theme: 'reg', items: [REG[3], REG[6], REG[9], REG[12]] },
  { theme: 'cav', items: [CAV[4], CAV[7], CAV[10], CAV[13]] },
];

/** Precarga las imágenes usadas por la presentación (caché local del navegador). */
export function preloadPromoImages() {
  if (typeof window === 'undefined') return;
  const all = [...GALLERY_IMGS, ...PATH_COLS.flatMap((c) => c.items)];
  for (const e of all) {
    const img = new window.Image();
    img.src = imgUrl(e);
  }
}

// ── Guion / línea de tiempo ─────────────────────────────────────────────────

const TOTAL = 72; // 1:12

const SCENES: { id: string; label: string; start: number; end: number }[] = [
  { id: 'intro', label: 'INICIO', start: 0, end: 4 },
  { id: 'home', label: 'PLATAFORMA', start: 4, end: 10 },
  { id: 'modes', label: 'MODOS', start: 10, end: 16 },
  { id: 'gallery', label: 'REPOSITORIO', start: 16, end: 25 },
  { id: 'question', label: 'PREGUNTA', start: 25, end: 32 },
  { id: 'theory', label: 'TEORÍA', start: 32, end: 40 },
  { id: 'results', label: 'RESULTADOS', start: 40, end: 47 },
  { id: 'solution', label: 'SOLUCIÓN', start: 47, end: 54 },
  { id: 'path', label: 'RUTA', start: 54, end: 62 },
  { id: 'cta', label: 'ACCIÓN', start: 62, end: 68 },
  { id: 'outro', label: 'CIERRE', start: 68, end: 72 },
];

const fmtTime = (s: number) => `0:${String(Math.min(72, Math.max(0, Math.floor(s)))).padStart(2, '0')}`;

// ── Utilidades de animación ─────────────────────────────────────────────────

/** Contador animado con easing cúbico. */
function CountUp({
  to,
  duration = 1.1,
  delay = 0,
  className,
}: {
  to: number;
  duration?: number;
  delay?: number;
  className?: string;
}) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now() + delay * 1000;
    const loop = (now: number) => {
      const raw = (now - t0) / (duration * 1000);
      const p = Math.min(1, Math.max(0, raw));
      setVal(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [to, duration, delay]);
  return <span className={className}>{val}</span>;
}

/** Contador por tramos (30% → 50% → 100% con pausas). */
const RESULT_SEGMENTS: [number, number, number][] = [
  [0, 30, 1.6],
  [30, 30, 0.5],
  [30, 50, 1.1],
  [50, 50, 0.55],
  [50, 100, 1.7],
];

function SteppedCount({ className }: { className?: string }) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    let raf = 0;
    const total = RESULT_SEGMENTS.reduce((a, s) => a + s[2], 0);
    const t0 = performance.now() + 300;
    const loop = (now: number) => {
      const t = (now - t0) / 1000;
      if (t <= 0) {
        raf = requestAnimationFrame(loop);
        return;
      }
      if (t >= total) {
        setVal(RESULT_SEGMENTS[RESULT_SEGMENTS.length - 1][1]);
        return;
      }
      let acc = 0;
      let v = RESULT_SEGMENTS[0][0];
      for (const [from, to, dur] of RESULT_SEGMENTS) {
        if (t < acc + dur) {
          v = from + ((to - from) * (t - acc)) / dur;
          break;
        }
        v = to;
        acc += dur;
      }
      setVal(Math.round(v));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <span className={className}>{val}</span>;
}

/** Máquina de escribir para simular la respuesta del usuario. */
function useTypewriter(text: string, cps: number, startDelay: number) {
  const [out, setOut] = useState('');
  useEffect(() => {
    let i = 0;
    let iv: ReturnType<typeof setInterval> | undefined;
    const to = window.setTimeout(() => {
      iv = window.setInterval(() => {
        i += 1;
        setOut(text.slice(0, i));
        if (i >= text.length && iv) window.clearInterval(iv);
      }, 1000 / cps);
    }, startDelay * 1000);
    return () => {
      window.clearTimeout(to);
      if (iv) window.clearInterval(iv);
    };
  }, [text, cps, startDelay]);
  return out;
}

/** Imagen con fallback neón si falla la carga. */
function PromoImg({
  entry,
  alt,
  className,
  theme,
}: {
  entry: ManifestEntry;
  alt: string;
  className?: string;
  theme: ThemeKey;
}) {
  const [err, setErr] = useState(false);
  const hex = THEME_HEX[theme];
  return (
    <div
      className={cn('relative overflow-hidden bg-black/50', className)}
      style={err ? { background: `linear-gradient(140deg, ${hex}26, #0a0f1a)` } : undefined}
    >
      {err ? (
        <div className="flex h-full w-full items-center justify-center" aria-hidden>
          <ImageIcon className="h-5 w-5" style={{ color: hex }} />
        </div>
      ) : (
        <img
          src={imgUrl(entry)}
          alt={alt}
          draggable={false}
          onError={() => setErr(true)}
          className="h-full w-full object-cover"
        />
      )}
    </div>
  );
}

/** Subtítulo de escena (frase del guion) anclado abajo. */
function SceneCaption({ text, delay = 0.45 }: { text: string; delay?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.55 }}
      className="absolute inset-x-0 bottom-14 z-20 flex justify-center px-6"
    >
      <p className="glass-card rounded-full px-4 py-2 text-center font-mono text-[10px] tracking-wide text-foreground/90 sm:px-6 sm:py-2.5 sm:text-xs">
        {text}
      </p>
    </motion.div>
  );
}

const RAIN_COLS = [
  'A7F2\n0C41\nFF2B\n9E0D\n4B8A\nC311\nD90F',
  'F2A7\n41C0\n2BFF\n0D9E\n8A4B\n11C3\n0FD9',
  '0F1C\n2A40\nB3F9\n77E2\n5D08\nC9A1\n3E77',
  'E2D0\n91AF\n33C8\nF0B2\n6557\n0819\nD4E6',
  '77B2\n0EA4\nC619\nF830\nA5D2\n4B07\n92CC',
  'B4E1\n2F68\nD093\n7C25\nE6FA\n1508\n83BD',
  '5C3A\nA8F1\n29D7\n70B4\nE1C9\n0F62\nF4A0',
  '1D9E\n84F3\nC207\n6BD1\nA058\nF9C3\n2E7B',
];

// ── Escena 1 · Logo tecnológico (0:00–0:04) ────────────────────────────────

function SceneIntro() {
  const letters = 'ANATOGROK'.split('');
  return (
    <div className="relative flex h-full flex-col items-center justify-center overflow-hidden">
      {/* Lluvia de datos */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-40" aria-hidden>
        {RAIN_COLS.map((col, i) => (
          <div
            key={i}
            className="absolute top-0 whitespace-pre font-mono text-[9px] leading-[1.15] tracking-widest"
            style={{ left: `${5 + i * 12}%`, color: i % 3 === 0 ? 'rgba(255,43,214,0.35)' : 'rgba(0,240,255,0.4)' }}
          >
            <motion.div
              initial={{ y: '-110%' }}
              animate={{ y: '110vh' }}
              transition={{ duration: 3.1 + i * 0.32, ease: 'linear', delay: i * 0.18 }}
            >
              {col}
            </motion.div>
          </div>
        ))}
      </div>

      {/* Anillos expansivos */}
      {[0.25, 1.05, 1.85].map((d, i) => (
        <motion.div
          key={i}
          className="absolute rounded-full border border-neon-cyan/40"
          style={{ width: 190, height: 190 }}
          initial={{ scale: 0.35, opacity: 0.9 }}
          animate={{ scale: 2.7, opacity: 0 }}
          transition={{ delay: d, duration: 1.7, ease: 'easeOut' }}
          aria-hidden
        />
      ))}

      {/* Anillo giratorio */}
      <motion.svg
        viewBox="0 0 240 240"
        className="pointer-events-none absolute h-64 w-64 opacity-60 sm:h-80 sm:w-80"
        animate={{ rotate: 360 }}
        transition={{ duration: 3.6, ease: 'linear', repeat: Infinity }}
        aria-hidden
      >
        <circle
          cx="120"
          cy="120"
          r="112"
          fill="none"
          stroke="rgba(0,240,255,0.5)"
          strokeWidth="1"
          strokeDasharray="14 10"
        />
        <circle cx="120" cy="120" r="98" fill="none" stroke="rgba(255,43,214,0.35)" strokeWidth="1" strokeDasharray="2 14" />
      </motion.svg>

      {/* Logo letra a letra con glitch */}
      <div className="relative flex items-center font-mono text-[2.6rem] font-bold leading-none tracking-[0.06em] sm:text-7xl">
        {letters.map((ch, i) => (
          <motion.span
            key={i}
            initial={{ opacity: 0, y: 26, filter: 'blur(10px)' }}
            animate={{
              opacity: 1,
              y: 0,
              filter: 'blur(0px)',
              x: [0, 0, i % 2 === 0 ? -3 : 3, 0],
            }}
            transition={{
              delay: 0.15 + i * 0.085,
              duration: 0.42,
              x: { delay: 1.05, duration: 0.55, times: [0, 0.25, 0.5, 1] },
            }}
            className={i < 5 ? 'text-neon-cyan text-glow-cyan' : 'text-neon-magenta text-glow-magenta'}
          >
            {ch}
          </motion.span>
        ))}
      </div>

      {/* Subtítulo */}
      <motion.p
        initial={{ opacity: 0, letterSpacing: '0.8em' }}
        animate={{ opacity: 1, letterSpacing: '0.32em' }}
        transition={{ delay: 1.9, duration: 1 }}
        className="mt-7 px-4 text-center font-mono text-[10px] uppercase text-muted-foreground sm:text-sm"
      >
        Tu aliado en el estudio de Anatomía
      </motion.p>

      <div className="scanline" aria-hidden />
    </div>
  );
}

// ── Escena 2 · Pantalla principal (0:04–0:10) ──────────────────────────────

function StatTile({
  to,
  label,
  delay,
  accent,
}: {
  to: number;
  label: string;
  delay: number;
  accent: 'cyan' | 'magenta' | 'green';
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay, duration: 0.45, ease: 'easeOut' }}
      className={cn(
        'rounded-xl border bg-black/40 p-3 text-center sm:p-4',
        accent === 'cyan' && 'border-neon-cyan/40',
        accent === 'magenta' && 'border-neon-magenta/40',
        accent === 'green' && 'border-neon-green/40',
      )}
    >
      <CountUp
        to={to}
        delay={delay + 0.2}
        duration={1.1}
        className={cn(
          'font-mono text-2xl font-bold sm:text-4xl',
          accent === 'cyan' && 'text-neon-cyan text-glow-cyan',
          accent === 'magenta' && 'text-neon-magenta text-glow-magenta',
          accent === 'green' && 'text-neon-green text-glow-green',
        )}
      />
      <p className="mt-1 text-[9px] uppercase tracking-[0.25em] text-muted-foreground sm:text-[11px]">
        {label}
      </p>
    </motion.div>
  );
}

function SceneHome() {
  return (
    <div className="flex h-full items-center justify-center overflow-hidden px-4 pb-20 pt-[72px]">
      <motion.div
        initial={{ opacity: 0, y: 70, scale: 0.93 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 80, damping: 15 }}
        className="w-full max-w-xl"
      >
        {/* Marco tipo navegador */}
        <div className="glass-card overflow-hidden rounded-2xl">
          <div className="flex items-center gap-2 border-b border-neon-cyan/15 bg-black/40 px-4 py-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-neon-red/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-neon-yellow/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-neon-green/70" />
            <span className="ml-2 flex-1 truncate rounded-md bg-white/5 px-3 py-1 font-mono text-[10px] text-muted-foreground">
              anatogrok.app
            </span>
          </div>

          <div className="p-5 text-center sm:p-8">
            <p className="font-mono text-[9px] uppercase tracking-[0.4em] text-neon-magenta/70 sm:text-[10px]">
              Simulacro EC4 · Anatomía General
            </p>
            <h2 className="mt-2 font-mono text-2xl font-bold sm:text-4xl">
              <span className="text-neon-cyan text-glow-cyan">ANATO</span>
              <span className="text-neon-magenta text-glow-magenta">GROK</span>
            </h2>

            <div className="mt-6 grid grid-cols-3 gap-2.5 sm:mt-8 sm:gap-4">
              <StatTile to={50} label="Muestras" delay={1.0} accent="cyan" />
              <StatTile to={3} label="Modos" delay={1.5} accent="magenta" />
              <StatTile to={87} label="Preguntas" delay={2.0} accent="green" />
            </div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 3.1, duration: 0.5 }}
              className="btn-neon pulse-glow mx-auto mt-6 flex w-fit items-center gap-2.5 rounded-xl px-6 py-3 font-mono text-xs font-bold uppercase tracking-[0.25em] sm:mt-8 sm:px-9 sm:py-3.5 sm:text-sm"
            >
              <Play className="h-4 w-4 sm:h-5 sm:w-5" /> Iniciar Examen
            </motion.div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

// ── Escena 3 · Los 3 modos (0:10–0:16) ─────────────────────────────────────

const MODES_PROMO = [
  {
    title: 'Modo Examen EC4',
    desc: '10 preguntas · 40s c/u · countdown de 5s',
    tag: 'SIMULACRO REAL',
    icon: Timer,
    cls: 'border-neon-cyan/45',
    iconCls: 'border-neon-cyan/40 bg-neon-cyan/10 text-neon-cyan box-glow-cyan',
  },
  {
    title: 'Modo Práctica Libre',
    desc: 'Sin cronómetro · validación inmediata',
    tag: 'TU RITMO',
    icon: Dumbbell,
    cls: 'border-neon-magenta/45',
    iconCls: 'border-neon-magenta/40 bg-neon-magenta/10 text-neon-magenta box-glow-magenta',
  },
  {
    title: 'Zona de Estudio',
    desc: 'Teoría · solucionario · protips',
    tag: 'DOMINA EL BANCO',
    icon: BookOpen,
    cls: 'border-neon-green/45',
    iconCls: 'border-neon-green/40 bg-neon-green/10 text-neon-green',
  },
];

function SceneModes() {
  return (
    <div className="flex h-full flex-col items-center justify-center overflow-hidden px-4 pb-24 pt-[72px]">
      <div className="grid w-full max-w-3xl grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        {MODES_PROMO.map((m, i) => {
          const Icon = m.icon;
          return (
            <motion.div
              key={m.title}
              initial={{ opacity: 0, y: 42, rotateX: -14 }}
              animate={{ opacity: 1, y: 0, rotateX: 0 }}
              transition={{ delay: 0.3 + i * 0.38, duration: 0.55, ease: 'easeOut' }}
            >
              <motion.div
                animate={{ y: [0, -7, 0] }}
                transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut', delay: i * 0.5 }}
                className={cn('glass-card glass-card-hover rounded-2xl border p-3.5 sm:p-5', m.cls)}
              >
                <div className={cn('mb-3 flex h-9 w-9 items-center justify-center rounded-xl border sm:mb-4 sm:h-11 sm:w-11', m.iconCls)}>
                  <Icon className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
                </div>
                <h3 className="font-mono text-sm font-bold text-foreground sm:text-base">{m.title}</h3>
                <p className="mt-1.5 line-clamp-2 text-[10px] leading-relaxed text-muted-foreground sm:line-clamp-none sm:text-xs">{m.desc}</p>
                <span className="mt-3 inline-block rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[9px] tracking-widest text-muted-foreground">
                  {m.tag}
                </span>
              </motion.div>
            </motion.div>
          );
        })}
      </div>
      <SceneCaption text="Practica, evalúa y aprende a tu ritmo" delay={2.3} />
    </div>
  );
}

// ── Escena 4 · Galería del repositorio (0:16–0:25) ─────────────────────────

const GALLERY_LABELS = [
  { text: 'Músculos de la Cara: Masticación y Mímica', cls: 'border-neon-cyan/60 text-neon-cyan bg-neon-cyan/10' },
  { text: 'Regiones Profundas: Fosas Infratemporal y Pterigopalatina', cls: 'border-neon-magenta/60 text-neon-magenta bg-neon-magenta/10' },
  { text: 'Cavidad Oral', cls: 'border-neon-green/60 text-neon-green bg-neon-green/10' },
  { text: 'Cavidad Nasal y Senos Paranasales', cls: 'border-neon-yellow/60 text-neon-yellow bg-neon-yellow/10' },
];

function SceneGallery() {
  const [active, setActive] = useState(0);
  useEffect(() => {
    const iv = window.setInterval(() => setActive((a) => (a + 1) % GALLERY_LABELS.length), 1750);
    return () => window.clearInterval(iv);
  }, []);

  return (
    <div className="flex h-full flex-col items-center overflow-hidden px-4 pb-24 pt-[72px]">
      {/* Etiquetas de los temas */}
      <div className="mb-3 flex max-w-2xl flex-wrap items-center justify-center gap-1.5 sm:gap-2">
        {GALLERY_LABELS.map((l, i) => (
          <motion.span
            key={l.text}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{
              opacity: 1,
              scale: active === i ? 1.06 : 1,
              y: active === i ? -2 : 0,
            }}
            transition={{ delay: 0.15 + i * 0.12, duration: 0.35 }}
            className={cn(
              'rounded-full border px-2 py-0.5 font-mono text-[8px] tracking-wide transition-shadow sm:px-2.5 sm:py-1 sm:text-[10px]',
              l.cls,
              active === i && 'box-glow-cyan',
            )}
          >
            {l.text}
          </motion.span>
        ))}
      </div>

      {/* Mosaico 3×3 (filas flexibles: nunca invade el chrome superior) */}
      <div className="grid w-full max-w-2xl flex-1 min-h-0 grid-cols-3 grid-rows-3 gap-2 sm:gap-3">
        {GALLERY_IMGS.map((e, i) => {
          const th = themeOf(e.originalName);
          return (
            <motion.div
              key={e.id}
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.35 + i * 0.14, duration: 0.45, ease: 'easeOut' }}
              className="min-h-0"
            >
              <motion.div
                animate={{ y: [0, -5, 0] }}
                transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut', delay: i * 0.35 }}
                className={cn('relative h-full rounded-xl border-2 p-1', THEME_BORDER[th])}
                style={{ boxShadow: `0 0 14px ${THEME_HEX[th]}33` }}
              >
                <PromoImg entry={e} alt={THEME_CHIP[th]} theme={th} className="h-full w-full rounded-lg" />
                <span
                  className="absolute bottom-1.5 left-1.5 flex items-center gap-1 rounded-full bg-black/70 px-1.5 py-0.5 font-mono text-[7px] uppercase tracking-wider backdrop-blur-sm sm:text-[9px]"
                  style={{ color: THEME_HEX[th] }}
                >
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: THEME_HEX[th] }} />
                  {THEME_CHIP[th]}
                </span>
              </motion.div>
            </motion.div>
          );
        })}
      </div>

      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.2 }}
        className="mt-3 shrink-0 font-mono text-[9px] uppercase tracking-[0.35em] text-muted-foreground/70 sm:text-[11px]"
      >
        Repositorio · 50 muestras anatómicas
      </motion.p>
    </div>
  );
}

// ── Escena 5 · Pregunta en acción (0:25–0:32) ──────────────────────────────

function SceneQuestion() {
  const typed = useTypewriter(TYPED_ANSWER, 13, 1.9);
  const done = typed.length >= TYPED_ANSWER.length;

  return (
    <div className="flex h-full flex-col items-center justify-center overflow-hidden px-4 pb-24 pt-[72px]">
      <motion.div
        initial={{ opacity: 0, y: 36 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="glass-card w-full max-w-2xl overflow-hidden rounded-2xl"
      >
        {/* Barra superior del examen */}
        <div className="flex items-center justify-between gap-3 border-b border-neon-cyan/15 bg-black/40 px-4 py-2.5">
          <span className="font-mono text-[10px] tracking-[0.25em] text-neon-cyan/90">PREGUNTA 03/10</span>
          <span className="flex items-center gap-1.5 font-mono text-[10px] text-neon-yellow/90">
            <Timer className="h-3.5 w-3.5" /> 40s
          </span>
        </div>
        <div className="h-1 w-full bg-white/10">
          <motion.div
            className="h-full bg-gradient-to-r from-neon-green to-neon-yellow"
            initial={{ width: '100%' }}
            animate={{ width: '42%' }}
            transition={{ duration: 6.6, ease: 'linear' }}
          />
        </div>

        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:gap-5 sm:p-5">
          {/* Imagen de la pregunta */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.35, duration: 0.45 }}
            className="relative w-full shrink-0 sm:w-[55%]"
          >
            <div className="rounded-xl border border-neon-red/40" style={{ boxShadow: '0 0 16px rgba(255,59,92,0.25)' }}>
              <PromoImg entry={QUESTION_IMG} alt="Muestra anatómica del músculo temporal" theme="mus" className="h-32 w-full rounded-xl sm:h-40" />
            </div>
            <motion.span
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.9 }}
              className="mark-chip absolute -top-2.5 left-3 text-neon-red sm:left-4"
            >
              <span className="h-2 w-2 animate-pulse rounded-full bg-neon-red" />
              {qSub ? `${qSub.id}) ${qSub.text} · ${qSub.color}` : 'a) Nombre · Rojo'}
            </motion.span>
          </motion.div>

          {/* Campo de respuesta */}
          <div className="flex w-full flex-col justify-center gap-3">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.7 }}
              className="flex h-11 items-center gap-2 rounded-xl border border-neon-cyan/35 bg-black/50 px-4"
            >
              {typed === '' ? (
                <span className="truncate font-mono text-xs text-muted-foreground/70">
                  Escribe la estructura anatómica...
                </span>
              ) : (
                <span className="truncate font-mono text-sm text-foreground">{typed}</span>
              )}
              <span className="caret-blink h-4 w-[2px] shrink-0 bg-neon-cyan" aria-hidden />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: done ? 1 : 0, scale: done ? 1 : 0.85 }}
              transition={{ duration: 0.3 }}
              className="flex items-center gap-2"
            >
              <span className="mark-chip text-neon-green">
                <CheckCircle2 className="h-3 w-3" /> CORRECTA
              </span>
              <span className="font-mono text-[9px] text-muted-foreground/70">validación inteligente · Levenshtein ≤ 2</span>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 3.4 }}
              className="btn-neon pulse-glow flex w-fit items-center gap-2 rounded-xl px-5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.2em]"
            >
              Siguiente <ChevronRight className="h-4 w-4" />
            </motion.div>
          </div>
        </div>
      </motion.div>

      <SceneCaption text="Observa la imagen, analiza y responde" />
    </div>
  );
}

// ── Escena 6 · Teoría Esencial (0:32–0:40) ─────────────────────────────────

const MASTICATORY = [
  {
    name: 'Temporal',
    action: 'Eleva y retruye la mandíbula',
    nerve: 'N. temporal profundo',
    paths: ['M40 62 L18 16', 'M40 62 L32 12', 'M40 62 L48 12', 'M40 62 L62 16', 'M18 16 Q40 0 62 16'],
  },
  {
    name: 'Masetero',
    action: 'Elevador potente de la mandíbula',
    nerve: 'N. maseterino',
    paths: ['M22 24 H58 V56 H22 Z', 'M31 24 V56', 'M40 24 V56', 'M49 24 V56'],
  },
  {
    name: 'Pterigoideo Medial',
    action: 'Eleva y protruye la mandíbula',
    nerve: 'N. pterigoideos',
    paths: ['M26 20 L54 60', 'M54 20 L26 60', 'M40 40 L40 40'],
  },
  {
    name: 'Pterigoideo Lateral',
    action: 'Apertura y protrusión mandibular',
    nerve: 'N. pterigoideos',
    paths: ['M22 58 L58 20', 'M22 58 L58 38', 'M22 58 L40 58'],
  },
];

function SceneTheory() {
  return (
    <div className="flex h-full flex-col items-center justify-center overflow-hidden px-4 pb-24 pt-[72px]">
      <motion.div
        initial={{ opacity: 0, y: -14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15, duration: 0.45 }}
        className="text-center"
      >
        <p className="flex items-center justify-center gap-2 font-mono text-[9px] uppercase tracking-[0.4em] text-neon-magenta/80 sm:text-[11px]">
          <Layers className="h-3.5 w-3.5" /> Teoría Esencial
        </p>
        <h3 className="mt-1.5 font-mono text-lg font-bold text-foreground sm:text-2xl">
          Músculos <span className="text-neon-cyan text-glow-cyan">Masticatorios</span>
        </h3>
      </motion.div>

      <div className="mt-3 grid w-full max-w-3xl grid-cols-2 gap-2.5 sm:mt-5 sm:gap-3 lg:grid-cols-4">
        {MASTICATORY.map((m, i) => (
          <motion.div
            key={m.name}
            initial={{ opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 + i * 0.28, duration: 0.5 }}
            className="glass-card rounded-xl border border-neon-cyan/30 p-2.5 text-center sm:p-3"
          >
            {/* Esquema dibujado */}
            <svg viewBox="0 0 80 72" className="mx-auto h-12 w-12 sm:h-14 sm:w-14 lg:h-16 lg:w-16" aria-hidden>
              {m.paths.map((d, j) => (
                <motion.path
                  key={j}
                  d={d}
                  fill="none"
                  stroke={i % 2 === 0 ? '#00f0ff' : '#ff2bd6'}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  initial={{ pathLength: 0, opacity: 0.4 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ delay: 0.75 + i * 0.28 + j * 0.12, duration: 0.55, ease: 'easeOut' }}
                  style={{ filter: 'drop-shadow(0 0 5px currentColor)' }}
                />
              ))}
              <circle cx="40" cy="64" r="3.2" fill={i % 2 === 0 ? '#00f0ff' : '#ff2bd6'} opacity="0.9" />
            </svg>
            <h4 className="mt-1 font-mono text-[10px] font-bold text-foreground sm:text-[13px]">{m.name}</h4>
            <p className="mt-1 hidden text-[10px] leading-snug text-muted-foreground lg:block">{m.action}</p>
            <motion.span
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 1.7 + i * 0.28 }}
              className="mt-2 inline-flex items-center gap-1 rounded-full border border-neon-cyan/40 bg-neon-cyan/10 px-2 py-0.5 font-mono text-[8px] text-neon-cyan sm:text-[9px]"
            >
              <Zap className="h-2.5 w-2.5" /> {m.nerve} · V3
            </motion.span>
          </motion.div>
        ))}
      </div>

      <SceneCaption text="Refuerza tus conocimientos con teoría clara y estructurada" delay={0.6} />
    </div>
  );
}

// ── Escena 7 · Resultados (0:40–0:47) ──────────────────────────────────────

function SceneResults() {
  const R = 62;
  const C = 2 * Math.PI * R;
  return (
    <div className="flex h-full flex-col items-center justify-center overflow-hidden px-4 pb-24 pt-[72px]">
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="mb-3 flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.4em] text-neon-cyan/80 sm:text-[11px]"
      >
        <Activity className="h-3.5 w-3.5" /> Resultados del examen
      </motion.p>

      <motion.div
        initial={{ opacity: 0, scale: 0.85 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="relative h-32 w-32 shrink-0 sm:h-44 sm:w-44"
      >
        <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90">
          <circle cx="80" cy="80" r={R} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="11" />
          <motion.circle
            cx="80"
            cy="80"
            r={R}
            fill="none"
            stroke="#00f0ff"
            strokeWidth="11"
            strokeLinecap="round"
            strokeDasharray={C}
            initial={{ strokeDashoffset: C, stroke: '#00f0ff' }}
            animate={{
              strokeDashoffset: [C, C * 0.7, C * 0.7, C * 0.5, C * 0.5, 0],
              stroke: ['#00f0ff', '#00f0ff', '#ffd166', '#ffd166', '#34e89e', '#34e89e'],
            }}
            transition={{ delay: 0.3, duration: 5.75, times: [0, 0.33, 0.417, 0.609, 0.704, 1], ease: 'easeInOut' }}
            style={{ filter: 'drop-shadow(0 0 8px rgba(0,240,255,0.6))' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <SteppedCount className="font-mono text-3xl font-bold text-foreground sm:text-4xl" />
          <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-muted-foreground">puntaje</span>
        </div>
      </motion.div>

      {/* Estadísticas */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2 sm:mt-5 sm:gap-3">
        {[
          { label: 'Correctas', val: 7, cls: 'border-neon-green/50 text-neon-green bg-neon-green/10' },
          { label: 'Incorrectas', val: 2, cls: 'border-neon-red/50 text-neon-red bg-neon-red/10' },
          { label: 'Sin responder', val: 1, cls: 'border-neon-yellow/50 text-neon-yellow bg-neon-yellow/10' },
        ].map((s, i) => (
          <motion.span
            key={s.label}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 5.7 + i * 0.15 }}
            className={cn('flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-[10px] sm:px-4 sm:py-2 sm:text-xs', s.cls)}
          >
            <ListChecks className="h-3.5 w-3.5" /> {s.val} {s.label}
          </motion.span>
        ))}
      </div>

      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.9 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ delay: 6.15, duration: 0.4 }}
        className="btn-neon-magenta mt-4 flex items-center gap-2 rounded-xl px-6 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.2em] sm:mt-5 sm:px-7 sm:py-3 sm:text-sm"
      >
        <RotateCcw className="h-4 w-4" /> Nuevo Examen
      </motion.div>

      <SceneCaption text="Evalúa tu progreso, identifica tus fortalezas y supera tus retos" delay={0.5} />
    </div>
  );
}

// ── Escena 8 · Solución y análisis (0:47–0:54) ─────────────────────────────

const SOLUTION_LINES = [
  'Principal protrusor de la lengua',
  'Origen: apófisis geni superior de la mandíbula',
  'b) Inervación (Rojo) → Nervio hipogloso (XII PC)',
];

function SceneSolution() {
  return (
    <div className="flex h-full items-center justify-center overflow-hidden px-4 pb-24 pt-[72px]">
      <div className="flex w-full max-w-3xl flex-col gap-4 sm:flex-row sm:gap-6">
        {/* Imagen con marca pulsante */}
        <motion.div
          initial={{ opacity: 0, x: -30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5 }}
          className="relative w-full shrink-0 sm:w-1/2"
        >
          <motion.div
            initial={{ scale: 1.1 }}
            animate={{ scale: 1 }}
            transition={{ duration: 4.5, ease: 'easeOut' }}
            className="overflow-hidden rounded-2xl border border-neon-red/40"
            style={{ boxShadow: '0 0 22px rgba(255,59,92,0.25)' }}
          >
            <PromoImg entry={SOLUTION_IMG} alt="Muestra anatómica del músculo geniogloso" theme="cav" className="h-36 w-full sm:h-48" />
          </motion.div>
          <motion.div
            className="pointer-events-none absolute rounded-full border-2 border-neon-red"
            style={{ left: '50%', top: '45%', width: 76, height: 76, marginLeft: -38, marginTop: -38 }}
            animate={{ scale: [1, 1.28, 1], opacity: [0.95, 0.35, 0.95] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
            aria-hidden
          />
          <span className="mark-chip absolute -top-2.5 left-3 text-neon-red">
            <span className="h-2 w-2 animate-pulse rounded-full bg-neon-red" /> Muestra P01 · Cavidad Oral
          </span>
        </motion.div>

        {/* Panel de análisis */}
        <motion.div
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.25, duration: 0.5 }}
          className="glass-card flex w-full flex-col justify-center rounded-2xl p-4 sm:p-6"
        >
          <p className="font-mono text-[9px] uppercase tracking-[0.4em] text-neon-cyan/80 sm:text-[10px]">
            Solución y análisis
          </p>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.7 }}
            className="mt-3 flex items-center gap-2"
          >
            <span className="mark-chip text-neon-green">
              <CheckCircle2 className="h-3 w-3" /> CORRECTA
            </span>
          </motion.div>
          <motion.h3
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.95 }}
            className="mt-2.5 font-mono text-xl font-bold text-neon-green text-glow-green sm:text-2xl"
          >
            Músculo geniogloso
          </motion.h3>
          <ul className="mt-3 space-y-2">
            {SOLUTION_LINES.map((line, i) => (
              <motion.li
                key={line}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 1.25 + i * 0.5 }}
                className="flex items-start gap-2 text-[11px] leading-relaxed text-muted-foreground sm:text-xs"
              >
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-neon-cyan" aria-hidden />
                {line}
              </motion.li>
            ))}
          </ul>
        </motion.div>
      </div>

      <SceneCaption text="Aprende del error. Cada respuesta te acerca a tu objetivo" delay={0.5} />
    </div>
  );
}

// ── Escena 9 · Ruta de aprendizaje (0:54–1:02) ─────────────────────────────

function MarqueeColumn({ theme, items, duration }: { theme: ThemeKey; items: ManifestEntry[]; duration: number }) {
  const doubled = [...items, ...items];
  return (
    <div className={cn('relative h-44 overflow-hidden rounded-xl border bg-black/30 sm:h-56 lg:h-64', THEME_BORDER[theme])}>
      <motion.div
        className="flex flex-col gap-2 p-2"
        animate={{ y: ['0%', '-50%'] }}
        transition={{ duration, ease: 'linear', repeat: Infinity }}
      >
        {doubled.map((e, i) => (
          <PromoImg key={`${e.id}-${i}`} entry={e} alt={THEME_CHIP[theme]} theme={theme} className="h-14 w-full rounded-lg sm:h-20" />
        ))}
      </motion.div>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-[#030509] to-transparent" aria-hidden />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#030509] to-transparent" aria-hidden />
    </div>
  );
}

const PATH_STEPS = [
  { num: '01', label: 'Músculos', theme: 'mus' as ThemeKey },
  { num: '02', label: 'Regiones', theme: 'reg' as ThemeKey },
  { num: '03', label: 'Cavidad Oral', theme: 'cav' as ThemeKey },
];

function ScenePath() {
  return (
    <div className="flex h-full flex-col items-center justify-center overflow-hidden px-4 pb-24 pt-[72px]">
      <motion.p
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        className="font-mono text-[10px] uppercase tracking-[0.45em] text-neon-magenta/80 sm:text-xs"
      >
        Ruta de Aprendizaje
      </motion.p>

      <div className="relative mt-5 w-full max-w-3xl">
        {/* Línea de progreso de la ruta */}
        <div className="absolute inset-x-6 top-5 h-px bg-white/10" aria-hidden />
        <motion.div
          className="absolute inset-x-6 top-5 h-px origin-left bg-gradient-to-r from-neon-cyan via-neon-magenta to-neon-green"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ delay: 0.3, duration: 2.6, ease: 'easeInOut' }}
          aria-hidden
        />

        <div className="relative grid grid-cols-3 gap-2 sm:gap-4">
          {PATH_STEPS.map((s, i) => (
            <div key={s.num} className="flex flex-col items-center">
              <motion.div
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.25 + i * 0.55, type: 'spring', stiffness: 260, damping: 16 }}
                className={cn(
                  'z-10 flex h-10 w-10 items-center justify-center rounded-full border bg-[#060a14] font-mono text-xs font-bold sm:h-12 sm:w-12 sm:text-sm',
                  THEME_BORDER[s.theme],
                )}
                style={{ color: THEME_HEX[s.theme], boxShadow: `0 0 14px ${THEME_HEX[s.theme]}44` }}
              >
                {s.num}
              </motion.div>
              <motion.span
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.45 + i * 0.55 }}
                className="mt-1.5 font-mono text-[9px] uppercase tracking-widest text-muted-foreground sm:text-[11px]"
              >
                {s.label}
              </motion.span>
            </div>
          ))}
        </div>

        {/* Cascada de imágenes subiendo */}
        <div className="mt-4 grid grid-cols-3 gap-2 sm:mt-5 sm:gap-4">
          {PATH_COLS.map((c, i) => (
            <motion.div
              key={c.theme}
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 + i * 0.25, duration: 0.5 }}
            >
              <MarqueeColumn theme={c.theme} items={c.items} duration={9 + i * 2} />
            </motion.div>
          ))}
        </div>
      </div>

      <SceneCaption text="Estudia de forma ordenada, por temas y avanza a tu ritmo" delay={0.5} />
    </div>
  );
}

// ── Escena 10 · Llamado a la acción (1:02–1:08) ────────────────────────────

const CTA_BENEFITS = [
  { text: 'Más práctica', icon: Layers },
  { text: 'Mejores resultados', icon: Activity },
  { text: 'Tu aprobación está más cerca', icon: CheckCircle2 },
];

function SceneCta() {
  return (
    <div className="relative flex h-full flex-col items-center justify-center overflow-hidden px-4 pb-24 pt-[72px]">
      <div className="flex flex-col items-center gap-2.5 sm:gap-3.5">
        {CTA_BENEFITS.map((b, i) => {
          const Icon = b.icon;
          return (
            <motion.div
              key={b.text}
              initial={{ opacity: 0, x: -28 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.15 + i * 0.32, duration: 0.45 }}
              className="glass-card flex items-center gap-3 rounded-full border border-neon-green/30 px-5 py-2.5 sm:px-7 sm:py-3"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full border border-neon-green/50 bg-neon-green/15 text-neon-green">
                <Icon className="h-4 w-4" />
              </span>
              <span className="font-mono text-sm font-bold text-foreground sm:text-lg">{b.text}</span>
            </motion.div>
          );
        })}
      </div>

      {/* Botón grande con cursor que hace clic */}
      <div className="relative mt-8 sm:mt-10">
        <motion.div
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: [1, 1, 0.95, 1.05, 1] }}
          transition={{
            delay: 1.15,
            duration: 0.5,
            scale: { delay: 1.15, duration: 1.1, times: [0, 0.45, 0.6, 0.8, 1] },
          }}
          className="btn-neon-magenta pulse-glow rounded-2xl px-10 py-4 font-mono text-base font-bold uppercase tracking-[0.25em] sm:px-14 sm:py-5 sm:text-xl"
          style={{ boxShadow: '0 0 30px rgba(255,43,214,0.45), inset 0 0 16px rgba(255,43,214,0.15)' }}
        >
          INGRESA AHORA
        </motion.div>

        {/* Onda del clic */}
        <motion.div
          className="pointer-events-none absolute -inset-1 rounded-2xl border-2 border-neon-magenta/60"
          initial={{ opacity: 0, scale: 1 }}
          animate={{ opacity: [0, 0.9, 0], scale: [1, 1.25] }}
          transition={{ delay: 3.35, duration: 0.65, ease: 'easeOut' }}
          aria-hidden
        />

        {/* Cursor animado */}
        <motion.div
          className="absolute z-10"
          style={{ left: '56%', top: '34%' }}
          initial={{ x: 190, y: 150, opacity: 0 }}
          animate={{ x: 0, y: 0, opacity: 1 }}
          transition={{ delay: 1.7, duration: 1.35, ease: [0.22, 1, 0.36, 1] }}
          aria-hidden
        >
          <motion.div
            animate={{ scale: [1, 1, 0.75, 1.15, 1] }}
            transition={{ delay: 3.15, duration: 0.55, times: [0, 0.3, 0.45, 0.7, 1] }}
          >
            <MousePointerClick
              className="h-9 w-9 text-white drop-shadow-[0_0_10px_rgba(0,240,255,0.9)] sm:h-11 sm:w-11"
              fill="rgba(0,240,255,0.45)"
            />
          </motion.div>
        </motion.div>
      </div>

      <SceneCaption text="Más práctica, mejores resultados. Tu aprobación está más cerca. ¡Ingresa ahora!" delay={0.4} />
    </div>
  );
}

// ── Escena 11 · Cierre (1:08–1:12) ─────────────────────────────────────────

function SceneOutro() {
  return (
    <div className="relative flex h-full flex-col items-center justify-center overflow-hidden px-4">
      {/* Logo con pulso neón */}
      <motion.h2
        animate={{ scale: [1, 1.045, 1] }}
        transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
        className="font-mono text-4xl font-bold tracking-tight sm:text-6xl"
      >
        <span className="text-neon-cyan text-glow-cyan">ANATO</span>
        <span className="text-neon-magenta text-glow-magenta">GROK</span>
      </motion.h2>

      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.55, duration: 0.6 }}
        className="mt-4 font-mono text-[11px] uppercase tracking-[0.4em] text-muted-foreground sm:text-sm"
      >
        Estudia <span className="text-neon-cyan">•</span> Practica{' '}
        <span className="text-neon-magenta">•</span> Aprueba
      </motion.p>

      {/* Cerebro + electrocardiograma */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.9, duration: 0.5 }}
        className="relative mt-7 w-full max-w-xs sm:max-w-sm"
      >
        <motion.div
          className="absolute -top-5 left-1/2 z-10 -translate-x-1/2"
          animate={{ scale: [1, 1.12, 1] }}
          transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
        >
          <Brain className="h-8 w-8 text-neon-green drop-shadow-[0_0_10px_rgba(52,232,158,0.8)]" />
        </motion.div>
        <svg viewBox="0 0 320 60" className="w-full" aria-hidden>
          <path
            d="M0 30 H60 L70 30 L78 12 L86 48 L94 30 H150 L160 30 L168 12 L176 48 L184 30 H240 L250 30 L258 12 L266 48 L274 30 H320"
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="2"
          />
          <path
            d="M0 30 H60 L70 30 L78 12 L86 48 L94 30 H150 L160 30 L168 12 L176 48 L184 30 H240 L250 30 L258 12 L266 48 L274 30 H320"
            fill="none"
            stroke="#34e89e"
            strokeWidth="2.5"
            strokeLinecap="round"
            pathLength={640}
            className="ecg-anim"
            style={{ filter: 'drop-shadow(0 0 6px rgba(52,232,158,0.8))' }}
          />
        </svg>
      </motion.div>

      <motion.p
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.35, duration: 0.7 }}
        className="mt-7 max-w-md text-center text-sm text-muted-foreground sm:text-base"
      >
        No es solo un simulador, <span className="text-neon-cyan">es tu mejor entrenamiento</span>
      </motion.p>
    </div>
  );
}

// ── Overlay principal ──────────────────────────────────────────────────────

export function PromoVideo({ onClose }: { onClose: () => void }) {
  const [sceneIdx, setSceneIdx] = useState(0);
  const [muted, setMuted] = useState(false);
  const progressRef = useRef<HTMLDivElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);
  const sceneRef = useRef(0);
  const mutedRef = useRef(false);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const handleClose = useCallback(() => {
    promoMusic.stop();
    onCloseRef.current();
  }, []);

  // Reloj maestro de 72s (rAF · el estado solo cambia con la escena)
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const loop = (now: number) => {
      const t = (now - start) / 1000;
      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${Math.min(1, Math.max(0, t / TOTAL))})`;
      }
      if (timeRef.current) timeRef.current.textContent = fmtTime(t);
      let idx = 0;
      for (let i = 0; i < SCENES.length; i++) {
        if (t >= SCENES[i].start) idx = i;
      }
      if (idx !== sceneRef.current) {
        sceneRef.current = idx;
        setSceneIdx(idx);
      }
      if (t >= TOTAL + 0.25) {
        handleClose();
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [handleClose]);

  // Bloquear scroll + Escape para salir
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [handleClose]);

  const toggleMute = useCallback(() => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    promoMusic.setMuted(next);
    setMuted(next);
  }, []);

  const content = (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.32 }}
      className="fixed inset-0 z-[100] overflow-hidden bg-[#030509]"
      role="dialog"
      aria-modal="true"
      aria-label="Presentación de AnatoGrok (1 minuto 12 segundos)"
    >
      {/* Fondo: grid neón en movimiento + orbes + viñeta */}
      <div className="absolute inset-0 bg-grid-neon grid-pan-anim opacity-90" aria-hidden />
      <div className="glow-orb left-[-10%] top-[-15%] h-72 w-72 bg-neon-cyan/12" aria-hidden />
      <div className="glow-orb bottom-[-20%] right-[-10%] h-96 w-96 bg-neon-magenta/10" aria-hidden />
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: 'radial-gradient(ellipse at center, transparent 52%, rgba(0,0,0,0.6) 100%)' }}
        aria-hidden
      />
      {/* Barras cinematográficas */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-black/85 to-transparent" aria-hidden />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/85 to-transparent" aria-hidden />

      {/* Chrome superior */}
      <div className="absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-2 p-3 sm:p-4">
        <div className="flex min-w-0 items-center gap-2 font-mono text-[9px] tracking-[0.3em] text-neon-cyan/70 sm:text-[10px]">
          <Dna className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">ANATOGROK · PRESENTACIÓN</span>
          <span className="hidden text-neon-magenta/80 sm:inline">— {SCENES[sceneIdx].label}</span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Activar música' : 'Silenciar música'}
            className={cn(
              'flex h-9 w-9 items-center justify-center rounded-lg border transition-colors',
              muted
                ? 'border-white/15 bg-black/50 text-muted-foreground hover:text-foreground'
                : 'border-neon-cyan/40 bg-neon-cyan/10 text-neon-cyan hover:bg-neon-cyan/20',
            )}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={handleClose}
            className="flex items-center gap-1.5 rounded-lg border border-neon-red/40 bg-neon-red/10 px-3 py-2 font-mono text-[9px] tracking-[0.2em] text-neon-red transition-colors hover:bg-neon-red/25 sm:text-[10px]"
          >
            <X className="h-4 w-4" /> SALTAR
          </button>
        </div>
      </div>

      {/* Escenas */}
      <div className="absolute inset-0">
        <AnimatePresence>
          <motion.div
            key={SCENES[sceneIdx].id}
            initial={{ opacity: 0, scale: 1.035 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.985 }}
            transition={{ duration: 0.42, ease: 'easeOut' }}
            className="absolute inset-0"
          >
            {sceneIdx === 0 && <SceneIntro />}
            {sceneIdx === 1 && <SceneHome />}
            {sceneIdx === 2 && <SceneModes />}
            {sceneIdx === 3 && <SceneGallery />}
            {sceneIdx === 4 && <SceneQuestion />}
            {sceneIdx === 5 && <SceneTheory />}
            {sceneIdx === 6 && <SceneResults />}
            {sceneIdx === 7 && <SceneSolution />}
            {sceneIdx === 8 && <ScenePath />}
            {sceneIdx === 9 && <SceneCta />}
            {sceneIdx === 10 && <SceneOutro />}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Chrome inferior: progreso 1:12 */}
      <div className="absolute inset-x-0 bottom-0 z-30 px-4 pb-3 sm:pb-4">
        <div className="mx-auto flex max-w-4xl items-center gap-3">
          <span ref={timeRef} className="w-8 font-mono text-[10px] tabular-nums text-neon-cyan/80">
            0:00
          </span>
          <div className="relative h-1 flex-1 overflow-hidden rounded-full bg-white/10">
            <div
              ref={progressRef}
              className="absolute inset-0 origin-left rounded-full bg-gradient-to-r from-neon-cyan via-neon-magenta to-neon-green"
              style={{ transform: 'scaleX(0)' }}
            />
            {SCENES.slice(1).map((s) => (
              <span
                key={s.id}
                className="absolute top-0 h-full w-px bg-black/60"
                style={{ left: `${(s.start / TOTAL) * 100}%` }}
                aria-hidden
              />
            ))}
          </div>
          <span className="font-mono text-[10px] text-muted-foreground/60">1:12</span>
        </div>
      </div>
    </motion.div>
  );

  return createPortal(content, document.body);
}
