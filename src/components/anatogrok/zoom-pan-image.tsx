'use client';

// ── AnatoGrok · ZoomPanImage ───────────────────────────────────────────────
// Imagen con zoom (rueda del mouse / pinch / botones) y pan (arrastrar).
// · Zoom hacia el cursor con la rueda (listener no-pasivo, no scrollea la página).
// · Pan con arrastre (pointer events + setPointerCapture).
// · Pinch-to-zoom táctil (dos dedos).
// · Doble clic/tap: alterna 1x ↔ 2.5x. Botones −/%/+ y reset.
// · Clamp de límites para no perder la imagen. Lazy loading + skeleton shimmer.

import { useCallback, useEffect, useRef, useState } from 'react';
import { Minus, Plus, Maximize2, Loader2 } from 'lucide-react';

interface ZoomPanImageProps {
  src: string;
  alt: string;
  className?: string;
  /** Altura del contenedor (debe ser h-* para que object-contain funcione). */
  heightClass?: string;
  maxScale?: number;
  priority?: boolean;
}

interface Pos {
  x: number;
  y: number;
}

export function ZoomPanImage({
  src,
  alt,
  className = '',
  heightClass = 'h-[42vh] sm:h-[48vh] lg:h-[58vh]',
  maxScale = 8,
  priority = false,
}: ZoomPanImageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  const [scale, setScale] = useState(1);
  const [pos, setPos] = useState<Pos>({ x: 0, y: 0 });
  const [loaded, setLoaded] = useState(false);
  const [smooth, setSmooth] = useState(false);
  const [dragging, setDragging] = useState(false);

  // Refs espejo para handlers no-reactivos (evitan stale closures)
  const scaleRef = useRef(1);
  const posRef = useRef<Pos>({ x: 0, y: 0 });
  useEffect(() => { scaleRef.current = scale; }, [scale]);
  useEffect(() => { posRef.current = pos; }, [pos]);

  /** Tamaño del contenido imagen ajustado (object-contain) para el clamp. */
  const fitRef = useRef({ w: 0, h: 0 });
  const pointers = useRef(new Map<number, Pos>());
  const pinchRef = useRef<{ dist: number; scale: number; mid: Pos; t: Pos } | null>(null);
  const lastSingle = useRef<Pos | null>(null);

  const computeFit = useCallback(() => {
    const img = imgRef.current;
    const c = containerRef.current;
    if (!img || !c) return;
    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    if (!nw || !nh) return;
    const cw = c.clientWidth;
    const ch = c.clientHeight;
    if (!cw || !ch) return;
    const ratio = nw / nh;
    const boxRatio = cw / ch;
    fitRef.current = ratio > boxRatio ? { w: cw, h: cw / ratio } : { w: ch * ratio, h: ch };
  }, []);

  const clampPos = useCallback((x: number, y: number, s: number): Pos => {
    const c = containerRef.current;
    const { w, h } = fitRef.current;
    if (!c || !w || !h) return { x: 0, y: 0 };
    const cw = c.clientWidth;
    const ch = c.clientHeight;
    const maxX = w * s > cw ? (w * s - cw) / 2 : 0;
    const maxY = h * s > ch ? (h * s - ch) / 2 : 0;
    return {
      x: Math.min(maxX, Math.max(-maxX, x)),
      y: Math.min(maxY, Math.max(-maxY, y)),
    };
  }, []);

  /** Zoom manteniendo fijo el punto (px, py) del contenedor. */
  const zoomAt = useCallback(
    (px: number, py: number, nextScale: number, useSmooth = false) => {
      const c = containerRef.current;
      if (!c) return;
      const s = Math.min(maxScale, Math.max(1, nextScale));
      const prevS = scaleRef.current || 1;
      const p = posRef.current;
      let nx = 0;
      let ny = 0;
      if (s !== 1 && prevS !== 0) {
        const cx = c.clientWidth / 2;
        const cy = c.clientHeight / 2;
        const rx = px - cx - p.x;
        const ry = py - cy - p.y;
        nx = px - cx - (rx * s) / prevS;
        ny = py - cy - (ry * s) / prevS;
      }
      setSmooth(useSmooth);
      setScale(s);
      setPos(clampPos(nx, ny, s));
    },
    [clampPos, maxScale],
  );

  // Reset al cambiar la imagen (ajuste de estado en fase de render — patrón
  // recomendado por React para "ajustar estado cuando cambia una prop")
  const [prevSrc, setPrevSrc] = useState(src);
  if (prevSrc !== src) {
    setPrevSrc(src);
    setScale(1);
    setPos({ x: 0, y: 0 });
    setLoaded(false);
  }
  // Los refs espejo (scale/pos) se sincronizan vía efectos; los punteros
  // activos se limpian en un efecto al cambiar la fuente.
  useEffect(() => {
    pointers.current.clear();
    pinchRef.current = null;
  }, [src]);

  // Listener de rueda no-pasivo (para preventDefault)
  useEffect(() => {
    const c = containerRef.current;
    if (!c) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (!loaded) return;
      const rect = c.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const prevS = scaleRef.current || 1;
      const factor = Math.exp(-e.deltaY * 0.0014);
      const s = Math.min(maxScale, Math.max(1, prevS * factor));
      let nx = 0;
      let ny = 0;
      if (s !== 1) {
        const cx = c.clientWidth / 2;
        const cy = c.clientHeight / 2;
        const p = posRef.current;
        const rx = px - cx - p.x;
        const ry = py - cy - p.y;
        nx = px - cx - (rx * s) / prevS;
        ny = py - cy - (ry * s) / prevS;
      }
      setSmooth(false);
      setScale(s);
      setPos(clampPos(nx, ny, s));
    };
    c.addEventListener('wheel', onWheel, { passive: false });
    return () => c.removeEventListener('wheel', onWheel);
  }, [loaded, clampPos, maxScale]);

  // ResizeObserver para re-fit y re-clamp
  useEffect(() => {
    const c = containerRef.current;
    if (!c) return;
    const ro = new ResizeObserver(() => {
      computeFit();
      setPos(clampPos(posRef.current.x, posRef.current.y, scaleRef.current));
    });
    ro.observe(c);
    return () => ro.disconnect();
  }, [computeFit, clampPos]);

  const onPointerDown = (e: React.PointerEvent) => {
    if (!loaded) return;
    const c = containerRef.current;
    if (!c) return;
    try { c.setPointerCapture(e.pointerId); } catch { /* noop */ }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) {
      setDragging(scaleRef.current > 1);
      lastSingle.current = { x: e.clientX, y: e.clientY };
    } else if (pointers.current.size === 2) {
      const [p1, p2] = [...pointers.current.values()];
      pinchRef.current = {
        dist: Math.hypot(p1.x - p2.x, p1.y - p2.y) || 1,
        scale: scaleRef.current,
        mid: { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 },
        t: posRef.current,
      };
      setDragging(false);
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const c = containerRef.current;
    if (!c || !pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // Pinch (dos dedos)
    if (pointers.current.size === 2 && pinchRef.current) {
      const [p1, p2] = [...pointers.current.values()];
      const dist = Math.hypot(p1.x - p2.x, p1.y - p2.y) || 1;
      const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
      const s = Math.min(maxScale, Math.max(1, pinchRef.current.scale * (dist / pinchRef.current.dist)));
      const dMid = { x: mid.x - pinchRef.current.mid.x, y: mid.y - pinchRef.current.mid.y };
      setSmooth(false);
      setScale(s);
      setPos(clampPos(pinchRef.current.t.x + dMid.x, pinchRef.current.t.y + dMid.y, s));
      return;
    }

    // Pan (un dedo / mouse) — solo con zoom activo
    if (pointers.current.size === 1 && lastSingle.current && scaleRef.current > 1) {
      const dx = e.clientX - lastSingle.current.x;
      const dy = e.clientY - lastSingle.current.y;
      lastSingle.current = { x: e.clientX, y: e.clientY };
      setSmooth(false);
      setPos((p) => clampPos(p.x + dx, p.y + dy, scaleRef.current));
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinchRef.current = null;
    if (pointers.current.size === 0) {
      setDragging(false);
      lastSingle.current = null;
    }
  };

  const onDoubleClick = (e: React.MouseEvent) => {
    if (!loaded) return;
    const c = containerRef.current;
    if (!c) return;
    const rect = c.getBoundingClientRect();
    if (scaleRef.current > 1.2) {
      setSmooth(true);
      setScale(1);
      setPos({ x: 0, y: 0 });
    } else {
      zoomAt(e.clientX - rect.left, e.clientY - rect.top, 2.5, true);
    }
  };

  const onKey = (e: React.KeyboardEvent) => {
    const c = containerRef.current;
    if (!c || !loaded) return;
    const step = 40;
    const cx = c.clientWidth / 2;
    const cy = c.clientHeight / 2;
    if (e.key === '+' || e.key === '=') {
      zoomAt(cx, cy, scaleRef.current * 1.25, true);
      e.preventDefault();
    } else if (e.key === '-' || e.key === '_') {
      zoomAt(cx, cy, scaleRef.current / 1.25, true);
      e.preventDefault();
    } else if (e.key === 'ArrowLeft') {
      setSmooth(false); setPos((p) => clampPos(p.x - step, p.y, scaleRef.current)); e.preventDefault();
    } else if (e.key === 'ArrowRight') {
      setSmooth(false); setPos((p) => clampPos(p.x + step, p.y, scaleRef.current)); e.preventDefault();
    } else if (e.key === 'ArrowUp') {
      setSmooth(false); setPos((p) => clampPos(p.x, p.y - step, scaleRef.current)); e.preventDefault();
    } else if (e.key === 'ArrowDown') {
      setSmooth(false); setPos((p) => clampPos(p.x, p.y + step, scaleRef.current)); e.preventDefault();
    } else if (e.key === '0') {
      setSmooth(true); setScale(1); setPos({ x: 0, y: 0 });
    }
  };

  const handleLoad = () => {
    setLoaded(true);
    computeFit();
  };

  const reset = () => {
    setSmooth(true);
    setScale(1);
    setPos({ x: 0, y: 0 });
  };

  const zoomBtn = (factor: number) => {
    const c = containerRef.current;
    if (!c) return;
    zoomAt(c.clientWidth / 2, c.clientHeight / 2, scaleRef.current * factor, true);
  };

  const cursor = scale > 1 ? (dragging ? 'grabbing' : 'grab') : 'zoom-in';

  return (
    <div
      className={`zoom-pan-container relative overflow-hidden rounded-xl border border-neon-cyan/25 bg-[#02040a] focus-visible:ring-2 focus-visible:ring-ring ${heightClass} ${className}`}
      ref={containerRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={onDoubleClick}
      onKeyDown={onKey}
      tabIndex={0}
      role="figure"
      aria-label={`Imagen interactiva: ${alt}. Rueda o botones para zoom, arrastra para mover, tecla 0 para restablecer.`}
    >
      {/* Skeleton shimmer */}
      {!loaded && (
        <div className="absolute inset-0 flex items-center justify-center shimmer">
          <Loader2 className="h-6 w-6 text-neon-cyan/60 animate-spin" aria-hidden />
        </div>
      )}

      <img
        ref={imgRef}
        src={src}
        alt={alt}
        draggable={false}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        onLoad={handleLoad}
        className={`h-full w-full select-none object-contain outline-none transition-opacity duration-500 ${loaded ? 'opacity-100' : 'opacity-0'}`}
        style={{
          transform: `translate(${pos.x}px, ${pos.y}px) scale(${scale})`,
          transformOrigin: 'center center',
          transition: smooth && !dragging ? 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none',
          cursor,
          willChange: 'transform',
        }}
      />

      {/* Controles de zoom */}
      <div className="absolute bottom-2 right-2 z-10 flex items-center gap-1 rounded-lg border border-neon-cyan/25 bg-black/60 backdrop-blur-sm p-1">
        <button
          type="button"
          aria-label="Alejar imagen"
          onClick={(e) => { e.stopPropagation(); zoomBtn(1 / 1.3); }}
          className="flex h-8 w-8 items-center justify-center rounded-md text-neon-cyan/80 hover:bg-neon-cyan/15 hover:text-neon-cyan transition-colors"
        >
          <Minus className="h-4 w-4" />
        </button>
        <span className="min-w-[3.2rem] text-center font-mono text-[11px] text-neon-cyan/70" aria-live="off">
          {Math.round(scale * 100)}%
        </span>
        <button
          type="button"
          aria-label="Acercar imagen"
          onClick={(e) => { e.stopPropagation(); zoomBtn(1.3); }}
          className="flex h-8 w-8 items-center justify-center rounded-md text-neon-cyan/80 hover:bg-neon-cyan/15 hover:text-neon-cyan transition-colors"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          aria-label="Restablecer vista"
          onClick={(e) => { e.stopPropagation(); reset(); }}
          className="flex h-8 w-8 items-center justify-center rounded-md text-neon-magenta/80 hover:bg-neon-magenta/15 hover:text-neon-magenta transition-colors"
        >
          <Maximize2 className="h-4 w-4" />
        </button>
      </div>

      {/* Hint */}
      {loaded && scale === 1 && !dragging && (
        <div className="pointer-events-none absolute bottom-2 left-2 z-10 rounded-md border border-neon-cyan/15 bg-black/50 px-2 py-1 font-mono text-[10px] text-neon-cyan/50 backdrop-blur-sm">
          rueda = zoom · arrastrar = pan
        </div>
      )}
    </div>
  );
}
