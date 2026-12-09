import React, { useEffect, useRef } from 'react';
import { COLORS } from '../config';

/**
 * Interactive minimalist hero diorama for the Title screen.
 * Shows stylized interlocking deep-navy & cobalt arrows smoothly breathing
 * and sliding on a tactile board centerpiece without needing any external artwork.
 */
export const TitleShowcase: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cssSize = 212;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(cssSize * dpr);
    canvas.height = Math.round(cssSize * dpr);
    canvas.style.width = `${cssSize}px`;
    canvas.style.height = `${cssSize}px`;

    let hoverX = 0;
    let hoverY = 0;

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      hoverX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      hoverY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    const onLeave = () => {
      hoverX = 0;
      hoverY = 0;
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerleave', onLeave);

    let raf = 0;
    let lastDraw = 0;
    const start = performance.now();

    const drawMiniArrow = (
      pts: [number, number][],
      dx: number,
      dy: number,
      color: string,
      cell: number,
      origin: number,
      shift: number,
      alpha = 1,
    ) => {
      const strokeW = cell * 0.36;
      const headLen = cell * 0.34;
      const headHalf = cell * 0.3;
      const mapPt = ([gx, gy]: [number, number]) => ({
        x: origin + (gx + 0.5) * cell + dx * shift,
        y: origin + (gy + 0.5) * cell + dy * shift,
      });
      const mapped = pts.map(mapPt);
      const tip = {
        x: mapped[mapped.length - 1].x + dx * cell * 0.2,
        y: mapped[mapped.length - 1].y + dy * cell * 0.2,
      };
      const shaftEnd = {
        x: tip.x - dx * headLen * 0.72,
        y: tip.y - dy * headLen * 0.72,
      };

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = color;
      ctx.lineWidth = strokeW;
      ctx.beginPath();
      ctx.moveTo(mapped[0].x, mapped[0].y);
      for (let i = 1; i < mapped.length - 1; i++) {
        ctx.lineTo(mapped[i].x, mapped[i].y);
      }
      ctx.lineTo(shaftEnd.x, shaftEnd.y);
      ctx.stroke();

      const px = -dy;
      const py = dx;
      const bx = tip.x - dx * headLen;
      const by = tip.y - dy * headLen;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.lineTo(bx + px * headHalf, by + py * headHalf);
      ctx.lineTo(bx - px * headHalf, by - py * headHalf);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const render = (now: number) => {
      raf = window.requestAnimationFrame(render);
      if (document.hidden || now - lastDraw < 30) return;
      lastDraw = now;
      const t = (now - start) / 1000;
      const cycle = (t % 3.6) / 3.6;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, cssSize, cssSize);

      const pad = 22;
      const boardSize = cssSize - pad * 2;
      const cell = (boardSize - 24) / 4;
      const origin = pad + 12;

      // Subtle tilt shift from pointer
      ctx.translate(hoverX * 3, hoverY * 3);

      // Card surface
      ctx.save();
      ctx.shadowColor = 'rgba(19, 35, 71, 0.08)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 5;
      ctx.fillStyle = COLORS.boardBg;
      ctx.beginPath();
      ctx.roundRect(pad, pad, boardSize, boardSize, 24);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = COLORS.boardBorder;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(pad, pad, boardSize, boardSize, 24);
      ctx.stroke();

      // Clip interior for clean exit glide
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(pad + 2, pad + 2, boardSize - 4, boardSize - 4, 22);
      ctx.clip();

      // Subtle grid dots
      ctx.fillStyle = '#DDD5C7';
      for (let x = 0; x < 4; x++) {
        for (let y = 0; y < 4; y++) {
          ctx.beginPath();
          ctx.arc(origin + (x + 0.5) * cell, origin + (y + 0.5) * cell, 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Hero cobalt arrow periodically glides right and returns cleanly
      let glide = 0;
      let alpha = 1;
      if (cycle > 0.45 && cycle < 0.72) {
        const p = (cycle - 0.45) / 0.27;
        glide = p * p * cell * 3.4;
        alpha = Math.max(0, 1 - Math.max(0, (p - 0.5) / 0.5));
      } else if (cycle >= 0.72 && cycle < 0.85) {
        alpha = 0;
      } else if (cycle >= 0.85) {
        alpha = (cycle - 0.85) / 0.15;
      }

      // 4 interlocking arrows forming a minimalist emblem maze
      drawMiniArrow([[0, 2], [0, 1], [1, 1]], 1, 0, COLORS.arrowPrimary, cell, origin, 0);
      drawMiniArrow([[1, 3], [2, 3], [2, 2]], 0, -1, '#1B3466', cell, origin, 0);
      drawMiniArrow([[3, 2], [3, 3]], 0, 1, '#213D78', cell, origin, 0);
      drawMiniArrow([[1, 0], [2, 0]], 1, 0, COLORS.arrowHighlight, cell, origin, glide, alpha);

      ctx.restore();
      ctx.restore();
    };

    raf = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(raf);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return (
    <div className="relative flex items-center justify-center" aria-hidden="true">
      <canvas ref={canvasRef} className="block select-none" />
    </div>
  );
};
