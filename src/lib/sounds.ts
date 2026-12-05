// ── AnatoGrok · Sonidos sutiles (Web Audio API) ────────────────────────────
// Beeps generados sintéticamente (sin archivos de audio). El AudioContext se
// crea perezosamente tras la primera interacción del usuario (política de
// autoplay). Volumen bajo y envelopes suaves.

'use client';

let ctx: AudioContext | null = null;
let enabled = true;

export function setSoundEnabled(v: boolean) {
  enabled = v;
}
export function isSoundEnabled() {
  return enabled;
}

function ensureCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

interface BeepOpts {
  freq?: number;
  dur?: number;
  type?: OscillatorType;
  gain?: number;
  delay?: number;
  slideTo?: number;
}

function beep({ freq = 880, dur = 0.09, type = 'sine', gain = 0.05, delay = 0, slideTo }: BeepOpts) {
  if (!enabled) return;
  const ac = ensureCtx();
  if (!ac) return;
  try {
    const t0 = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  } catch {
    /* silencio */
  }
}

/** Desbloquea el AudioContext tras un gesto del usuario. */
export function unlockAudio() {
  ensureCtx();
}

export const sounds = {
  /** Click genérico de botón (muy sutil). */
  click: () => beep({ freq: 660, dur: 0.05, gain: 0.03, type: 'triangle' }),

  /** Tick del countdown inicial 5→1. */
  countdownTick: () => beep({ freq: 520, dur: 0.07, gain: 0.045, type: 'square' }),

  /** Inicio del examen tras el countdown. */
  countdownGo: () => {
    beep({ freq: 700, dur: 0.1, gain: 0.05, type: 'sawtooth' });
    beep({ freq: 1050, dur: 0.14, gain: 0.05, type: 'sine', delay: 0.1 });
  },

  /** Etapas del timer 40s: verde→amarillo y amarillo→rojo. */
  timerYellow: () => beep({ freq: 880, dur: 0.09, gain: 0.04, type: 'sine' }),
  timerRed: () => beep({ freq: 620, dur: 0.11, gain: 0.045, type: 'square' }),

  /** Últimos 3s del timer. */
  timerFinalTick: () => beep({ freq: 980, dur: 0.05, gain: 0.035, type: 'sine' }),

  /** Tiempo agotado. */
  timeUp: () => beep({ freq: 300, dur: 0.3, gain: 0.05, type: 'sawtooth', slideTo: 120 }),

  /** Validación correcta (dos tonos ascendentes). */
  correct: () => {
    beep({ freq: 740, dur: 0.08, gain: 0.05, type: 'sine' });
    beep({ freq: 1108, dur: 0.12, gain: 0.05, type: 'sine', delay: 0.08 });
  },

  /** Validación parcial. */
  partial: () => beep({ freq: 620, dur: 0.12, gain: 0.045, type: 'triangle' }),

  /** Validación incorrecta (buzzer bajo y corto). */
  incorrect: () => beep({ freq: 220, dur: 0.16, gain: 0.045, type: 'sawtooth' }),

  /** Fin del examen (arpegio). */
  finish: () => {
    beep({ freq: 523, dur: 0.1, gain: 0.045, type: 'sine' });
    beep({ freq: 659, dur: 0.1, gain: 0.045, type: 'sine', delay: 0.11 });
    beep({ freq: 784, dur: 0.16, gain: 0.05, type: 'sine', delay: 0.22 });
  },
};
