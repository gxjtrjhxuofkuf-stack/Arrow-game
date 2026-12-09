class SoundAndHapticsEngine {
  private ctx: AudioContext | null = null;
  private soundEnabled = true;
  private musicEnabled = false;
  private hapticsEnabled = true;
  private paused = false;
  private musicTimer: number | null = null;
  private musicStep = 0;

  // A gentle, original ambient-piano-style loop in C major.
  private readonly chords = [
    [261.63, 329.63, 392.00], // C
    [220.00, 261.63, 329.63], // Am
    [174.61, 220.00, 261.63], // F
    [196.00, 246.94, 293.66], // G
  ];

  configure(opts: { sound: boolean; music: boolean; haptics: boolean }): void {
    this.soundEnabled = opts.sound;
    this.hapticsEnabled = opts.haptics;
    this.musicEnabled = opts.music;

    // If the player turns music on after the first interaction, resume audio.
    if (this.musicEnabled && !this.paused) {
      this.unlock();
    }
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

    if (this.ctx?.state === 'suspended') {
      void this.ctx.resume().then(() => this.syncMusicLoop()).catch(() => {});
    }
    this.syncMusicLoop();
  }

  setPaused(isPaused: boolean): void {
    this.paused = isPaused;

    if (this.ctx) {
      if (isPaused && this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      } else if (!isPaused && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
    }
    this.syncMusicLoop();
  }

  private syncMusicLoop(): void {
    if (typeof window === 'undefined') return;

    const shouldPlay =
      this.musicEnabled &&
      !this.paused &&
      this.ctx !== null &&
      this.ctx.state === 'running';

    if (shouldPlay && this.musicTimer === null) {
      // Start immediately, then continue the gentle loop.
      this.playMusicPhrase();
      this.musicTimer = window.setInterval(() => this.playMusicPhrase(), 2400);
    } else if (!shouldPlay && this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playMusicPhrase(): void {
    if (!this.ctx || !this.musicEnabled || this.paused || this.ctx.state !== 'running') return;

    const ctx = this.ctx;
    const now = ctx.currentTime + 0.03;
    const chord = this.chords[Math.floor(this.musicStep / 2) % this.chords.length];
    const highNotes = [chord[0] * 2, chord[1] * 2, chord[2] * 2, chord[1] * 2];
    const note = highNotes[this.musicStep % highNotes.length];
    this.musicStep += 1;

    // Quiet sustained chord pad.
    chord.forEach((frequency, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(frequency, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.012, now + 0.35);
      gain.gain.setValueAtTime(0.010, now + 1.45);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.15);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + index * 0.025);
      osc.stop(now + 2.2);
    });

    // Soft piano-like pluck on top of the chord.
    const pluck = ctx.createOscillator();
    const pluckGain = ctx.createGain();
    pluck.type = 'triangle';
    pluck.frequency.setValueAtTime(note, now + 0.12);
    pluckGain.gain.setValueAtTime(0.0001, now + 0.12);
    pluckGain.gain.linearRampToValueAtTime(0.035, now + 0.16);
    pluckGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);
    pluck.connect(pluckGain);
    pluckGain.connect(ctx.destination);
    pluck.start(now + 0.12);
    pluck.stop(now + 1.4);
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
        // Ignore unsupported environments.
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
    this.playTone(587.33, 587.33, 0.09, 'sine', 0.09);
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
    [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => {
      this.playTone(n, n, 0.22, 'triangle', 0.11, i * 0.085);
    });
    this.vibrate([18, 40, 28]);
  }

  playLose(): void {
    this.unlock();
    [349.23, 311.13, 261.63].forEach((n, i) => {
      this.playTone(n, n * 0.96, 0.2, 'sine', 0.1, i * 0.12);
    });
    this.vibrate([30, 45, 30]);
  }
}

export const soundEngine = new SoundAndHapticsEngine();
      
