import type { DifficultyTier, RuntimeConfig } from './game/types';

export const GAME_NAME = 'Arrow Escape';
export const CONFIG_VERSION = '1.0.0';
export const PRIVACY_URL = 'https://example.github.io/privacy.html';
export const STORAGE_KEY = 'arrow_escape_save_v1';
export const TOTAL_LEVELS = 100;

export const COLORS = {
  canvasBg: '#F7F4EE',
  boardBg: '#FFFFFF',
  boardBorder: '#E3DCCE',
  gridDot: '#D6CEC0',
  arrowPrimary: '#132347',
  arrowShades: ['#132347', '#1B3466', '#213D78', '#0F1C3A'] as const,
  arrowHighlight: '#2563EB',
  arrowSafeGlow: '#3B82F6',
  arrowBlocked: '#DC2626',
  arrowCleared: '#059669',
  gold: '#D97706',
  goldLight: '#F59E0B',
  heartFull: '#DC2626',
  heartEmpty: '#DED8CC',
  textPrimary: '#132347',
  textSecondary: '#475569',
  textMuted: '#64748B',
} as const;

export interface DifficultyBand {
  tier: DifficultyTier;
  fromLevel: number;
  toLevel: number;
  minCols: number;
  maxCols: number;
  minRows: number;
  maxRows: number;
  minArrows: number;
  maxArrows: number;
  maxArrowLen: number;
  bendChance: number;
  clearCoins: number;
}

export const DIFFICULTY_TABLE: readonly DifficultyBand[] = [
  {
    tier: 'Tutorial',
    fromLevel: 1,
    toLevel: 5,
    minCols: 4,
    maxCols: 5,
    minRows: 4,
    maxRows: 5,
    minArrows: 3,
    maxArrows: 6,
    maxArrowLen: 3,
    bendChance: 0.3,
    clearCoins: 15,
  },
  {
    tier: 'Easy',
    fromLevel: 6,
    toLevel: 25,
    minCols: 5,
    maxCols: 6,
    minRows: 5,
    maxRows: 6,
    minArrows: 7,
    maxArrows: 11,
    maxArrowLen: 4,
    bendChance: 0.45,
    clearCoins: 20,
  },
  {
    tier: 'Normal',
    fromLevel: 26,
    toLevel: 55,
    minCols: 6,
    maxCols: 7,
    minRows: 6,
    maxRows: 7,
    minArrows: 11,
    maxArrows: 16,
    maxArrowLen: 5,
    bendChance: 0.55,
    clearCoins: 25,
  },
  {
    tier: 'Hard',
    fromLevel: 56,
    toLevel: 85,
    minCols: 7,
    maxCols: 8,
    minRows: 7,
    maxRows: 8,
    minArrows: 15,
    maxArrows: 21,
    maxArrowLen: 6,
    bendChance: 0.65,
    clearCoins: 35,
  },
  {
    tier: 'Expert',
    fromLevel: 86,
    toLevel: 100,
    minCols: 8,
    maxCols: 9,
    minRows: 8,
    maxRows: 9,
    minArrows: 20,
    maxArrows: 27,
    maxArrowLen: 6,
    bendChance: 0.72,
    clearCoins: 50,
  },
] as const;

export const COIN_SETTINGS = {
  startingCoins: 120,
  dailyChallengeBonus: 60,
  dailyRewardCoins: 40,
  replayClearCoins: 5,
} as const;

export const DEFAULT_RUNTIME_CONFIG: RuntimeConfig = {
  gameName: GAME_NAME,
  configVersion: CONFIG_VERSION,
  totalLevels: TOTAL_LEVELS,
  adsEnabled: true,
  interstitialEvery: 3,
  interstitialMinGapSec: 90,
  firstInterstitialLevel: 3,
  dailyChallengeEnabled: true,
  hintCoinCost: 25,
  undoCoinCost: 15,
  reviveCoinCost: 40,
  startingLives: 3,
  disabledLevels: [],
};

export function getDifficultyBand(levelId: number): DifficultyBand {
  for (const band of DIFFICULTY_TABLE) {
    if (levelId >= band.fromLevel && levelId <= band.toLevel) {
      return band;
    }
  }
  return DIFFICULTY_TABLE[DIFFICULTY_TABLE.length - 1];
}

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
}

/**
 * Validates any partial or remote config (e.g. from window.GameBridge.config)
 * and safely falls back to local defaults for missing or malformed fields.
 */
export function sanitizeRuntimeConfig(raw: unknown): RuntimeConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_RUNTIME_CONFIG, disabledLevels: [...DEFAULT_RUNTIME_CONFIG.disabledLevels] };
  }
  const obj = raw as Record<string, unknown>;
  const disabledRaw = Array.isArray(obj.disabledLevels) ? obj.disabledLevels : [];
  const disabledSet = new Set<number>();
  for (const item of disabledRaw) {
    if (typeof item === 'number' && Number.isInteger(item) && item >= 1 && item <= TOTAL_LEVELS) {
      disabledSet.add(item);
    }
  }

  return {
    gameName:
      typeof obj.gameName === 'string' && obj.gameName.trim().length > 0 && obj.gameName.length <= 40
        ? obj.gameName.trim()
        : DEFAULT_RUNTIME_CONFIG.gameName,
    configVersion:
      typeof obj.configVersion === 'string' && obj.configVersion.trim().length > 0 && obj.configVersion.length <= 20
        ? obj.configVersion.trim()
        : DEFAULT_RUNTIME_CONFIG.configVersion,
    totalLevels: TOTAL_LEVELS,
    adsEnabled: typeof obj.adsEnabled === 'boolean' ? obj.adsEnabled : DEFAULT_RUNTIME_CONFIG.adsEnabled,
    interstitialEvery: clampInt(obj.interstitialEvery, DEFAULT_RUNTIME_CONFIG.interstitialEvery, 1, 20),
    interstitialMinGapSec: clampInt(obj.interstitialMinGapSec, DEFAULT_RUNTIME_CONFIG.interstitialMinGapSec, 15, 600),
    firstInterstitialLevel: clampInt(obj.firstInterstitialLevel, DEFAULT_RUNTIME_CONFIG.firstInterstitialLevel, 1, 50),
    dailyChallengeEnabled:
      typeof obj.dailyChallengeEnabled === 'boolean'
        ? obj.dailyChallengeEnabled
        : DEFAULT_RUNTIME_CONFIG.dailyChallengeEnabled,
    hintCoinCost: clampInt(obj.hintCoinCost, DEFAULT_RUNTIME_CONFIG.hintCoinCost, 0, 500),
    undoCoinCost: clampInt(obj.undoCoinCost, DEFAULT_RUNTIME_CONFIG.undoCoinCost, 0, 500),
    reviveCoinCost: clampInt(obj.reviveCoinCost, DEFAULT_RUNTIME_CONFIG.reviveCoinCost, 0, 500),
    startingLives: clampInt(obj.startingLives, DEFAULT_RUNTIME_CONFIG.startingLives, 1, 5),
    disabledLevels: Array.from(disabledSet).sort((a, b) => a - b),
  };
}
