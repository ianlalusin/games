import { KENNEL_TIERS } from './data';
import type { SaveState } from './types';

export const STORAGE_KEY = 'pawline_kennel_save_v2';
export const SAVE_VERSION = 2;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function resolveStorage(storage?: StorageLike): StorageLike | null {
  if (storage) {
    return storage;
  }
  try {
    const ls = globalThis.localStorage;
    if (
      ls &&
      typeof ls.getItem === 'function' &&
      typeof ls.setItem === 'function' &&
      typeof ls.removeItem === 'function'
    ) {
      return ls;
    }
  } catch {
    return null;
  }
  return null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function createInitialState(_now: number = Date.now()): SaveState {
  return {
    version: SAVE_VERSION,
    coins: 150,
    kennelLevel: 0,
    kennelCapacity: KENNEL_TIERS[0],
    dogs: [],
    activeBreedings: [],
    activeDispatches: [],
    bonusCooldowns: {},
    stats: {
      puppiesBred: 0,
      puppiesSold: 0,
      jobsCompleted: 0,
      contestsWon: 0,
      totalEarned: 0,
    },
    starterChosen: false,
    onboardingDone: false,
    muted: false,
  };
}

export function loadState(storage?: StorageLike, now: number = Date.now()): SaveState {
  const target = resolveStorage(storage);
  if (!target) {
    return createInitialState(now);
  }

  try {
    const raw = target.getItem(STORAGE_KEY);
    if (!raw) {
      return createInitialState(now);
    }

    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) {
      return createInitialState(now);
    }

    if (parsed.version !== SAVE_VERSION) {
      return createInitialState(now);
    }

    if (
      !Array.isArray(parsed.dogs) ||
      !Array.isArray(parsed.activeBreedings) ||
      !Array.isArray(parsed.activeDispatches)
    ) {
      return createInitialState(now);
    }

    const defaults = createInitialState(now);
    const rawStats = isPlainObject(parsed.stats) ? parsed.stats : {};
    const rawCooldowns = isPlainObject(parsed.bonusCooldowns)
      ? (parsed.bonusCooldowns as SaveState['bonusCooldowns'])
      : {};

    return {
      version: SAVE_VERSION,
      coins:
        typeof parsed.coins === 'number' && Number.isFinite(parsed.coins)
          ? parsed.coins
          : defaults.coins,
      kennelLevel:
        typeof parsed.kennelLevel === 'number' && Number.isFinite(parsed.kennelLevel)
          ? parsed.kennelLevel
          : defaults.kennelLevel,
      kennelCapacity:
        typeof parsed.kennelCapacity === 'number' && Number.isFinite(parsed.kennelCapacity)
          ? parsed.kennelCapacity
          : defaults.kennelCapacity,
      dogs: parsed.dogs as SaveState['dogs'],
      activeBreedings: parsed.activeBreedings as SaveState['activeBreedings'],
      activeDispatches: parsed.activeDispatches as SaveState['activeDispatches'],
      bonusCooldowns: rawCooldowns,
      stats: {
        puppiesBred:
          typeof rawStats.puppiesBred === 'number' ? rawStats.puppiesBred : 0,
        puppiesSold:
          typeof rawStats.puppiesSold === 'number' ? rawStats.puppiesSold : 0,
        jobsCompleted:
          typeof rawStats.jobsCompleted === 'number' ? rawStats.jobsCompleted : 0,
        contestsWon:
          typeof rawStats.contestsWon === 'number' ? rawStats.contestsWon : 0,
        totalEarned:
          typeof rawStats.totalEarned === 'number' ? rawStats.totalEarned : 0,
      },
      starterChosen:
        typeof parsed.starterChosen === 'boolean'
          ? parsed.starterChosen
          : (parsed.dogs as unknown[]).length > 0,
      onboardingDone:
        typeof parsed.onboardingDone === 'boolean'
          ? parsed.onboardingDone
          : defaults.onboardingDone,
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : defaults.muted,
    };
  } catch {
    return createInitialState(now);
  }
}

export function saveState(state: SaveState, storage?: StorageLike): void {
  try {
    const target = resolveStorage(storage);
    if (!target) {
      return;
    }
    target.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota or restricted-storage errors to keep gameplay uninterrupted.
  }
}

export function clearState(storage?: StorageLike): void {
  try {
    const target = resolveStorage(storage);
    if (!target) {
      return;
    }
    target.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage access errors in private/restricted environments.
  }
}
