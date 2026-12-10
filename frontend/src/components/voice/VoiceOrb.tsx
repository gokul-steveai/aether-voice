import { useEffect, useRef } from 'react';

import type { VoiceState } from '../../types/api';

interface VoiceOrbProps {
  state: VoiceState;
  size?: number;
  audioLevel?: number;
}

const STATE_PALETTE: Record<
  VoiceState,
  { primary: string; secondary: string; ring: string }
> = {
  idle: {
    primary: '#6366f1',
    secondary: '#22d3ee',
    ring: 'rgba(99, 102, 241, 0.35)',
  },
  listening: {
    primary: '#10b981',
    secondary: '#22d3ee',
    ring: 'rgba(16, 185, 129, 0.45)',
  },
  thinking: {
    primary: '#a855f7',
    secondary: '#6366f1',
    ring: 'rgba(168, 85, 247, 0.45)',
  },
  speaking: {
    primary: '#38bdf8',
    secondary: '#818cf8',
    ring: 'rgba(56, 189, 248, 0.48)',
  },
};

export function VoiceOrb({ state, size = 72, audioLevel = 0 }: VoiceOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    let rafId = 0;
    const start = performance.now();

    const render = (now: number) => {
      const t = (now - start) / 1000;
      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2;
      const palette = STATE_PALETTE[state];

      const speed =
        state === 'thinking'
          ? 3.4
          : state === 'listening'
            ? 2.8
            : state === 'speaking'
              ? 3.0
              : 1.15;

      const energy = reducedMotion
        ? 0
        : state === 'listening'
          ? 0.08 + audioLevel * 0.22
          : state === 'speaking'
            ? 0.12 + Math.abs(Math.sin(t * 6)) * 0.1
            : state === 'thinking'
              ? 0.09
              : 0.04;

      const baseR = size * 0.25;
      const pulseR = baseR * (1 + Math.sin(t * speed) * energy);

      // Outer atmospheric halo
      const halo = ctx.createRadialGradient(
        cx,
        cy,
        baseR * 0.35,
        cx,
        cy,
        size * 0.49
      );
      halo.addColorStop(0, `${palette.primary}66`);
      halo.addColorStop(0.5, `${palette.secondary}24`);
      halo.addColorStop(1, 'transparent');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.49, 0, Math.PI * 2);
      ctx.fill();

      // Harmonic wave rings (visible for medium/large orbs)
      if (size >= 48) {
        for (let ring = 0; ring < 2; ring += 1) {
          const ringBase = baseR * (1.28 + ring * 0.24);
          ctx.beginPath();
          const points = 48;
          for (let i = 0; i <= points; i += 1) {
            const angle = (i / points) * Math.PI * 2;
            const wave = reducedMotion
              ? 0
              : Math.sin(angle * (3 + ring) + t * (speed + ring * 0.8)) *
                (size * (0.014 + energy * 0.055));
            const r = ringBase + wave;
            const x = cx + Math.cos(angle) * r;
            const y = cy + Math.sin(angle) * r;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.closePath();
          ctx.strokeStyle = palette.ring;
          ctx.lineWidth = ring === 0 ? 1.4 : 1;
          ctx.stroke();
        }
      }

      // Inner luminous orb
      const grad = ctx.createLinearGradient(
        cx - pulseR,
        cy - pulseR,
        cx + pulseR,
        cy + pulseR
      );
      grad.addColorStop(0, palette.primary);
      grad.addColorStop(1, palette.secondary);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(4, pulseR), 0, Math.PI * 2);
      ctx.fill();

      // Subtle specular highlight
      const spec = ctx.createRadialGradient(
        cx - pulseR * 0.3,
        cy - pulseR * 0.3,
        1,
        cx,
        cy,
        pulseR
      );
      spec.addColorStop(0, 'rgba(255, 255, 255, 0.38)');
      spec.addColorStop(0.45, 'rgba(255, 255, 255, 0.05)');
      spec.addColorStop(1, 'transparent');
      ctx.fillStyle = spec;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(4, pulseR), 0, Math.PI * 2);
      ctx.fill();

      if (!reducedMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [audioLevel, size, state]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size, display: 'block' }}
      aria-label={`Voice assistant is ${state}`}
    />
  );
}
