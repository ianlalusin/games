import { describe, expect, it } from 'vitest';
import {
  DISPATCHES,
  FOODS,
  KENNEL_TIERS,
  KENNEL_UPGRADE_COSTS,
  RESCUE_ADOPT_COST,
  VACCINES,
} from '../src/game/data';
import {
  adoptDog,
  applyFood,
  applyVaccine,
  collectDispatch,
  completeBreeding,
  getJobMatchRating,
  getSellWarning,
  resolvePuppy,
  sellDog,
  speedUpTimer,
  startBreeding,
  startDispatch,
  tickState,
  upgradeKennel,
} from '../src/game/economy';
import {
  computeBreedingDurationSec,
  computeBreedingFee,
  computeCooldownDurationSec,
  computeRarity,
  computeSellValue,
  createStarterPair,
} from '../src/game/genetics';
import type { Dog, DogStats, SaveState } from '../src/game/types';

function makeDog(overrides: Partial<Dog> = {}): Dog {
  const stats: DogStats = overrides.stats ?? {
    wit: 24,
    vigor: 24,
    charm: 24,
    attitude: 24,
  };
  const vaccines = overrides.vaccines ?? [];
  return {
    id: 'dog-1',
    name: 'Biscuit',
    sex: 'male',
    breed: 'Golden Retriever',
    stage: 'adult',
    generation: 1,
    genes: {
      coatColor: 'golden',
      marking: 'solid',
      earStyle: 'floppy',
      tailStyle: 'wagging',
      eyeColor: 'espresso',
    },
    stats,
    vaccines,
    nutritionBoost: 0,
    rarity: computeRarity(stats, vaccines.length),
    status: 'idle',
    ribbons: { fashion: 0, popularity: 0 },
    ...overrides,
  };
}

function makeState(overrides: Partial<SaveState> = {}): SaveState {
  const [male, female] = createStarterPair(1000);
  return {
    version: 1,
    coins: 500,
    kennelLevel: 0,
    kennelCapacity: KENNEL_TIERS[0],
    dogs: [male, female],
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
    starterChosen: true,
    onboardingDone: false,
    muted: false,
    ...overrides,
  };
}

describe('applyFood', () => {
  it('feeds both puppies and adults, boosts stats/nutrition/rarity, and preserves nutritionBoost on maturation', () => {
    const puppy = makeDog({
      id: 'pup-1',
      name: 'Pippin',
      stage: 'puppy',
      status: 'growing',
      readyAt: 30_000,
      stats: { wit: 25, vigor: 25, charm: 25, attitude: 25 },
      nutritionBoost: 0,
    });
    const state = makeState({ coins: 300, dogs: [puppy] });
    const truffle = FOODS.find((f) => f.id === 'royal-truffle')!;

    const res = applyFood(state, puppy.id, truffle.id);
    expect(res.ok).toBe(true);
    expect(state.coins).toBe(300 - truffle.cost);
    expect(puppy.stats).toEqual({ wit: 31, vigor: 31, charm: 31, attitude: 31 });
    expect(puppy.nutritionBoost).toBe(truffle.nutritionGain);
    expect(puppy.rarity).toBe('uncommon'); // 124 >= 110

    expect(puppy.fedCount).toBe(1);
    // Not vaccinated or petted yet, so does not mature even when timer expires
    expect(tickState(state, 30_000).maturedIds).toEqual([]);
    expect(puppy.stage).toBe('puppy');

    // Complete vaccination and pet
    puppy.vaccines.push('puppy-shield');
    puppy.petCount = 1;
    const tick = tickState(state, 30_000);
    expect(tick.maturedIds).toEqual([puppy.id]);
    expect(puppy.stage).toBe('adult');
    expect(puppy.status).toBe('idle');
    expect(puppy.readyAt).toBeUndefined();
    expect(puppy.nutritionBoost).toBe(truffle.nutritionGain);
    expect(puppy.stats).toEqual({ wit: 31, vigor: 31, charm: 31, attitude: 31 });
  });

  it('rejects insufficient coins or invalid targets without mutating state', () => {
    const state = makeState({ coins: 10 });
    const snapshot = structuredClone(state);

    const noCoins = applyFood(state, state.dogs[0].id, 'classic-kibble');
    expect(noCoins.ok).toBe(false);
    expect(noCoins.error).toBeTruthy();
    expect(state).toEqual(snapshot);

    const noDog = applyFood(state, 'missing-dog', 'classic-kibble');
    expect(noDog.ok).toBe(false);
    expect(state).toEqual(snapshot);

    const noFood = applyFood(state, state.dogs[0].id, 'missing-food');
    expect(noFood.ok).toBe(false);
    expect(state).toEqual(snapshot);
  });
});

describe('applyVaccine', () => {
  it('applies vaccine to puppy or adult, updates stats & rarity, and rejects duplicate idempotently', () => {
    const puppy = makeDog({
      id: 'pup-vax',
      stage: 'puppy',
      status: 'growing',
      readyAt: 50_000,
      stats: { wit: 25, vigor: 25, charm: 25, attitude: 25 },
    });
    const state = makeState({ coins: 500, dogs: [puppy] });
    const shield = VACCINES.find((v) => v.id === 'puppy-shield')!;

    const first = applyVaccine(state, puppy.id, shield.id);
    expect(first.ok).toBe(true);
    expect(state.coins).toBe(500 - shield.cost);
    expect(puppy.vaccines).toEqual([shield.id]);
    expect(puppy.stats.attitude).toBe(25 + (shield.stats.attitude ?? 0));
    expect(puppy.rarity).toBe('uncommon'); // 106 + 10 = 116

    const snapshot = structuredClone(state);
    const second = applyVaccine(state, puppy.id, shield.id);
    expect(second.ok).toBe(false);
    expect(second.error).toBeTruthy();
    expect(state).toEqual(snapshot);
  });

  it('rejects insufficient coins or unknown dog/vaccine without mutating state', () => {
    const state = makeState({ coins: 20 });
    const snapshot = structuredClone(state);

    expect(applyVaccine(state, state.dogs[0].id, 'puppy-shield').ok).toBe(false);
    expect(state).toEqual(snapshot);

    expect(applyVaccine(state, 'nope', 'puppy-shield').ok).toBe(false);
    expect(state).toEqual(snapshot);

    expect(applyVaccine(state, state.dogs[0].id, 'nope').ok).toBe(false);
    expect(state).toEqual(snapshot);
  });
});

describe('breeding flow', () => {
  it('rejects full kennel, same-sex pairs, puppy parents, busy parents, and insufficient fee', () => {
    const [male, female] = createStarterPair(1000);

    // Full kennel (4/4)
    const fullState = makeState({
      kennelCapacity: 2,
      dogs: [male, female],
    });
    const fullSnap = structuredClone(fullState);
    expect(startBreeding(fullState, male.id, female.id, 2000).ok).toBe(false);
    expect(fullState).toEqual(fullSnap);

    // Reserved slot by active breeding (3 dogs + 1 active breeding = 4/4)
    const extraMale = makeDog({ id: 'male-2', sex: 'male' });
    const extraFemale = makeDog({ id: 'female-2', sex: 'female' });
    const reservedState = makeState({
      kennelCapacity: 4,
      dogs: [male, female, extraMale],
      activeBreedings: [
        {
          id: 'b-existing',
          maleId: extraMale.id,
          femaleId: extraFemale.id,
          startedAt: 1000,
          endsAt: 16000,
          feePaid: 0,
        },
      ],
    });
    const reservedSnap = structuredClone(reservedState);
    expect(startBreeding(reservedState, male.id, female.id, 2000).ok).toBe(false);
    expect(reservedState).toEqual(reservedSnap);

    // Same sex
    const sameSexState = makeState({ dogs: [male, extraMale] });
    const sameSexSnap = structuredClone(sameSexState);
    expect(startBreeding(sameSexState, male.id, extraMale.id, 2000).ok).toBe(false);
    expect(sameSexState).toEqual(sameSexSnap);

    // Puppy parent
    const pupFemale = makeDog({ id: 'pup-f', sex: 'female', stage: 'puppy', status: 'growing' });
    const pupState = makeState({ dogs: [male, pupFemale] });
    expect(startBreeding(pupState, male.id, pupFemale.id, 2000).ok).toBe(false);

    // Busy / cooldown parent
    const cooldownFemale = makeDog({ id: 'cd-f', sex: 'female', status: 'cooldown', readyAt: 9999 });
    const cdState = makeState({ dogs: [male, cooldownFemale] });
    expect(startBreeding(cdState, male.id, cooldownFemale.id, 2000).ok).toBe(false);

    // Rare+ fee check
    const rareFemale = makeDog({
      id: 'rare-f',
      sex: 'female',
      stats: { wit: 40, vigor: 40, charm: 40, attitude: 40 },
      rarity: 'rare',
    });
    const poorState = makeState({ coins: 10, dogs: [male, rareFemale] });
    const poorSnap = structuredClone(poorState);
    expect(computeBreedingFee(male, rareFemale)).toBeGreaterThan(10);
    expect(startBreeding(poorState, male.id, rareFemale.id, 2000).ok).toBe(false);
    expect(poorState).toEqual(poorSnap);
  });

  it('completes breeding, applies parent cooldowns, and supports raise or sell resolution', () => {
    const [male, female] = createStarterPair(1000);
    const state = makeState({ coins: 0, dogs: [male, female] });

    // Free for common/uncommon pair
    const start = startBreeding(state, male.id, female.id, 5000);
    expect(start.ok).toBe(true);
    expect(state.activeBreedings).toHaveLength(1);
    const breeding = state.activeBreedings[0];
    const expectedEndsAt = 5000 + computeBreedingDurationSec(male, female) * 1000;
    expect(breeding.endsAt).toBe(expectedEndsAt);
    expect(male.status).toBe('breeding');
    expect(female.status).toBe('breeding');

    // Too early
    const early = completeBreeding(state, breeding.id, expectedEndsAt - 1, () => 0.4);
    expect(early.ok).toBe(false);
    expect(state.dogs).toHaveLength(2);

    // Complete on time
    const done = completeBreeding(state, breeding.id, expectedEndsAt, () => 0.4);
    expect(done.ok).toBe(true);
    expect(done.puppy).toBeDefined();
    expect(state.activeBreedings).toHaveLength(0);
    expect(state.dogs).toHaveLength(3);
    expect(state.stats.puppiesBred).toBe(1);
    expect(male.status).toBe('cooldown');
    expect(female.status).toBe('cooldown');
    expect(male.readyAt).toBe(
      expectedEndsAt + computeCooldownDurationSec(male.generation) * 1000
    );

    const puppy = done.puppy!;
    // Raise keeps puppy
    const raised = resolvePuppy(state, puppy.id, 'raise');
    expect(raised.ok).toBe(true);
    expect(state.dogs.find((d) => d.id === puppy.id)).toBeDefined();

    // Sell removes puppy and grants coins
    const sellValue = computeSellValue(puppy);
    const sold = resolvePuppy(state, puppy.id, 'sell');
    expect(sold.ok).toBe(true);
    expect(state.coins).toBe(sellValue);
    expect(state.stats.puppiesSold).toBe(1);
    expect(state.stats.totalEarned).toBe(sellValue);
    expect(state.dogs.find((d) => d.id === puppy.id)).toBeUndefined();
  });
});

describe('dispatches and contest scoring', () => {
  it('computes match ratings incorporating stats, vaccines, rarity, and ribbons/generation', () => {
    const scentJob = DISPATCHES.find((d) => d.id === 'k9-scent')!;
    const fashion = DISPATCHES.find((d) => d.id === 'fashion-show')!;
    const popularity = DISPATCHES.find((d) => d.id === 'popularity-contest')!;

    const baseDog = makeDog({
      stats: { wit: 20, vigor: 20, charm: 20, attitude: 20 },
      rarity: 'common',
    });
    const vaxDog = makeDog({
      stats: { wit: 20, vigor: 20, charm: 20, attitude: 20 },
      vaccines: ['puppy-shield', 'coat-guard'],
      rarity: 'common',
    });
    const epicShowDog = makeDog({
      stats: { wit: 20, vigor: 20, charm: 60, attitude: 50 },
      vaccines: ['puppy-shield', 'coat-guard'],
      rarity: 'epic',
      generation: 4,
      ribbons: { fashion: 2, popularity: 1 },
    });

    const baseRating = getJobMatchRating(baseDog, scentJob);
    const vaxRating = getJobMatchRating(vaxDog, scentJob);
    expect(baseRating.stars).toBeGreaterThanOrEqual(1);
    expect(baseRating.stars).toBeLessThanOrEqual(5);
    expect(vaxRating.score - baseRating.score).toBe(12); // +6 per vaccine
    expect(baseRating.estimatedMax).toBeGreaterThanOrEqual(baseRating.estimatedMin);

    const fashionLow = getJobMatchRating(baseDog, fashion);
    const fashionHigh = getJobMatchRating(epicShowDog, fashion);
    expect(fashionHigh.score).toBeGreaterThan(fashionLow.score);
    expect(fashionHigh.stars).toBe(5);

    const popNoPrestige = getJobMatchRating(
      makeDog({ stats: { wit: 20, vigor: 20, charm: 40, attitude: 40 }, generation: 1 }),
      popularity
    );
    const popPrestiged = getJobMatchRating(
      makeDog({
        stats: { wit: 20, vigor: 20, charm: 40, attitude: 40 },
        generation: 4,
        ribbons: { fashion: 2, popularity: 2 },
      }),
      popularity
    );
    expect(popPrestiged.score).toBeGreaterThan(popNoPrestige.score);
  });

  it('enforces one dog per dispatch slot and rejects puppies or busy dogs', () => {
    const [male, female] = createStarterPair(1000);
    const puppy = makeDog({ id: 'pup-job', stage: 'puppy', status: 'growing' });
    const state = makeState({ dogs: [male, female, puppy] });

    expect(startDispatch(state, puppy.id, 'k9-scent', 1000).ok).toBe(false);

    const first = startDispatch(state, male.id, 'k9-scent', 1000);
    expect(first.ok).toBe(true);
    expect(male.status).toBe('on_job');
    expect(male.dispatchId).toBe('k9-scent');

    // Second dog on same slot must be rejected
    const snapshot = structuredClone(state);
    const second = startDispatch(state, female.id, 'k9-scent', 1500);
    expect(second.ok).toBe(false);
    expect(state).toEqual(snapshot);

    // Same dog on another slot must also be rejected
    const sameDogOtherJob = startDispatch(state, male.id, 'sled-pull', 1500);
    expect(sameDogOtherJob.ok).toBe(false);
    expect(state).toEqual(snapshot);
  });

  it('collects job rewards idempotently and supports 2x doubled payout', () => {
    const [male] = createStarterPair(1000);
    const state = makeState({ coins: 100, dogs: [male] });
    const job = DISPATCHES.find((d) => d.id === 'k9-scent')!;
    const rating = getJobMatchRating(male, job);

    startDispatch(state, male.id, job.id, 1000);
    const active = state.activeDispatches[0];
    const endsAt = 1000 + job.durationSec * 1000;

    // Too early
    expect(collectDispatch(state, active.id, false, endsAt - 1).ok).toBe(false);

    // Collect doubled
    const collected = collectDispatch(state, active.id, true, endsAt, () => 0.5);
    expect(collected.ok).toBe(true);
    expect(collected.reward).toBeDefined();
    expect(collected.reward!.doubled).toBe(true);
    expect(collected.reward!.coins).toBeGreaterThanOrEqual(rating.estimatedMin * 2);
    expect(collected.reward!.coins).toBeLessThanOrEqual(rating.estimatedMax * 2);
    expect(state.coins).toBe(100 + collected.reward!.coins);
    expect(state.stats.jobsCompleted).toBe(1);
    expect(state.stats.totalEarned).toBe(collected.reward!.coins);
    expect(male.status).toBe('cooldown');
    expect(male.readyAt).toBe(endsAt + job.durationSec * 10 * 1000);
    expect(male.dispatchId).toBeUndefined();

    // Idempotent second call fails without modifying state
    const snapshot = structuredClone(state);
    const second = collectDispatch(state, active.id, true, endsAt, () => 0.5);
    expect(second.ok).toBe(false);
    expect(state).toEqual(snapshot);
  });

  it('awards ribbons and podium placements on fashion-show and popularity-contest', () => {
    const starDog = makeDog({
      id: 'star-dog',
      name: 'Waffles',
      stats: { wit: 40, vigor: 40, charm: 75, attitude: 70 },
      vaccines: ['puppy-shield', 'coat-guard', 'champion-serum'],
      rarity: 'legendary',
      generation: 3,
    });
    const weakDog = makeDog({
      id: 'weak-dog',
      name: 'Pebble',
      stats: { wit: 12, vigor: 12, charm: 12, attitude: 12 },
      rarity: 'common',
    });
    const state = makeState({ dogs: [starDog, weakDog] });

    // Star dog wins Fashion Show (1st-3rd awards 'fashion' ribbon)
    startDispatch(state, starDog.id, 'fashion-show', 1000);
    const fashionActive = state.activeDispatches[0];
    const fashionRes = collectDispatch(
      state,
      fashionActive.id,
      false,
      fashionActive.endsAt,
      () => 0.8
    );
    expect(fashionRes.ok).toBe(true);
    expect(fashionRes.reward!.contest).toBeDefined();
    expect(fashionRes.reward!.contest!.placement).toBe('1st');
    expect(fashionRes.reward!.contest!.ribbonAwarded).toBe('fashion');
    expect(fashionRes.reward!.contest!.votes).toBeLessThanOrEqual(
      fashionRes.reward!.contest!.maxVotes
    );
    expect(starDog.ribbons.fashion).toBe(1);
    expect(state.stats.contestsWon).toBe(1);

    // Star dog rests for 10x the Gala Night duration, then enters Popularity Contest
    expect(starDog.status).toBe('cooldown');
    tickState(state, starDog.readyAt!);
    expect(starDog.status).toBe('idle');
    startDispatch(state, starDog.id, 'popularity-contest', 500_000);
    const popActive = state.activeDispatches[0];
    const popRes = collectDispatch(state, popActive.id, false, popActive.endsAt, () => 0.8);
    expect(popRes.ok).toBe(true);
    expect(popRes.reward!.contest!.ribbonAwarded).toBe('popularity');
    expect(starDog.ribbons.popularity).toBe(1);
    expect(state.stats.contestsWon).toBe(2);

    // Weak dog places finalist with no ribbon
    startDispatch(state, weakDog.id, 'fashion-show', 200_000);
    const weakActive = state.activeDispatches[0];
    const weakRes = collectDispatch(state, weakActive.id, false, weakActive.endsAt, () => 0);
    expect(weakRes.ok).toBe(true);
    expect(weakRes.reward!.contest!.placement).toBe('finalist');
    expect(weakRes.reward!.contest!.ribbonAwarded).toBeNull();
    expect(weakDog.ribbons.fashion).toBe(0);
    expect(state.stats.contestsWon).toBe(2);
  });
});

describe('kennel upgrades, selling, warnings, and adoption', () => {
  it('upgrades kennel tiers step-by-step and rejects when maxed or unaffordable', () => {
    const state = makeState({ coins: 100 });
    const snapshot = structuredClone(state);
    expect(upgradeKennel(state).ok).toBe(false);
    expect(state).toEqual(snapshot);

    state.coins = 10_000;
    for (let i = 0; i < KENNEL_UPGRADE_COSTS.length; i += 1) {
      const prevCoins = state.coins;
      const res = upgradeKennel(state);
      expect(res.ok).toBe(true);
      expect(state.kennelLevel).toBe(i + 1);
      expect(state.kennelCapacity).toBe(KENNEL_TIERS[i + 1]);
      expect(state.coins).toBe(prevCoins - KENNEL_UPGRADE_COSTS[i]);
    }

    const maxedSnap = structuredClone(state);
    expect(upgradeKennel(state).ok).toBe(false);
    expect(state).toEqual(maxedSnap);
  });

  it('flags rare+ dogs and last adult male/female in getSellWarning', () => {
    const [male, female] = createStarterPair(1000);
    const extraMale = makeDog({ id: 'male-2', name: 'Toby', sex: 'male', rarity: 'common' });
    const rareDog = makeDog({
      id: 'rare-1',
      name: 'Daisy',
      sex: 'male',
      stats: { wit: 45, vigor: 45, charm: 45, attitude: 45 },
      rarity: 'rare',
    });
    const state = makeState({ dogs: [male, extraMale, female, rareDog] });

    // extraMale is common and there are 3 adult males -> null
    expect(getSellWarning(state, extraMale.id)).toBeNull();
    // female is last adult female -> warning
    expect(getSellWarning(state, female.id)).toMatch(/female/i);
    // rareDog is rare -> warning
    expect(getSellWarning(state, rareDog.id)).toMatch(/rare/i);
  });

  it('blocks selling busy dogs and pays out cleanly for idle/growing/cooldown dogs', () => {
    const [male, female] = createStarterPair(1000);
    male.status = 'on_job';
    const state = makeState({ coins: 50, dogs: [male, female] });

    const busySnap = structuredClone(state);
    expect(sellDog(state, male.id).ok).toBe(false);
    expect(state).toEqual(busySnap);

    const expected = computeSellValue(female);
    const res = sellDog(state, female.id);
    expect(res.ok).toBe(true);
    expect(res.coinsEarned).toBe(expected);
    expect(state.coins).toBe(50 + expected);
    expect(state.stats.puppiesSold).toBe(1);
    expect(state.stats.totalEarned).toBe(expected);
    expect(state.dogs).toHaveLength(1);
  });

  it('adopts a rescue dog when coins and capacity allow', () => {
    const state = makeState({ coins: RESCUE_ADOPT_COST, kennelCapacity: 3 });
    const adopted = adoptDog(state, 'female', 5000, () => 0.3);
    expect(adopted.ok).toBe(true);
    expect(adopted.dog).toBeDefined();
    expect(adopted.dog!.sex).toBe('female');
    expect(state.coins).toBe(0);
    expect(state.dogs).toHaveLength(3);

    // Now full (3/3)
    const fullSnap = structuredClone(state);
    state.coins = 500;
    fullSnap.coins = 500;
    expect(adoptDog(state, 'male', 6000).ok).toBe(false);
    expect(state).toEqual(fullSnap);
  });
});

describe('tickState and speedUpTimer', () => {
  it('resolves overdue growth, cooldown, breeding, and dispatch timers on large time jumps', () => {
    const [male, female] = createStarterPair(1000);
    male.status = 'cooldown';
    male.readyAt = 26_000;
    const puppy = makeDog({
      id: 'pup-tick',
      stage: 'puppy',
      status: 'growing',
      readyAt: 26_000,
      nutritionBoost: 9,
      vaccines: ['puppy-shield'],
    });
    const state = makeState({
      dogs: [male, female, puppy],
      activeBreedings: [
        {
          id: 'breed-1',
          maleId: 'x',
          femaleId: 'y',
          startedAt: 1000,
          endsAt: 16_000,
          feePaid: 0,
        },
      ],
      activeDispatches: [
        {
          id: 'disp-1',
          dogId: female.id,
          dispatchId: 'k9-scent',
          startedAt: 1000,
          endsAt: 19_000,
        },
      ],
    });

    const early = tickState(state, 10_000);
    expect(early).toEqual({
      maturedIds: [],
      cooldownDoneIds: [],
      readyBreedingIds: [],
      readyDispatchIds: [],
    });

    puppy.fedCount = 1;
    puppy.petCount = 1;
    const afterJump = tickState(state, 1_000_000);
    expect(afterJump.maturedIds).toEqual(['pup-tick']);
    expect(afterJump.cooldownDoneIds).toEqual([male.id]);
    expect(afterJump.readyBreedingIds).toEqual(['breed-1']);
    expect(afterJump.readyDispatchIds).toEqual(['disp-1']);

    expect(puppy.stage).toBe('adult');
    expect(puppy.status).toBe('idle');
    expect(puppy.nutritionBoost).toBe(9);
    expect(puppy.vaccines).toEqual(['puppy-shield']);
    expect(male.status).toBe('idle');
  });

  it('speeds up breeding, growth, dispatch, and cooldown timers cleanly', () => {
    const [male, female] = createStarterPair(1000);
    const puppy = makeDog({
      id: 'pup-speed',
      stage: 'puppy',
      status: 'growing',
      readyAt: 99_000,
      vaccines: ['puppy-shield'],
      fedCount: 1,
      petCount: 1,
    });
    const cdDog = makeDog({
      id: 'cd-speed',
      status: 'cooldown',
      readyAt: 99_000,
    });
    const state = makeState({
      kennelCapacity: 6,
      dogs: [male, female, puppy, cdDog],
    });

    startBreeding(state, male.id, female.id, 1000);
    const breeding = state.activeBreedings[0];
    expect(speedUpTimer(state, 'breeding', breeding.id, 2000).ok).toBe(true);
    expect(breeding.endsAt).toBe(2000);

    expect(speedUpTimer(state, 'growth', puppy.id, 2000).ok).toBe(true);
    expect(puppy.stage).toBe('adult');
    expect(puppy.status).toBe('idle');

    expect(speedUpTimer(state, 'cooldown', cdDog.id, 2000).ok).toBe(true);
    expect(cdDog.status).toBe('idle');

    startDispatch(state, cdDog.id, 'k9-scent', 2000);
    const disp = state.activeDispatches[0];
    expect(speedUpTimer(state, 'dispatch', disp.id, 3000).ok).toBe(true);
    expect(disp.endsAt).toBe(3000);
    expect(collectDispatch(state, disp.id, false, 3000).ok).toBe(true);

    expect(speedUpTimer(state, 'breeding', 'missing', 3000).ok).toBe(false);
  });
});
