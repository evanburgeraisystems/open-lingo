'use client';

import React, { useMemo } from 'react';

const PALETTE = [
  '#29B6F6',
  '#FFC800',
  '#06B6D4',
  '#FF9600',
  '#9370F5',
  '#FF4B4B',
] as const;

interface ConfettiParticle {
  id: number;
  leftPct: number;
  delaySec: number;
  durationSec: number;
  widthPx: number;
  heightPx: number;
  borderRadius: string;
  color: string;
  driftPx: number;
  spinDeg: number;
  tiltDeg: number;
}

/**
 * Deterministic linear congruential generator so confetti layout is
 * 100% consistent across renders with zero hydration mismatch.
 */
function createSeededRandom(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function ConfettiBurst({
  active,
  count = 36,
}: {
  active: boolean;
  count?: number;
}): React.JSX.Element | null {
  const safeCount = Math.max(0, Math.min(120, Math.round(count)));

  const particles = useMemo<ConfettiParticle[]>(() => {
    const rand = createSeededRandom(20260417 + safeCount * 37);
    const items: ConfettiParticle[] = [];

    for (let i = 0; i < safeCount; i += 1) {
      const shapeRoll = i % 3;
      const baseSize = 7 + Math.floor(rand() * 5);
      const widthPx = shapeRoll === 1 ? baseSize : baseSize + 2;
      const heightPx =
        shapeRoll === 0
          ? Math.round(baseSize * 1.65)
          : shapeRoll === 1
            ? baseSize
            : Math.round(baseSize * 1.15);
      const borderRadius =
        shapeRoll === 1 ? '9999px' : shapeRoll === 2 ? '2px' : '3px';

      // Spread evenly across viewport width with gentle jitter
      const lanePct = ((i + 0.5) / Math.max(1, safeCount)) * 96 + 2;
      const jitterPct = (rand() - 0.5) * 8;
      const leftPct = Math.max(1, Math.min(98, lanePct + jitterPct));

      const delaySec = Number((rand() * 0.65).toFixed(3));
      const durationSec = Number((1.85 + rand() * 1.25).toFixed(3));
      const driftPx = Math.round((rand() - 0.5) * 140);
      const spinDeg = (rand() > 0.5 ? 1 : -1) * (360 + Math.round(rand() * 480));
      const tiltDeg = Math.round((rand() - 0.5) * 40);

      items.push({
        id: i,
        leftPct: Number(leftPct.toFixed(2)),
        delaySec,
        durationSec,
        widthPx,
        heightPx,
        borderRadius,
        color: PALETTE[i % PALETTE.length],
        driftPx,
        spinDeg,
        tiltDeg,
      });
    }

    return items;
  }, [safeCount]);

  if (!active || safeCount === 0) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
    >
      <style>{`
        @keyframes ol-confetti-burst-fall {
          0% {
            opacity: 0;
            transform: translate3d(0, -24px, 0) rotate(var(--ol-tilt)) scale(0.7);
          }
          10% {
            opacity: 1;
            transform: translate3d(calc(var(--ol-drift) * 0.18), 6vh, 0) rotate(calc(var(--ol-spin) * 0.15)) scale(1.06);
          }
          78% {
            opacity: 1;
          }
          100% {
            opacity: 0;
            transform: translate3d(var(--ol-drift), 104vh, 0) rotate(var(--ol-spin)) scale(0.82);
          }
        }
        .ol-confetti-piece {
          position: absolute;
          top: -16px;
          will-change: transform, opacity;
          animation-name: ol-confetti-burst-fall;
          animation-timing-function: cubic-bezier(0.18, 0.72, 0.34, 1);
          animation-fill-mode: forwards;
        }
        @media (prefers-reduced-motion: reduce) {
          .ol-confetti-piece {
            animation-duration: 0.9s !important;
            opacity: 0 !important;
          }
        }
      `}</style>
      {particles.map((p) => {
        const style = {
          left: `${p.leftPct}%`,
          width: `${p.widthPx}px`,
          height: `${p.heightPx}px`,
          borderRadius: p.borderRadius,
          backgroundColor: p.color,
          animationDelay: `${p.delaySec}s`,
          animationDuration: `${p.durationSec}s`,
          '--ol-drift': `${p.driftPx}px`,
          '--ol-spin': `${p.spinDeg}deg`,
          '--ol-tilt': `${p.tiltDeg}deg`,
        } as React.CSSProperties;

        return <span key={p.id} className="ol-confetti-piece" style={style} />;
      })}
    </div>
  );
}
