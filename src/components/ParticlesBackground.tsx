import { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  isEmber: boolean;
  colorIdx: number;
  alpha: number;
}

const EMBER_RGB = ['59, 130, 246', '16, 185, 129', '239, 68, 68'];

export function ParticlesBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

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

    const count = width < 640 ? 42 : 74;
    const particles: Particle[] = Array.from({ length: count }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.45,
      vy: (Math.random() - 0.5) * 0.45 - 0.08,
      radius: idx % 4 === 0 ? Math.random() * 6 + 3.5 : Math.random() * 3 + 1.5,
      isEmber: idx % 4 === 0,
      colorIdx: idx % 3,
      alpha: Math.random() * 0.45 + 0.35,
    }));

    const drawFrame = () => {
      // Deep obsidian black canvas
      ctx.fillStyle = '#050508';
      ctx.fillRect(0, 0, width, height);

      // Subtle Blue, Green & Red radial aura
      const glow = ctx.createRadialGradient(
        width * 0.5,
        height * 0.16,
        24,
        width * 0.5,
        height * 0.16,
        Math.max(width, height) * 0.78
      );
      glow.addColorStop(0, 'rgba(37, 99, 235, 0.08)');
      glow.addColorStop(0.45, 'rgba(16, 185, 129, 0.05)');
      glow.addColorStop(0.75, 'rgba(239, 68, 68, 0.03)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      // Connection lines between nearby particles
      const maxDist = width < 640 ? 95 : 135;
      for (let i = 0; i < particles.length; i++) {
        const a = particles[i];
        for (let j = i + 1; j < particles.length; j++) {
          const b = particles[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < maxDist) {
            const lineAlpha = (1 - dist / maxDist) * 0.22;
            const rgb = EMBER_RGB[a.colorIdx];
            ctx.strokeStyle =
              a.isEmber || b.isEmber
                ? `rgba(${rgb}, ${lineAlpha})`
                : `rgba(82, 82, 91, ${lineAlpha + 0.08})`;
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // Draw black & blue/green/red ember particles
      for (const p of particles) {
        if (!prefersReducedMotion) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.x < -12) p.x = width + 12;
          if (p.x > width + 12) p.x = -12;
          if (p.y < -12) p.y = height + 12;
          if (p.y > height + 12) p.y = -12;
        }

        const rgb = EMBER_RGB[p.colorIdx];
        if (p.isEmber) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${rgb}, ${p.alpha * 0.78})`;
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fillStyle = '#0d0d12';
          ctx.fill();
          ctx.strokeStyle = `rgba(${rgb}, ${p.alpha * 0.42})`;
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
