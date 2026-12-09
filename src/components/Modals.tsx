import React, { useState } from 'react';
import { COIN_SETTINGS, PRIVACY_URL } from '../config';
import type { RuntimeConfig, UserSettings } from '../game/types';
import {
  CheckIcon,
  CoinIcon,
  GiftIcon,
  HeartSocketIcon,
  PlayIcon,
  RestartIcon,
  StarIcon,
  WatchAdIcon,
} from './Icons';

interface ModalBackdropProps {
  title: string;
  onClose?: () => void;
  children: React.ReactNode;
}

const ModalShell: React.FC<ModalBackdropProps> = ({ title, onClose, children }) => (
  <div
    role="dialog"
    aria-modal="true"
    aria-label={title}
    className="fixed inset-0 z-50 flex items-center justify-center p-4"
    style={{
      backgroundColor: 'rgba(19, 35, 71, 0.56)',
      paddingBottom: 'calc(16px + var(--ad-h) + env(safe-area-inset-bottom))',
    }}
    onClick={(e) => {
      if (e.target === e.currentTarget && onClose) onClose();
    }}
  >
    <div className="modal-enter w-full max-w-[380px] rounded-[24px] bg-white border border-[#E3DCCE] p-6 shadow-2xl text-[#132347]">
      {children}
    </div>
  </div>
);

export const HowToPlayModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <ModalShell title="How to Play" onClose={onClose}>
    <div className="flex items-center justify-between mb-4">
      <h2 className="text-xl font-black tracking-tight">How to Play</h2>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close How to Play"
        className="game-btn min-h-[44px] min-w-[44px] rounded-xl bg-[#F7F4EE] text-[#132347] font-bold text-sm flex items-center justify-center hover:bg-[#EFEAE0]"
      >
        Done
      </button>
    </div>

    <p className="text-sm text-[#475569] leading-relaxed mb-4">
      Tap any arrow on the board. An arrow escapes only when the straight path in front of its arrowhead is completely clear to the edge.
    </p>

    <div className="grid grid-cols-2 gap-3 mb-5">
      {/* Diagram 1: Clear Path */}
      <div className="rounded-2xl bg-[#F7F4EE] border border-[#E3DCCE] p-3 text-center">
        <svg viewBox="0 0 120 82" className="w-full h-20 mb-2" aria-hidden="true">
          <rect x="4" y="4" width="112" height="74" rx="12" fill="#FFFFFF" stroke="#E3DCCE" strokeWidth="1.5" />
          {/* Clear dashed exit ray */}
          <line x1="62" y1="30" x2="108" y2="30" stroke="#059669" strokeWidth="3" strokeDasharray="5 5" strokeLinecap="round" />
          {/* Escaping cobalt arrow */}
          <path d="M22 48V30H56" stroke="#2563EB" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <polygon points="69,30 53,20 53,40" fill="#2563EB" />
          {/* Unrelated arrow below */}
          <path d="M36 60H78" stroke="#132347" strokeWidth="8" strokeLinecap="round" fill="none" />
          <polygon points="88,60 75,52 75,68" fill="#132347" />
        </svg>
        <div className="text-xs font-extrabold text-[#059669]">Clear Path</div>
        <div className="text-[11px] text-[#475569] mt-0.5">Arrow escapes safely</div>
      </div>

      {/* Diagram 2: Blocked Path */}
      <div className="rounded-2xl bg-[#F7F4EE] border border-[#E3DCCE] p-3 text-center">
        <svg viewBox="0 0 120 82" className="w-full h-20 mb-2" aria-hidden="true">
          <rect x="4" y="4" width="112" height="74" rx="12" fill="#FFFFFF" stroke="#E3DCCE" strokeWidth="1.5" />
          {/* Blocking vertical arrow */}
          <path d="M84 62V26" stroke="#132347" strokeWidth="9" strokeLinecap="round" fill="none" />
          <polygon points="84,14 74,28 94,28" fill="#132347" />
          {/* Blocked red arrow */}
          <path d="M22 42H56" stroke="#DC2626" strokeWidth="9" strokeLinecap="round" fill="none" />
          <polygon points="68,42 54,32 54,52" fill="#DC2626" />
          {/* Collision ring */}
          <circle cx="84" cy="42" r="9" stroke="#DC2626" strokeWidth="2.4" fill="rgba(220,38,38,0.12)" />
        </svg>
        <div className="text-xs font-extrabold text-[#DC2626]">Blocked Path</div>
        <div className="text-[11px] text-[#475569] mt-0.5">Bounces back, −1 heart</div>
      </div>
    </div>

    <div className="space-y-2 text-xs text-[#475569] mb-5">
      <div className="flex items-start gap-2">
        <span className="font-black text-[#2563EB]">1.</span>
        <span>Tap anywhere along an arrow&apos;s body or head to send it out.</span>
      </div>
      <div className="flex items-start gap-2">
        <span className="font-black text-[#2563EB]">2.</span>
        <span>Clear every arrow without losing all hearts to earn 3 stars.</span>
      </div>
      <div className="flex items-start gap-2">
        <span className="font-black text-[#2563EB]">3.</span>
        <span>Use Hint to highlight a guaranteed safe arrow, or Undo to step back.</span>
      </div>
    </div>

    <button
      type="button"
      onClick={onClose}
      className="game-btn w-full min-h-[48px] rounded-2xl bg-[#2563EB] text-white font-extrabold text-base hover:bg-[#1D4ED8]"
    >
      Got It
    </button>
  </ModalShell>
);

const ToggleRow: React.FC<{
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}> = ({ label, description, checked, onToggle }) => (
  <div className="flex items-center justify-between gap-4 py-3 border-b border-[#EFEAE0] last:border-b-0">
    <div>
      <div className="text-sm font-bold text-[#132347]">{label}</div>
      <div className="text-xs text-[#64748B]">{description}</div>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={`game-btn relative min-w-[54px] min-h-[34px] rounded-full p-1 flex items-center transition-colors ${
        checked ? 'bg-[#2563EB] justify-end' : 'bg-[#D6CEC0] justify-start'
      }`}
    >
      <span className="block w-6 h-6 rounded-full bg-white shadow-sm" />
    </button>
  </div>
);

export const SettingsModal: React.FC<{
  settings: UserSettings;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onResetProgress: () => void;
  onClose: () => void;
}> = ({ settings, onUpdateSettings, onResetProgress, onClose }) => {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <ModalShell title="Settings" onClose={onClose}>
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-xl font-black tracking-tight">Settings</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Settings"
          className="game-btn min-h-[44px] px-4 rounded-xl bg-[#F7F4EE] text-[#132347] font-bold text-sm hover:bg-[#EFEAE0]"
        >
          Close
        </button>
      </div>

      <div className="mb-4">
        <ToggleRow
          label="Sound Effects"
          description="Tactile pops, chimes, and feedback"
          checked={settings.sound}
          onToggle={() => onUpdateSettings({ sound: !settings.sound })}
        />
        <ToggleRow
          label="Background Music"
          description="Soft generated ambient melody"
          checked={settings.music}
          onToggle={() => onUpdateSettings({ music: !settings.music })}
        />
        <ToggleRow
          label="Vibration"
          description="Gentle haptic pulse on taps"
          checked={settings.haptics}
          onToggle={() => onUpdateSettings({ haptics: !settings.haptics })}
        />
      </div>

      <div className="pt-3 border-t border-[#EFEAE0] space-y-2.5">
        <a
          href={PRIVACY_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="game-btn w-full min-h-[46px] rounded-xl bg-[#F7F4EE] border border-[#E3DCCE] text-[#132347] font-bold text-sm flex items-center justify-center hover:bg-[#EFEAE0]"
        >
          Privacy Policy
        </a>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="game-btn w-full min-h-[46px] rounded-xl border border-[#FECACA] text-[#DC2626] font-bold text-sm hover:bg-[#FEF2F2]"
          >
            Reset Progress
          </button>
        ) : (
          <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-3">
            <div className="text-xs font-bold text-[#991B1B] mb-2">
              Reset all stars, coins, and unlocked levels?
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="game-btn flex-1 min-h-[44px] rounded-lg bg-white border border-[#E3DCCE] text-[#132347] text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetProgress();
                  setConfirmReset(false);
                  onClose();
                }}
                className="game-btn flex-1 min-h-[44px] rounded-lg bg-[#DC2626] text-white text-xs font-bold"
              >
                Yes, Reset
              </button>
            </div>
          </div>
        )}
      </div>
    </ModalShell>
  );
};

export const PauseModal: React.FC<{
  levelLabel: string;
  settings: UserSettings;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onResume: () => void;
  onRestart: () => void;
  onHome: () => void;
}> = ({ levelLabel, settings, onUpdateSettings, onResume, onRestart, onHome }) => (
  <ModalShell title="Game Paused" onClose={onResume}>
    <div className="text-center mb-4">
      <div className="text-xs font-bold text-[#64748B] tracking-wide">{levelLabel}</div>
      <h2 className="text-2xl font-black tracking-tight mt-0.5">Paused</h2>
    </div>

    <div className="mb-5">
      <ToggleRow
        label="Sound"
        description="Game sound effects"
        checked={settings.sound}
        onToggle={() => onUpdateSettings({ sound: !settings.sound })}
      />
      <ToggleRow
        label="Music"
        description="Soft ambient loop"
        checked={settings.music}
        onToggle={() => onUpdateSettings({ music: !settings.music })}
      />
      <ToggleRow
        label="Vibration"
        description="Haptic feedback"
        checked={settings.haptics}
        onToggle={() => onUpdateSettings({ haptics: !settings.haptics })}
      />
    </div>

    <div className="space-y-2.5">
      <button
        type="button"
        onClick={onResume}
        className="game-btn w-full min-h-[48px] rounded-2xl bg-[#2563EB] text-white font-extrabold text-base flex items-center justify-center gap-2 hover:bg-[#1D4ED8]"
      >
        <PlayIcon size={18} />
        <span>Resume</span>
      </button>
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onRestart}
          className="game-btn min-h-[48px] rounded-2xl bg-[#F7F4EE] border border-[#E3DCCE] text-[#132347] font-bold text-sm flex items-center justify-center gap-1.5 hover:bg-[#EFEAE0]"
        >
          <RestartIcon size={17} />
          <span>Restart</span>
        </button>
        <button
          type="button"
          onClick={onHome}
          className="game-btn min-h-[48px] rounded-2xl bg-[#F7F4EE] border border-[#E3DCCE] text-[#132347] font-bold text-sm flex items-center justify-center hover:bg-[#EFEAE0]"
        >
          Home
        </button>
      </div>
    </div>
  </ModalShell>
);

export const LevelClearModal: React.FC<{
  levelLabel: string;
  isDaily: boolean;
  stars: number;
  elapsedSec: number;
  movesCount: number;
  coinsEarned: number;
  doubledAlready: boolean;
  hasNextLevel: boolean;
  config: RuntimeConfig;
  busyAd: boolean;
  onDoubleCoinsAd: () => void;
  onNext: () => void;
  onHome: () => void;
}> = ({
  levelLabel,
  isDaily,
  stars,
  elapsedSec,
  movesCount,
  coinsEarned,
  doubledAlready,
  hasNextLevel,
  config,
  busyAd,
  onDoubleCoinsAd,
  onNext,
  onHome,
}) => {
  const mins = Math.floor(elapsedSec / 60);
  const secs = Math.floor(elapsedSec % 60);
  const timeText = mins > 0 ? `${mins}:${String(secs).padStart(2, '0')}` : `${secs}s`;

  return (
    <ModalShell title="Level Cleared">
      <div className="text-center">
        <div className="text-xs font-bold text-[#059669] tracking-wide">
          {isDaily ? 'Daily Challenge Complete' : levelLabel}
        </div>
        <h2 className="text-2xl font-black tracking-tight text-[#132347] mt-0.5">
          {stars === 3 ? 'Flawless Escape!' : 'Level Cleared!'}
        </h2>

        {/* Stars */}
        <div className="flex items-center justify-center gap-2.5 my-4" aria-label={`${stars} of 3 stars`}>
          {[1, 2, 3].map((idx) => (
            <div key={idx} className={idx === 2 ? '-translate-y-1.5' : ''}>
              <StarIcon filled={idx <= stars} size={idx === 2 ? 42 : 34} />
            </div>
          ))}
        </div>

        {/* Mastery metrics */}
        <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#F7F4EE] border border-[#E3DCCE] p-3 mb-5">
          <div>
            <div className="text-[11px] font-semibold text-[#64748B]">Time</div>
            <div className="text-base font-black tabular-nums text-[#132347]">{timeText}</div>
          </div>
          <div className="border-x border-[#E3DCCE]">
            <div className="text-[11px] font-semibold text-[#64748B]">Moves</div>
            <div className="text-base font-black tabular-nums text-[#132347]">{movesCount}</div>
          </div>
          <div>
            <div className="text-[11px] font-semibold text-[#64748B]">Coins</div>
            <div className="text-base font-black tabular-nums text-[#D97706] flex items-center justify-center gap-1">
              <CoinIcon size={15} />
              <span>+{coinsEarned}</span>
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          {config.adsEnabled && !doubledAlready && coinsEarned > 0 && (
            <button
              type="button"
              disabled={busyAd}
              onClick={onDoubleCoinsAd}
              className="game-btn w-full min-h-[48px] rounded-2xl bg-[#FFFBEB] border border-[#FCD34D] text-[#92400E] font-extrabold text-sm flex items-center justify-center gap-2 hover:bg-[#FEF3C7] disabled:opacity-60"
            >
              <WatchAdIcon size={18} />
              <span>Watch Ad · 2× Coins (+{coinsEarned})</span>
            </button>
          )}

          {doubledAlready && (
            <div className="text-xs font-bold text-[#059669] flex items-center justify-center gap-1 py-1">
              <CheckIcon size={15} />
              <span>2× Coin Bonus Collected</span>
            </div>
          )}

          {hasNextLevel && !isDaily ? (
            <button
              type="button"
              data-start="true"
              disabled={busyAd}
              onClick={onNext}
              className="game-btn w-full min-h-[52px] rounded-2xl bg-[#2563EB] text-white font-extrabold text-base hover:bg-[#1D4ED8] disabled:opacity-60"
            >
              Next Level
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onHome}
              className="game-btn w-full min-h-[52px] rounded-2xl bg-[#2563EB] text-white font-extrabold text-base hover:bg-[#1D4ED8]"
            >
              Back to Home
            </button>
          )}

          {hasNextLevel && !isDaily && (
            <button
              type="button"
              onClick={onHome}
              className="game-btn w-full min-h-[44px] rounded-xl text-[#475569] font-bold text-sm hover:bg-[#F7F4EE]"
            >
              Home
            </button>
          )}
        </div>
      </div>
    </ModalShell>
  );
};

export const OutOfLivesModal: React.FC<{
  clearedCount: number;
  totalCount: number;
  coins: number;
  config: RuntimeConfig;
  busyAd: boolean;
  onReviveAd: () => void;
  onReviveCoins: () => void;
  onRetry: () => void;
  onHome: () => void;
}> = ({
  clearedCount,
  totalCount,
  coins,
  config,
  busyAd,
  onReviveAd,
  onReviveCoins,
  onRetry,
  onHome,
}) => {
  const canAffordRevive = coins >= config.reviveCoinCost;

  return (
    <ModalShell title="Out of Lives">
      <div className="text-center">
        <div className="flex items-center justify-center gap-1.5 mb-2">
          <HeartSocketIcon state="empty" size={28} />
          <HeartSocketIcon state="empty" size={28} />
          <HeartSocketIcon state="empty" size={28} />
        </div>
        <h2 className="text-2xl font-black tracking-tight text-[#132347]">Out of Lives</h2>
        <p className="text-sm text-[#475569] mt-1 mb-4">
          You cleared <span className="font-bold text-[#132347] tabular-nums">{clearedCount}</span> of{' '}
          <span className="font-bold text-[#132347] tabular-nums">{totalCount}</span> arrows. Keep going or retry for free!
        </p>

        <div className="space-y-2.5">
          {config.adsEnabled && (
            <button
              type="button"
              disabled={busyAd}
              onClick={onReviveAd}
              className="game-btn w-full min-h-[50px] rounded-2xl bg-[#059669] text-white font-extrabold text-sm flex items-center justify-center gap-2 hover:bg-[#047857] disabled:opacity-60"
            >
              <WatchAdIcon size={19} />
              <span>Watch Ad · Continue (+{config.startingLives} Lives)</span>
            </button>
          )}

          <button
            type="button"
            disabled={!canAffordRevive || busyAd}
            onClick={onReviveCoins}
            className="game-btn w-full min-h-[48px] rounded-2xl bg-[#FFFBEB] border border-[#FCD34D] text-[#92400E] font-bold text-sm flex items-center justify-center gap-2 hover:bg-[#FEF3C7] disabled:opacity-45"
          >
            <CoinIcon size={17} />
            <span>Continue for {config.reviveCoinCost} Coins</span>
          </button>

          <button
            type="button"
            data-start="true"
            onClick={onRetry}
            className="game-btn w-full min-h-[50px] rounded-2xl bg-[#2563EB] text-white font-extrabold text-base flex items-center justify-center gap-2 hover:bg-[#1D4ED8]"
          >
            <RestartIcon size={18} />
            <span>Retry Level (Free)</span>
          </button>

          <button
            type="button"
            onClick={onHome}
            className="game-btn w-full min-h-[44px] rounded-xl text-[#475569] font-bold text-sm hover:bg-[#F7F4EE]"
          >
            Home
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export const ExitConfirmModal: React.FC<{
  onCancel: () => void;
  onConfirmExit: () => void;
}> = ({ onCancel, onConfirmExit }) => (
  <ModalShell title="Exit game?" onClose={onCancel}>
    <div className="text-center">
      <h2 className="text-xl font-black tracking-tight mb-1.5">Exit game?</h2>
      <p className="text-sm text-[#475569] mb-5">Your level progress and coins are saved automatically.</p>
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="game-btn min-h-[48px] rounded-2xl bg-[#F7F4EE] border border-[#E3DCCE] text-[#132347] font-bold text-sm hover:bg-[#EFEAE0]"
        >
          Stay
        </button>
        <button
          type="button"
          onClick={onConfirmExit}
          className="game-btn min-h-[48px] rounded-2xl bg-[#132347] text-white font-bold text-sm hover:bg-[#1B3466]"
        >
          Yes, Exit
        </button>
      </div>
    </div>
  </ModalShell>
);

export const DailyRewardModal: React.FC<{
  config: RuntimeConfig;
  busyAd: boolean;
  onClaim: () => void;
  onClaimDoubleAd: () => void;
  onClose: () => void;
}> = ({ config, busyAd, onClaim, onClaimDoubleAd, onClose }) => (
  <ModalShell title="Daily Reward" onClose={onClose}>
    <div className="text-center">
      <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] text-[#D97706] flex items-center justify-center">
        <GiftIcon size={28} />
      </div>
      <h2 className="text-xl font-black tracking-tight">Daily Coin Gift</h2>
      <p className="text-sm text-[#475569] mt-1 mb-5">
        Collect your daily puzzle bonus to unlock hints and undos anytime.
      </p>

      <div className="space-y-2.5">
        <button
          type="button"
          disabled={busyAd}
          onClick={onClaim}
          className="game-btn w-full min-h-[50px] rounded-2xl bg-[#2563EB] text-white font-extrabold text-base flex items-center justify-center gap-2 hover:bg-[#1D4ED8]"
        >
          <CoinIcon size={18} />
          <span>Claim +{COIN_SETTINGS.dailyRewardCoins} Coins</span>
        </button>

        {config.adsEnabled && (
          <button
            type="button"
            disabled={busyAd}
            onClick={onClaimDoubleAd}
            className="game-btn w-full min-h-[48px] rounded-2xl bg-[#FFFBEB] border border-[#FCD34D] text-[#92400E] font-bold text-sm flex items-center justify-center gap-2 hover:bg-[#FEF3C7] disabled:opacity-60"
          >
            <WatchAdIcon size={18} />
            <span>Watch Ad · Claim +{COIN_SETTINGS.dailyRewardCoins * 2} Coins</span>
          </button>
        )}
      </div>
    </div>
  </ModalShell>
);
