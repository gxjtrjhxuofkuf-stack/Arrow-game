import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { COIN_SETTINGS, DEFAULT_RUNTIME_CONFIG, TOTAL_LEVELS } from './config';
import { soundEngine } from './game/audio';
import { gameBridgeManager } from './game/bridge';
import { getDailyLevel, getLevel, getNextEnabledLevel, getTodayDateString } from './game/levels';
import { checkArrowEscape, computeLevelCoins, computeStars, findSafeArrows } from './game/rules';
import {
  createDefaultSave,
  getCompletedLevelCount,
  getTotalStars,
  loadGameSave,
  saveGameState,
} from './game/storage';
import type {
  ArrowEntity,
  GameSave,
  GridPoint,
  LevelData,
  ModalId,
  RuntimeConfig,
  ScreenId,
  UserSettings,
} from './game/types';
import { BoardCanvas } from './components/BoardCanvas';
import { DailyChallengeScreen } from './components/DailyChallengeScreen';
import {
  ArrowEscapeLogo,
  BackIcon,
  CalendarIcon,
  CoinIcon,
  GiftIcon,
  GridIcon,
  HeartSocketIcon,
  HelpIcon,
  HintIcon,
  PauseIcon,
  PlayIcon,
  RestartIcon,
  SettingsIcon,
  StarIcon,
  UndoIcon,
  WatchAdIcon,
} from './components/Icons';
import { LevelSelectScreen } from './components/LevelSelectScreen';
import {
  DailyRewardModal,
  ExitConfirmModal,
  HowToPlayModal,
  LevelClearModal,
  OutOfLivesModal,
  PauseModal,
  SettingsModal,
} from './components/Modals';
import { TitleShowcase } from './components/TitleShowcase';

interface UndoSnapshot {
  arrows: ArrowEntity[];
  lives: number;
  movesCount: number;
}

interface ClearResultSnapshot {
  stars: number;
  elapsedSec: number;
  movesCount: number;
  coinsEarned: number;
  doubledAlready: boolean;
  levelNumber: number;
  isDaily: boolean;
}

export default function App() {
  const [config, setConfig] = useState<RuntimeConfig>(DEFAULT_RUNTIME_CONFIG);
  const [save, setSave] = useState<GameSave>(() => loadGameSave());
  const [screen, setScreen] = useState<ScreenId>('home');
  const [modal, setModal] = useState<ModalId>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [busyAd, setBusyAd] = useState(false);

  // Active gameplay state
  const [activeLevel, setActiveLevel] = useState<LevelData>(() => getLevel(1));
  const [arrows, setArrows] = useState<ArrowEntity[]>([]);
  const [lives, setLives] = useState<number>(DEFAULT_RUNTIME_CONFIG.startingLives);
  const [crackedHeartIdx, setCrackedHeartIdx] = useState<number | null>(null);
  const [movesCount, setMovesCount] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [undoStack, setUndoStack] = useState<UndoSnapshot[]>([]);
  const [hintArrowId, setHintArrowId] = useState<string | null>(null);
  const [levelInstanceKey, setLevelInstanceKey] = useState('init');
  const [clearSnapshot, setClearSnapshot] = useState<ClearResultSnapshot | null>(null);

  // Canvas animation triggers
  const [lastEscapeEvent, setLastEscapeEvent] = useState<{ seq: number; arrow: ArrowEntity } | null>(null);
  const [lastBlockedEvent, setLastBlockedEvent] = useState<{
    seq: number;
    arrowId: string;
    blockedAt: GridPoint;
    dir: ArrowEntity['dir'];
  } | null>(null);
  const [celebrateSeq, setCelebrateSeq] = useState(0);

  const animSeqRef = useRef(0);
  const comboRef = useRef(0);
  const lastEscapeAtRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);
  const appPausedByHostRef = useRef(false);
  const [hostPaused, setHostPaused] = useState(false);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2400);
  }, []);

  // Persist save state automatically
  useEffect(() => {
    saveGameState(save);
    soundEngine.configure(save.settings);
  }, [save]);

  const startLevel = useCallback(
    (levelData: LevelData, startingLivesCount?: number) => {
      const livesToUse = startingLivesCount ?? config.startingLives;
      setActiveLevel(levelData);
      setArrows(levelData.arrows);
      setLives(livesToUse);
      setCrackedHeartIdx(null);
      setMovesCount(0);
      setElapsedSec(0);
      setUndoStack([]);
      setHintArrowId(null);
      setClearSnapshot(null);
      setModal(null);
      comboRef.current = 0;
      setLevelInstanceKey(`${levelData.isDaily ? levelData.dailyDate : levelData.id}_${Date.now()}`);
      setScreen('play');
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    },
    [config.startingLives],
  );

  // Boot GameBridge, banner ad, and optional ?autostart=1 support
  useEffect(() => {
    const runtimeCfg = gameBridgeManager.init();
    setConfig(runtimeCfg);
    setLives(runtimeCfg.startingLives);

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const startNum = loadGameSave().currentLevel;
      const lvl = getLevel(startNum);
      startLevel(lvl, runtimeCfg.startingLives);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Show banner once when Home screen first appears
  useEffect(() => {
    if (screen === 'home') {
      gameBridgeManager.showBannerOnceOnHome();
    }
  }, [screen]);

  // Sync document.body.dataset.state for game state machine clarity
  useEffect(() => {
    let state: 'title' | 'playing' | 'paused' | 'gameover' = 'title';
    if (screen === 'play') {
      if (modal === 'clear' || modal === 'outOfLives') {
        state = 'gameover';
      } else if (modal === 'pause' || modal === 'howToPlay' || modal === 'settings' || hostPaused) {
        state = 'paused';
      } else {
        state = 'playing';
      }
    }
    document.body.dataset.state = state;
  }, [screen, modal, hostPaused]);

  const isGameplayPaused =
    screen !== 'play' || modal !== null || hostPaused || busyAd;

  // Gameplay elapsed timer (1Hz discrete integer updates, never 60Hz)
  useEffect(() => {
    if (isGameplayPaused) return;
    const id = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isGameplayPaused]);

  // Handle host pause/resume & document visibilitychange
  useEffect(() => {
    const onPause = () => {
      appPausedByHostRef.current = true;
      setHostPaused(true);
      soundEngine.setPaused(true);
    };
    const onResume = () => {
      appPausedByHostRef.current = false;
      setHostPaused(false);
      soundEngine.setPaused(false);
    };
    const onVisChange = () => {
      if (document.hidden) {
        onPause();
      } else if (!appPausedByHostRef.current) {
        onResume();
      }
    };

    window.addEventListener('gamebridge:pause', onPause);
    window.addEventListener('gamebridge:resume', onResume);
    document.addEventListener('visibilitychange', onVisChange);
    return () => {
      window.removeEventListener('gamebridge:pause', onPause);
      window.removeEventListener('gamebridge:resume', onResume);
      document.removeEventListener('visibilitychange', onVisChange);
    };
  }, []);

  // Handle Android hardware back button (gamebridge:back)
  useEffect(() => {
    const onHardwareBack = () => {
      if (busyAd) return;
      if (modal !== null) {
        if (modal === 'clear' || modal === 'outOfLives') {
          setModal(null);
          setScreen('home');
        } else {
          setModal(null);
        }
        return;
      }
      if (screen === 'play') {
        setModal('pause');
        return;
      }
      if (screen === 'levels' || screen === 'daily') {
        setScreen('home');
        return;
      }
      if (screen === 'home') {
        setModal('exitConfirm');
      }
    };

    window.addEventListener('gamebridge:back', onHardwareBack);
    return () => window.removeEventListener('gamebridge:back', onHardwareBack);
  }, [screen, modal, busyAd]);

  // Keyboard shortcuts: Enter/Space on Home to start, Escape/P during play to pause
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (busyAd) return;
      if (screen === 'home' && modal === null && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        soundEngine.playTap();
        const playable = config.disabledLevels.includes(save.currentLevel)
          ? getNextEnabledLevel(0, config.disabledLevels) ?? 1
          : save.currentLevel;
        startLevel(getLevel(playable));
      } else if (screen === 'play' && (e.key === 'Escape' || e.key === 'p' || e.key === 'P')) {
        e.preventDefault();
        setModal((prev) => (prev === 'pause' ? null : prev === null ? 'pause' : prev));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, modal, busyAd, config.disabledLevels, save.currentLevel, startLevel]);

  const handleUpdateSettings = useCallback((patch: Partial<UserSettings>) => {
    soundEngine.playTap();
    setSave((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const handleResetProgress = useCallback(() => {
    const fresh = createDefaultSave();
    setSave(fresh);
    showToast('Progress reset');
  }, [showToast]);

  const handlePlayCurrent = useCallback(() => {
    soundEngine.playTap();
    const targetLevelNum = config.disabledLevels.includes(save.currentLevel)
      ? getNextEnabledLevel(0, config.disabledLevels) ?? 1
      : save.currentLevel;
    startLevel(getLevel(targetLevelNum));
  }, [config.disabledLevels, save.currentLevel, startLevel]);

  // Core Arrow Tap Handler
  const handleArrowTap = useCallback(
    (arrowId: string) => {
      if (isGameplayPaused) return;
      const target = arrows.find((a) => a.id === arrowId);
      if (!target) return;

      const check = checkArrowEscape(arrowId, arrows, activeLevel.cols, activeLevel.rows);

      if (check.free) {
        // Record undo snapshot before escaping
        const snapshot: UndoSnapshot = {
          arrows,
          lives,
          movesCount,
        };
        const remaining = arrows.filter((a) => a.id !== arrowId);
        const nextMoves = movesCount + 1;

        const now = performance.now();
        if (now - lastEscapeAtRef.current < 1500) {
          comboRef.current += 1;
        } else {
          comboRef.current = 0;
        }
        lastEscapeAtRef.current = now;

        soundEngine.playEscape(comboRef.current);

        animSeqRef.current += 1;
        setLastEscapeEvent({ seq: animSeqRef.current, arrow: target });
        setUndoStack((prev) => [...prev.slice(-19), snapshot]);
        setArrows(remaining);
        setMovesCount(nextMoves);
        setHintArrowId(null);

        // Check Level Clear!
        if (remaining.length === 0) {
          const earnedStars = computeStars(lives, config.startingLives);
          const isDaily = Boolean(activeLevel.isDaily);
          const today = activeLevel.dailyDate ?? getTodayDateString();
          const isFirstClear = isDaily
            ? !save.dailyCompletedDates.includes(today)
            : save.levelStars[activeLevel.id] === undefined;
          const coinsEarned = computeLevelCoins(
            activeLevel.id,
            activeLevel.difficulty,
            earnedStars,
            isFirstClear,
            isDaily,
          );

          gameBridgeManager.recordLevelCleared();
          setCelebrateSeq((s) => s + 1);
          soundEngine.playWin();

          setSave((prev) => {
            if (isDaily) {
              const alreadyDone = prev.dailyCompletedDates.includes(today);
              const nextDates = alreadyDone
                ? prev.dailyCompletedDates
                : [...prev.dailyCompletedDates, today].slice(-90);
              return {
                ...prev,
                coins: prev.coins + coinsEarned,
                dailyCompletedDates: nextDates,
                dailyStreak: alreadyDone ? prev.dailyStreak : prev.dailyStreak + 1,
                tutorialSeen: true,
              };
            }

            const prevStars = prev.levelStars[activeLevel.id] ?? 0;
            const nextLevelUnlocked =
              getNextEnabledLevel(activeLevel.id, config.disabledLevels) ?? activeLevel.id;
            return {
              ...prev,
              coins: prev.coins + coinsEarned,
              levelStars: {
                ...prev.levelStars,
                [activeLevel.id]: Math.max(prevStars, earnedStars),
              },
              highestUnlockedLevel: Math.max(prev.highestUnlockedLevel, nextLevelUnlocked),
              currentLevel: Math.min(TOTAL_LEVELS, nextLevelUnlocked),
              tutorialSeen: true,
            };
          });

          setClearSnapshot({
            stars: earnedStars,
            elapsedSec,
            movesCount: nextMoves,
            coinsEarned,
            doubledAlready: false,
            levelNumber: activeLevel.id,
            isDaily,
          });

          window.setTimeout(() => {
            setModal('clear');
          }, 340);
        }
      } else {
        // Blocked tap: bounce animation, crack heart, lose 1 life
        const snapshot: UndoSnapshot = {
          arrows,
          lives,
          movesCount,
        };
        const nextLives = Math.max(0, lives - 1);
        soundEngine.playBlocked();

        animSeqRef.current += 1;
        setLastBlockedEvent({
          seq: animSeqRef.current,
          arrowId: target.id,
          blockedAt: check.blockedAt ?? target.cells[target.cells.length - 1],
          dir: target.dir,
        });
        setUndoStack((prev) => [...prev.slice(-19), snapshot]);
        setMovesCount((m) => m + 1);
        setCrackedHeartIdx(nextLives);
        setLives(nextLives);

        window.setTimeout(() => {
          setCrackedHeartIdx(null);
        }, 420);

        if (nextLives <= 0) {
          soundEngine.playLose();
          window.setTimeout(() => {
            setModal('outOfLives');
          }, 460);
        }
      }
    },
    [
      isGameplayPaused,
      arrows,
      activeLevel,
      lives,
      movesCount,
      config.startingLives,
      config.disabledLevels,
      save.dailyCompletedDates,
      save.levelStars,
      elapsedSec,
    ],
  );

  // Undo action (uses coins, or rewarded ad if low on coins and ads enabled)
  const handleUndo = useCallback(async () => {
    if (isGameplayPaused || undoStack.length === 0) return;

    const applyUndo = () => {
      const prev = undoStack[undoStack.length - 1];
      setUndoStack((stack) => stack.slice(0, -1));
      setArrows(prev.arrows);
      setLives(prev.lives);
      setMovesCount(prev.movesCount);
      setHintArrowId(null);
      soundEngine.playUndo();
    };

    if (save.coins >= config.undoCoinCost) {
      setSave((s) => ({ ...s, coins: Math.max(0, s.coins - config.undoCoinCost) }));
      applyUndo();
      return;
    }

    if (config.adsEnabled) {
      setBusyAd(true);
      const earned = await gameBridgeManager.requestRewarded();
      setBusyAd(false);
      if (earned) {
        applyUndo();
      } else {
        showToast('Ad not ready, try again');
      }
    } else {
      showToast(`Need ${config.undoCoinCost} coins for Undo`);
    }
  }, [isGameplayPaused, undoStack, save.coins, config.undoCoinCost, config.adsEnabled, showToast]);

  // Hint action: ALWAYS calls exact same findSafeArrows() used for move validation
  const handleHint = useCallback(async () => {
    if (isGameplayPaused || arrows.length === 0) return;
    const safe = findSafeArrows(arrows, activeLevel.cols, activeLevel.rows);
    if (safe.length === 0) return;

    // If a hint is already active and still safe, re-pulse without charging again
    if (hintArrowId && safe.some((a) => a.id === hintArrowId)) {
      soundEngine.playHint();
      return;
    }

    const revealHint = () => {
      // Pick the first safe arrow (preferring one that unlocks others)
      setHintArrowId(safe[0].id);
      soundEngine.playHint();
    };

    if (save.coins >= config.hintCoinCost) {
      setSave((s) => ({ ...s, coins: Math.max(0, s.coins - config.hintCoinCost) }));
      revealHint();
      return;
    }

    if (config.adsEnabled) {
      setBusyAd(true);
      const earned = await gameBridgeManager.requestRewarded();
      setBusyAd(false);
      if (earned) {
        revealHint();
      } else {
        showToast('Ad not ready, try again');
      }
    } else {
      showToast(`Need ${config.hintCoinCost} coins for Hint`);
    }
  }, [
    isGameplayPaused,
    arrows,
    activeLevel.cols,
    activeLevel.rows,
    hintArrowId,
    save.coins,
    config.hintCoinCost,
    config.adsEnabled,
    showToast,
  ]);

  const handleRestartLevel = useCallback(() => {
    soundEngine.playTap();
    startLevel(activeLevel);
  }, [activeLevel, startLevel]);

  const handleNextLevel = useCallback(async () => {
    soundEngine.playTap();
    const nextNum = getNextEnabledLevel(activeLevel.id, config.disabledLevels);
    if (!nextNum) {
      setModal(null);
      setScreen('home');
      return;
    }
    setBusyAd(true);
    await gameBridgeManager.maybeShowInterstitialBeforeNext(activeLevel.id);
    setBusyAd(false);
    startLevel(getLevel(nextNum));
  }, [activeLevel.id, config.disabledLevels, startLevel]);

  const handleDoubleCoinsAd = useCallback(async () => {
    if (!clearSnapshot || clearSnapshot.doubledAlready) return;
    setBusyAd(true);
    const earned = await gameBridgeManager.requestRewarded();
    setBusyAd(false);
    if (earned) {
      const bonus = clearSnapshot.coinsEarned;
      setSave((s) => ({ ...s, coins: s.coins + bonus }));
      setClearSnapshot((snap) =>
        snap ? { ...snap, coinsEarned: snap.coinsEarned + bonus, doubledAlready: true } : snap,
      );
      soundEngine.playHint();
      showToast(`+${bonus} bonus coins added!`);
    } else {
      showToast('Ad not ready, try again');
    }
  }, [clearSnapshot, showToast]);

  const handleReviveAd = useCallback(async () => {
    setBusyAd(true);
    const earned = await gameBridgeManager.requestRewarded();
    setBusyAd(false);
    if (earned) {
      setLives(config.startingLives);
      setModal(null);
      soundEngine.playHint();
      showToast(`Revived with ${config.startingLives} lives!`);
    } else {
      showToast('Ad not ready, try again');
    }
  }, [config.startingLives, showToast]);

  const handleReviveCoins = useCallback(() => {
    if (save.coins < config.reviveCoinCost) {
      showToast(`Need ${config.reviveCoinCost} coins`);
      return;
    }
    setSave((s) => ({ ...s, coins: Math.max(0, s.coins - config.reviveCoinCost) }));
    setLives(config.startingLives);
    setModal(null);
    soundEngine.playHint();
  }, [save.coins, config.reviveCoinCost, config.startingLives, showToast]);

  const todayStr = getTodayDateString();
  const canClaimDailyReward = save.dailyRewardLastClaimDate !== todayStr;

  const handleClaimDailyReward = useCallback(
    (multiplier: 1 | 2) => {
      const amount = COIN_SETTINGS.dailyRewardCoins * multiplier;
      setSave((s) => ({
        ...s,
        coins: s.coins + amount,
        dailyRewardLastClaimDate: todayStr,
      }));
      soundEngine.playWin();
      setModal(null);
      showToast(`+${amount} daily coins collected!`);
    },
    [todayStr, showToast],
  );

  const handleClaimDailyRewardAd = useCallback(async () => {
    setBusyAd(true);
    const earned = await gameBridgeManager.requestRewarded();
    setBusyAd(false);
    if (earned) {
      handleClaimDailyReward(2);
    } else {
      showToast('Ad not ready, try again');
    }
  }, [handleClaimDailyReward, showToast]);

  // Level 1 coach arrow: gently guides the player on their very first tap!
  const coachArrowId = useMemo(() => {
    if (activeLevel.id === 1 && !activeLevel.isDaily && movesCount === 0 && !hintArrowId) {
      const safe = findSafeArrows(arrows, activeLevel.cols, activeLevel.rows);
      return safe[0]?.id ?? null;
    }
    return null;
  }, [activeLevel.id, activeLevel.isDaily, activeLevel.cols, activeLevel.rows, movesCount, hintArrowId, arrows]);

  const totalStars = getTotalStars(save);
  const completedCount = getCompletedLevelCount(save);
  const clearedArrowsCount = Math.max(0, activeLevel.arrows.length - arrows.length);
  const progressPct =
    activeLevel.arrows.length > 0 ? Math.round((clearedArrowsCount / activeLevel.arrows.length) * 100) : 0;

  const levelLabel = activeLevel.isDaily
    ? `Daily · ${activeLevel.dailyDate}`
    : `Level ${activeLevel.id} · ${activeLevel.difficulty}`;

  const undoNeedsAd = save.coins < config.undoCoinCost && config.adsEnabled;
  const hintNeedsAd = save.coins < config.hintCoinCost && config.adsEnabled;

  return (
    <div className="relative w-full h-full">
      {/* HOME SCREEN */}
      {screen === 'home' && (
        <main className="screen-shell bg-[#F7F4EE]">
          {/* Compact Home top status strip */}
          <div className="w-full max-w-5xl mx-auto px-5 pt-4 pb-1 flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-4 text-sm font-extrabold tabular-nums">
              <div className="flex items-center gap-1.5 text-[#132347]" aria-label={`${save.coins} coins`}>
                <CoinIcon size={18} />
                <span>{save.coins}</span>
              </div>
              <span className="text-[#D6CEC0]" aria-hidden="true">
                ·
              </span>
              <div className="flex items-center gap-1.5 text-[#132347]" aria-label={`${totalStars} stars`}>
                <StarIcon filled size={18} />
                <span>{totalStars}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {canClaimDailyReward && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playTap();
                    setModal('dailyReward');
                  }}
                  aria-label="Claim Daily Coin Gift"
                  className="game-btn min-h-[44px] px-3.5 rounded-2xl bg-[#FFFBEB] border border-[#FCD34D] text-[#92400E] text-xs font-extrabold flex items-center gap-1.5 hover:bg-[#FEF3C7]"
                >
                  <GiftIcon size={17} />
                  <span>Daily Gift</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playTap();
                  setModal('howToPlay');
                }}
                aria-label="How to Play"
                className="game-btn min-h-[44px] min-w-[44px] rounded-2xl bg-white border border-[#E3DCCE] text-[#132347] flex items-center justify-center hover:bg-[#EFEAE0]"
              >
                <HelpIcon size={20} />
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playTap();
                  setModal('settings');
                }}
                aria-label="Settings"
                className="game-btn min-h-[44px] min-w-[44px] rounded-2xl bg-white border border-[#E3DCCE] text-[#132347] flex items-center justify-center hover:bg-[#EFEAE0]"
              >
                <SettingsIcon size={20} />
              </button>
            </div>
          </div>

          {/* Balanced Centerpiece Stage (adapts cleanly to portrait phone AND wide desktop) */}
          <div className="flex-1 min-h-0 w-full max-w-5xl mx-auto px-5 flex flex-col lg:flex-row items-center justify-center gap-6 lg:gap-14">
            {/* Hero Logo & Animated Puzzle Centerpiece */}
            <div className="flex flex-col items-center text-center">
              <ArrowEscapeLogo className="w-[244px] sm:w-[272px] h-auto mb-4" />
              <TitleShowcase />
              <p className="text-xs sm:text-sm text-[#475569] mt-3 max-w-[270px] leading-relaxed">
                Tap arrows with a clear path to help every arrow escape the maze.
              </p>
            </div>

            {/* Primary & Secondary Action Column */}
            <div className="w-full max-w-[340px] flex flex-col gap-3">
              <button
                type="button"
                data-start="true"
                onClick={handlePlayCurrent}
                className="game-btn w-full min-h-[58px] rounded-[20px] bg-[#2563EB] text-white font-black text-lg tracking-tight flex items-center justify-center gap-2.5 shadow-md hover:bg-[#1D4ED8]"
              >
                <PlayIcon size={21} />
                <span>Play Level {save.currentLevel}</span>
              </button>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playTap();
                    setScreen('levels');
                  }}
                  className="game-btn min-h-[54px] rounded-[18px] bg-white border border-[#E3DCCE] text-[#132347] font-extrabold text-sm flex items-center justify-center gap-2 hover:border-[#2563EB]"
                >
                  <GridIcon size={18} />
                  <span>Levels</span>
                </button>

                {config.dailyChallengeEnabled ? (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playTap();
                      setScreen('daily');
                    }}
                    className="game-btn min-h-[54px] rounded-[18px] bg-white border border-[#E3DCCE] text-[#132347] font-extrabold text-sm flex items-center justify-center gap-2 hover:border-[#2563EB]"
                  >
                    <CalendarIcon size={18} />
                    <span>Daily</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playTap();
                      setModal('howToPlay');
                    }}
                    className="game-btn min-h-[54px] rounded-[18px] bg-white border border-[#E3DCCE] text-[#132347] font-extrabold text-sm flex items-center justify-center gap-2 hover:border-[#2563EB]"
                  >
                    <HelpIcon size={18} />
                    <span>Rules</span>
                  </button>
                )}
              </div>

              {/* Quiet unboxed progress metadata */}
              <div className="flex items-center justify-center gap-2 text-xs text-[#64748B] pt-1 tabular-nums">
                <span>{completedCount} of 100 cleared</span>
                <span aria-hidden="true">·</span>
                <span>{save.dailyStreak}d daily streak</span>
              </div>
            </div>
          </div>

          {/* Flat borderless bottom control hint on desktop */}
          <div className="hidden md:block text-center text-xs text-[#64748B] pb-3 shrink-0">
            Tap or click an arrow to escape · Press Enter to play · P to pause
          </div>
        </main>
      )}

      {/* LEVEL SELECT SCREEN */}
      {screen === 'levels' && (
        <LevelSelectScreen
          save={save}
          disabledLevels={config.disabledLevels}
          onSelectLevel={(lvl) => {
            soundEngine.playTap();
            startLevel(getLevel(lvl));
          }}
          onBack={() => {
            soundEngine.playTap();
            setScreen('home');
          }}
        />
      )}

      {/* DAILY CHALLENGE SCREEN */}
      {screen === 'daily' && (
        <DailyChallengeScreen
          save={save}
          onStartDaily={(dateStr) => {
            soundEngine.playTap();
            startLevel(getDailyLevel(dateStr));
          }}
          onBack={() => {
            soundEngine.playTap();
            setScreen('home');
          }}
        />
      )}

      {/* GAMEPLAY SCREEN */}
      {screen === 'play' && (
        <main className="screen-shell bg-[#F7F4EE]">
          {/* Unified Top Gameplay HUD */}
          <div className="w-full max-w-2xl mx-auto px-3.5 pt-2.5 pb-1.5 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  soundEngine.playTap();
                  setScreen('home');
                }}
                aria-label="Back to Home"
                className="game-btn min-h-[46px] min-w-[46px] rounded-2xl bg-white border border-[#E3DCCE] text-[#132347] flex items-center justify-center hover:bg-[#EFEAE0]"
              >
                <BackIcon size={21} />
              </button>

              {/* Center Level + Progress Readout */}
              <div className="flex-1 min-w-0 text-center px-1">
                <div className="text-[11px] font-bold text-[#64748B] tracking-wide truncate">
                  {activeLevel.isDaily ? 'Daily Challenge' : activeLevel.difficulty}
                </div>
                <div className="text-lg font-black tracking-tight text-[#132347] leading-tight tabular-nums">
                  {activeLevel.isDaily ? activeLevel.dailyDate : `Level ${activeLevel.id}`}
                </div>
              </div>

              {/* Right Utility: Coins + Pause */}
              <div className="flex items-center gap-2">
                <div
                  className="text-xs font-extrabold text-[#132347] tabular-nums flex items-center gap-1 pr-1"
                  aria-label={`${save.coins} coins`}
                >
                  <CoinIcon size={16} />
                  <span>{save.coins}</span>
                </div>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    soundEngine.playTap();
                    setModal('pause');
                  }}
                  aria-label="Pause"
                  className="game-btn min-h-[46px] min-w-[46px] rounded-2xl bg-white border border-[#E3DCCE] text-[#132347] flex items-center justify-center hover:bg-[#EFEAE0]"
                >
                  <PauseIcon size={20} />
                </button>
              </div>
            </div>

            {/* Lives Sockets + Clean Progress Strip */}
            <div className="mt-2 flex items-center justify-between gap-3 px-1">
              <div
                className="flex items-center gap-1"
                aria-label={`${lives} of ${config.startingLives} lives remaining`}
              >
                {Array.from({ length: config.startingLives }, (_, idx) => {
                  const state =
                    idx < lives ? 'full' : crackedHeartIdx === idx ? 'cracked' : 'empty';
                  return <HeartSocketIcon key={idx} state={state} size={22} />;
                })}
              </div>

              <div className="flex-1 max-w-[200px] h-2 rounded-full bg-[#E5DFD3] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#2563EB] transition-transform duration-200 origin-left"
                  style={{ transform: `scaleX(${progressPct / 100})` }}
                />
              </div>

              <div className="text-xs font-extrabold text-[#475569] tabular-nums whitespace-nowrap">
                {clearedArrowsCount}/{activeLevel.arrows.length}
              </div>
            </div>

            {/* Inline Tutorial Hint on Level 1 only */}
            {activeLevel.id === 1 && !activeLevel.isDaily && movesCount === 0 && (
              <div className="mt-1.5 text-center text-xs font-bold text-[#2563EB]">
                Tap the highlighted arrow — its outward path is clear!
              </div>
            )}
          </div>

          {/* Full-Height High-DPI Puzzle Canvas */}
          <div className="flex-1 min-h-0 w-full max-w-2xl mx-auto px-2 flex">
            <BoardCanvas
              cols={activeLevel.cols}
              rows={activeLevel.rows}
              arrows={arrows}
              hintArrowId={hintArrowId}
              coachArrowId={coachArrowId}
              isPaused={isGameplayPaused}
              levelKey={levelInstanceKey}
              lives={lives}
              levelNumber={activeLevel.id}
              onArrowTap={handleArrowTap}
              lastEscapeEvent={lastEscapeEvent}
              lastBlockedEvent={lastBlockedEvent}
              celebrateSeq={celebrateSeq}
            />
          </div>

          {/* Unified Bottom Action Dock (strictly above --ad-h) */}
          <div className="w-full max-w-md mx-auto px-4 pt-1.5 pb-3 shrink-0">
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                tabIndex={-1}
                disabled={undoStack.length === 0 || busyAd}
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleUndo();
                }}
                aria-label={
                  undoNeedsAd
                    ? 'Undo last move by watching an ad'
                    : `Undo last move, ${config.undoCoinCost} coins`
                }
                className="game-btn min-h-[54px] rounded-2xl bg-white border border-[#E3DCCE] text-[#132347] flex flex-col items-center justify-center gap-0.5 hover:border-[#2563EB] disabled:opacity-40"
              >
                <div className="flex items-center gap-1.5 text-sm font-extrabold">
                  <UndoIcon size={18} />
                  <span>Undo</span>
                </div>
                <div className="text-[11px] font-bold text-[#64748B] flex items-center gap-1 tabular-nums">
                  {undoNeedsAd ? (
                    <>
                      <WatchAdIcon size={13} className="text-[#2563EB]" />
                      <span className="text-[#2563EB]">Free Ad</span>
                    </>
                  ) : (
                    <>
                      <CoinIcon size={12} />
                      <span>{config.undoCoinCost}</span>
                    </>
                  )}
                </div>
              </button>

              <button
                type="button"
                tabIndex={-1}
                disabled={arrows.length === 0 || busyAd}
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleHint();
                }}
                aria-label={
                  hintNeedsAd
                    ? 'Show safe arrow hint by watching an ad'
                    : `Show safe arrow hint, ${config.hintCoinCost} coins`
                }
                className="game-btn min-h-[54px] rounded-2xl bg-white border border-[#E3DCCE] text-[#132347] flex flex-col items-center justify-center gap-0.5 hover:border-[#2563EB] disabled:opacity-40"
              >
                <div className="flex items-center gap-1.5 text-sm font-extrabold text-[#2563EB]">
                  <HintIcon size={18} />
                  <span>Hint</span>
                </div>
                <div className="text-[11px] font-bold text-[#64748B] flex items-center gap-1 tabular-nums">
                  {hintNeedsAd ? (
                    <>
                      <WatchAdIcon size={13} className="text-[#2563EB]" />
                      <span className="text-[#2563EB]">Free Ad</span>
                    </>
                  ) : (
                    <>
                      <CoinIcon size={12} />
                      <span>{config.hintCoinCost}</span>
                    </>
                  )}
                </div>
              </button>

              <button
                type="button"
                tabIndex={-1}
                disabled={busyAd}
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleRestartLevel();
                }}
                aria-label="Restart level"
                className="game-btn min-h-[54px] rounded-2xl bg-white border border-[#E3DCCE] text-[#132347] flex flex-col items-center justify-center gap-0.5 hover:border-[#2563EB] disabled:opacity-40"
              >
                <div className="flex items-center gap-1.5 text-sm font-extrabold">
                  <RestartIcon size={18} />
                  <span>Restart</span>
                </div>
                <div className="text-[11px] font-bold text-[#64748B]">Free</div>
              </button>
            </div>
          </div>
        </main>
      )}

      {/* MODALS */}
      {modal === 'howToPlay' && <HowToPlayModal onClose={() => setModal(null)} />}

      {modal === 'settings' && (
        <SettingsModal
          settings={save.settings}
          onUpdateSettings={handleUpdateSettings}
          onResetProgress={handleResetProgress}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'pause' && (
        <PauseModal
          levelLabel={levelLabel}
          settings={save.settings}
          onUpdateSettings={handleUpdateSettings}
          onResume={() => {
            soundEngine.playTap();
            setModal(null);
          }}
          onRestart={handleRestartLevel}
          onHome={() => {
            soundEngine.playTap();
            setModal(null);
            setScreen('home');
          }}
        />
      )}

      {modal === 'clear' && clearSnapshot && (
        <LevelClearModal
          levelLabel={levelLabel}
          isDaily={clearSnapshot.isDaily}
          stars={clearSnapshot.stars}
          elapsedSec={clearSnapshot.elapsedSec}
          movesCount={clearSnapshot.movesCount}
          coinsEarned={clearSnapshot.coinsEarned}
          doubledAlready={clearSnapshot.doubledAlready}
          hasNextLevel={getNextEnabledLevel(clearSnapshot.levelNumber, config.disabledLevels) !== null}
          config={config}
          busyAd={busyAd}
          onDoubleCoinsAd={handleDoubleCoinsAd}
          onNext={handleNextLevel}
          onHome={() => {
            soundEngine.playTap();
            setModal(null);
            setScreen('home');
          }}
        />
      )}

      {modal === 'outOfLives' && (
        <OutOfLivesModal
          clearedCount={clearedArrowsCount}
          totalCount={activeLevel.arrows.length}
          coins={save.coins}
          config={config}
          busyAd={busyAd}
          onReviveAd={handleReviveAd}
          onReviveCoins={handleReviveCoins}
          onRetry={handleRestartLevel}
          onHome={() => {
            soundEngine.playTap();
            setModal(null);
            setScreen('home');
          }}
        />
      )}

      {modal === 'exitConfirm' && (
        <ExitConfirmModal
          onCancel={() => setModal(null)}
          onConfirmExit={() => {
            setModal(null);
            gameBridgeManager.exitApp();
          }}
        />
      )}

      {modal === 'dailyReward' && (
        <DailyRewardModal
          config={config}
          busyAd={busyAd}
          onClaim={() => handleClaimDailyReward(1)}
          onClaimDoubleAd={handleClaimDailyRewardAd}
          onClose={() => setModal(null)}
        />
      )}

      {/* Non-blocking Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="toast-enter fixed left-1/2 z-[60] px-4 py-2.5 rounded-2xl bg-[#132347] text-white text-xs font-bold shadow-lg whitespace-nowrap"
          style={{
            bottom: 'calc(18px + var(--ad-h) + env(safe-area-inset-bottom))',
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}
