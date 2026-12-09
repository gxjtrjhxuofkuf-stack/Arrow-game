class SoundAndHapticsEngine {
  private ctx: AudioContext | null = null;
  private soundEnabled = true;
  private musicEnabled = false;
  private hapticsEnabled = true;
  private paused = false;
  private musicTimer: number | null = null;
  private musicStep = 0;

  // Soft warm C-major pentatonic frequencies for optional ambient background loop
  private readonly musicNotes = [261.63, 293.66, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66];

  configure(opts: { sound: boolean; music: boolean; haptics: boolean }): void {
    this.soundEnabled = opts.sound;
    this.musicEnabled = opts.music;
    this.hapticsEnabled = opts.haptics;
    this.syncMusicLoop();
  }

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        try {
          this.ctx = new AudioCtx();
        } catch {
          this.ctx = null;
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.syncMusicLoop();
  }

  setPaused(isPaused: boolean): void {
    this.paused = isPaused;
    if (this.ctx) {
      if (isPaused && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      } else if (!isPaused && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }
    this.syncMusicLoop();
  }

  private syncMusicLoop(): void {
    if (typeof window === 'undefined') return;
    const shouldPlay = this.musicEnabled && !this.paused && this.ctx !== null;
    if (shouldPlay && this.musicTimer === null) {
      this.musicTimer = window.setInterval(() => {
        this.playMusicNote();
      }, 950);
    } else if (!shouldPlay && this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playMusicNote(): void {
    if (!this.ctx || !this.musicEnabled || this.paused || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const freq = this.musicNotes[this.musicStep % this.musicNotes.length];
    this.musicStep += 1;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.025, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.88);
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    delaySec = 0,
  ): void {
    if (!this.soundEnabled || this.paused || !this.ctx || this.ctx.state !== 'running') return;
    const start = this.ctx.currentTime + delaySec;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, start);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), start + durationSec);
    }

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(start);
    osc.stop(start + durationSec + 0.02);
  }

  vibrate(pattern: number | number[]): void {
    if (!this.hapticsEnabled || typeof navigator === 'undefined') return;
    if (typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore unsupported environments
      }
    }
  }

  playTap(): void {
    this.unlock();
    this.playTone(540, 480, 0.045, 'triangle', 0.06);
    this.vibrate(10);
  }

  playEscape(combo = 0): void {
    this.unlock();
    const pitchBoost = Math.min(combo, 8) * 32;
    this.playTone(420 + pitchBoost, 760 + pitchBoost, 0.13, 'sine', 0.12);
    this.playTone(620 + pitchBoost, 960 + pitchBoost, 0.1, 'triangle', 0.06, 0.03);
    this.vibrate(14);
  }

  playBlocked(): void {
    this.unlock();
    this.playTone(175, 110, 0.14, 'sawtooth', 0.085);
    this.playTone(135, 92, 0.15, 'triangle', 0.08, 0.05);
    this.vibrate([22, 30, 22]);
  }

  playHint(): void {
    this.unlock();
    this.playTone(587.33, 587.33, 0.09, 'sine', 0.09, 0);
    this.playTone(880, 880, 0.15, 'sine', 0.09, 0.08);
    this.vibrate(12);
  }

  playUndo(): void {
    this.unlock();
    this.playTone(500, 340, 0.1, 'triangle', 0.08);
    this.vibrate(10);
  }

  playWin(): void {
    this.unlock();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, n, 0.22, 'triangle', 0.11, i * 0.085);
    });
    this.vibrate([18, 40, 28]);
  }

  playLose(): void {
    this.unlock();
    const notes = [349.23, 311.13, 261.63];
    notes.forEach((n, i) => {
      this.playTone(n, n * 0.96, 0.2, 'sine', 0.1, i * 0.12);
    });
    this.vibrate([30, 45, 30]);
  }
}

export const soundEngine = new SoundAndHapticsEngine();
