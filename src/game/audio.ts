type AudioContextConstructor = typeof AudioContext;

interface ToneOptions {
  freq: number;
  endFreq?: number;
  delay?: number;
  duration: number;
  type?: OscillatorType;
  volume?: number;
}

function getAudioContextConstructor(): AudioContextConstructor | null {
  const g = globalThis as unknown as {
    AudioContext?: AudioContextConstructor;
    webkitAudioContext?: AudioContextConstructor;
  };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

let cachedCtx: AudioContext | null = null;
let cachedCtor: AudioContextConstructor | null = null;
let mutedState = false;
let bgmTimer: number | null = null;
let bgmStep = 0;

// Gentle sunlit cozy kennel melody (music-box frequencies in Hz)
const BGM_NOTES: ReadonlyArray<{ lead: number; bass?: number; dur: number }> = [
  { lead: 523.25, bass: 130.81, dur: 0.42 }, // C5 / C3
  { lead: 659.25, dur: 0.42 },               // E5
  { lead: 783.99, dur: 0.42 },               // G5
  { lead: 659.25, dur: 0.42 },               // E5
  { lead: 698.46, bass: 174.61, dur: 0.42 }, // F5 / F3
  { lead: 880.0, dur: 0.42 },                // A5
  { lead: 783.99, dur: 0.42 },               // G5
  { lead: 659.25, dur: 0.42 },               // E5
  { lead: 587.33, bass: 146.83, dur: 0.42 }, // D5 / D3
  { lead: 659.25, dur: 0.42 },               // E5
  { lead: 783.99, dur: 0.42 },               // G5
  { lead: 587.33, dur: 0.42 },               // D5
  { lead: 523.25, bass: 196.0, dur: 0.42 },  // C5 / G3
  { lead: 587.33, dur: 0.42 },               // D5
  { lead: 659.25, dur: 0.42 },               // E5
  { lead: 523.25, dur: 0.55 },               // C5
];

function getAudioContext(): AudioContext | null {
  if (mutedState) {
    return null;
  }

  const Ctor = getAudioContextConstructor();
  if (!Ctor) {
    cachedCtx = null;
    cachedCtor = null;
    return null;
  }

  try {
    if (cachedCtx && (cachedCtx.state as string) === 'closed') {
      cachedCtx = null;
    }
    if (!cachedCtx || cachedCtor !== Ctor) {
      cachedCtx = new Ctor();
      cachedCtor = Ctor;
    }
    if (cachedCtx.state === 'suspended' && typeof cachedCtx.resume === 'function') {
      void cachedCtx.resume().catch(() => {});
    }
    return cachedCtx;
  } catch {
    return null;
  }
}

function scheduleTone(ctx: AudioContext, opts: ToneOptions): void {
  const now = ctx.currentTime + (opts.delay ?? 0);
  const end = now + opts.duration;
  const volume = opts.volume ?? 0.2;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(opts.freq, now);
  if (opts.endFreq !== undefined && opts.endFreq > 0) {
    osc.frequency.exponentialRampToValueAtTime(opts.endFreq, end);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.018, opts.duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, end);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(end + 0.015);
}

function playSequence(tones: ToneOptions[]): void {
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }
  try {
    for (const tone of tones) {
      scheduleTone(ctx, tone);
    }
  } catch {
    // Never let audio playback errors disrupt gameplay.
  }
}

function playBgmStep(): void {
  if (mutedState) return;
  if (typeof document !== 'undefined' && document.hidden) return;
  const ctx = getAudioContext();
  if (!ctx || ctx.state === 'suspended') return;

  const step = BGM_NOTES[bgmStep % BGM_NOTES.length];
  bgmStep += 1;

  try {
    scheduleTone(ctx, {
      freq: step.lead,
      duration: step.dur,
      type: 'sine',
      volume: 0.045,
    });
    if (step.bass) {
      scheduleTone(ctx, {
        freq: step.bass,
        duration: step.dur * 2.4,
        type: 'triangle',
        volume: 0.04,
      });
    }
  } catch {
    // Ignore synth errors in restricted browsers.
  }
}

export const soundFx = {
  unlock(): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      void ctx.resume().catch(() => {});
    }
    this.startBgm();
  },

  startBgm(): void {
    if (mutedState || bgmTimer !== null) return;
    if (typeof globalThis.setInterval !== 'function') return;
    // Only auto-start in browser environments where AudioContext exists.
    if (!getAudioContextConstructor()) return;
    bgmTimer = globalThis.setInterval(playBgmStep, 480) as unknown as number;
  },

  stopBgm(): void {
    if (bgmTimer !== null && typeof globalThis.clearInterval === 'function') {
      globalThis.clearInterval(bgmTimer);
    }
    bgmTimer = null;
  },

  playCoin(): void {
    playSequence([
      { freq: 987.77, delay: 0, duration: 0.1, type: 'triangle', volume: 0.18 },
      { freq: 1318.51, delay: 0.07, duration: 0.2, type: 'sine', volume: 0.2 },
    ]);
  },

  playPop(): void {
    playSequence([
      {
        freq: 340,
        endFreq: 680,
        delay: 0,
        duration: 0.09,
        type: 'sine',
        volume: 0.18,
      },
    ]);
  },

  playPet(): void {
    playSequence([
      { freq: 440, endFreq: 554.37, delay: 0, duration: 0.16, type: 'sine', volume: 0.18 },
      { freq: 554.37, endFreq: 659.25, delay: 0.1, duration: 0.2, type: 'sine', volume: 0.18 },
      { freq: 880, delay: 0.19, duration: 0.24, type: 'sine', volume: 0.14 },
    ]);
  },

  playMunch(): void {
    playSequence([
      { freq: 260, endFreq: 160, delay: 0, duration: 0.065, type: 'triangle', volume: 0.2 },
      { freq: 310, endFreq: 180, delay: 0.09, duration: 0.075, type: 'triangle', volume: 0.2 },
      { freq: 523.25, delay: 0.19, duration: 0.12, type: 'sine', volume: 0.15 },
    ]);
  },

  playShutter(): void {
    playSequence([
      { freq: 1400, endFreq: 420, delay: 0, duration: 0.045, type: 'square', volume: 0.1 },
      { freq: 920, endFreq: 280, delay: 0.055, duration: 0.06, type: 'triangle', volume: 0.12 },
    ]);
  },

  playSad(): void {
    playSequence([
      { freq: 360, endFreq: 290, delay: 0, duration: 0.18, type: 'triangle', volume: 0.18 },
      { freq: 290, endFreq: 200, delay: 0.16, duration: 0.28, type: 'sine', volume: 0.18 },
    ]);
  },

  playFanfare(): void {
    playSequence([
      { freq: 523.25, delay: 0, duration: 0.14, type: 'triangle', volume: 0.18 },
      { freq: 659.25, delay: 0.08, duration: 0.14, type: 'triangle', volume: 0.18 },
      { freq: 783.99, delay: 0.16, duration: 0.14, type: 'triangle', volume: 0.2 },
      { freq: 1046.5, delay: 0.24, duration: 0.32, type: 'triangle', volume: 0.22 },
    ]);
  },

  playLevelUp(): void {
    playSequence([
      { freq: 523.25, delay: 0, duration: 0.12, type: 'triangle', volume: 0.2 },
      { freq: 659.25, delay: 0.08, duration: 0.12, type: 'triangle', volume: 0.2 },
      { freq: 783.99, delay: 0.16, duration: 0.12, type: 'triangle', volume: 0.2 },
      { freq: 1046.5, delay: 0.24, duration: 0.16, type: 'triangle', volume: 0.22 },
      { freq: 1174.66, delay: 0.34, duration: 0.36, type: 'sine', volume: 0.22 },
    ]);
  },

  playRibbon(): void {
    playSequence([
      { freq: 659.25, delay: 0, duration: 0.14, type: 'sine', volume: 0.18 },
      { freq: 830.61, delay: 0.07, duration: 0.14, type: 'sine', volume: 0.18 },
      { freq: 987.77, delay: 0.14, duration: 0.16, type: 'sine', volume: 0.19 },
      { freq: 1318.51, delay: 0.21, duration: 0.28, type: 'sine', volume: 0.2 },
    ]);
  },

  playBark(): void {
    playSequence([
      {
        freq: 360,
        endFreq: 195,
        delay: 0,
        duration: 0.095,
        type: 'triangle',
        volume: 0.22,
      },
      {
        freq: 430,
        endFreq: 220,
        delay: 0.12,
        duration: 0.11,
        type: 'triangle',
        volume: 0.24,
      },
    ]);
  },

  setMuted(muted: boolean): void {
    mutedState = muted;
    if (muted) {
      this.stopBgm();
    } else if (cachedCtx) {
      this.startBgm();
    }
  },

  isMuted(): boolean {
    return mutedState;
  },
};
