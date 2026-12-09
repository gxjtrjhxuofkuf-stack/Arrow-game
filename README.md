# Arrow Escape

An original, 100% offline arrow-path logic puzzle game designed for Android WebView packaging with Google AdMob (`window.GameBridge`) and browser preview.

## Features
- **100 Solver-Verified Levels**: 5 handcrafted Tutorial levels plus 95 deterministic reverse-constructed levels across Easy, Normal, Hard, and Expert tiers. Every level is mathematically proven solvable before play.
- **Daily Challenge**: Deterministic date-seeded puzzle (`YYYY-MM-DD`) validated by the solver, with streak tracking and bonus coins.
- **Tactile Gameplay**: Generous touch targets across each arrow's full path, uncoiling escape animation, blocked collision feedback, 3 lives per level, Undo, Hint (uses the exact same safe-move check as gameplay), Restart, Pause, and 1–3 star ratings.
- **100% Offline Audio & Haptics**: Synthesized Web Audio API sound effects, optional ambient music loop (OFF by default), and `navigator.vibrate` haptic feedback.
- **Local Progress Persistence**: Saved safely under `localStorage` key `arrow_escape_save_v1`.
- **Visual Admin Dashboard**: Standalone offline config editor at `public/admin.html` to edit, validate, preview, and download `config.json` for your GitHub Pages website.

## Where `window.GameBridge` Is Used
All ad and native Android hooks live in `src/game/bridge.ts` and are wired in `src/App.tsx`:
- **Startup Fallback**: If `window.GameBridge` is not injected by the Android wrapper, `createMockBridge()` provides browser preview overlays (`Test Banner Ad`, `Test Interstitial Ad`, `Test Rewarded Ad`).
- **Banner (`showBanner` + `gamebridge:banner`)**: Called once when the Home screen first appears and updates CSS variable `--ad-h` so every screen reserves `padding-bottom: calc(var(--ad-h) + env(safe-area-inset-bottom))`.
- **Interstitial (`showInterstitial`)**: Triggered only when tapping **Next Level** on the Level Clear screen, strictly respecting `adsEnabled`, `firstInterstitialLevel`, `interstitialEvery`, `interstitialMinGapSec`, and skipping right after a rewarded ad.
- **Rewarded (`showRewarded`)**: Triggered only by explicit watch-ad buttons (2× Coins on clear, Continue on Out of Lives, Free Hint/Undo when low on coins, 2× Daily Gift). Rewards are granted only when the promise resolves `true`. Hidden automatically when `config.adsEnabled` is `false`.
- **Android Back Button (`gamebridge:back`)**: Closes open modals, pauses gameplay, navigates back to Home, or opens the **Exit game?** confirmation calling `window.GameBridge.exitApp()`.
- **Lifecycle (`gamebridge:pause`, `gamebridge:resume`, `visibilitychange`)**: Pauses and resumes timers, canvas animations, and audio cleanly.

## How to Change Settings
- Edit `src/config.ts` to customize `GAME_NAME`, `PRIVACY_URL`, palette `COLORS`, `DIFFICULTY_TABLE`, `COIN_SETTINGS`, and `DEFAULT_RUNTIME_CONFIG`.
- Open `/admin.html` in a browser (or deploy `public/admin.html` to your GitHub Pages repository) to visually configure ad frequency, game settings, and enabled/disabled levels, then download and commit `config.json`.
