'use client';

// Footer fijo al fondo (sticky footer via mt-auto en el layout raíz).
// Incluye el botón de la presentación: reproduce la animación cinematográfica
// de 1:12 con música sintetizada. Al terminar, la plataforma vuelve a la
// forma normal (el overlay se desmonta).

import { useCallback, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Play } from 'lucide-react';
import { PromoVideo, preloadPromoImages } from './promo-video';
import { promoMusic } from '@/lib/promo-music';
import { sounds, unlockAudio } from '@/lib/sounds';

export function Footer() {
  const [promoOpen, setPromoOpen] = useState(false);

  const openPromo = useCallback(() => {
    unlockAudio(); // gesto del usuario → permite AudioContext
    sounds.click();
    promoMusic.start(); // la música debe iniciarse dentro del gesto
    preloadPromoImages();
    setPromoOpen(true);
  }, []);

  const closePromo = useCallback(() => setPromoOpen(false), []);

  return (
    <footer className="mt-auto border-t border-neon-cyan/10 bg-[#04060b]/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 px-4 py-3.5 text-center sm:px-6">
        {/* Botón de la presentación (parte inferior) */}
        <button
          type="button"
          onClick={openPromo}
          aria-label="Reproducir la presentación de la plataforma (1 minuto 12 segundos)"
          className="btn-neon pulse-glow group flex items-center gap-2.5 rounded-full px-5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.18em] sm:px-7 sm:py-3 sm:text-xs"
        >
          <span className="relative flex h-6 w-6 items-center justify-center rounded-full border border-neon-cyan/50 bg-neon-cyan/15 sm:h-7 sm:w-7">
            <Play className="h-3 w-3 fill-current transition-transform group-hover:scale-110 sm:h-3.5 sm:w-3.5" />
          </span>
          Ver presentación de la plataforma
          <span className="rounded-full border border-neon-cyan/40 bg-black/40 px-2 py-0.5 text-[9px] text-neon-cyan/90 tabular-nums">
            1:12
          </span>
        </button>

        <div className="flex w-full flex-col items-center justify-between gap-1 text-center sm:flex-row sm:text-left">
          <p className="font-mono text-[11px] text-muted-foreground">
            <span className="text-neon-cyan/80">ANATO</span>
            <span className="text-neon-magenta/80">GROK</span>
            <span className="mx-2 text-neon-cyan/30">·</span>
            Simulacro EC4 — Anatomía General
          </p>
          <p className="font-mono text-[10px] text-muted-foreground/60">
            Banco sincronizado desde Google Drive · 50 imágenes · Validación con Levenshtein ≤ 2
          </p>
        </div>
      </div>

      {/* Overlay de la animación (portal a document.body) */}
      <AnimatePresence>{promoOpen && <PromoVideo key="promo" onClose={closePromo} />}</AnimatePresence>
    </footer>
  );
}
