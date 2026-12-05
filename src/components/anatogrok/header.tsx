'use client';

// Header con logo neón, navegación de modos y toggle de sonido.

import { motion } from 'framer-motion';
import { Home, Timer, Dumbbell, BookOpen, Volume2, VolumeX, Dna } from 'lucide-react';
import { useAppStore } from '@/store/app-store';
import { sounds, unlockAudio } from '@/lib/sounds';
import type { AppMode } from '@/lib/types';
import { cn } from '@/lib/utils';

const NAV: { mode: AppMode; label: string; short: string; icon: typeof Home }[] = [
  { mode: 'home', label: 'Inicio', short: 'Inicio', icon: Home },
  { mode: 'exam', label: 'Modo Examen', short: 'Examen', icon: Timer },
  { mode: 'practice', label: 'Modo Práctica', short: 'Práctica', icon: Dumbbell },
  { mode: 'study', label: 'Zona de Estudio', short: 'Estudio', icon: BookOpen },
];

export function Header() {
  const mode = useAppStore((s) => s.mode);
  const setMode = useAppStore((s) => s.setMode);
  const soundEnabled = useAppStore((s) => s.soundEnabled);
  const toggleSound = useAppStore((s) => s.toggleSound);

  const go = (m: AppMode) => {
    unlockAudio();
    sounds.click();
    setMode(m);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-neon-cyan/15 bg-[#05070d]/80 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:px-4">
        {/* Logo */}
        <button
          type="button"
          onClick={() => go('home')}
          className="group flex items-center gap-2"
          aria-label="AnatoGrok — ir al inicio"
        >
          <span className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-neon-cyan/40 bg-neon-cyan/10 box-glow-cyan">
            <Dna className="h-4.5 w-4.5 text-neon-cyan" />
          </span>
          <span className="hidden font-mono text-lg font-bold tracking-tight sm:block">
            <span className="text-neon-cyan text-glow-cyan flicker">ANATO</span>
            <span className="text-neon-magenta text-glow-magenta">GROK</span>
          </span>
        </button>

        {/* Nav */}
        <nav className="flex items-center gap-0.5 sm:gap-1" aria-label="Navegación principal">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = mode === item.mode;
            return (
              <button
                key={item.mode}
                type="button"
                onClick={() => go(item.mode)}
                aria-current={active ? 'page' : undefined}
                aria-label={item.label}
                title={item.label}
                className={cn(
                  'relative flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors sm:px-3 sm:text-sm',
                  active ? 'text-neon-cyan' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline lg:hidden">{item.short}</span>
                <span className="hidden lg:inline">{item.label}</span>
                {active && (
                  <motion.span
                    layoutId="nav-pill"
                    className="absolute inset-0 rounded-lg border border-neon-cyan/40 bg-neon-cyan/10"
                    transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                  />
                )}
              </button>
            );
          })}

          {/* Toggle sonido */}
          <button
            type="button"
            onClick={() => {
              unlockAudio();
              toggleSound();
              if (!soundEnabled) sounds.click();
            }}
            aria-label={soundEnabled ? 'Silenciar sonidos' : 'Activar sonidos'}
            aria-pressed={soundEnabled}
            className={cn(
              'ml-1 flex h-8 w-8 items-center justify-center rounded-lg border transition-colors',
              soundEnabled
                ? 'border-neon-cyan/40 bg-neon-cyan/10 text-neon-cyan'
                : 'border-white/10 bg-white/5 text-muted-foreground hover:text-foreground',
            )}
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
        </nav>
      </div>
    </header>
  );
}
