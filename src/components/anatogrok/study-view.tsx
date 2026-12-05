'use client';

// ── ZONA DE ESTUDIO ─────────────────────────────────────────────────────────
// Tres sub-secciones:
//  · Solucionario: galería por tema con lazy loading; clic → dialog con zoom/
//    pan y las preguntas con sus respuestas extraídas del nombre del archivo.
//  · Teoría: contenido estático de alto rendimiento en tarjetas glassmorphism.
//  · Protips: reglas de oro para el EC4.

import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BookOpen, GraduationCap, Lightbulb, Library, Loader2, ChevronRight } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useQuestionBank } from '@/hooks/use-question-bank';
import { THEME_INFO, THEORY, PROTIPS, markColorHex } from '@/lib/constants';
import { THEMES, type QuestionItem } from '@/lib/types';
import { ZoomPanImage } from './zoom-pan-image';
import { MarkChip } from './feedback';
import { cn } from '@/lib/utils';

type Tab = 'solucionario' | 'teoria' | 'protips';

const TABS: { id: Tab; label: string; icon: typeof BookOpen }[] = [
  { id: 'solucionario', label: 'Solucionario', icon: Library },
  { id: 'teoria', label: 'Teoría', icon: GraduationCap },
  { id: 'protips', label: 'Protips', icon: Lightbulb },
];

export function StudyView() {
  const [tab, setTab] = useState<Tab>('solucionario');
  const { items, isLoading, source } = useQuestionBank();
  const [selected, setSelected] = useState<QuestionItem | null>(null);

  const byTheme = useMemo(() => {
    const map: Record<string, QuestionItem[]> = {};
    for (const t of THEMES) map[t] = [];
    for (const q of items) (map[q.theme] ??= []).push(q);
    return map;
  }, [items]);

  return (
    <div className="mx-auto w-full max-w-6xl px-3 pb-10 pt-6 sm:px-6">
      {/* Encabezado */}
      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
        <h1 className="font-mono text-xl font-bold sm:text-2xl">
          <span className="text-neon-green text-glow-green">ZONA DE ESTUDIO</span>
        </h1>
        <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
          Solucionario con zoom/pan, teoría de alto rendimiento y protips de examen.
        </p>
      </motion.div>

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-2" role="tablist" aria-label="Secciones de estudio">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={cn(
                'relative flex items-center gap-2 rounded-xl border px-4 py-2 font-mono text-xs transition-colors',
                active
                  ? 'border-neon-green/50 bg-neon-green/10 text-neon-green'
                  : 'border-white/10 bg-white/5 text-muted-foreground hover:text-foreground',
              )}
            >
              <Icon className="h-4 w-4" />
              {t.label}
              {active && (
                <motion.span
                  layoutId="study-tab-glow"
                  className="absolute inset-0 rounded-xl border border-neon-green/40"
                  style={{ boxShadow: '0 0 16px rgba(52,232,158,0.2), inset 0 0 12px rgba(52,232,158,0.06)' }}
                />
              )}
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25 }}
        >
          {tab === 'solucionario' && (
            <Solucionario byTheme={byTheme} isLoading={isLoading} source={source} onSelect={setSelected} />
          )}
          {tab === 'teoria' && <Teoria />}
          {tab === 'protips' && <Protips />}
        </motion.div>
      </AnimatePresence>

      {/* Dialog de imagen con zoom + preguntas/respuestas */}
      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto neon-scroll border-neon-cyan/30 bg-[#070b14]/96 p-0 sm:rounded-2xl">
          {selected && (
            <>
              <DialogHeader className="px-5 pt-5">
                <DialogTitle className="font-mono text-sm text-neon-cyan">
                  {THEME_INFO[selected.theme].label} · Pregunta {selected.number}
                </DialogTitle>
                <DialogDescription className="sr-only">
                  Imagen ampliable con las preguntas y respuestas del solucionario.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 p-4 sm:p-5">
                <ZoomPanImage
                  src={selected.imageUrl}
                  alt={`Imagen del solucionario: ${THEME_INFO[selected.theme].label}, pregunta ${selected.number}`}
                  heightClass="h-[46vh] sm:h-[56vh]"
                  priority
                />
                <div className="space-y-2.5">
                  {selected.questions.map((sq) => (
                    <div key={sq.id} className="rounded-xl border border-white/8 bg-black/30 p-3">
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-md border border-neon-cyan/30 bg-neon-cyan/10 font-mono text-xs font-bold text-neon-cyan">
                          {sq.id}
                        </span>
                        <span className="text-sm font-medium text-foreground">{sq.text}</span>
                        {sq.color && <MarkChip color={sq.color} />}
                      </div>
                      <p className="pl-8 text-sm text-neon-cyan" style={{ textShadow: '0 0 10px rgba(0,240,255,0.35)' }}>
                        → {sq.answer}
                      </p>
                    </div>
                  ))}
                </div>
                <p className="font-mono text-[9px] leading-relaxed text-muted-foreground/50">
                  fuente: {selected.originalName}
                </p>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ── Solucionario ──────────────────────────────────────────────────────────

function Solucionario({
  byTheme,
  isLoading,
  source,
  onSelect,
}: {
  byTheme: Record<string, QuestionItem[]>;
  isLoading: boolean;
  source: 'drive' | 'local' | null;
  onSelect: (q: QuestionItem) => void;
}) {
  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="glass-card shimmer h-56 rounded-2xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <p className="font-mono text-[10px] text-muted-foreground">
        {source === 'drive' ? '▲ sincronizado en vivo desde Google Drive' : '▲ servido desde caché local'} ·
        clic en una tarjeta para ampliar con zoom/pan
      </p>
      {THEMES.map((theme) => (
        <section key={theme} aria-label={THEME_INFO[theme].label}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-mono text-sm font-bold text-foreground">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{
                  background: theme === 'MUSCULOS_FACIALES_Y_MASTICATORIOS' ? '#00f0ff' : theme === 'REGIONES_PROFUNDAS_DE_LA_CARA' ? '#ff2bd6' : '#34e89e',
                  boxShadow: `0 0 8px ${theme === 'MUSCULOS_FACIALES_Y_MASTICATORIOS' ? '#00f0ff' : theme === 'REGIONES_PROFUNDAS_DE_LA_CARA' ? '#ff2bd6' : '#34e89e'}`,
                }}
              />
              {THEME_INFO[theme].label}
            </h2>
            <span className="font-mono text-[10px] text-muted-foreground">
              {byTheme[theme]?.length ?? 0} imágenes
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {(byTheme[theme] ?? []).map((q) => (
              <GalleryCard key={q.id} item={q} onClick={() => onSelect(q)} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function GalleryCard({ item, onClick }: { item: QuestionItem; onClick: () => void }) {
  const [loaded, setLoaded] = useState(false);
  const colors = [...new Set(item.questions.map((q) => q.color).filter(Boolean))];
  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.98 }}
      className="glass-card glass-card-hover group overflow-hidden rounded-xl p-0 text-left"
      aria-label={`Ver pregunta ${item.number} de ${THEME_INFO[item.theme].label}`}
    >
      <div className="relative h-40 w-full overflow-hidden bg-black/50">
        {!loaded && <div className="absolute inset-0 shimmer" />}
        <img
          src={item.imageUrl}
          alt={`${THEME_INFO[item.theme].label}, imagen de la pregunta ${item.number}`}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(true)}
          className={cn(
            'h-full w-full object-cover object-top transition-all duration-500 group-hover:scale-105',
            loaded ? 'opacity-100' : 'opacity-0',
          )}
        />
        <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/80 to-transparent" />
        <span className="absolute bottom-2 left-2 rounded-md border border-neon-cyan/40 bg-black/70 px-2 py-0.5 font-mono text-[10px] font-bold text-neon-cyan backdrop-blur-sm">
          P{String(item.number).padStart(2, '0')}
        </span>
        <span className="absolute bottom-2 right-2 rounded-md border border-white/15 bg-black/70 px-1.5 py-0.5 font-mono text-[9px] text-muted-foreground backdrop-blur-sm">
          {item.questions.length} preg.
        </span>
      </div>
      <div className="flex items-center justify-between gap-2 p-3">
        <div className="flex flex-wrap gap-1">
          {colors.map((c) => (
            <span
              key={c}
              className="inline-block h-2 w-2 rounded-full"
              style={{ background: markColorHex(c), boxShadow: `0 0 5px ${markColorHex(c)}` }}
              title={`Marca ${c}`}
            />
          ))}
        </div>
        <span className="flex items-center gap-0.5 font-mono text-[9px] text-neon-cyan/60 transition-colors group-hover:text-neon-cyan">
          zoom <ChevronRight className="h-3 w-3" />
        </span>
      </div>
    </motion.button>
  );
}

// ── Teoría ────────────────────────────────────────────────────────────────

function Teoria() {
  return (
    <div className="space-y-5">
      <p className="font-mono text-[10px] text-muted-foreground">
        Información complementaria teórica · alto rendimiento para el EC4
      </p>
      {THEORY.map((block, bi) => (
        <motion.section
          key={block.code}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: bi * 0.1 }}
          className="glass-card rounded-2xl p-5 sm:p-6"
          aria-labelledby={`theory-${block.code}`}
        >
          <div className="mb-4 flex items-center gap-3">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-neon-cyan/40 bg-neon-cyan/10 font-mono text-sm font-bold text-neon-cyan box-glow-cyan"
              aria-hidden
            >
              {block.code}
            </span>
            <h2 id={`theory-${block.code}`} className="font-mono text-base font-bold text-foreground">
              {block.title}
            </h2>
          </div>
          <ul className="space-y-3">
            {block.items.map((item, i) => (
              <li key={i} className="rounded-xl border border-white/8 bg-black/25 p-4">
                <p className="mb-1 flex items-center gap-2 text-sm font-semibold text-neon-cyan">
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-neon-cyan shadow-[0_0_6px_#00f0ff]" aria-hidden />
                  {item.lead}
                </p>
                <p className="pl-3.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  {item.detail}
                </p>
              </li>
            ))}
          </ul>
        </motion.section>
      ))}
    </div>
  );
}

// ── Protips ───────────────────────────────────────────────────────────────

function Protips() {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {PROTIPS.map((tip, i) => (
        <motion.div
          key={tip.code}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: Math.min(i * 0.06, 0.5) }}
          className="glass-card glass-card-hover rounded-2xl p-5"
        >
          <div className="mb-2 flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-neon-yellow" style={{ filter: 'drop-shadow(0 0 6px rgba(255,209,102,0.6))' }} />
            <span className="font-mono text-[10px] font-bold tracking-widest text-neon-yellow">PROTIP {tip.code}</span>
          </div>
          <h3 className="mb-2 font-mono text-sm font-bold text-foreground">{tip.title}</h3>
          <p className="text-xs leading-relaxed text-muted-foreground">{tip.body}</p>
        </motion.div>
      ))}
    </div>
  );
}
