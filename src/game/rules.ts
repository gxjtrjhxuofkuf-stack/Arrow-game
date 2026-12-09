import { COIN_SETTINGS, getDifficultyBand } from '../config';
import type {
  ArrowEntity,
  DifficultyTier,
  Direction,
  EscapeCheckResult,
  GridPoint,
  LevelData,
  SolveResult,
} from './types';

export const DIR_VECTORS: Record<Direction, GridPoint> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export const ALL_DIRECTIONS: readonly Direction[] = ['up', 'down', 'left', 'right'];

export function cellKey(x: number, y: number): string {
  return `${x},${y}`;
}

export function getArrowHead(arrow: ArrowEntity): GridPoint {
  return arrow.cells[arrow.cells.length - 1];
}

export function inBounds(x: number, y: number, cols: number, rows: number): boolean {
  return x >= 0 && x < cols && y >= 0 && y < rows;
}

/**
 * Returns every grid cell strictly in front of the arrowhead in its fixed direction
 * up to the edge of the board.
 */
export function getOutwardRay(arrow: ArrowEntity, cols: number, rows: number): GridPoint[] {
  const head = getArrowHead(arrow);
  const vec = DIR_VECTORS[arrow.dir];
  const ray: GridPoint[] = [];
  let cx = head.x + vec.x;
  let cy = head.y + vec.y;
  while (inBounds(cx, cy, cols, rows)) {
    ray.push({ x: cx, y: cy });
    cx += vec.x;
    cy += vec.y;
  }
  return ray;
}

/**
 * Single source of truth for move validation AND hint generation AND level solving.
 * An arrow escapes if and only if every cell along its straight outward ray to the
 * board edge is free of all remaining arrows (including any part of itself).
 */
export function checkArrowEscape(
  arrowId: string,
  arrows: readonly ArrowEntity[],
  cols: number,
  rows: number,
): EscapeCheckResult {
  const target = arrows.find((a) => a.id === arrowId);
  if (!target) {
    return { free: false, ray: [] };
  }

  const occupied = new Map<string, string>();
  for (const arrow of arrows) {
    for (const cell of arrow.cells) {
      occupied.set(cellKey(cell.x, cell.y), arrow.id);
    }
  }

  const ray = getOutwardRay(target, cols, rows);
  for (const step of ray) {
    const blocker = occupied.get(cellKey(step.x, step.y));
    if (blocker !== undefined) {
      return {
        free: false,
        ray,
        blockedById: blocker,
        blockedAt: step,
      };
    }
  }

  return { free: true, ray };
}

/**
 * Finds every arrow that is genuinely safe to escape right now using the exact
 * same escape rule used during tap validation.
 */
export function findSafeArrows(
  arrows: readonly ArrowEntity[],
  cols: number,
  rows: number,
): ArrowEntity[] {
  const safe: ArrowEntity[] = [];
  for (const arrow of arrows) {
    if (checkArrowEscape(arrow.id, arrows, cols, rows).free) {
      safe.push(arrow);
    }
  }
  return safe;
}

/**
 * Validates that a level's geometry is structurally sound:
 * - At least 1 arrow
 * - Every arrow has >= 2 connected orthogonal cells inside bounds
 * - No two arrows share any cell, and no arrow self-overlaps
 * - Arrowhead direction matches the final segment (neck -> head)
 */
export function validateLevelGeometry(level: LevelData): { valid: boolean; reason?: string } {
  if (level.cols < 3 || level.rows < 3) {
    return { valid: false, reason: 'Board too small' };
  }
  if (level.arrows.length === 0) {
    return { valid: false, reason: 'No arrows on board' };
  }

  const seenCells = new Set<string>();
  const seenIds = new Set<string>();

  for (const arrow of level.arrows) {
    if (seenIds.has(arrow.id)) {
      return { valid: false, reason: `Duplicate arrow id: ${arrow.id}` };
    }
    seenIds.add(arrow.id);

    if (arrow.cells.length < 2) {
      return { valid: false, reason: `Arrow ${arrow.id} shorter than 2 cells` };
    }

    for (let i = 0; i < arrow.cells.length; i++) {
      const c = arrow.cells[i];
      if (!inBounds(c.x, c.y, level.cols, level.rows)) {
        return { valid: false, reason: `Arrow ${arrow.id} out of bounds at (${c.x},${c.y})` };
      }
      const key = cellKey(c.x, c.y);
      if (seenCells.has(key)) {
        return { valid: false, reason: `Cell overlap at (${c.x},${c.y})` };
      }
      seenCells.add(key);

      if (i > 0) {
        const prev = arrow.cells[i - 1];
        const dist = Math.abs(c.x - prev.x) + Math.abs(c.y - prev.y);
        if (dist !== 1) {
          return { valid: false, reason: `Arrow ${arrow.id} non-adjacent segment at index ${i}` };
        }
      }
    }

    const neck = arrow.cells[arrow.cells.length - 2];
    const head = arrow.cells[arrow.cells.length - 1];
    const vec = DIR_VECTORS[arrow.dir];
    if (head.x - neck.x !== vec.x || head.y - neck.y !== vec.y) {
      return { valid: false, reason: `Arrow ${arrow.id} head direction does not match final segment` };
    }
  }

  return { valid: true };
}

/**
 * Independently proves whether a complete valid escape sequence exists for all arrows.
 * Because removing a free arrow strictly decreases obstacles on the board (monotonic),
 * greedy peeling is both sound and complete for Arrow Escape.
 * Also calculates dependencyDepth = number of peeling waves needed to clear the board.
 */
export function solveLevel(level: LevelData): SolveResult {
  const geom = validateLevelGeometry(level);
  if (!geom.valid) {
    return { solvable: false, solution: [], dependencyDepth: 0 };
  }

  let remaining = [...level.arrows];
  const solution: string[] = [];
  let waves = 0;

  while (remaining.length > 0) {
    const safeNow = findSafeArrows(remaining, level.cols, level.rows);
    if (safeNow.length === 0) {
      return { solvable: false, solution, dependencyDepth: waves };
    }
    waves += 1;
    const safeIds = new Set(safeNow.map((a) => a.id));
    for (const a of safeNow) {
      solution.push(a.id);
    }
    remaining = remaining.filter((a) => !safeIds.has(a.id));
  }

  return {
    solvable: true,
    solution,
    dependencyDepth: waves,
  };
}

export function computeStars(livesRemaining: number, maxLives: number): number {
  if (livesRemaining <= 0) return 0;
  if (livesRemaining >= maxLives) return 3;
  if (livesRemaining >= Math.max(2, maxLives - 1)) return 2;
  return 1;
}

export function computeLevelCoins(
  levelId: number,
  difficulty: DifficultyTier,
  stars: number,
  isFirstClear: boolean,
  isDaily = false,
): number {
  if (isDaily) {
    return COIN_SETTINGS.dailyChallengeBonus + (stars === 3 ? 15 : 0);
  }
  if (!isFirstClear) {
    return COIN_SETTINGS.replayClearCoins;
  }
  const band = getDifficultyBand(levelId);
  const base = band.tier === difficulty ? band.clearCoins : 20;
  const starBonus = stars === 3 ? 10 : stars === 2 ? 5 : 0;
  return base + starBonus;
}
