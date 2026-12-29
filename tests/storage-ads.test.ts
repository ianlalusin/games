import { describe, expect, it, vi } from 'vitest';
import { KENNEL_TIERS } from '../src/game/data';
import {
  clearState,
  createInitialState,
  loadState,
  SAVE_VERSION,
  saveState,
  STORAGE_KEY,
  type StorageLike,
} from '../src/game/storage';
import { BONUS_COOLDOWN_MS, createAdAdapter } from '../src/game/ads';
import { soundFx } from '../src/game/audio';

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
    removeItem(key: string) {
      store.delete(key);
    },
  };
}

describe('storage', () => {
  it('createInitialState builds a valid v1 save with starter pair and 150 coins', () => {
    const now = 1_700_000_000_000;
    const state = createInitialState(now);

    expect(state.version).toBe(SAVE_VERSION);
    expect(state.version).toBe(1);
    expect(state.coins).toBe(150);
    expect(state.kennelLevel).toBe(0);
    expect(state.kennelCapacity).toBe(KENNEL_TIERS[0]);
    expect(state.kennelCapacity).toBe(4);
    expect(state.dogs).toHaveLength(2);
    expect(state.dogs.map((d) => d.sex).sort()).toEqual(['female', 'male']);
    expect(state.activeBreedings).toEqual([]);
    expect(state.activeDispatches).toEqual([]);
    expect(state.bonusCooldowns).toEqual({});
    expect(state.stats).toEqual({
      puppiesBred: 0,
      puppiesSold: 0,
      jobsCompleted: 0,
      contestsWon: 0,
      totalEarned: 0,
    });
    expect(state.onboardingDone).toBe(false);
    expect(state.muted).toBe(false);
  });

  it('saveState, loadState, and clearState round-trip via STORAGE_KEY', () => {
    const storage = createMemoryStorage();
    const state = createInitialState(5000);
    state.coins = 420;
    state.onboardingDone = true;
    state.muted = true;
    state.stats.jobsCompleted = 3;

    saveState(state, storage);
    expect(storage.getItem(STORAGE_KEY)).not.toBeNull();

    const loaded = loadState(storage, 9999);
    expect(loaded).toEqual(state);

    clearState(storage);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();

    const reset = loadState(storage, 9999);
    expect(reset.coins).toBe(150);
    expect(reset.onboardingDone).toBe(false);
  });

  it('loadState falls back cleanly when storage is missing, corrupted, wrong version, or missing arrays', () => {
    const now = 12_345;

    // Empty storage
    expect(loadState(createMemoryStorage(), now)).toEqual(createInitialState(now));

    // Omitted storage in Node (no globalThis.localStorage)
    expect(loadState(undefined, now)).toEqual(createInitialState(now));

    // Invalid JSON
    expect(
      loadState(createMemoryStorage({ [STORAGE_KEY]: '{not-valid-json' }), now)
    ).toEqual(createInitialState(now));

    // Non-object JSON
    expect(
      loadState(createMemoryStorage({ [STORAGE_KEY]: '"hello"' }), now)
    ).toEqual(createInitialState(now));
    expect(
      loadState(createMemoryStorage({ [STORAGE_KEY]: 'null' }), now)
    ).toEqual(createInitialState(now));
    expect(
      loadState(createMemoryStorage({ [STORAGE_KEY]: '[]' }), now)
    ).toEqual(createInitialState(now));

    // Version mismatch
    const wrongVersion = { ...createInitialState(100), version: 99, coins: 999 };
    expect(
      loadState(createMemoryStorage({ [STORAGE_KEY]: JSON.stringify(wrongVersion) }), now)
    ).toEqual(createInitialState(now));

    // Missing required arrays
    const missingArrays = {
      version: SAVE_VERSION,
      coins: 999,
      dogs: [],
      // activeBreedings & activeDispatches omitted
    };
    expect(
      loadState(createMemoryStorage({ [STORAGE_KEY]: JSON.stringify(missingArrays) }), now)
    ).toEqual(createInitialState(now));
  });

  it('saveState, loadState, and clearState swallow storage errors without throwing', () => {
    const throwingStorage: StorageLike = {
      getItem() {
        throw new Error('SecurityError');
      },
      setItem() {
        throw new Error('QuotaExceededError');
      },
      removeItem() {
        throw new Error('SecurityError');
      },
    };

    const state = createInitialState(1000);
    expect(() => saveState(state, throwingStorage)).not.toThrow();
    expect(() => clearState(throwingStorage)).not.toThrow();
    expect(loadState(throwingStorage, 1000)).toEqual(createInitialState(1000));
  });
});

describe('ads adapter', () => {
  it('defaults to bonus mode with 3-minute per-placement cooldowns', async () => {
    const adapter = createAdAdapter();
    expect(adapter.mode).toBe('bonus');

    const state = createInitialState(1000);
    const t0 = 100_000;

    expect(adapter.canClaimBonus(state, 'speed_timer', t0)).toBe(true);
    expect(adapter.getCooldownRemainingMs(state, 'speed_timer', t0)).toBe(0);

    const first = await adapter.requestReward(state, 'speed_timer', t0);
    expect(first).toEqual({ granted: true });
    expect(state.bonusCooldowns.speed_timer).toBe(t0 + BONUS_COOLDOWN_MS);
    expect(BONUS_COOLDOWN_MS).toBe(180_000);

    // Immediately on cooldown for speed_timer, but double_payout is independent
    expect(adapter.canClaimBonus(state, 'speed_timer', t0 + 10_000)).toBe(false);
    expect(adapter.getCooldownRemainingMs(state, 'speed_timer', t0 + 10_000)).toBe(170_000);
    expect(adapter.canClaimBonus(state, 'double_payout', t0 + 10_000)).toBe(true);

    const blocked = await adapter.requestReward(state, 'speed_timer', t0 + 10_000);
    expect(blocked).toEqual({ granted: false, reason: 'cooldown' });

    // Cooldown expires cleanly at t0 + BONUS_COOLDOWN_MS
    const tExpired = t0 + BONUS_COOLDOWN_MS;
    expect(adapter.canClaimBonus(state, 'speed_timer', tExpired)).toBe(true);
    expect(adapter.getCooldownRemainingMs(state, 'speed_timer', tExpired)).toBe(0);

    const second = await adapter.requestReward(state, 'speed_timer', tExpired);
    expect(second).toEqual({ granted: true });

    // Lifecycle hooks are safe to call
    expect(() => adapter.notifyGameplayStart()).not.toThrow();
    expect(() => adapter.notifyGameplayStop()).not.toThrow();
    await expect(adapter.showInterstitial()).resolves.toBeUndefined();
  });

  it('provides safe stubbed adapters for crazygames and poki', async () => {
    for (const mode of ['crazygames', 'poki'] as const) {
      const adapter = createAdAdapter(mode);
      expect(adapter.mode).toBe(mode);

      const state = createInitialState(1000);
      expect(adapter.canClaimBonus(state, 'free_sample', 5000)).toBe(false);
      expect(adapter.getCooldownRemainingMs(state, 'free_sample', 5000)).toBe(0);

      const reward = await adapter.requestReward(state, 'free_sample', 5000);
      expect(reward).toEqual({ granted: false, reason: 'sdk_not_configured' });
      expect(state.bonusCooldowns).toEqual({});

      expect(() => adapter.notifyGameplayStart()).not.toThrow();
      expect(() => adapter.notifyGameplayStop()).not.toThrow();
      await expect(adapter.showInterstitial()).resolves.toBeUndefined();
    }
  });
});

describe('soundFx', () => {
  it('safely no-ops in Node when AudioContext is absent and tracks mute state', () => {
    soundFx.setMuted(false);
    expect(soundFx.isMuted()).toBe(false);

    expect(() => soundFx.playCoin()).not.toThrow();
    expect(() => soundFx.playPop()).not.toThrow();
    expect(() => soundFx.playFanfare()).not.toThrow();
    expect(() => soundFx.playRibbon()).not.toThrow();
    expect(() => soundFx.playBark()).not.toThrow();

    soundFx.setMuted(true);
    expect(soundFx.isMuted()).toBe(true);
    expect(() => soundFx.playCoin()).not.toThrow();
    soundFx.setMuted(false);
  });

  it('uses Web Audio oscillators when AudioContext is available and skips playback when muted', () => {
    const startMock = vi.fn();
    const stopMock = vi.fn();
    const createOscillatorMock = vi.fn(() => ({
      type: 'sine',
      frequency: {
        setValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
      },
      connect: vi.fn(),
      start: startMock,
      stop: stopMock,
    }));
    const createGainMock = vi.fn(() => ({
      gain: {
        setValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
        linearRampToValueAtTime: vi.fn(),
      },
      connect: vi.fn(),
    }));

    class FakeAudioContext {
      state = 'running';
      currentTime = 0;
      destination = {};
      resume = vi.fn().mockResolvedValue(undefined);
      createOscillator = createOscillatorMock;
      createGain = createGainMock;
    }

    vi.stubGlobal('AudioContext', FakeAudioContext);

    try {
      soundFx.setMuted(true);
      soundFx.playCoin();
      expect(createOscillatorMock).not.toHaveBeenCalled();

      soundFx.setMuted(false);
      soundFx.playCoin();
      expect(createOscillatorMock).toHaveBeenCalled();
      expect(startMock).toHaveBeenCalled();
      expect(stopMock).toHaveBeenCalled();

      const callsBefore = createOscillatorMock.mock.calls.length;
      soundFx.playPop();
      soundFx.playFanfare();
      soundFx.playRibbon();
      soundFx.playBark();
      expect(createOscillatorMock.mock.calls.length).toBeGreaterThan(callsBefore);
    } finally {
      vi.unstubAllGlobals();
      soundFx.setMuted(false);
    }
  });
});
