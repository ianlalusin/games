import { describe, expect, it } from 'vitest';
import {
  COAT_COLORS,
  DISPATCHES,
  DOG_NAMES,
  EAR_STYLES,
  EYE_COLORS,
  FOODS,
  KENNEL_TIERS,
  KENNEL_UPGRADE_COSTS,
  MARKINGS,
  RESCUE_ADOPT_COST,
  TAIL_STYLES,
  VACCINES,
} from '../src/game/data';

describe('static game data', () => {
  it('defines the expected catalog sizes', () => {
    expect(FOODS).toHaveLength(5);
    expect(VACCINES).toHaveLength(4);
    expect(DISPATCHES).toHaveLength(5);
  });

  it('defines expected food, vaccine, and dispatch IDs', () => {
    expect(FOODS.map((f) => f.id)).toEqual([
      'classic-kibble',
      'salmon-bites',
      'alpine-stew',
      'berry-shine',
      'royal-truffle',
    ]);
    expect(VACCINES.map((v) => v.id)).toEqual([
      'puppy-shield',
      'coat-guard',
      'endurance-booster',
      'champion-serum',
    ]);
    expect(DISPATCHES.map((d) => d.id)).toEqual([
      'k9-scent',
      'sled-pull',
      'search-rescue',
      'fashion-show',
      'popularity-contest',
    ]);
  });

  it('defines kennel tiers and upgrade costs cleanly', () => {
    expect(KENNEL_TIERS).toEqual([4, 6, 8, 10, 12, 16]);
    expect(KENNEL_UPGRADE_COSTS).toEqual([220, 480, 900, 1600, 2800]);
    expect(KENNEL_UPGRADE_COSTS).toHaveLength(KENNEL_TIERS.length - 1);
    for (const cost of KENNEL_UPGRADE_COSTS) {
      expect(cost).toBeGreaterThan(0);
    }
    expect(RESCUE_ADOPT_COST).toBe(80);
  });

  it('has unique IDs and positive costs, durations, and payouts', () => {
    const foodIds = new Set(FOODS.map((f) => f.id));
    expect(foodIds.size).toBe(FOODS.length);
    for (const food of FOODS) {
      expect(food.cost).toBeGreaterThan(0);
      expect(food.nutritionGain).toBeGreaterThan(0);
      expect(Object.keys(food.stats).length).toBeGreaterThan(0);
    }

    const vaccineIds = new Set(VACCINES.map((v) => v.id));
    expect(vaccineIds.size).toBe(VACCINES.length);
    VACCINES.forEach((vaccine, idx) => {
      expect(vaccine.tier).toBe(idx + 1);
      expect(vaccine.cost).toBeGreaterThan(0);
      expect(vaccine.rarityLift).toBeGreaterThanOrEqual(0);
      expect(vaccine.floorBonus).toBeGreaterThanOrEqual(0);
    });

    const dispatchIds = new Set(DISPATCHES.map((d) => d.id));
    expect(dispatchIds.size).toBe(DISPATCHES.length);
    for (const dispatch of DISPATCHES) {
      expect(dispatch.durationSec).toBeGreaterThan(0);
      expect(dispatch.basePayout).toBeGreaterThan(0);
    }
  });

  it('splits dispatches into 3 jobs and 2 contests', () => {
    const jobs = DISPATCHES.filter((d) => d.kind === 'job');
    const contests = DISPATCHES.filter((d) => d.kind === 'contest');
    expect(jobs).toHaveLength(3);
    expect(contests).toHaveLength(2);
  });

  it('has non-empty gene pools and at least 30 cozy dog names', () => {
    expect(COAT_COLORS.length).toBeGreaterThan(0);
    expect(MARKINGS.length).toBeGreaterThan(0);
    expect(EAR_STYLES.length).toBeGreaterThan(0);
    expect(TAIL_STYLES.length).toBeGreaterThan(0);
    expect(EYE_COLORS.length).toBeGreaterThan(0);
    expect(DOG_NAMES.length).toBeGreaterThanOrEqual(30);
    expect(new Set(DOG_NAMES).size).toBe(DOG_NAMES.length);
  });
});
