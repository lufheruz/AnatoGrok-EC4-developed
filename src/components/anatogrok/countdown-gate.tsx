'use client';

// Countdown inicial del modo examen: círculo neón cian animado de 5→0
// con ticks sonoros y revelado final "COMIENZA".

import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { sounds } from '@/lib/sounds';
import { COUNTDOWN_SECONDS } from '@/lib/constants';

interface CountdownGateProps {
  onComplete: () => void;
}

export function CountdownGate({ onComplete }: CountdownGateProps) {
  const [n, setN] = useState(COUNTDOWN_SECONDS);
  const doneRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => { onCompleteRef.current = onComplete; }, [onComplete]);

  useEffect(() => {
    sounds.countdownTick();
    let current = COUNTDOWN_SECONDS;
    const id = setInterval(() => {
      current -= 1;
      if (current > 0) {
        setN(current);
        sounds.countdownTick();
      } else {
        setN(0);
        clearInterval(id);
        sounds.countdownGo();
        setTimeout(() => {
          if (!doneRef.current) {
            doneRef.current = true;
            onCompleteRef.current();
          }
        }, 700);
      }
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const R = 120;
  const CIRC = 2 * Math.PI * R;
  const progress = n / COUNTDOWN_SECONDS;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.08 }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#02040a]/95 backdrop-blur-md"
      role="dialog"
      aria-label={`Cuenta regresiva: ${n} segundos`}
    >
      <p className="mb-6 font-mono text-xs uppercase tracking-[0.4em] text-neon-cyan/60">
        Preparando simulacro EC4
      </p>

      <div className="relative h-60 w-60 sm:h-64 sm:w-64">
        <svg viewBox="0 0 280 280" className="h-full w-full -rotate-90">
          <circle cx="140" cy="140" r={R} fill="none" stroke="rgba(0,240,255,0.12)" strokeWidth="6" />
          <motion.circle
            cx="140"
            cy="140"
            r={R}
            fill="none"
            stroke="#00f0ff"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={CIRC}
            animate={{ strokeDashoffset: CIRC * (1 - progress) }}
            transition={{ duration: 0.95, ease: 'linear' }}
            style={{ filter: 'drop-shadow(0 0 12px rgba(0,240,255,0.8))' }}
          />
          {/* Anillo magenta decorativo giratorio */}
          <motion.circle
            cx="140"
            cy="140"
            r={R + 14}
            fill="none"
            stroke="rgba(255,43,214,0.3)"
            strokeWidth="1"
            strokeDasharray="4 10"
            animate={{ rotate: 360 }}
            transition={{ duration: 12, repeat: Infinity, ease: 'linear' }}
            style={{ transformOrigin: '140px 140px' }}
          />
        </svg>

        {/* Número central */}
        <div className="absolute inset-0 flex items-center justify-center">
          <AnimatePresence mode="popLayout">
            {n > 0 ? (
              <motion.span
                key={n}
                initial={{ scale: 1.8, opacity: 0, filter: 'blur(8px)' }}
                animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }}
                exit={{ scale: 0.4, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                className="font-mono text-7xl font-bold text-neon-cyan text-glow-cyan sm:text-8xl"
              >
                {n}
              </motion.span>
            ) : (
              <motion.span
                key="go"
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="font-mono text-2xl font-bold tracking-widest text-neon-magenta text-glow-magenta sm:text-3xl"
              >
                COMIENZA
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      </div>

      <p className="mt-8 max-w-xs text-center text-xs text-muted-foreground">
        10 preguntas · 40 segundos cada una · 4 Músculos + 3 Regiones + 3 Cavidad Oral
      </p>
    </motion.div>
  );
}
