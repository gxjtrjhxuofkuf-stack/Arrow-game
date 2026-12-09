import React from 'react';
import { COIN_SETTINGS } from '../config';
import { getDailyLevel, getTodayDateString } from '../game/levels';
import type { GameSave } from '../game/types';
import { BackIcon, CalendarIcon, CheckIcon, CoinIcon, PlayIcon } from './Icons';

interface DailyChallengeScreenProps {
  save: GameSave;
  onStartDaily: (dateStr: string) => void;
  onBack: () => void;
}

export const DailyChallengeScreen: React.FC<DailyChallengeScreenProps> = ({
  save,
  onStartDaily,
  onBack,
}) => {
  const today = getTodayDateString();
  const dailyLevel = getDailyLevel(today);
  const completedToday = save.dailyCompletedDates.includes(today);

  const formattedDate = new Date(`${today}T12:00:00`).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="screen-shell bg-[#F7F4EE]">
      <div className="w-full max-w-2xl mx-auto px-4 pt-3 pb-2 flex items-center justify-between gap-3 shrink-0">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Home"
          className="game-btn min-h-[48px] min-w-[48px] rounded-2xl bg-white border border-[#E3DCCE] text-[#132347] flex items-center justify-center hover:bg-[#EFEAE0]"
        >
          <BackIcon size={22} />
        </button>

        <h1 className="text-lg font-black tracking-tight text-[#132347]">Daily Challenge</h1>

        <div className="min-w-[48px]" />
      </div>

      <div className="flex-1 min-h-0 flex items-center justify-center px-4 py-4">
        <div className="w-full max-w-md rounded-[26px] bg-white border border-[#E3DCCE] p-6 shadow-sm text-center">
          <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#2563EB] flex items-center justify-center">
            <CalendarIcon size={28} />
          </div>

          <div className="text-xs font-bold text-[#64748B]">{formattedDate}</div>
          <h2 className="text-2xl font-black tracking-tight text-[#132347] mt-1">
            Today&apos;s Escape Maze
          </h2>

          <p className="text-sm text-[#475569] mt-2 mb-5">
            One deterministic solver-verified puzzle every day. Clear it to grow your daily streak and earn bonus coins.
          </p>

          <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#F7F4EE] border border-[#E3DCCE] p-3 mb-6">
            <div>
              <div className="text-[11px] font-semibold text-[#64748B]">Grid</div>
              <div className="text-base font-black tabular-nums text-[#132347]">
                {dailyLevel.cols}×{dailyLevel.rows}
              </div>
            </div>
            <div className="border-x border-[#E3DCCE]">
              <div className="text-[11px] font-semibold text-[#64748B]">Arrows</div>
              <div className="text-base font-black tabular-nums text-[#132347]">
                {dailyLevel.arrows.length}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-semibold text-[#64748B]">Streak</div>
              <div className="text-base font-black tabular-nums text-[#2563EB]">
                {save.dailyStreak} {save.dailyStreak === 1 ? 'day' : 'days'}
              </div>
            </div>
          </div>

          {completedToday ? (
            <div className="space-y-3">
              <div className="min-h-[46px] rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] font-extrabold text-sm flex items-center justify-center gap-2">
                <CheckIcon size={18} />
                <span>Completed Today</span>
              </div>
              <button
                type="button"
                onClick={() => onStartDaily(today)}
                className="game-btn w-full min-h-[48px] rounded-2xl bg-[#F7F4EE] border border-[#E3DCCE] text-[#132347] font-bold text-sm hover:bg-[#EFEAE0]"
              >
                Replay Today&apos;s Puzzle
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onStartDaily(today)}
              className="game-btn w-full min-h-[54px] rounded-2xl bg-[#2563EB] text-white font-extrabold text-base flex items-center justify-center gap-2 hover:bg-[#1D4ED8] shadow-sm"
            >
              <PlayIcon size={19} />
              <span>Play Daily · +{COIN_SETTINGS.dailyChallengeBonus}</span>
              <CoinIcon size={17} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
