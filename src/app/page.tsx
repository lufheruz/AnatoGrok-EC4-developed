'use client';

// ── AnatoGrok · Página principal ────────────────────────────────────────────
// SPA de una sola ruta con 4 vistas: Inicio, Modo Examen, Modo Práctica y
// Zona de Estudio. Estado persistido en localStorage (zustand persist).

import { useState, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { NeonBackground } from '@/components/anatogrok/neon-background';
import { Header } from '@/components/anatogrok/header';
import { Footer } from '@/components/anatogrok/footer';
import { HomeView } from '@/components/anatogrok/home-view';
import { ExamView } from '@/components/anatogrok/exam-view';
import { PracticeView } from '@/components/anatogrok/practice-view';
import { StudyView } from '@/components/anatogrok/study-view';
import { useAppStore } from '@/store/app-store';
import { unlockAudio } from '@/lib/sounds';

function AppShell() {
  const mode = useAppStore((s) => s.mode);

  // Desbloquear audio en el primer gesto del usuario (política autoplay)
  useEffect(() => {
    const handler = () => unlockAudio();
    window.addEventListener('pointerdown', handler, { once: true });
    return () => window.removeEventListener('pointerdown', handler);
  }, []);

  return (
    <div className="flex min-h-dvh flex-col">
      <NeonBackground />
      <Header />
      <main className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={mode}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
          >
            {mode === 'home' && <HomeView />}
            {mode === 'exam' && <ExamView />}
            {mode === 'practice' && <PracticeView />}
            {mode === 'study' && <StudyView />}
          </motion.div>
        </AnimatePresence>
      </main>
      <Footer />
    </div>
  );
}

export default function Page() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 5 * 60 * 1000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <AppShell />
    </QueryClientProvider>
  );
}
