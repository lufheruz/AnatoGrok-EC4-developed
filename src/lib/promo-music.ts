// ── AnatoGrok · Banda sonora sintetizada de la presentación (72s) ───────────
// Motor de música tecnológica/dinámica generado 100% con Web Audio API
// (sin archivos de audio). Sintetiza una pista de 1:12 a 120 BPM con:
// kick, hats, clap, bajo rodante, arpegio pluck con delay, pads y acentos
// de escena (whoosh + boom) sincronizados con el guion de la animación.
//
// Arquitectura: scheduler con lookahead (setInterval 25ms → programa eventos
// 120ms por delante sobre una rejilla de corcheas). Cadena master:
// [voices] → mixGain (mute) → outGain (fade final) → compressor → destination.

'use client';

const BPM = 120;
const EIGHTH = 60 / BPM / 2; // 0.25s
const STEPS_PER_BAR = 8;
const BAR = EIGHTH * STEPS_PER_BAR; // 2s
export const PROMO_TOTAL_SECONDS = 72;
const OUTRO_AT = 68; // dejan de programarse percusión/bajo
const FADE_END = 72.4;

/** Progresión Am · F · C · G (2 compases cada uno). */
interface Chord {
  name: string;
  bass: number;
  tones: number[];
}
const CHORDS: Chord[] = [
  { name: 'Am', bass: 55.0, tones: [220.0, 261.63, 329.63, 440.0] }, // A3 C4 E4 A4
  { name: 'F', bass: 43.65, tones: [174.61, 220.0, 261.63, 349.23] }, // F3 A3 C4 F4
  { name: 'C', bass: 65.41, tones: [261.63, 329.63, 392.0, 523.25] }, // C4 E4 G4 C5
  { name: 'G', bass: 49.0, tones: [196.0, 246.94, 293.66, 392.0] }, // G3 B3 D4 G4
];

/** Acentos (whoosh + boom) en cada cambio de escena del guion. */
const SCENE_ACCENTS = [4, 10, 16, 25, 32, 40, 47, 54, 62];
const FINAL_HIT_AT = 68;

class PromoMusicEngine {
  private ctx: AudioContext | null = null;
  private mixGain: GainNode | null = null; // control de mute del usuario
  private outGain: GainNode | null = null; // fade de salida
  private delaySend: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private t0 = 0; // tiempo ctx del inicio de la pista
  private step = 0; // próxima corchea a programar
  private nextTime = 0; // tiempo ctx de esa corchea
  private running = false;
  private muted = false;

  /** Inicia la pista (debe llamarse dentro de un gesto del usuario). */
  start() {
    if (this.running) return;
    this.teardown(); // por si quedó un contexto anterior

    const AC =
      typeof window === 'undefined'
        ? null
        : window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;

    try {
      this.ctx = new AC();
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      this.ctx = null;
      return;
    }
    const ctx = this.ctx;

    // ── Cadena master ──────────────────────────────────────────────────
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 24;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.18;

    this.outGain = ctx.createGain();
    this.outGain.gain.value = 0.62;
    this.mixGain = ctx.createGain();
    this.mixGain.gain.value = this.muted ? 0 : 0.9;

    this.mixGain.connect(this.outGain);
    this.outGain.connect(compressor);
    compressor.connect(ctx.destination);

    // Bus de delay para el arpegio (corchea punteada = 0.375s @ 120bpm)
    const delay = ctx.createDelay(1.5);
    delay.delayTime.value = 0.375;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.3;
    const wet = ctx.createGain();
    wet.gain.value = 0.22;
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(wet);
    wet.connect(this.mixGain);
    this.delaySend = ctx.createGain();
    this.delaySend.gain.value = 1;
    this.delaySend.connect(delay);

    // Buffer de ruido blanco reutilizable
    const len = Math.floor(ctx.sampleRate * 1.5);
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    // ── Reloj y eventos fijos ──────────────────────────────────────────
    this.t0 = ctx.currentTime + 0.08;
    this.step = 0;
    this.nextTime = this.t0;
    this.running = true;

    // Pad inicial + riser de 4s de intro
    this.pad(this.t0, CHORDS[0].tones, 4.4);
    this.riser(this.t0, 3.9);

    // Acentos de escena
    for (const at of SCENE_ACCENTS) {
      this.swoosh(this.t0 + at);
      this.boom(this.t0 + at, 0.42);
    }
    // Golpe final + acorde de cierre + fade
    this.boom(this.t0 + FINAL_HIT_AT, 0.9);
    this.splash(this.t0 + FINAL_HIT_AT);
    this.pad(this.t0 + FINAL_HIT_AT, CHORDS[0].tones, 4.2, 0.05);
    if (this.outGain) {
      const g = this.outGain.gain;
      g.setValueAtTime(g.value, this.t0 + FINAL_HIT_AT + 0.9);
      g.linearRampToValueAtTime(0.0001, this.t0 + FADE_END);
    }

    this.timer = setInterval(() => this.tick(), 25);
    this.tick();
  }

  /** Detiene la música (cierre del overlay). Idempotente. */
  stop() {
    if (!this.running) return;
    this.running = false;
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    const ctx = this.ctx;
    const mix = this.mixGain;
    if (ctx && mix) {
      const t = ctx.currentTime;
      try {
        mix.gain.cancelScheduledValues(t);
        mix.gain.setValueAtTime(mix.gain.value, t);
        mix.gain.linearRampToValueAtTime(0.0001, t + 0.22);
      } catch {
        /* noop */
      }
    }
    this.teardownSoon();
  }

  setMuted(v: boolean) {
    this.muted = v;
    const ctx = this.ctx;
    const mix = this.mixGain;
    if (!ctx || !mix) return;
    try {
      const t = ctx.currentTime;
      mix.gain.cancelScheduledValues(t);
      mix.gain.setValueAtTime(mix.gain.value, t);
      mix.gain.linearRampToValueAtTime(v ? 0.0001 : 0.9, t + 0.08);
    } catch {
      /* noop */
    }
  }

  isMuted() {
    return this.muted;
  }

  // ── Scheduler ──────────────────────────────────────────────────────────

  private tick() {
    const ctx = this.ctx;
    if (!ctx || !this.running) return;
    while (this.nextTime < ctx.currentTime + 0.12) {
      this.scheduleStep(this.step, this.nextTime);
      this.step++;
      this.nextTime += EIGHTH;
      const trackT = this.nextTime - this.t0;
      if (trackT > OUTRO_AT + 0.3) {
        // Todo lo rítmico ya está programado; el fade hace el resto.
        if (this.timer !== null) {
          clearInterval(this.timer);
          this.timer = null;
        }
        return;
      }
    }
  }

  private scheduleStep(step: number, when: number) {
    const t = when - this.t0; // posición dentro de la pista (s)
    if (t >= OUTRO_AT) return;

    const bar = Math.floor(step / STEPS_PER_BAR);
    const sib = step % STEPS_PER_BAR;
    const chord = CHORDS[Math.floor(bar / 2) % CHORDS.length];

    // Niveles de intensidad por sección del guion
    // 0 = intro · 1 = base · 2 = pleno · 3 = clímax (CTA)
    const level: 0 | 1 | 2 | 3 =
      t < 4 ? 0 : t < 16 ? 1 : t < 32 ? 2 : t < 47 ? 2 : t < 54 ? 1 : 3;

    if (level === 0) {
      // Intro: latido suave cada 2s
      if (sib === 0) this.kick(when, 0.42);
      return;
    }

    // ── Percusión ────────────────────────────────────────────────────────
    if (sib === 0 || sib === 2 || sib === 4 || sib === 6) this.kick(when, 1);
    if (sib === 1 || sib === 3 || sib === 5 || sib === 7) this.hat(when, 0.5, false);
    if (level === 3) {
      // Clímax: hats en todas las corcheas + open hat al final del compás
      if (sib === 0 || sib === 2 || sib === 4 || sib === 6) this.hat(when, 0.3, false);
      if (sib === 7 && bar % 2 === 1) this.hat(when, 0.42, true);
    }
    if (level >= 2 && (sib === 2 || sib === 6)) this.clap(when, 0.4);

    // ── Bajo rodante (corcheas) ─────────────────────────────────────────
    const octaveUp = sib === 7 || (level === 3 && sib === 3);
    this.bass(when, chord.bass * (octaveUp ? 2 : 1), EIGHTH * 0.92, sib % 2 === 0 ? 0.5 : 0.36);

    // ── Arpegio pluck ────────────────────────────────────────────────────
    const ARP_PATTERN = [0, 2, 1, 3, 0, 2, 1, 3];
    const idx = ARP_PATTERN[sib] % chord.tones.length;
    let freq = chord.tones[idx];
    if (level === 3 && (sib === 3 || sib === 7)) freq *= 2;
    this.pluck(when, freq, level === 1 ? 0.16 : 0.22);

    // ── Pads (cada 2 compases) ───────────────────────────────────────────
    if (sib === 0 && bar % 2 === 0 && t < 66) {
      this.pad(when, chord.tones, BAR * 2.1);
    }
  }

  // ── Voces sintéticas ────────────────────────────────────────────────────

  private kick(when: number, vel: number) {
    const ctx = this.ctx;
    if (!ctx || !this.mixGain) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, when);
    osc.frequency.exponentialRampToValueAtTime(46, when + 0.11);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(0.85 * vel, when + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.16);
    osc.connect(g);
    g.connect(this.mixGain);
    osc.start(when);
    osc.stop(when + 0.2);
  }

  private hat(when: number, vel: number, open: boolean) {
    const ctx = this.ctx;
    if (!ctx || !this.mixGain || !this.noiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7200;
    const g = ctx.createGain();
    const dur = open ? 0.2 : 0.035;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(0.16 * vel, when + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.mixGain);
    src.start(when, Math.random() * 0.4, dur + 0.05);
  }

  private clap(when: number, vel: number) {
    const ctx = this.ctx;
    if (!ctx || !this.mixGain || !this.noiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1900;
    bp.Q.value = 1.1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(0.2 * vel, when + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.14);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.mixGain);
    src.start(when, Math.random() * 0.4, 0.2);
  }

  private bass(when: number, freq: number, dur: number, vel: number) {
    const ctx = this.ctx;
    if (!ctx || !this.mixGain) return;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, when);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 260;
    lp.Q.value = 5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(vel, when + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.mixGain);
    osc.start(when);
    osc.stop(when + dur + 0.05);
  }

  private pluck(when: number, freq: number, vel: number) {
    const ctx = this.ctx;
    if (!ctx || !this.mixGain || !this.delaySend) return;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, when);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2600, when);
    lp.frequency.exponentialRampToValueAtTime(700, when + 0.16);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(vel, when + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.18);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.mixGain);
    g.connect(this.delaySend);
    osc.start(when);
    osc.stop(when + 0.22);
  }

  private pad(when: number, freqs: number[], dur: number, level = 0.045) {
    const ctx = this.ctx;
    if (!ctx || !this.mixGain) return;
    for (const f of freqs) {
      for (const detune of [-7, 7]) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = f;
        osc.detune.value = detune;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 880;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, when);
        g.gain.linearRampToValueAtTime(level, when + 0.9);
        g.gain.setValueAtTime(level, when + dur - 1.1);
        g.gain.linearRampToValueAtTime(0.0001, when + dur);
        osc.connect(lp);
        lp.connect(g);
        g.connect(this.mixGain);
        osc.start(when);
        osc.stop(when + dur + 0.1);
      }
    }
  }

  private riser(when: number, dur: number) {
    const ctx = this.ctx;
    if (!ctx || !this.mixGain || !this.noiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(240, when);
    bp.frequency.exponentialRampToValueAtTime(5600, when + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(0.15, when + dur * 0.85);
    g.gain.linearRampToValueAtTime(0.0001, when + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.mixGain);
    src.start(when);
    src.stop(when + dur + 0.1);
  }

  private swoosh(when: number) {
    const ctx = this.ctx;
    if (!ctx || !this.mixGain || !this.noiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(3200, when);
    bp.frequency.exponentialRampToValueAtTime(320, when + 0.38);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(0.12, when + 0.08);
    g.gain.linearRampToValueAtTime(0.0001, when + 0.4);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.mixGain);
    src.start(when, Math.random() * 0.3, 0.5);
  }

  private boom(when: number, vel: number) {
    const ctx = this.ctx;
    if (!ctx || !this.mixGain) return;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, when);
    osc.frequency.exponentialRampToValueAtTime(34, when + 0.45);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(vel, when + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.55);
    osc.connect(g);
    g.connect(this.mixGain);
    osc.start(when);
    osc.stop(when + 0.6);
  }

  private splash(when: number) {
    const ctx = this.ctx;
    if (!ctx || !this.mixGain || !this.noiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(6000, when);
    lp.frequency.exponentialRampToValueAtTime(500, when + 1.6);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(0.14, when + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 1.7);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.mixGain);
    src.start(when, 0, 1.8);
  }

  // ── Limpieza ────────────────────────────────────────────────────────────

  private teardown() {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    const ctx = this.ctx;
    this.ctx = null;
    this.mixGain = null;
    this.outGain = null;
    this.delaySend = null;
    this.noiseBuf = null;
    this.running = false;
    if (ctx) {
      void ctx
        .close()
        .catch(() => undefined);
    }
  }

  private teardownSoon() {
    const ctx = this.ctx;
    this.ctx = null;
    this.mixGain = null;
    this.outGain = null;
    this.delaySend = null;
    this.noiseBuf = null;
    if (ctx) {
      window.setTimeout(() => {
        void ctx
          .close()
          .catch(() => undefined);
      }, 400);
    }
  }
}

export const promoMusic = new PromoMusicEngine();
