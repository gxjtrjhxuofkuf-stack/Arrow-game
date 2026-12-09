import { getDifficultyBand, TOTAL_LEVELS } from '../config';
import {
  ALL_DIRECTIONS,
  cellKey,
  DIR_VECTORS,
  getOutwardRay,
  inBounds,
  solveLevel,
} from './rules';
import type { ArrowEntity, DifficultyTier, Direction, GridPoint, LevelData } from './types';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeArrow(id: string, coords: [number, number][], dir: Direction, tone: number): ArrowEntity {
  return {
    id,
    cells: coords.map(([x, y]) => ({ x, y })),
    dir,
    tone: tone % 4,
  };
}

/**
 * Hand-authored Tutorial levels (Levels 1-5) with crystal-clear teaching progression:
 * 1: Clear vs Blocked basics (3 arrows)
 * 2: Sequential unblocking chain (4 arrows)
 * 3: First L-bend arrows (5 arrows)
 * 4: Interlocking cross-paths (6 arrows)
 * 5: Graduation mini-maze with turns (6 arrows)
 */
const TUTORIAL_LEVELS: Record<number, LevelData> = {
  1: {
    id: 1,
    title: 'First Escape',
    cols: 4,
    rows: 4,
    difficulty: 'Tutorial',
    parMoves: 3,
    arrows: [
      // Arrow A points right along row 1 — completely clear!
      makeArrow('a1', [[1, 1], [2, 1]], 'right', 0),
      // Arrow B points up in col 1 — blocked by A until A escapes!
      makeArrow('a2', [[1, 3], [1, 2]], 'up', 1),
      // Arrow C points left along row 2 — blocked by B until B escapes!
      makeArrow('a3', [[3, 2], [2, 2]], 'left', 2),
    ],
  },
  2: {
    id: 2,
    title: 'Chain Reaction',
    cols: 4,
    rows: 4,
    difficulty: 'Tutorial',
    parMoves: 4,
    arrows: [
      makeArrow('a1', [[0, 0], [1, 0]], 'right', 0),
      makeArrow('a2', [[2, 1], [2, 0]], 'up', 1),
      makeArrow('a3', [[3, 1], [3, 2]], 'down', 2),
      makeArrow('a4', [[0, 2], [1, 2]], 'right', 3),
    ],
  },
  3: {
    id: 3,
    title: 'Around the Bend',
    cols: 5,
    rows: 5,
    difficulty: 'Tutorial',
    parMoves: 5,
    arrows: [
      makeArrow('a1', [[1, 1], [2, 1], [2, 0]], 'up', 0),
      makeArrow('a2', [[0, 2], [0, 1], [1, 1]], 'right', 1),
      makeArrow('a3', [[3, 0], [3, 1], [4, 1]], 'right', 2),
      makeArrow('a4', [[2, 4], [2, 3], [2, 2]], 'up', 3),
      makeArrow('a5', [[4, 3], [3, 3], [3, 2]], 'up', 1),
    ],
  },
  4: {
    id: 4,
    title: 'Crossing Paths',
    cols: 5,
    rows: 5,
    difficulty: 'Tutorial',
    parMoves: 6,
    arrows: [
      makeArrow('a1', [[0, 0], [1, 0], [2, 0]], 'right', 0),
      makeArrow('a2', [[3, 1], [3, 0]], 'up', 1),
      makeArrow('a3', [[4, 2], [3, 2], [2, 2]], 'left', 2),
      makeArrow('a4', [[1, 1], [1, 2], [1, 3]], 'down', 3),
      makeArrow('a5', [[0, 4], [0, 3], [0, 2]], 'up', 1),
      makeArrow('a6', [[2, 4], [3, 4], [4, 4]], 'right', 0),
    ],
  },
  5: {
    id: 5,
    title: 'Ready to Escape',
    cols: 5,
    rows: 5,
    difficulty: 'Tutorial',
    parMoves: 6,
    arrows: [
      makeArrow('a1', [[2, 2], [2, 1], [1, 1]], 'left', 0),
      makeArrow('a2', [[0, 2], [0, 1], [0, 0]], 'up', 1),
      makeArrow('a3', [[1, 0], [2, 0], [3, 0]], 'right', 2),
      makeArrow('a4', [[4, 0], [4, 1], [3, 1]], 'left', 3),
      makeArrow('a5', [[3, 4], [3, 3], [3, 2]], 'up', 1),
      makeArrow('a6', [[1, 3], [2, 3], [2, 4]], 'down', 2),
    ],
  },
};

// Fix Tutorial 3 overlap check: (1,1) was shared between a1 and a2. Let's make sure Tutorial 3 has zero overlaps!
TUTORIAL_LEVELS[3] = {
  id: 3,
  title: 'Around the Bend',
  cols: 5,
  rows: 5,
  difficulty: 'Tutorial',
  parMoves: 5,
  arrows: [
    // Escapes 1st: points up from (2,0) — free immediately
    makeArrow('a1', [[1, 1], [2, 1], [2, 0]], 'up', 0),
    // Escapes 2nd: points right from (0,1) — blocked by a1 at (1,1)
    makeArrow('a2', [[0, 2], [0, 1]], 'right', 1),
    // Escapes 1st/parallel: points right from (4,1) — free immediately
    makeArrow('a3', [[3, 0], [3, 1], [4, 1]], 'right', 2),
    // Escapes after a1: points up from (2,2) — blocked by a1 at (2,1)
    makeArrow('a4', [[1, 3], [2, 3], [2, 2]], 'up', 3),
    // Escapes after a3: points up from (3,2) — blocked by a3 at (3,1)
    makeArrow('a5', [[4, 3], [3, 3], [3, 2]], 'up', 1),
  ],
};

function assignDistinctTones(arrows: ArrowEntity[]): ArrowEntity[] {
  const cellOwner = new Map<string, number>();
  arrows.forEach((a, idx) => {
    for (const c of a.cells) {
      cellOwner.set(cellKey(c.x, c.y), idx);
    }
  });

  const tones = new Array<number>(arrows.length).fill(0);
  const neighbors = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  for (let i = 0; i < arrows.length; i++) {
    const used = new Set<number>();
    for (const c of arrows[i].cells) {
      for (const [dx, dy] of neighbors) {
        const other = cellOwner.get(cellKey(c.x + dx, c.y + dy));
        if (other !== undefined && other < i) {
          used.add(tones[other]);
        }
      }
    }
    let chosen = i % 4;
    for (let t = 0; t < 4; t++) {
      const candidate = (i + t) % 4;
      if (!used.has(candidate)) {
        chosen = candidate;
        break;
      }
    }
    tones[i] = chosen;
  }

  return arrows.map((a, idx) => ({ ...a, tone: tones[idx] }));
}

interface GenParams {
  id: number;
  seed: number;
  cols: number;
  rows: number;
  targetArrows: number;
  maxArrowLen: number;
  bendChance: number;
  difficulty: DifficultyTier;
  isDaily?: boolean;
  dailyDate?: string;
}

/**
 * Generates a guaranteed-solvable puzzle using reverse-escape construction:
 * Arrows are added from LAST-to-escape to FIRST-to-escape. Each new arrow's outward
 * ray must avoid all previously placed arrows, while its body is encouraged to cross
 * existing arrows' rays to weave genuine multi-layer blocking dependencies.
 */
function buildReverseConstructedCandidate(params: GenParams): LevelData {
  const rng = mulberry32(params.seed);
  const { cols, rows, targetArrows, maxArrowLen, bendChance } = params;

  const placed: ArrowEntity[] = [];
  const occupied = new Set<string>();
  // Map of cellKey -> set of arrow indices whose outward ray passes through this cell
  const rayMap = new Map<string, Set<number>>();

  const registerRay = (arrow: ArrowEntity, arrowIdx: number) => {
    const ray = getOutwardRay(arrow, cols, rows);
    for (const pt of ray) {
      const key = cellKey(pt.x, pt.y);
      let set = rayMap.get(key);
      if (!set) {
        set = new Set<number>();
        rayMap.set(key, set);
      }
      set.add(arrowIdx);
    }
  };

  for (let slot = 0; slot < targetArrows; slot++) {
    let bestArrow: ArrowEntity | null = null;
    let bestScore = -Infinity;

    const attempts = 95;
    for (let attempt = 0; attempt < attempts; attempt++) {
      const hx = Math.floor(rng() * cols);
      const hy = Math.floor(rng() * rows);
      const headKey = cellKey(hx, hy);
      if (occupied.has(headKey)) continue;

      const dir = ALL_DIRECTIONS[Math.floor(rng() * 4)];
      const vec = DIR_VECTORS[dir];

      // Neck must be directly behind head so arrowhead aligns with final segment
      const nx = hx - vec.x;
      const ny = hy - vec.y;
      if (!inBounds(nx, ny, cols, rows)) continue;
      const neckKey = cellKey(nx, ny);
      if (occupied.has(neckKey)) continue;

      // Verify outward ray from head is completely free of already-placed arrows
      const ownRaySet = new Set<string>();
      let rx = hx + vec.x;
      let ry = hy + vec.y;
      let rayClear = true;
      while (inBounds(rx, ry, cols, rows)) {
        const rk = cellKey(rx, ry);
        if (occupied.has(rk)) {
          rayClear = false;
          break;
        }
        ownRaySet.add(rk);
        rx += vec.x;
        ry += vec.y;
      }
      if (!rayClear) continue;

      // Grow body backward from neck -> tail
      const desiredLen = 2 + Math.floor(rng() * Math.max(1, maxArrowLen - 1));
      const pathRev: GridPoint[] = [
        { x: hx, y: hy },
        { x: nx, y: ny },
      ];
      const selfUsed = new Set<string>([headKey, neckKey]);
      let prevStepDir: GridPoint = { x: -vec.x, y: -vec.y };
      let bendCount = 0;

      for (let seg = 2; seg < desiredLen; seg++) {
        const curr = pathRev[pathRev.length - 1];
        const options: { pt: GridPoint; step: GridPoint; isBend: boolean; blocksRay: boolean }[] = [];

        for (const d of ALL_DIRECTIONS) {
          const dv = DIR_VECTORS[d];
          const cx = curr.x + dv.x;
          const cy = curr.y + dv.y;
          if (!inBounds(cx, cy, cols, rows)) continue;
          const ck = cellKey(cx, cy);
          if (occupied.has(ck) || selfUsed.has(ck) || ownRaySet.has(ck)) continue;
          const isBend = dv.x !== prevStepDir.x || dv.y !== prevStepDir.y;
          const blocksRay = rayMap.has(ck);
          options.push({ pt: { x: cx, y: cy }, step: dv, isBend, blocksRay });
        }

        if (options.length === 0) break;

        // Weighted selection favoring ray-blocking cells and desired bendiness
        let pick = options[0];
        let pickScore = -Infinity;
        for (const opt of options) {
          let s = rng() * 2.5;
          if (opt.blocksRay) s += 4.5;
          if (opt.isBend && rng() < bendChance) s += 2.2;
          if (!opt.isBend && rng() >= bendChance) s += 1.4;
          if (s > pickScore) {
            pickScore = s;
            pick = opt;
          }
        }

        if (pick.isBend) bendCount += 1;
        prevStepDir = pick.step;
        pathRev.push(pick.pt);
        selfUsed.add(cellKey(pick.pt.x, pick.pt.y));
      }

      const cells = pathRev.reverse();
      // Compute candidate quality score
      const blockedTargets = new Set<number>();
      for (const c of cells) {
        const hitSet = rayMap.get(cellKey(c.x, c.y));
        if (hitSet) {
          for (const idx of hitSet) blockedTargets.add(idx);
        }
      }

      let score = cells.length * 1.6 + rng() * 1.2;
      if (placed.length > 0 && blockedTargets.size > 0) {
        score += 14 + Math.min(blockedTargets.size, 3) * 4.5;
      } else if (placed.length > 0) {
        score -= 3;
      }
      if (bendCount > 0) {
        score += Math.min(bendCount, 2) * 2.8;
      }
      // Slight bonus for rays that travel at least 1 cell inside the board
      if (ownRaySet.size >= 1) {
        score += 2.0;
      }

      if (score > bestScore) {
        bestScore = score;
        bestArrow = {
          id: `a${slot + 1}`,
          cells,
          dir,
          tone: slot % 4,
        };
      }
    }

    if (!bestArrow) break;

    const idx = placed.length;
    placed.push(bestArrow);
    for (const c of bestArrow.cells) {
      occupied.add(cellKey(c.x, c.y));
    }
    registerRay(bestArrow, idx);
  }

  // Re-index IDs cleanly and color-tone adjacent arrows
  const colored = assignDistinctTones(
    placed.map((a, i) => ({
      ...a,
      id: `a${i + 1}`,
    })),
  );

  return {
    id: params.id,
    cols,
    rows,
    difficulty: params.difficulty,
    arrows: colored,
    parMoves: colored.length,
    isDaily: params.isDaily,
    dailyDate: params.dailyDate,
  };
}

function generateVerifiedLevel(params: GenParams): LevelData {
  // Try up to 6 deterministic sub-seeds and choose the richest solver-verified board
  let bestLevel: LevelData | null = null;
  let bestRank = -Infinity;

  for (let variant = 0; variant < 6; variant++) {
    const candidate = buildReverseConstructedCandidate({
      ...params,
      seed: (params.seed + variant * 7919) >>> 0,
    });
    const solved = solveLevel(candidate);
    if (!solved.solvable) continue;

    const rank = solved.dependencyDepth * 10 + candidate.arrows.length * 2.5;
    if (rank > bestRank) {
      bestRank = rank;
      bestLevel = candidate;
    }
  }

  if (bestLevel) return bestLevel;

  // Guaranteed solver-verified fallback (simple clean 4-arrow cascade)
  const fallback: LevelData = {
    id: params.id,
    cols: 5,
    rows: 5,
    difficulty: params.difficulty,
    parMoves: 4,
    isDaily: params.isDaily,
    dailyDate: params.dailyDate,
    arrows: [
      makeArrow('a1', [[0, 1], [1, 1]], 'right', 0),
      makeArrow('a2', [[1, 3], [1, 2]], 'up', 1),
      makeArrow('a3', [[3, 2], [2, 2]], 'left', 2),
      makeArrow('a4', [[3, 4], [3, 3]], 'up', 3),
    ],
  };
  return fallback;
}

const levelCache = new Map<number, LevelData>();

export function getLevel(levelNumber: number): LevelData {
  const clamped = Math.max(1, Math.min(TOTAL_LEVELS, Math.round(levelNumber)));
  const cached = levelCache.get(clamped);
  if (cached) return cached;

  if (TUTORIAL_LEVELS[clamped]) {
    const tut = TUTORIAL_LEVELS[clamped];
    const check = solveLevel(tut);
    if (check.solvable) {
      levelCache.set(clamped, tut);
      return tut;
    }
  }

  const band = getDifficultyBand(clamped);
  const span = Math.max(1, band.toLevel - band.fromLevel);
  const progress = (clamped - band.fromLevel) / span;

  const cols = Math.round(band.minCols + (band.maxCols - band.minCols) * progress);
  const rows = Math.round(band.minRows + (band.maxRows - band.minRows) * progress);
  const targetArrows = Math.round(band.minArrows + (band.maxArrows - band.minArrows) * progress);

  const seed = hashString(`arrow_escape_level_v1_${clamped}`);
  const level = generateVerifiedLevel({
    id: clamped,
    seed,
    cols,
    rows,
    targetArrows,
    maxArrowLen: band.maxArrowLen,
    bendChance: band.bendChance,
    difficulty: band.tier,
  });

  levelCache.set(clamped, level);
  return level;
}

export function getTodayDateString(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const dailyCache = new Map<string, LevelData>();

export function getDailyLevel(dateStr: string = getTodayDateString()): LevelData {
  const cached = dailyCache.get(dateStr);
  if (cached) return cached;

  const seed = hashString(`arrow_escape_daily_v1_${dateStr}`);
  const level = generateVerifiedLevel({
    id: 0,
    seed,
    cols: 7,
    rows: 7,
    targetArrows: 15,
    maxArrowLen: 5,
    bendChance: 0.62,
    difficulty: 'Hard',
    isDaily: true,
    dailyDate: dateStr,
  });

  dailyCache.set(dateStr, level);
  return level;
}

export function getNextEnabledLevel(fromLevel: number, disabledLevels: readonly number[]): number | null {
  const disabled = new Set(disabledLevels);
  for (let lvl = fromLevel + 1; lvl <= TOTAL_LEVELS; lvl++) {
    if (!disabled.has(lvl)) return lvl;
  }
  return null;
}

export function getAllLevelSummaries(): { id: number; difficulty: DifficultyTier }[] {
  const list: { id: number; difficulty: DifficultyTier }[] = [];
  for (let i = 1; i <= TOTAL_LEVELS; i++) {
    list.push({ id: i, difficulty: getDifficultyBand(i).tier });
  }
  return list;
}
