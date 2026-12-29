import { BREED_UNLOCK_LEVELS } from './data';
import type { SaveState } from './types';

export function xpForNextLevel(level: number): number {
  const lv = Math.max(1, Math.floor(level));
  return 60 + (lv - 1) * 50;
}

export function getOwnerLevel(state: SaveState): number {
  return Math.max(1, Math.floor(state.ownerLevel ?? 1));
}

export function getOwnerXp(state: SaveState): number {
  return Math.max(0, Math.floor(state.ownerXp ?? 0));
}

export function getUnlockedBreeds(level: number): string[] {
  const lv = Math.max(1, Math.floor(level));
  return BREED_UNLOCK_LEVELS.filter((entry) => entry.unlockLevel <= lv).map(
    (entry) => entry.breed
  );
}

export function getLockedBreeds(level: number): Array<{ breed: string; unlockLevel: number }> {
  const lv = Math.max(1, Math.floor(level));
  return BREED_UNLOCK_LEVELS.filter((entry) => entry.unlockLevel > lv);
}

export function isBreedUnlocked(breed: string, level: number): boolean {
  const lv = Math.max(1, Math.floor(level));
  const entry = BREED_UNLOCK_LEVELS.find(
    (item) => item.breed.toLowerCase() === breed.toLowerCase()
  );
  if (!entry) return true;
  return entry.unlockLevel <= lv;
}

export function addOwnerXp(
  state: SaveState,
  amount: number
): { leveledUp: boolean; newLevel: number; unlockedBreeds: string[] } {
  if (!Number.isFinite(amount) || amount <= 0) {
    return { leveledUp: false, newLevel: getOwnerLevel(state), unlockedBreeds: [] };
  }

  let level = getOwnerLevel(state);
  let xp = getOwnerXp(state) + Math.round(amount);
  const startLevel = level;
  const unlockedBreeds: string[] = [];

  while (xp >= xpForNextLevel(level)) {
    xp -= xpForNextLevel(level);
    level += 1;
    const newlyUnlocked = BREED_UNLOCK_LEVELS.filter(
      (entry) => entry.unlockLevel === level
    ).map((entry) => entry.breed);
    unlockedBreeds.push(...newlyUnlocked);
  }

  state.ownerLevel = level;
  state.ownerXp = xp;

  return {
    leveledUp: level > startLevel,
    newLevel: level,
    unlockedBreeds,
  };
}
