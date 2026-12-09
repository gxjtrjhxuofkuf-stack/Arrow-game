import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_RUNTIME_CONFIG, sanitizeRuntimeConfig, TOTAL_LEVELS } from '../config';
import { shouldShowInterstitial } from './bridge';
import { getDailyLevel, getLevel } from './levels';
import { checkArrowEscape, computeStars, findSafeArrows, solveLevel, validateLevelGeometry } from './rules';
import { parseGameSave } from './storage';
import type { ArrowEntity } from './types';

test('checkArrowEscape accurately detects clear and blocked rays in all directions', () => {
  const arrows: ArrowEntity[] = [
    { id: 'freeRight', cells: [{ x: 1, y: 0 }, { x: 2, y: 0 }], dir: 'right', tone: 0 },
    { id: 'blockedUp', cells: [{ x: 1, y: 2 }, { x: 1, y: 1 }], dir: 'up', tone: 1 },
    { id: 'blockedLeft', cells: [{ x: 3, y: 1 }, { x: 2, y: 1 }], dir: 'left', tone: 2 },
  ];

  const r1 = checkArrowEscape('freeRight', arrows, 4, 4);
  assert.equal(r1.free, true);
  assert.deepEqual(r1.ray, [{ x: 3, y: 0 }]);

  const r2 = checkArrowEscape('blockedUp', arrows, 4, 4);
  assert.equal(r2.free, false);
  assert.equal(r2.blockedById, 'freeRight');
  assert.deepEqual(r2.blockedAt, { x: 1, y: 0 });

  const r3 = checkArrowEscape('blockedLeft', arrows, 4, 4);
  assert.equal(r3.free, false);
  assert.equal(r3.blockedById, 'blockedUp');
  assert.deepEqual(r3.blockedAt, { x: 1, y: 1 });

  // After removing freeRight, blockedUp becomes free!
  const remaining = arrows.filter((a) => a.id !== 'freeRight');
  assert.equal(checkArrowEscape('blockedUp', remaining, 4, 4).free, true);
  assert.equal(findSafeArrows(remaining, 4, 4).map((a) => a.id).includes('blockedUp'), true);
});

test('checkArrowEscape catches self-blocking curved arrows', () => {
  const selfBlocked: ArrowEntity[] = [
    {
      id: 'hook',
      cells: [
        { x: 1, y: 0 },
        { x: 2, y: 0 },
        { x: 2, y: 1 },
        { x: 2, y: 2 },
        { x: 1, y: 2 },
        { x: 1, y: 1 },
      ],
      dir: 'up',
      tone: 0,
    },
  ];
  const res = checkArrowEscape('hook', selfBlocked, 4, 4);
  assert.equal(res.free, false);
  assert.equal(res.blockedById, 'hook');
  assert.deepEqual(res.blockedAt, { x: 1, y: 0 });
});

test('All 100 levels pass geometry validation and solver proof', () => {
  assert.equal(TOTAL_LEVELS, 100);
  for (let lvl = 1; lvl <= TOTAL_LEVELS; lvl++) {
    const level = getLevel(lvl);
    const geom = validateLevelGeometry(level);
    assert.equal(geom.valid, true, `Level ${lvl} invalid geometry: ${geom.reason}`);

    const solved = solveLevel(level);
    assert.equal(solved.solvable, true, `Level ${lvl} is NOT solvable!`);
    assert.equal(solved.solution.length, level.arrows.length, `Level ${lvl} solution incomplete`);

    // Verify Hint (findSafeArrows) always returns at least one genuinely safe arrow at start
    const safeAtStart = findSafeArrows(level.arrows, level.cols, level.rows);
    assert.ok(safeAtStart.length >= 1, `Level ${lvl} has no safe starting move`);
  }
});

test('Daily Challenge levels are deterministic and solver-verified across dates', () => {
  const dates = [
    '2026-01-01',
    '2026-03-15',
    '2026-06-30',
    '2026-09-21',
    '2026-12-09',
    '2026-12-31',
  ];
  for (const d of dates) {
    const a = getDailyLevel(d);
    const b = getDailyLevel(d);
    assert.deepEqual(a, b, `Daily level for ${d} is not deterministic`);
    const solved = solveLevel(a);
    assert.equal(solved.solvable, true, `Daily level for ${d} is unsolvable`);
  }
});

test('sanitizeRuntimeConfig rejects malformed fields and falls back safely', () => {
  const bad = sanitizeRuntimeConfig({
    adsEnabled: 'yes',
    interstitialEvery: -5,
    interstitialMinGapSec: 999999,
    startingLives: 0,
    disabledLevels: [1, 2, 999, -3, 'bad', 2],
  });
  assert.equal(bad.adsEnabled, DEFAULT_RUNTIME_CONFIG.adsEnabled);
  assert.equal(bad.interstitialEvery, 1);
  assert.equal(bad.interstitialMinGapSec, 600);
  assert.equal(bad.startingLives, 1);
  assert.deepEqual(bad.disabledLevels, [1, 2]);

  const valid = sanitizeRuntimeConfig({
    adsEnabled: false,
    interstitialEvery: 4,
    firstInterstitialLevel: 5,
    hintCoinCost: 30,
  });
  assert.equal(valid.adsEnabled, false);
  assert.equal(valid.interstitialEvery, 4);
  assert.equal(valid.firstInterstitialLevel, 5);
  assert.equal(valid.hintCoinCost, 30);
});

test('shouldShowInterstitial respects frequency, level floor, cooldown, adsEnabled, and rewarded guard', () => {
  const base = {
    adsEnabled: true,
    levelCompleted: 5,
    firstInterstitialLevel: 3,
    interstitialEvery: 3,
    interstitialMinGapSec: 90,
    completedSinceLastInterstitial: 3,
    lastInterstitialAtMs: 0,
    nowMs: 200_000,
    justWatchedRewarded: false,
  };

  assert.equal(shouldShowInterstitial(base), true);
  assert.equal(shouldShowInterstitial({ ...base, adsEnabled: false }), false);
  assert.equal(shouldShowInterstitial({ ...base, levelCompleted: 2 }), false);
  assert.equal(shouldShowInterstitial({ ...base, completedSinceLastInterstitial: 2 }), false);
  assert.equal(shouldShowInterstitial({ ...base, justWatchedRewarded: true }), false);
  assert.equal(shouldShowInterstitial({ ...base, lastInterstitialAtMs: 150_000, nowMs: 200_000 }), false);
  assert.equal(shouldShowInterstitial({ ...base, lastInterstitialAtMs: 100_000, nowMs: 200_000 }), true);
});

test('parseGameSave handles corrupt JSON and preserves valid data', () => {
  const fallback = parseGameSave('{not valid json');
  assert.equal(fallback.currentLevel, 1);
  assert.equal(fallback.settings.music, false);

  const valid = parseGameSave(
    JSON.stringify({
      currentLevel: 12,
      highestUnlockedLevel: 15,
      coins: 340,
      levelStars: { 1: 3, 2: 2, 999: 3 },
      settings: { sound: false, music: true, haptics: false },
    }),
  );
  assert.equal(valid.currentLevel, 12);
  assert.equal(valid.highestUnlockedLevel, 15);
  assert.equal(valid.coins, 340);
  assert.equal(valid.levelStars[1], 3);
  assert.equal(valid.levelStars[999], undefined);
  assert.equal(valid.settings.music, true);
  assert.equal(computeStars(3, 3), 3);
  assert.equal(computeStars(2, 3), 2);
  assert.equal(computeStars(1, 3), 1);
  assert.equal(computeStars(0, 3), 0);
});
