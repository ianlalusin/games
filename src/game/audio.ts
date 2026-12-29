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
  const volume = opts.volume ?? 0.12;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(opts.freq, now);
  if (opts.endFreq !== undefined && opts.endFreq > 0) {
    osc.frequency.exponentialRampToValueAtTime(opts.endFreq, end);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.015, opts.duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, end);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(end + 0.01);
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

export const soundFx = {
  playCoin(): void {
    playSequence([
      { freq: 987.77, delay: 0, duration: 0.08, type: 'sine', volume: 0.1 },
      { freq: 1318.51, delay: 0.065, duration: 0.16, type: 'sine', volume: 0.12 },
    ]);
  },

  playPop(): void {
    playSequence([
      {
        freq: 320,
        endFreq: 620,
        delay: 0,
        duration: 0.075,
        type: 'sine',
        volume: 0.1,
      },
    ]);
  },

  playFanfare(): void {
    playSequence([
      { freq: 523.25, delay: 0, duration: 0.12, type: 'triangle', volume: 0.11 },
      { freq: 659.25, delay: 0.08, duration: 0.12, type: 'triangle', volume: 0.11 },
      { freq: 783.99, delay: 0.16, duration: 0.12, type: 'triangle', volume: 0.12 },
      { freq: 1046.5, delay: 0.24, duration: 0.28, type: 'triangle', volume: 0.14 },
    ]);
  },

  playRibbon(): void {
    playSequence([
      { freq: 659.25, delay: 0, duration: 0.14, type: 'sine', volume: 0.1 },
      { freq: 830.61, delay: 0.07, duration: 0.14, type: 'sine', volume: 0.1 },
      { freq: 987.77, delay: 0.14, duration: 0.16, type: 'sine', volume: 0.11 },
      { freq: 1318.51, delay: 0.21, duration: 0.26, type: 'sine', volume: 0.12 },
    ]);
  },

  playBark(): void {
    playSequence([
      {
        freq: 340,
        endFreq: 190,
        delay: 0,
        duration: 0.08,
        type: 'triangle',
        volume: 0.12,
      },
      {
        freq: 410,
        endFreq: 220,
        delay: 0.1,
        duration: 0.095,
        type: 'triangle',
        volume: 0.13,
      },
    ]);
  },

  setMuted(muted: boolean): void {
    mutedState = muted;
  },

  isMuted(): boolean {
    return mutedState;
  },
};
