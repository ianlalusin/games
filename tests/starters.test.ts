import { describe, expect, it } from 'vitest';
import { STARTER_DOGS } from '../src/game/data';
import { chooseStarterDog } from '../src/game/economy';
import { mixBreed } from '../src/game/genetics';
import { createInitialState } from '../src/game/storage';

describe('starter dogs & breeds', () => {
  it('provides 6 male (including Pomeranian) and 5 female starters with common breeds', () => {
    const males = STARTER_DOGS.filter((d) => d.sex === 'male');
    const females = STARTER_DOGS.filter((d) => d.sex === 'female');

    expect(males.length).toBeGreaterThanOrEqual(6);
    expect(females.length).toBeGreaterThanOrEqual(5);
    expect(males.some((d) => d.breed === 'Pomeranian')).toBe(true);
    expect(females.some((d) => d.breed === 'Pomeranian')).toBe(true);

    const ids = new Set(STARTER_DOGS.map((d) => d.id));
    expect(ids.size).toBe(STARTER_DOGS.length);

    for (const starter of STARTER_DOGS) {
      expect(starter.stats.vigor).toBeGreaterThan(0);
      expect(starter.stats.charm).toBeGreaterThan(0);
      expect(starter.stats.attitude).toBeGreaterThan(0);
      expect(starter.stats.wit).toBeGreaterThan(0);
    }
  });

  it('lets a new player choose 1 free male or female starter and name it', () => {
    const state = createInitialState(1_700_000_000_000);
    expect(state.starterChosen).toBe(false);
    expect(state.dogs).toHaveLength(0);

    const res = chooseStarterDog(state, 'starter-f-shiba', '  Kiko  ', 1_700_000_000_100);
    expect(res.ok).toBe(true);
    expect(state.starterChosen).toBe(true);
    expect(state.coins).toBe(150);
    expect(state.dogs).toHaveLength(1);
    expect(state.dogs[0].name).toBe('Kiko');
    expect(state.dogs[0].sex).toBe('female');
    expect(state.dogs[0].breed).toBe('Shiba Inu');

    const second = chooseStarterDog(state, 'starter-m-husky', 'Ghost', 1_700_000_000_200);
    expect(second.ok).toBe(false);
    expect(state.dogs).toHaveLength(1);
  });

  it('falls back to suggestedName when custom name is blank', () => {
    const state = createInitialState(1_700_000_000_000);
    const res = chooseStarterDog(state, 'starter-m-corgi', '   ', 1_700_000_000_100);
    expect(res.ok).toBe(true);
    expect(state.dogs[0].name).toBe('Teddy');
  });

  it('mixes breeds when crossing two different breeds and keeps purebreds', () => {
    expect(mixBreed('Golden Retriever', 'Golden Retriever')).toBe('Golden Retriever');
    expect(mixBreed('Golden Retriever', 'Pembroke Corgi')).toBe('Golden × Pembroke');
    expect(mixBreed('Siberian Husky', 'Toy Poodle')).toBe('Siberian × Toy');
  });
});
