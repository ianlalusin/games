import { describe, expect, it } from 'vitest';
import { createRescueDog } from '../src/game/genetics';
import {
  addOwnerXp,
  getLockedBreeds,
  getOwnerLevel,
  getUnlockedBreeds,
  isBreedUnlocked,
  xpForNextLevel,
} from '../src/game/levels';
import { createInitialState } from '../src/game/storage';

describe('owner level & breed unlocks', () => {
  it('starts at level 1 with starter breeds unlocked and higher breeds locked', () => {
    const state = createInitialState(1_000);
    expect(getOwnerLevel(state)).toBe(1);
    expect(isBreedUnlocked('Golden Retriever', 1)).toBe(true);
    expect(isBreedUnlocked('Pomeranian', 1)).toBe(true);
    expect(isBreedUnlocked('Samoyed', 1)).toBe(false);
    expect(isBreedUnlocked('Alaskan Malamute', 1)).toBe(false);
    expect(getLockedBreeds(1).length).toBeGreaterThan(0);
  });

  it('levels up cleanly across thresholds and returns newly unlocked breeds', () => {
    const state = createInitialState(1_000);
    const needed = xpForNextLevel(1); // 60
    const res = addOwnerXp(state, needed + 10);

    expect(res.leveledUp).toBe(true);
    expect(res.newLevel).toBe(2);
    expect(state.ownerLevel).toBe(2);
    expect(state.ownerXp).toBe(10);
    expect(res.unlockedBreeds).toContain('Samoyed');
    expect(res.unlockedBreeds).toContain('Australian Shepherd');
    expect(isBreedUnlocked('Samoyed', 2)).toBe(true);
    expect(isBreedUnlocked('Border Collie', 2)).toBe(false);
  });

  it('restricts createRescueDog to breeds unlocked at the owner level', () => {
    const lv1Unlocked = getUnlockedBreeds(1);
    for (let i = 0; i < 15; i += 1) {
      const dog = createRescueDog('female', 1_000 + i, () => i / 15, 1);
      expect(lv1Unlocked).toContain(dog.breed);
    }

    const lv5Unlocked = getUnlockedBreeds(5);
    expect(lv5Unlocked).toContain('Alaskan Malamute');
    expect(lv5Unlocked).toContain('Chow Chow');
  });
});
