'use client';

// Fondo fijo: grid sutil + orbs de glow cian/magenta + viñeta.

export function NeonBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
      {/* Grid */}
      <div className="absolute inset-0 bg-grid-neon" />
      {/* Orbs de glow */}
      <div
        className="glow-orb h-[420px] w-[420px] opacity-25 float-slow"
        style={{ background: 'radial-gradient(circle, #00f0ff 0%, transparent 70%)', top: '-120px', left: '-100px' }}
      />
      <div
        className="glow-orb h-[380px] w-[380px] opacity-20"
        style={{ background: 'radial-gradient(circle, #ff2bd6 0%, transparent 70%)', top: '30%', right: '-140px' }}
      />
      <div
        className="glow-orb h-[460px] w-[460px] opacity-10"
        style={{ background: 'radial-gradient(circle, #00f0ff 0%, transparent 70%)', bottom: '-180px', left: '30%' }}
      />
      {/* Viñeta */}
      <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at 50% 40%, transparent 0%, rgba(2,4,10,0.55) 100%)' }} />
    </div>
  );
}
