import { DEFAULT_RUNTIME_CONFIG, sanitizeRuntimeConfig } from '../config';
import type { GameBridgeContract, RuntimeConfig } from './types';

export interface InterstitialPolicyInput {
  adsEnabled: boolean;
  levelCompleted: number;
  firstInterstitialLevel: number;
  interstitialEvery: number;
  interstitialMinGapSec: number;
  completedSinceLastInterstitial: number;
  lastInterstitialAtMs: number;
  nowMs: number;
  justWatchedRewarded: boolean;
}

/**
 * Pure, testable interstitial gating rule matching the GameBridge contract:
 * - Never if adsEnabled is false
 * - Never right after a rewarded ad
 * - Only if level >= firstInterstitialLevel
 * - Only every interstitialEvery finished levels
 * - At least interstitialMinGapSec seconds after the last interstitial
 */
export function shouldShowInterstitial(input: InterstitialPolicyInput): boolean {
  if (!input.adsEnabled) return false;
  if (input.justWatchedRewarded) return false;
  if (input.levelCompleted < input.firstInterstitialLevel) return false;
  if (input.completedSinceLastInterstitial < input.interstitialEvery) return false;
  if (input.lastInterstitialAtMs > 0) {
    const elapsedSec = (input.nowMs - input.lastInterstitialAtMs) / 1000;
    if (elapsedSec < input.interstitialMinGapSec) return false;
  }
  return true;
}

export function setAdHeightCssVar(heightPx: number): void {
  if (typeof document === 'undefined') return;
  const safe = Math.max(0, Math.round(heightPx));
  document.documentElement.style.setProperty('--ad-h', `${safe}px`);
}

function createMockOverlayStyles(): string {
  return [
    'position: fixed',
    'inset: 0',
    'z-index: 9999',
    'display: flex',
    'align-items: center',
    'justify-content: center',
    'background: rgba(15, 23, 42, 0.92)',
    'color: #F8FAFC',
    'font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    'padding: 24px',
  ].join(';');
}

/**
 * Browser-preview mock implementation of window.GameBridge.
 * Used ONLY when the Android WebView wrapper has not injected window.GameBridge.
 */
export function createMockBridge(): GameBridgeContract {
  let bannerEl: HTMLDivElement | null = null;

  const ensureBannerEl = () => {
    if (bannerEl && document.body.contains(bannerEl)) return bannerEl;
    const el = document.createElement('div');
    el.id = 'mock-banner-ad';
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', 'Test Banner Ad');
    el.style.cssText = [
      'position: fixed',
      'left: 0',
      'right: 0',
      'bottom: 0',
      'height: 60px',
      'z-index: 9000',
      'background: #CBD5E1',
      'color: #1E293B',
      'border-top: 1px solid #94A3B8',
      'display: flex',
      'align-items: center',
      'justify-content: center',
      'font-size: 13px',
      'font-weight: 700',
      'letter-spacing: 0.02em',
      'font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
      'padding-bottom: env(safe-area-inset-bottom)',
      'user-select: none',
    ].join(';');
    el.textContent = 'Test Banner Ad';
    document.body.appendChild(el);
    bannerEl = el;
    return el;
  };

  const bridge: GameBridgeContract = {
    isNative: false,
    config: { ...DEFAULT_RUNTIME_CONFIG },

    showBanner() {
      if (!bridge.config.adsEnabled) {
        this.hideBanner();
        return;
      }
      const el = ensureBannerEl();
      el.style.display = 'flex';
      setAdHeightCssVar(60);
      window.dispatchEvent(new CustomEvent('gamebridge:banner', { detail: { height: 60 } }));
    },

    hideBanner() {
      if (bannerEl) {
        bannerEl.style.display = 'none';
      }
      setAdHeightCssVar(0);
      window.dispatchEvent(new CustomEvent('gamebridge:banner', { detail: { height: 0 } }));
    },

    showInterstitial(): Promise<void> {
      return new Promise((resolve) => {
        if (!bridge.config.adsEnabled) {
          resolve();
          return;
        }
        const overlay = document.createElement('div');
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'Test Interstitial Ad');
        overlay.style.cssText = createMockOverlayStyles();

        const card = document.createElement('div');
        card.style.cssText =
          'width:100%;max-width:340px;background:#1E293B;border:1px solid #334155;border-radius:20px;padding:28px 24px;text-align:center;';

        const title = document.createElement('div');
        title.textContent = 'Test Interstitial Ad';
        title.style.cssText = 'font-size:20px;font-weight:800;margin-bottom:8px;';

        const sub = document.createElement('div');
        sub.textContent = 'Preview placeholder for native AdMob interstitial.';
        sub.style.cssText = 'font-size:13px;color:#94A3B8;margin-bottom:24px;';

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.disabled = true;
        closeBtn.textContent = 'Close in 2s';
        closeBtn.style.cssText =
          'min-height:48px;width:100%;border-radius:12px;border:none;font-size:15px;font-weight:700;background:#334155;color:#CBD5E1;cursor:not-allowed;';

        card.append(title, sub, closeBtn);
        overlay.appendChild(card);
        document.body.appendChild(overlay);

        let remaining = 2;
        const timer = window.setInterval(() => {
          remaining -= 1;
          if (remaining <= 0) {
            window.clearInterval(timer);
            closeBtn.disabled = false;
            closeBtn.textContent = 'Close Ad';
            closeBtn.style.background = '#2563EB';
            closeBtn.style.color = '#FFFFFF';
            closeBtn.style.cursor = 'pointer';
          } else {
            closeBtn.textContent = `Close in ${remaining}s`;
          }
        }, 1000);

        closeBtn.addEventListener('click', () => {
          if (closeBtn.disabled) return;
          window.clearInterval(timer);
          overlay.remove();
          resolve();
        });
      });
    },

    showRewarded(): Promise<boolean> {
      return new Promise((resolve) => {
        if (!bridge.config.adsEnabled) {
          resolve(false);
          return;
        }
        const overlay = document.createElement('div');
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'Test Rewarded Ad');
        overlay.style.cssText = createMockOverlayStyles();

        const card = document.createElement('div');
        card.style.cssText =
          'width:100%;max-width:340px;background:#1E293B;border:1px solid #334155;border-radius:20px;padding:28px 24px;text-align:center;';

        const title = document.createElement('div');
        title.textContent = 'Test Rewarded Ad';
        title.style.cssText = 'font-size:20px;font-weight:800;margin-bottom:8px;';

        const countdown = document.createElement('div');
        countdown.textContent = 'Reward unlocks in 3s...';
        countdown.style.cssText = 'font-size:14px;color:#93C5FD;font-weight:600;margin-bottom:24px;';

        const actions = document.createElement('div');
        actions.style.cssText = 'display:flex;flex-direction:column;gap:10px;';

        const claimBtn = document.createElement('button');
        claimBtn.type = 'button';
        claimBtn.disabled = true;
        claimBtn.textContent = 'Watching (3s)';
        claimBtn.style.cssText =
          'min-height:48px;width:100%;border-radius:12px;border:none;font-size:15px;font-weight:700;background:#334155;color:#94A3B8;cursor:not-allowed;';

        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.textContent = 'Close Early (No Reward)';
        cancelBtn.style.cssText =
          'min-height:44px;width:100%;border-radius:12px;border:1px solid #475569;font-size:13px;font-weight:600;background:transparent;color:#CBD5E1;cursor:pointer;';

        actions.append(claimBtn, cancelBtn);
        card.append(title, countdown, actions);
        overlay.appendChild(card);
        document.body.appendChild(overlay);

        let remaining = 3;
        let earned = false;

        const finish = (rewarded: boolean) => {
          window.clearInterval(timer);
          overlay.remove();
          resolve(rewarded);
        };

        const timer = window.setInterval(() => {
          remaining -= 1;
          if (remaining <= 0) {
            window.clearInterval(timer);
            earned = true;
            countdown.textContent = 'Reward earned!';
            countdown.style.color = '#34D399';
            claimBtn.disabled = false;
            claimBtn.textContent = 'Collect Reward';
            claimBtn.style.background = '#059669';
            claimBtn.style.color = '#FFFFFF';
            claimBtn.style.cursor = 'pointer';
            cancelBtn.style.display = 'none';
          } else {
            countdown.textContent = `Reward unlocks in ${remaining}s...`;
            claimBtn.textContent = `Watching (${remaining}s)`;
          }
        }, 1000);

        claimBtn.addEventListener('click', () => {
          if (!earned) return;
          finish(true);
        });

        cancelBtn.addEventListener('click', () => {
          finish(false);
        });
      });
    },

    exitApp() {
      // No-op in browser preview per GameBridge contract
    },
  };

  return bridge;
}

class AdSessionManager {
  private bannerShownOnce = false;
  private completedSinceLastInterstitial = 0;
  private lastInterstitialAtMs = 0;
  private justWatchedRewarded = false;

  init(): RuntimeConfig {
    if (typeof window !== 'undefined' && !window.GameBridge) {
      window.GameBridge = createMockBridge();
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('gamebridge:banner', (event: Event) => {
        const custom = event as CustomEvent<{ height?: number }>;
        const h = custom.detail?.height;
        if (typeof h === 'number' && Number.isFinite(h)) {
          setAdHeightCssVar(h);
        }
      });
    }
    return this.getConfig();
  }

  getBridge(): GameBridgeContract {
    if (typeof window !== 'undefined' && !window.GameBridge) {
      window.GameBridge = createMockBridge();
    }
    return window.GameBridge!;
  }

  getConfig(): RuntimeConfig {
    const bridge = this.getBridge();
    return sanitizeRuntimeConfig(bridge.config);
  }

  showBannerOnceOnHome(): void {
    const cfg = this.getConfig();
    if (!cfg.adsEnabled) {
      setAdHeightCssVar(0);
      return;
    }
    if (this.bannerShownOnce) return;
    this.bannerShownOnce = true;
    try {
      this.getBridge().showBanner();
    } catch {
      setAdHeightCssVar(0);
    }
  }

  recordLevelCleared(): void {
    this.completedSinceLastInterstitial += 1;
  }

  async maybeShowInterstitialBeforeNext(levelCompleted: number): Promise<void> {
    const cfg = this.getConfig();
    const nowMs = Date.now();
    const eligible = shouldShowInterstitial({
      adsEnabled: cfg.adsEnabled,
      levelCompleted,
      firstInterstitialLevel: cfg.firstInterstitialLevel,
      interstitialEvery: cfg.interstitialEvery,
      interstitialMinGapSec: cfg.interstitialMinGapSec,
      completedSinceLastInterstitial: this.completedSinceLastInterstitial,
      lastInterstitialAtMs: this.lastInterstitialAtMs,
      nowMs,
      justWatchedRewarded: this.justWatchedRewarded,
    });

    // Reset rewarded suppression after one level transition
    this.justWatchedRewarded = false;

    if (!eligible) return;

    try {
      await this.getBridge().showInterstitial();
      this.completedSinceLastInterstitial = 0;
      this.lastInterstitialAtMs = Date.now();
    } catch {
      // Never block progression if an ad fails
    }
  }

  async requestRewarded(): Promise<boolean> {
    const cfg = this.getConfig();
    if (!cfg.adsEnabled) return false;
    try {
      const earned = await this.getBridge().showRewarded();
      if (earned) {
        this.justWatchedRewarded = true;
      }
      return earned === true;
    } catch {
      return false;
    }
  }

  exitApp(): void {
    try {
      this.getBridge().exitApp();
    } catch {
      // Ignore in browser
    }
  }
}

export const gameBridgeManager = new AdSessionManager();
