import { COIN_SETTINGS, STORAGE_KEY, TOTAL_LEVELS } from '../config';
import type { GameSave, UserSettings } from './types';

export function createDefaultSave(): GameSave {
  return {
    version: 1,
    currentLevel: 1,
    highestUnlockedLevel: 1,
    levelStars: {},
    coins: COIN_SETTINGS.startingCoins,
    settings: {
      sound: true,
      music: false,
      haptics: true,
    },
    dailyCompletedDates: [],
    dailyStreak: 0,
    dailyRewardLastClaimDate: null,
    tutorialSeen: false,
  };
}

function sanitizeSettings(raw: unknown): UserSettings {
  const defaults = createDefaultSave().settings;
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Record<string, unknown>;
  return {
    sound: typeof obj.sound === 'boolean' ? obj.sound : defaults.sound,
    music: typeof obj.music === 'boolean' ? obj.music : defaults.music,
    haptics: typeof obj.haptics === 'boolean' ? obj.haptics : defaults.haptics,
  };
}

export function parseGameSave(rawText: string | null): GameSave {
  const defaults = createDefaultSave();
  if (!rawText) return defaults;
  try {
    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return defaults;

    const currentLevel =
      typeof parsed.currentLevel === 'number' && Number.isInteger(parsed.currentLevel)
        ? Math.max(1, Math.min(TOTAL_LEVELS, parsed.currentLevel))
        : defaults.currentLevel;

    const highestUnlockedLevel =
      typeof parsed.highestUnlockedLevel === 'number' && Number.isInteger(parsed.highestUnlockedLevel)
        ? Math.max(currentLevel, Math.min(TOTAL_LEVELS, parsed.highestUnlockedLevel))
        : Math.max(defaults.highestUnlockedLevel, currentLevel);

    const levelStars: Record<number, number> = {};
    if (parsed.levelStars && typeof parsed.levelStars === 'object') {
      for (const [k, v] of Object.entries(parsed.levelStars as Record<string, unknown>)) {
        const lvl = Number(k);
        if (
          Number.isInteger(lvl) &&
          lvl >= 1 &&
          lvl <= TOTAL_LEVELS &&
          typeof v === 'number' &&
          Number.isInteger(v) &&
          v >= 1 &&
          v <= 3
        ) {
          levelStars[lvl] = v;
        }
      }
    }

    const coins =
      typeof parsed.coins === 'number' && Number.isFinite(parsed.coins) && parsed.coins >= 0
        ? Math.min(999999, Math.round(parsed.coins))
        : defaults.coins;

    const dailyCompletedDates: string[] = Array.isArray(parsed.dailyCompletedDates)
      ? parsed.dailyCompletedDates
          .filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))
          .slice(-90)
      : [];

    const dailyStreak =
      typeof parsed.dailyStreak === 'number' && Number.isInteger(parsed.dailyStreak) && parsed.dailyStreak >= 0
        ? parsed.dailyStreak
        : 0;

    const dailyRewardLastClaimDate =
      typeof parsed.dailyRewardLastClaimDate === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(parsed.dailyRewardLastClaimDate)
        ? parsed.dailyRewardLastClaimDate
        : null;

    const tutorialSeen = typeof parsed.tutorialSeen === 'boolean' ? parsed.tutorialSeen : false;

    return {
      version: 1,
      currentLevel,
      highestUnlockedLevel,
      levelStars,
      coins,
      settings: sanitizeSettings(parsed.settings),
      dailyCompletedDates,
      dailyStreak,
      dailyRewardLastClaimDate,
      tutorialSeen,
    };
  } catch {
    return defaults;
  }
}

export function loadGameSave(): GameSave {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return parseGameSave(raw);
  } catch {
    return createDefaultSave();
  }
}

export function saveGameState(save: GameSave): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}

export function getTotalStars(save: GameSave): number {
  let sum = 0;
  for (const stars of Object.values(save.levelStars)) {
    sum += stars;
  }
  return sum;
}

export function getCompletedLevelCount(save: GameSave): number {
  return Object.keys(save.levelStars).length;
}
