import { describe, expect, it } from 'vitest';
import {
  INTERACT_ACTIONS,
  STARTER_DOGS,
  TRICKS,
  WEEKLY_TALENT_SHOW_INTERVAL_MS,
} from '../src/game/data';
import {
  chooseStarterDog,
  enterWeeklyTalentShow,
  interactWithDog,
  learnTrick,
} from '../src/game/economy';
import { createInitialState } from '../src/game/storage';

describe('interactive bonding, park walks, tricks, and weekly talent show', () => {
  it('includes pet, throw_ball, give_treat, and walk_park with lengthy cooldowns', () => {
    const ids = INTERACT_ACTIONS.map((a) => a.id);
    expect(ids).toEqual(['pet', 'throw_ball', 'give_treat', 'walk_park']);
    for (const act of INTERACT_ACTIONS) {
      expect(act.cooldownSec).toBeGreaterThanOrEqual(300);
      expect(act.connectionGain).toBeGreaterThan(0);
    }
  });

  it('builds connection with lengthy cooldown enforcement and caps at 100', () => {
    const state = createInitialState(1_000);
    chooseStarterDog(state, STARTER_DOGS[0].id, 'Max', 1_000);
    const dog = state.dogs[0];

    const walk = interactWithDog(state, dog.id, 'walk_park', 1_000);
    expect(walk.ok).toBe(true);
    expect(dog.connection).toBe(12);

    // Repeating immediately blocked by lengthy 20-minute cooldown
    const blocked = interactWithDog(state, dog.id, 'walk_park', 1_000 + 60_000);
    expect(blocked.ok).toBe(false);

    // Allowed after cooldown expires
    const afterCd = interactWithDog(state, dog.id, 'walk_park', 1_000 + 1_200_000);
    expect(afterCd.ok).toBe(true);
    expect(dog.connection).toBe(24);

    // Treat costs coins and increases connection
    const coinsBefore = state.coins;
    const treat = interactWithDog(state, dog.id, 'give_treat', 2_000);
    expect(treat.ok).toBe(true);
    expect(state.coins).toBe(coinsBefore - 20);
    expect(dog.connection).toBe(33);

    // Pet builds connection AND marks petCount for puppy care
    const pet = interactWithDog(state, dog.id, 'pet', 2_000);
    expect(pet.ok).toBe(true);
    expect(dog.petCount).toBe(1);
    expect(dog.connection).toBe(37);
  });

  it('requires connection threshold and coins to learn tricks', () => {
    const state = createInitialState(1_000);
    chooseStarterDog(state, STARTER_DOGS[0].id, 'Max', 1_000);
    const dog = state.dogs[0];
    const sit = TRICKS.find((t) => t.id === 'sit')!;

    expect(learnTrick(state, dog.id, 'sit').ok).toBe(false);

    dog.connection = 20;
    const coinsBefore = state.coins;
    const learned = learnTrick(state, dog.id, 'sit');
    expect(learned.ok).toBe(true);
    expect(state.coins).toBe(coinsBefore - sit.cost);
    expect(dog.tricks).toEqual(['sit']);

    // Duplicate trick rejected
    expect(learnTrick(state, dog.id, 'sit').ok).toBe(false);
  });

  it('hosts Weekly Talent Show requiring a learned trick and enforces 7-day cooldown', () => {
    const state = createInitialState(1_000);
    chooseStarterDog(state, STARTER_DOGS[0].id, 'Max', 1_000);
    const dog = state.dogs[0];

    // Rejected with no tricks
    expect(enterWeeklyTalentShow(state, dog.id, 10_000).ok).toBe(false);

    dog.connection = 60;
    dog.tricks = ['sit', 'shake', 'roll_over'];
    const coinsBefore = state.coins;
    const res = enterWeeklyTalentShow(state, dog.id, 10_000, () => 0.9);
    expect(res.ok).toBe(true);
    expect(res.reward?.coins).toBeGreaterThan(200);
    expect(res.reward?.photoOffers).toHaveLength(3);
    expect(state.coins).toBe(coinsBefore + res.reward!.coins);
    expect(state.weeklyTalentShow?.nextAt).toBe(10_000 + WEEKLY_TALENT_SHOW_INTERVAL_MS);
    expect(state.weeklyTalentShow?.lastDogName).toBe('Max');

    // Cooldown enforced before next week
    expect(enterWeeklyTalentShow(state, dog.id, 10_000 + 86_400_000).ok).toBe(false);
    // Open again after 7 full days
    expect(
      enterWeeklyTalentShow(state, dog.id, 10_000 + WEEKLY_TALENT_SHOW_INTERVAL_MS).ok
    ).toBe(true);
  });
});
