export type Direction = 'up' | 'down' | 'left' | 'right';

export type DifficultyTier = 'Tutorial' | 'Easy' | 'Normal' | 'Hard' | 'Expert';

export interface GridPoint {
  x: number;
  y: number;
}

export interface ArrowEntity {
  id: string;
  /** Ordered cells from tail (index 0) to head (last index) */
  cells: GridPoint[];
  /** Fixed direction the arrowhead points from head cell */
  dir: Direction;
  /** Subtle palette shade index (0..3) so adjacent arrows are effortlessly distinct */
  tone: number;
}

export interface LevelData {
  id: number;
  title?: string;
  cols: number;
  rows: number;
  difficulty: DifficultyTier;
  arrows: ArrowEntity[];
  parMoves: number;
  isDaily?: boolean;
  dailyDate?: string;
}

export interface EscapeCheckResult {
  free: boolean;
  ray: GridPoint[];
  blockedById?: string;
  blockedAt?: GridPoint;
}

export interface SolveResult {
  solvable: boolean;
  solution: string[];
  dependencyDepth: number;
}

export interface RuntimeConfig {
  gameName: string;
  configVersion: string;
  totalLevels: number;
  adsEnabled: boolean;
  interstitialEvery: number;
  interstitialMinGapSec: number;
  firstInterstitialLevel: number;
  dailyChallengeEnabled: boolean;
  hintCoinCost: number;
  undoCoinCost: number;
  reviveCoinCost: number;
  startingLives: number;
  disabledLevels: number[];
}

export interface UserSettings {
  sound: boolean;
  music: boolean;
  haptics: boolean;
}

export interface GameSave {
  version: number;
  currentLevel: number;
  highestUnlockedLevel: number;
  levelStars: Record<number, number>;
  coins: number;
  settings: UserSettings;
  dailyCompletedDates: string[];
  dailyStreak: number;
  dailyRewardLastClaimDate: string | null;
  tutorialSeen: boolean;
}

export type ScreenId = 'home' | 'play' | 'levels' | 'daily';

export type ModalId =
  | null
  | 'howToPlay'
  | 'settings'
  | 'pause'
  | 'clear'
  | 'outOfLives'
  | 'exitConfirm'
  | 'dailyReward';

export interface GameBridgeContract {
  isNative: boolean;
  showBanner: () => void;
  hideBanner: () => void;
  showInterstitial: () => Promise<void>;
  showRewarded: () => Promise<boolean>;
  exitApp: () => void;
  config: Partial<RuntimeConfig>;
}

declare global {
  interface Window {
    GameBridge?: GameBridgeContract;
  }
}
