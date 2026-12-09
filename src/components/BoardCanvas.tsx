import React, { useEffect, useRef } from 'react';
import { COLORS } from '../config';
import { DIR_VECTORS, getArrowHead, getOutwardRay } from '../game/rules';
import type { ArrowEntity, GridPoint } from '../game/types';

export interface EscapingAnim {
  arrow: ArrowEntity;
  elapsed: number;
  duration: number;
}

export interface BlockedAnim {
  arrowId: string;
  blockedAt: GridPoint;
  dir: ArrowEntity['dir'];
  elapsed: number;
  duration: number;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  rot: number;
  vrot: number;
}

export interface BoardCanvasProps {
  cols: number;
  rows: number;
  arrows: ArrowEntity[];
  hintArrowId: string | null;
  coachArrowId: string | null;
  isPaused: boolean;
  levelKey: string;
  lives: number;
  levelNumber: number;
  onArrowTap: (arrowId: string) => void;
  /** External imperative triggers via monotonic counter + payload */
  lastEscapeEvent: { seq: number; arrow: ArrowEntity } | null;
  lastBlockedEvent: { seq: number; arrowId: string; blockedAt: GridPoint; dir: ArrowEntity['dir'] } | null;
  celebrateSeq: number;
}

const PARTICLE_POOL_SIZE = 96;

function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

/**
 * Computes a sliding sub-polyline along a polyline path given startDist and endDist.
 * Used for the silky "uncoil and rocket straight out" escape animation.
 */
function slicePolyline(
  pts: { x: number; y: number }[],
  startDist: number,
  endDist: number,
): { x: number; y: number }[] {
  if (pts.length < 2 || endDist <= startDist) return [];

  const cum: number[] = [0];
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    cum.push(cum[i - 1] + seg);
  }
  const total = cum[cum.length - 1];
  const s = Math.max(0, Math.min(total, startDist));
  const e = Math.max(s, Math.min(total, endDist));

  const sampleAt = (d: number): { x: number; y: number } => {
    for (let i = 1; i < cum.length; i++) {
      if (d <= cum[i] || i === cum.length - 1) {
        const segLen = Math.max(0.0001, cum[i] - cum[i - 1]);
        const frac = Math.max(0, Math.min(1, (d - cum[i - 1]) / segLen));
        return {
          x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * frac,
          y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * frac,
        };
      }
    }
    return pts[pts.length - 1];
  };

  const out: { x: number; y: number }[] = [sampleAt(s)];
  for (let i = 1; i < cum.length - 1; i++) {
    if (cum[i] > s && cum[i] < e) {
      out.push(pts[i]);
    }
  }
  out.push(sampleAt(e));
  return out;
}

export const BoardCanvas: React.FC<BoardCanvasProps> = ({
  cols,
  rows,
  arrows,
  hintArrowId,
  coachArrowId,
  isPaused,
  levelKey,
  lives,
  levelNumber,
  onArrowTap,
  lastEscapeEvent,
  lastBlockedEvent,
  celebrateSeq,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Latest props stored in ref so the 60fps canvas loop never tears down on state changes
  const propsRef = useRef({
    cols,
    rows,
    arrows,
    hintArrowId,
    coachArrowId,
    isPaused,
    onArrowTap,
  });
  propsRef.current = { cols, rows, arrows, hintArrowId, coachArrowId, isPaused, onArrowTap };

  // Mutable animation & layout state owned exclusively by the canvas loop
  const animStateRef = useRef({
    width: 320,
    height: 320,
    dpr: 1,
    boardX: 0,
    boardY: 0,
    boardW: 300,
    boardH: 300,
    cellSize: 50,
    gridOriginX: 16,
    gridOriginY: 16,
    hoveredId: null as string | null,
    pressedId: null as string | null,
    selectedFlashId: null as string | null,
    selectedFlashTimer: 0,
    escaping: [] as EscapingAnim[],
    blocked: [] as BlockedAnim[],
    boardShake: 0,
    clock: 0,
    particles: Array.from({ length: PARTICLE_POOL_SIZE }, (): Particle => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 4,
      life: 0,
      maxLife: 0.4,
      color: COLORS.arrowHighlight,
      rot: 0,
      vrot: 0,
    })),
    particleCursor: 0,
    lastEscapeSeq: 0,
    lastBlockedSeq: 0,
    lastCelebrateSeq: 0,
  });

  // Reset transient animations when switching/restarting a level
  useEffect(() => {
    const st = animStateRef.current;
    st.escaping = [];
    st.blocked = [];
    st.boardShake = 0;
    st.hoveredId = null;
    st.pressedId = null;
    st.selectedFlashId = null;
    st.selectedFlashTimer = 0;
    for (const p of st.particles) {
      p.active = false;
    }
  }, [levelKey]);

  const spawnBurst = (cx: number, cy: number, count: number, palette: readonly string[], speedScale = 1) => {
    const st = animStateRef.current;
    for (let i = 0; i < count; i++) {
      const p = st.particles[st.particleCursor];
      st.particleCursor = (st.particleCursor + 1) % PARTICLE_POOL_SIZE;
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const speed = (75 + Math.random() * 145) * speedScale;
      p.active = true;
      p.x = cx + (Math.random() - 0.5) * 10;
      p.y = cy + (Math.random() - 0.5) * 10;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed - (speedScale > 1.2 ? 90 : 15);
      p.size = 3.5 + Math.random() * 4.5;
      p.life = 0;
      p.maxLife = 0.35 + Math.random() * 0.35;
      p.color = palette[i % palette.length];
      p.rot = Math.random() * Math.PI * 2;
      p.vrot = (Math.random() - 0.5) * 8;
    }
  };

  // Trigger escape animation when parent emits a new escape event
  useEffect(() => {
    if (!lastEscapeEvent || lastEscapeEvent.seq === animStateRef.current.lastEscapeSeq) return;
    const st = animStateRef.current;
    st.lastEscapeSeq = lastEscapeEvent.seq;
    st.escaping.push({
      arrow: lastEscapeEvent.arrow,
      elapsed: 0,
      duration: 0.24,
    });
    const head = getArrowHead(lastEscapeEvent.arrow);
    const hx = st.gridOriginX + (head.x + 0.5) * st.cellSize;
    const hy = st.gridOriginY + (head.y + 0.5) * st.cellSize;
    spawnBurst(hx, hy, 8, ['#2563EB', '#60A5FA', '#059669'], 0.85);
  }, [lastEscapeEvent]);

  // Trigger blocked bounce/shake animation when parent emits a new blocked event
  useEffect(() => {
    if (!lastBlockedEvent || lastBlockedEvent.seq === animStateRef.current.lastBlockedSeq) return;
    const st = animStateRef.current;
    st.lastBlockedSeq = lastBlockedEvent.seq;
    st.blocked = st.blocked.filter((b) => b.arrowId !== lastBlockedEvent.arrowId);
    st.blocked.push({
      arrowId: lastBlockedEvent.arrowId,
      blockedAt: lastBlockedEvent.blockedAt,
      dir: lastBlockedEvent.dir,
      elapsed: 0,
      duration: 0.32,
    });
    st.boardShake = 1;
    const bx = st.gridOriginX + (lastBlockedEvent.blockedAt.x + 0.5) * st.cellSize;
    const by = st.gridOriginY + (lastBlockedEvent.blockedAt.y + 0.5) * st.cellSize;
    spawnBurst(bx, by, 7, ['#DC2626', '#F87171'], 0.65);
  }, [lastBlockedEvent]);

  // Trigger celebration confetti burst on level clear
  useEffect(() => {
    if (!celebrateSeq || celebrateSeq === animStateRef.current.lastCelebrateSeq) return;
    const st = animStateRef.current;
    st.lastCelebrateSeq = celebrateSeq;
    spawnBurst(
      st.boardX + st.boardW * 0.5,
      st.boardY + st.boardH * 0.45,
      36,
      ['#2563EB', '#F59E0B', '#059669', '#60A5FA', '#132347'],
      1.65,
    );
  }, [celebrateSeq]);

  // Mount canvas ResizeObserver + single requestAnimationFrame loop once
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const computeLayout = () => {
      const rect = container.getBoundingClientRect();
      const cssW = Math.max(200, Math.floor(rect.width));
      const cssH = Math.max(200, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const st = animStateRef.current;
      st.width = cssW;
      st.height = cssH;
      st.dpr = dpr;

      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
    };

    const updateGridMetrics = () => {
      const st = animStateRef.current;
      const { cols: c, rows: r } = propsRef.current;
      const outerPad = Math.min(st.width, st.height) < 340 ? 14 : 22;
      const maxBoardW = st.width - outerPad * 2;
      const maxBoardH = st.height - outerPad * 2;

      const innerPadRatio = 0.38; // cell-units of inner board margin on each side
      const cellW = maxBoardW / (c + innerPadRatio * 2);
      const cellH = maxBoardH / (r + innerPadRatio * 2);
      const cellSize = Math.max(24, Math.floor(Math.min(cellW, cellH)));
      const innerPad = Math.round(cellSize * innerPadRatio);

      st.cellSize = cellSize;
      st.boardW = c * cellSize + innerPad * 2;
      st.boardH = r * cellSize + innerPad * 2;
      st.boardX = Math.round((st.width - st.boardW) / 2);
      st.boardY = Math.round((st.height - st.boardH) / 2);
      st.gridOriginX = st.boardX + innerPad;
      st.gridOriginY = st.boardY + innerPad;
    };

    computeLayout();
    updateGridMetrics();

    const ro = new ResizeObserver(() => {
      computeLayout();
      updateGridMetrics();
    });
    ro.observe(container);

    const cellCenter = (pt: GridPoint): { x: number; y: number } => {
      const st = animStateRef.current;
      return {
        x: st.gridOriginX + (pt.x + 0.5) * st.cellSize,
        y: st.gridOriginY + (pt.y + 0.5) * st.cellSize,
      };
    };

    const hitTestArrow = (localX: number, localY: number): string | null => {
      const st = animStateRef.current;
      const { arrows: currentArrows } = propsRef.current;
      const threshold = st.cellSize * 0.48;
      let closestId: string | null = null;
      let closestDist = threshold;

      for (const arrow of currentArrows) {
        const pts = arrow.cells.map(cellCenter);
        for (let i = 0; i < pts.length; i++) {
          const dPt = Math.hypot(localX - pts[i].x, localY - pts[i].y);
          if (dPt < closestDist) {
            closestDist = dPt;
            closestId = arrow.id;
          }
          if (i > 0) {
            const dSeg = distToSegment(localX, localY, pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
            if (dSeg < closestDist) {
              closestDist = dSeg;
              closestId = arrow.id;
            }
          }
        }
      }
      return closestId;
    };

    const getLocalCoords = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (propsRef.current.isPaused) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const { x, y } = getLocalCoords(e);
      const hit = hitTestArrow(x, y);
      animStateRef.current.pressedId = hit;
      animStateRef.current.hoveredId = hit;
      if (hit) {
        animStateRef.current.selectedFlashId = hit;
        animStateRef.current.selectedFlashTimer = 0.16;
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (propsRef.current.isPaused) return;
      const { x, y } = getLocalCoords(e);
      const hit = hitTestArrow(x, y);
      animStateRef.current.hoveredId = hit;
      canvas.style.cursor = hit ? 'pointer' : 'default';
    };

    const handlePointerUp = (e: PointerEvent) => {
      const st = animStateRef.current;
      const pressed = st.pressedId;
      st.pressedId = null;
      if (propsRef.current.isPaused) return;
      const { x, y } = getLocalCoords(e);
      const hit = hitTestArrow(x, y);
      // Generous release: accept either the hit arrow on release or the pressed arrow
      const target = hit || pressed;
      if (target) {
        propsRef.current.onArrowTap(target);
      }
    };

    const handlePointerLeave = () => {
      animStateRef.current.hoveredId = null;
      animStateRef.current.pressedId = null;
      canvas.style.cursor = 'default';
    };

    canvas.addEventListener('pointerdown', handlePointerDown);
    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerup', handlePointerUp);
    canvas.addEventListener('pointercancel', handlePointerLeave);
    canvas.addEventListener('pointerleave', handlePointerLeave);

    const drawRoundedRect = (x: number, y: number, w: number, h: number, r: number) => {
      const rr = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.arcTo(x + w, y, x + w, y + h, rr);
      ctx.arcTo(x + w, y + h, x, y + h, rr);
      ctx.arcTo(x, y + h, x, y, rr);
      ctx.arcTo(x, y, x + w, y, rr);
      ctx.closePath();
    };

    const drawArrowPolyline = (
      pts: { x: number; y: number }[],
      dir: ArrowEntity['dir'],
      color: string,
      cellSize: number,
      opts?: {
        alpha?: number;
        glowColor?: string;
        scaleBoost?: number;
        offsetX?: number;
        offsetY?: number;
      },
    ) => {
      if (pts.length < 2) return;
      const alpha = opts?.alpha ?? 1;
      const ox = opts?.offsetX ?? 0;
      const oy = opts?.offsetY ?? 0;
      const strokeW = Math.max(7, cellSize * (0.37 + (opts?.scaleBoost ?? 0) * 0.04));
      const headLen = Math.max(10, cellSize * 0.34);
      const headHalfW = Math.max(8, cellSize * 0.3);

      const vec = DIR_VECTORS[dir];
      const tip = {
        x: pts[pts.length - 1].x + ox + vec.x * cellSize * 0.2,
        y: pts[pts.length - 1].y + oy + vec.y * cellSize * 0.2,
      };
      // Stop the thick stroke just behind the arrowhead base so the tip is razor sharp
      const shaftEnd = {
        x: tip.x - vec.x * headLen * 0.72,
        y: tip.y - vec.y * headLen * 0.72,
      };

      const shifted = pts.map((p, idx) =>
        idx === pts.length - 1 ? shaftEnd : { x: p.x + ox, y: p.y + oy },
      );

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Soft physical drop shadow
      ctx.save();
      ctx.translate(0, Math.max(2, cellSize * 0.055));
      ctx.strokeStyle = 'rgba(19, 35, 71, 0.11)';
      ctx.lineWidth = strokeW;
      ctx.beginPath();
      ctx.moveTo(shifted[0].x, shifted[0].y);
      for (let i = 1; i < shifted.length; i++) {
        ctx.lineTo(shifted[i].x, shifted[i].y);
      }
      ctx.stroke();
      ctx.restore();

      // Optional bright halo glow (for Hint / Coach / Active Selection)
      if (opts?.glowColor) {
        ctx.save();
        ctx.strokeStyle = opts.glowColor;
        ctx.lineWidth = strokeW + Math.max(8, cellSize * 0.18);
        ctx.globalAlpha = alpha * 0.22;
        ctx.beginPath();
        ctx.moveTo(shifted[0].x, shifted[0].y);
        for (let i = 1; i < shifted.length; i++) {
          ctx.lineTo(shifted[i].x, shifted[i].y);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Main path stroke
      ctx.strokeStyle = color;
      ctx.lineWidth = strokeW;
      ctx.beginPath();
      ctx.moveTo(shifted[0].x, shifted[0].y);
      for (let i = 1; i < shifted.length; i++) {
        ctx.lineTo(shifted[i].x, shifted[i].y);
      }
      ctx.stroke();

      // Subtle centered ridge highlight along path for crisp depth on all orientations
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = Math.max(1.8, strokeW * 0.18);
      ctx.beginPath();
      ctx.moveTo(shifted[0].x, shifted[0].y);
      for (let i = 1; i < shifted.length; i++) {
        ctx.lineTo(shifted[i].x, shifted[i].y);
      }
      ctx.stroke();
      ctx.restore();

      // Clean rounded arrowhead polygon
      const perpX = -vec.y;
      const perpY = vec.x;
      const baseCenterX = tip.x - vec.x * headLen;
      const baseCenterY = tip.y - vec.y * headLen;
      const leftCornerX = baseCenterX + perpX * headHalfW;
      const leftCornerY = baseCenterY + perpY * headHalfW;
      const rightCornerX = baseCenterX - perpX * headHalfW;
      const rightCornerY = baseCenterY - perpY * headHalfW;

      ctx.fillStyle = color;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(2.5, cellSize * 0.06);
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.lineTo(leftCornerX, leftCornerY);
      ctx.lineTo(rightCornerX, rightCornerY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Subtle small dot on tail end to reinforce orientation readability
      ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.beginPath();
      ctx.arc(shifted[0].x, shifted[0].y, Math.max(2, strokeW * 0.17), 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const drawHintRay = (arrow: ArrowEntity, pulse: number, colsNow: number, rowsNow: number) => {
      const st = animStateRef.current;
      const head = getArrowHead(arrow);
      const vec = DIR_VECTORS[arrow.dir];
      const ray = getOutwardRay(arrow, colsNow, rowsNow);
      const start = cellCenter(head);
      const lastCell = ray.length > 0 ? ray[ray.length - 1] : head;
      const end = {
        x: st.gridOriginX + (lastCell.x + 0.5 + vec.x * 0.55) * st.cellSize,
        y: st.gridOriginY + (lastCell.y + 0.5 + vec.y * 0.55) * st.cellSize,
      };

      ctx.save();
      ctx.strokeStyle = '#2563EB';
      ctx.globalAlpha = 0.32 + pulse * 0.28;
      ctx.lineWidth = Math.max(3, st.cellSize * 0.08);
      ctx.lineCap = 'round';
      ctx.setLineDash([st.cellSize * 0.14, st.cellSize * 0.16]);
      ctx.lineDashOffset = -st.clock * 34;
      ctx.beginPath();
      ctx.moveTo(start.x + vec.x * st.cellSize * 0.32, start.y + vec.y * st.cellSize * 0.32);
      ctx.lineTo(end.x, end.y);
      ctx.stroke();
      ctx.restore();
    };

    let rafId = 0;
    let lastTime = performance.now();
    let lastPausedRenderKey = '';

    const frame = (now: number) => {
      rafId = window.requestAnimationFrame(frame);
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      const st = animStateRef.current;
      const { cols: c, rows: r, arrows: currentArrows, hintArrowId: hintId, coachArrowId: coachId, isPaused: paused } =
        propsRef.current;

      const hasLiveParticles = st.particles.some((p) => p.active);
      const hasActiveMotion =
        st.escaping.length > 0 ||
        st.blocked.length > 0 ||
        st.boardShake > 0.01 ||
        st.selectedFlashTimer > 0 ||
        hasLiveParticles;

      if (paused && !hasActiveMotion) {
        const pausedKey = `${st.width}x${st.height}_${c}x${r}_${currentArrows.length}_${hintId ?? ''}`;
        if (pausedKey === lastPausedRenderKey) {
          return;
        }
        lastPausedRenderKey = pausedKey;
      } else {
        lastPausedRenderKey = '';
      }

      updateGridMetrics();

      if (!paused) {
        st.clock += dt;
        if (st.selectedFlashTimer > 0) {
          st.selectedFlashTimer = Math.max(0, st.selectedFlashTimer - dt);
          if (st.selectedFlashTimer === 0) st.selectedFlashId = null;
        }
        if (st.boardShake > 0) {
          st.boardShake = Math.max(0, st.boardShake - dt * 4.5);
        }
        for (let i = st.escaping.length - 1; i >= 0; i--) {
          st.escaping[i].elapsed += dt;
          if (st.escaping[i].elapsed >= st.escaping[i].duration) {
            st.escaping.splice(i, 1);
          }
        }
        for (let i = st.blocked.length - 1; i >= 0; i--) {
          st.blocked[i].elapsed += dt;
          if (st.blocked[i].elapsed >= st.blocked[i].duration) {
            st.blocked.splice(i, 1);
          }
        }
        for (const p of st.particles) {
          if (!p.active) continue;
          p.life += dt;
          if (p.life >= p.maxLife) {
            p.active = false;
            continue;
          }
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 260 * dt;
          p.vx *= 0.96;
          p.rot += p.vrot * dt;
        }
      }

      // Clear full canvas
      ctx.save();
      ctx.scale(st.dpr, st.dpr);
      ctx.clearRect(0, 0, st.width, st.height);

      // Subtle micro-shake on blocked tap
      const shakeMag = st.boardShake * st.boardShake * 4.5;
      const shakeX = shakeMag > 0.1 ? Math.sin(st.clock * 65) * shakeMag : 0;
      const shakeY = shakeMag > 0.1 ? Math.cos(st.clock * 55) * shakeMag * 0.5 : 0;
      ctx.translate(shakeX, shakeY);

      // Draw crisp elevated puzzle board card
      const boardRadius = Math.min(26, Math.max(16, st.cellSize * 0.36));
      ctx.save();
      ctx.shadowColor = 'rgba(19, 35, 71, 0.07)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 5;
      drawRoundedRect(st.boardX, st.boardY, st.boardW, st.boardH, boardRadius);
      ctx.fillStyle = COLORS.boardBg;
      ctx.fill();
      ctx.restore();

      drawRoundedRect(st.boardX, st.boardY, st.boardW, st.boardH, boardRadius);
      ctx.strokeStyle = COLORS.boardBorder;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Subtle dot matrix grid on board
      const dotRadius = Math.max(1.8, st.cellSize * 0.048);
      ctx.fillStyle = COLORS.gridDot;
      for (let gx = 0; gx < c; gx++) {
        for (let gy = 0; gy < r; gy++) {
          const cx = st.gridOriginX + (gx + 0.5) * st.cellSize;
          const cy = st.gridOriginY + (gy + 0.5) * st.cellSize;
          ctx.beginPath();
          ctx.arc(cx, cy, dotRadius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Clip escaping arrows cleanly near outer canvas bounds (let them fly slightly past board edge!)
      const pulse = 0.5 + 0.5 * Math.sin(st.clock * 5.2);

      // Draw subtle hint / tutorial coach ray behind active arrows
      const highlightId = hintId || coachId;
      if (highlightId) {
        const target = currentArrows.find((a) => a.id === highlightId);
        if (target) {
          drawHintRay(target, pulse, c, r);
        }
      }

      // Draw active arrows
      for (const arrow of currentArrows) {
        const pts = arrow.cells.map(cellCenter);
        const blockedAnim = st.blocked.find((b) => b.arrowId === arrow.id);
        const isHovered = st.hoveredId === arrow.id;
        const isPressed = st.pressedId === arrow.id;
        const isFlashing = st.selectedFlashId === arrow.id;
        const isHinted = hintId === arrow.id;
        const isCoached = coachId === arrow.id;

        let color: string = COLORS.arrowShades[arrow.tone % COLORS.arrowShades.length];
        let glowColor: string | undefined;
        let scaleBoost = 0;
        let ox = 0;
        let oy = 0;

        if (isHinted || isCoached) {
          color = COLORS.arrowHighlight;
          glowColor = COLORS.arrowSafeGlow;
          scaleBoost = 0.5 + pulse * 0.6;
        } else if (isPressed || isFlashing) {
          color = COLORS.arrowHighlight;
          glowColor = COLORS.arrowSafeGlow;
          scaleBoost = 0.6;
        } else if (isHovered) {
          color = COLORS.arrowHighlight;
          scaleBoost = 0.25;
        }

        if (blockedAnim) {
          const t = Math.min(1, blockedAnim.elapsed / blockedAnim.duration);
          color = COLORS.arrowBlocked;
          glowColor = '#FCA5A5';
          const vec = DIR_VECTORS[blockedAnim.dir];
          // Quick lunge toward blocker, then damped recoil shake
          const lunge = t < 0.28 ? Math.sin((t / 0.28) * Math.PI) * st.cellSize * 0.24 : 0;
          const wobble = t >= 0.25 ? Math.sin((t - 0.25) * 34) * (1 - t) * st.cellSize * 0.11 : 0;
          ox = vec.x * lunge + (vec.y !== 0 ? wobble : 0);
          oy = vec.y * lunge + (vec.x !== 0 ? wobble : 0);
        }

        drawArrowPolyline(pts, arrow.dir, color, st.cellSize, {
          glowColor,
          scaleBoost,
          offsetX: ox,
          offsetY: oy,
        });

        // Subtle animated tap-ring indicator on Tutorial Level 1 coach arrow
        if (isCoached && !blockedAnim) {
          const midPt = pts[Math.floor(pts.length / 2)];
          const ringR = st.cellSize * (0.28 + pulse * 0.24);
          ctx.save();
          ctx.strokeStyle = COLORS.arrowHighlight;
          ctx.lineWidth = 2.2;
          ctx.globalAlpha = (1 - pulse) * 0.7;
          ctx.beginPath();
          ctx.arc(midPt.x, midPt.y, ringR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Draw escaping arrows (uncoiling along their track and flying off board!)
      for (const esc of st.escaping) {
        const t = Math.min(1, esc.elapsed / esc.duration);
        const eased = easeInOutQuad(t);
        const basePts = esc.arrow.cells.map(cellCenter);
        const vec = DIR_VECTORS[esc.arrow.dir];
        const head = basePts[basePts.length - 1];

        // Compute original path length
        let origLen = 0;
        for (let i = 1; i < basePts.length; i++) {
          origLen += Math.hypot(basePts[i].x - basePts[i - 1].x, basePts[i].y - basePts[i - 1].y);
        }

        // Extend straight out of the head beyond the board edge
        const travelDist = Math.max(st.boardW, st.boardH) * 0.75 + origLen + st.cellSize * 1.4;
        const extendedPts = [
          ...basePts,
          { x: head.x + vec.x * travelDist, y: head.y + vec.y * travelDist },
        ];
        const advance = eased * (travelDist - origLen * 0.2);
        const sliced = slicePolyline(extendedPts, advance, advance + origLen);
        const fadeOut = t > 0.55 ? 1 - easeOutCubic((t - 0.55) / 0.45) : 1;

        drawArrowPolyline(sliced, esc.arrow.dir, COLORS.arrowHighlight, st.cellSize, {
          alpha: fadeOut,
          glowColor: COLORS.arrowSafeGlow,
          scaleBoost: 0.3,
        });
      }

      // Draw crisp impact ring at blocking collision cell
      for (const blk of st.blocked) {
        const t = Math.min(1, blk.elapsed / blk.duration);
        const pt = cellCenter(blk.blockedAt);
        const ringR = st.cellSize * (0.18 + easeOutCubic(t) * 0.34);
        ctx.save();
        ctx.strokeStyle = COLORS.arrowBlocked;
        ctx.lineWidth = 3;
        ctx.globalAlpha = (1 - t) * 0.9;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, ringR, 0, Math.PI * 2);
        ctx.stroke();

        // Crisp mini X mark at the impact point
        const xSize = st.cellSize * 0.13;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pt.x - xSize, pt.y - xSize);
        ctx.lineTo(pt.x + xSize, pt.y + xSize);
        ctx.moveTo(pt.x + xSize, pt.y - xSize);
        ctx.lineTo(pt.x - xSize, pt.y + xSize);
        ctx.stroke();
        ctx.restore();
      }

      // Draw pooled particles
      for (const p of st.particles) {
        if (!p.active) continue;
        const alpha = 1 - p.life / p.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.72);
        ctx.restore();
      }

      ctx.restore();
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerup', handlePointerUp);
      canvas.removeEventListener('pointercancel', handlePointerLeave);
      canvas.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative flex-1 w-full min-h-0 flex items-center justify-center overflow-hidden"
      data-testid="game-board"
      data-level={levelNumber}
      data-arrows-remaining={arrows.length}
      data-lives={lives}
      data-hint-arrow={hintArrowId ?? ''}
    >
      <canvas
        ref={canvasRef}
        aria-label={`Arrow Escape puzzle board, level ${levelNumber}, ${arrows.length} arrows remaining`}
        className="block touch-none select-none"
      />
    </div>
  );
};
