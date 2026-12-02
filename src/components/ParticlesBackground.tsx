import { useEffect, useRef } from 'react';
import { useTheme } from '../context/ThemeContext';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  isSolidBlack: boolean;
  alpha: number;
}

export function ParticlesBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { theme } = useTheme();
  const themeRef = useRef(theme);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let animationId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const count = width < 640 ? 44 : 78;
    const particles: Particle[] = Array.from({ length: count }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.48,
      vy: (Math.random() - 0.5) * 0.48 - 0.08,
      radius: idx % 4 === 0 ? Math.random() * 6.5 + 3.5 : Math.random() * 3.5 + 1.8,
      isSolidBlack: idx % 3 !== 0,
      alpha: Math.random() * 0.45 + 0.45,
    }));

    const drawFrame = () => {
      const isDark = themeRef.current === 'dark';

      // Smooth White -> Green -> Yellow -> Blue gradient (light vs deep dark shade)
      const baseGrad = ctx.createLinearGradient(0, 0, width, height);
      if (isDark) {
        baseGrad.addColorStop(0, '#1e293b'); // Deep Silver-White Slate
        baseGrad.addColorStop(0.34, '#064e3b'); // Deep Emerald Green
        baseGrad.addColorStop(0.68, '#423306'); // Deep Golden Yellow
        baseGrad.addColorStop(1, '#0f2557'); // Deep Royal Blue
      } else {
        baseGrad.addColorStop(0, '#f8fafc'); // Crisp White
        baseGrad.addColorStop(0.34, '#10b981'); // Emerald Green
        baseGrad.addColorStop(0.68, '#facc15'); // Golden Yellow
        baseGrad.addColorStop(1, '#1d4ed8'); // Royal Blue
      }
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, width, height);

      // Soft multi-color mesh depth overlays
      const topWhiteGlow = ctx.createRadialGradient(
        width * 0.12,
        height * 0.12,
        10,
        width * 0.12,
        height * 0.12,
        Math.max(width, height) * 0.55
      );
      topWhiteGlow.addColorStop(0, isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(255, 255, 255, 0.55)');
      topWhiteGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = topWhiteGlow;
      ctx.fillRect(0, 0, width, height);

      const bottomBlueGlow = ctx.createRadialGradient(
        width * 0.88,
        height * 0.88,
        20,
        width * 0.88,
        height * 0.88,
        Math.max(width, height) * 0.65
      );
      bottomBlueGlow.addColorStop(0, isDark ? 'rgba(37, 99, 235, 0.28)' : 'rgba(30, 64, 175, 0.45)');
      bottomBlueGlow.addColorStop(1, 'rgba(30, 64, 175, 0)');
      ctx.fillStyle = bottomBlueGlow;
      ctx.fillRect(0, 0, width, height);

      if (isDark) {
        ctx.fillStyle = 'rgba(4, 5, 10, 0.42)';
        ctx.fillRect(0, 0, width, height);
      } else {
        ctx.fillStyle = 'rgba(5, 5, 10, 0.14)';
        ctx.fillRect(0, 0, width, height);
      }

      // Connecting lines between nearby particles
      const maxDist = width < 640 ? 95 : 135;
      for (let i = 0; i < particles.length; i++) {
        const a = particles[i];
        for (let j = i + 1; j < particles.length; j++) {
          const b = particles[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < maxDist) {
            const lineAlpha = (1 - dist / maxDist) * 0.26;
            ctx.strokeStyle = isDark
              ? `rgba(148, 163, 184, ${lineAlpha})`
              : `rgba(9, 9, 14, ${lineAlpha})`;
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // Draw animated black particles
      for (const p of particles) {
        if (!prefersReducedMotion) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.x < -12) p.x = width + 12;
          if (p.x > width + 12) p.x = -12;
          if (p.y < -12) p.y = height + 12;
          if (p.y > height + 12) p.y = -12;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        if (p.isSolidBlack) {
          ctx.fillStyle = `rgba(9, 9, 14, ${p.alpha})`;
          ctx.fill();
          if (isDark) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
        } else {
          ctx.fillStyle = 'rgba(9, 9, 14, 0.72)';
          ctx.fill();
          ctx.strokeStyle = isDark ? 'rgba(52, 211, 153, 0.45)' : 'rgba(255, 255, 255, 0.45)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      if (!prefersReducedMotion) {
        animationId = window.requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();

    return () => {
      window.removeEventListener('resize', resize);
      if (animationId) window.cancelAnimationFrame(animationId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
}
