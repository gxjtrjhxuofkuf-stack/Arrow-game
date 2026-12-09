import React, { useMemo, useState } from 'react';
import { DIFFICULTY_TABLE } from '../config';
import type { DifficultyTier, GameSave } from '../game/types';
import { BackIcon, LockIcon, StarIcon } from './Icons';

interface LevelSelectScreenProps {
  save: GameSave;
  disabledLevels: readonly number[];
  onSelectLevel: (levelNumber: number) => void;
  onBack: () => void;
}

export const LevelSelectScreen: React.FC<LevelSelectScreenProps> = ({
  save,
  disabledLevels,
  onSelectLevel,
  onBack,
}) => {
  const initialTier: DifficultyTier = useMemo(() => {
    const band = DIFFICULTY_TABLE.find(
      (b) => save.currentLevel >= b.fromLevel && save.currentLevel <= b.toLevel,
    );
    return band ? band.tier : 'Tutorial';
  }, [save.currentLevel]);

  const [selectedTier, setSelectedTier] = useState<DifficultyTier>(initialTier);
  const disabledSet = useMemo(() => new Set(disabledLevels), [disabledLevels]);

  const activeBand = DIFFICULTY_TABLE.find((b) => b.tier === selectedTier) ?? DIFFICULTY_TABLE[0];

  const levelIds = useMemo(() => {
    const ids: number[] = [];
    for (let i = activeBand.fromLevel; i <= activeBand.toLevel; i++) {
      ids.push(i);
    }
    return ids;
  }, [activeBand]);

  return (
    <div className="screen-shell bg-[#F7F4EE]">
      {/* Compact top bar */}
      <div className="w-full max-w-4xl mx-auto px-4 pt-3 pb-2 flex items-center justify-between gap-3 shrink-0">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Home"
          className="game-btn min-h-[48px] min-w-[48px] rounded-2xl bg-white border border-[#E3DCCE] text-[#132347] flex items-center justify-center shadow-xs hover:bg-[#EFEAE0]"
        >
          <BackIcon size={22} />
        </button>

        <div className="text-center min-w-0">
          <h1 className="text-lg font-black tracking-tight text-[#132347] truncate">Select Level</h1>
          <div className="text-xs text-[#64748B] tabular-nums">
            Unlocked {save.highestUnlockedLevel} / 100
          </div>
        </div>

        <div className="min-w-[48px] text-right text-xs font-extrabold text-[#D97706] tabular-nums flex items-center justify-end gap-1">
          <StarIcon filled size={16} />
          <span>{Object.values(save.levelStars).reduce((a, b) => a + b, 0)}</span>
        </div>
      </div>

      {/* Interactive difficulty filter bar */}
      <div className="w-full max-w-4xl mx-auto px-4 py-2 shrink-0">
        <div
          role="tablist"
          aria-label="Difficulty tiers"
          className="grid grid-cols-5 gap-1 p-1 rounded-2xl bg-[#EFEAE0] border border-[#E3DCCE]"
        >
          {DIFFICULTY_TABLE.map((band) => {
            const active = band.tier === selectedTier;
            return (
              <button
                key={band.tier}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedTier(band.tier)}
                className={`game-btn min-h-[42px] px-1 rounded-xl text-xs font-extrabold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-white text-[#132347] shadow-xs'
                    : 'text-[#64748B] hover:text-[#132347]'
                }`}
              >
                {band.tier}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable grid of levels */}
      <div className="flex-1 min-h-0 scroll-y-clean">
        <div className="w-full max-w-4xl mx-auto px-4 pt-2 pb-6">
          <div className="flex items-center justify-between text-xs text-[#64748B] mb-3 px-0.5">
            <span className="font-bold text-[#132347]">{activeBand.tier} Pack</span>
            <span className="tabular-nums">
              Levels {activeBand.fromLevel}–{activeBand.toLevel}
            </span>
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-2.5">
            {levelIds.map((lvl) => {
              const isDisabledByConfig = disabledSet.has(lvl);
              const isUnlocked = lvl <= save.highestUnlockedLevel && !isDisabledByConfig;
              const stars = save.levelStars[lvl] ?? 0;
              const isCurrent = lvl === save.currentLevel && isUnlocked;

              return (
                <button
                  key={lvl}
                  type="button"
                  disabled={!isUnlocked}
                  onClick={() => onSelectLevel(lvl)}
                  aria-label={
                    isDisabledByConfig
                      ? `Level ${lvl}, disabled`
                      : !isUnlocked
                        ? `Level ${lvl}, locked`
                        : `Play Level ${lvl}, ${stars} stars`
                  }
                  className={`game-btn aspect-square min-h-[56px] rounded-2xl border flex flex-col items-center justify-center gap-1 relative ${
                    isCurrent
                      ? 'bg-[#2563EB] border-[#1D4ED8] text-white shadow-md'
                      : isUnlocked
                        ? 'bg-white border-[#E3DCCE] text-[#132347] hover:border-[#2563EB]'
                        : 'bg-[#EFEAE0] border-[#E3DCCE] text-[#94A3B8] opacity-75 cursor-not-allowed'
                  }`}
                >
                  <span className="text-base font-black tabular-nums leading-none">{lvl}</span>
                  {isUnlocked ? (
                    <div className="flex items-center gap-0.5" aria-hidden="true">
                      {[1, 2, 3].map((s) => (
                        <StarIcon key={s} filled={s <= stars} size={11} />
                      ))}
                    </div>
                  ) : (
                    <LockIcon size={13} className="opacity-70" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
