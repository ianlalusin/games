import { describe, expect, it } from 'vitest';
import {
  COAT_COLORS,
  DOG_NAMES,
  EAR_STYLES,
  EYE_COLORS,
  MARKINGS,
  RESCUE_ADOPT_COST,
  TAIL_STYLES,
} from '../src/game/data';
import {
  breedDogs,
  computeBreedingDurationSec,
  computeBreedingFee,
  computeCooldownDurationSec,
  computeGrowthDurationSec,
  computeRarity,
  computeSellValue,
  createRescueDog,
  createStarterPair,
  generateDogName,
} from '../src/game/genetics';
import type { Dog, DogStats } from '../src/game/types';

function makeDog(overrides: Partial<Dog> = {}): Dog {
  const stats: DogStats = overrides.stats ?? {
    scent: 24,
    strength: 24,
    charm: 24,
    health: 24,
  };
  const vaccines = overrides.vaccines ?? [];
  return {
    id: 'dog-test-1',
    name: 'Biscuit',
    sex: 'male',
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

function makeSequenceRng(values: number[]): () => number {
  let index = 0;
  return () => {
    const val = values[index % values.length];
    index += 1;
    return val;
  };
}

describe('computeRarity', () => {
  it('applies exact score thresholds including vaccine bonus', () => {
    expect(computeRarity({ scent: 27, strength: 27, charm: 27, health: 28 }, 0)).toBe('common'); // 109
    expect(computeRarity({ scent: 27, strength: 28, charm: 27, health: 28 }, 0)).toBe('uncommon'); // 110
    expect(computeRarity({ scent: 38, strength: 39, charm: 38, health: 39 }, 0)).toBe('uncommon'); // 154
    expect(computeRarity({ scent: 39, strength: 39, charm: 38, health: 39 }, 0)).toBe('rare'); // 155
    expect(computeRarity({ scent: 52, strength: 52, charm: 52, health: 53 }, 0)).toBe('rare'); // 209
    expect(computeRarity({ scent: 52, strength: 53, charm: 52, health: 53 }, 0)).toBe('epic'); // 210
    expect(computeRarity({ scent: 70, strength: 70, charm: 70, health: 69 }, 0)).toBe('epic'); // 279
    expect(computeRarity({ scent: 70, strength: 70, charm: 70, health: 70 }, 0)).toBe('legendary'); // 280
  });

  it('adds +10 per vaccine toward rarity thresholds', () => {
    expect(computeRarity({ scent: 25, strength: 25, charm: 25, health: 25 }, 0)).toBe('common');
    expect(computeRarity({ scent: 25, strength: 25, charm: 25, health: 25 }, 1)).toBe('uncommon');
    expect(computeRarity({ scent: 60, strength: 60, charm: 60, health: 60 }, 4)).toBe('legendary');
  });
});

describe('timers and breeding fees', () => {
  it('computes growth duration by rarity', () => {
    expect(computeGrowthDurationSec('common')).toBe(25);
    expect(computeGrowthDurationSec('uncommon')).toBe(32);
    expect(computeGrowthDurationSec('rare')).toBe(42);
    expect(computeGrowthDurationSec('epic')).toBe(55);
    expect(computeGrowthDurationSec('legendary')).toBe(70);
  });

  it('computes cooldown duration by generation capped at 60s', () => {
    expect(computeCooldownDurationSec(1)).toBe(25);
    expect(computeCooldownDurationSec(2)).toBe(30);
    expect(computeCooldownDurationSec(3)).toBe(35);
    expect(computeCooldownDurationSec(8)).toBe(60);
    expect(computeCooldownDurationSec(15)).toBe(60);
  });

  it('computes snappy breeding duration for common/uncommon and scales up for higher rarities', () => {
    const common = makeDog({ rarity: 'common' });
    const uncommon = makeDog({ rarity: 'uncommon' });
    const rare = makeDog({ rarity: 'rare' });
    const epic = makeDog({ rarity: 'epic' });
    const legendary = makeDog({ rarity: 'legendary' });

    expect(computeBreedingDurationSec(common, common)).toBe(15);
    expect(computeBreedingDurationSec(common, uncommon)).toBe(15);
    expect(computeBreedingDurationSec(common, rare)).toBeGreaterThan(15);
    expect(computeBreedingDurationSec(rare, epic)).toBeGreaterThan(
      computeBreedingDurationSec(common, rare)
    );
    const legendaryDur = computeBreedingDurationSec(common, legendary);
    expect(legendaryDur).toBeGreaterThanOrEqual(45);
    expect(legendaryDur).toBeLessThanOrEqual(60);
  });

  it('charges 0 breeding fee for common/uncommon pairs and escalates for rare+', () => {
    const common = makeDog({ rarity: 'common' });
    const uncommon = makeDog({ rarity: 'uncommon' });
    const rare = makeDog({ rarity: 'rare' });
    const epic = makeDog({ rarity: 'epic' });
    const legendary = makeDog({ rarity: 'legendary' });

    expect(computeBreedingFee(common, common)).toBe(0);
    expect(computeBreedingFee(common, uncommon)).toBe(0);
    expect(computeBreedingFee(uncommon, uncommon)).toBe(0);

    const rareFee = computeBreedingFee(common, rare);
    const epicFee = computeBreedingFee(rare, epic);
    const legendaryFee = computeBreedingFee(epic, legendary);
    expect(rareFee).toBeGreaterThan(0);
    expect(epicFee).toBeGreaterThan(rareFee);
    expect(legendaryFee).toBeGreaterThan(epicFee);
  });
});

describe('computeSellValue', () => {
  it('scales with rarity, stats, vaccines, generation, ribbons, and adult stage', () => {
    const lowPuppy = makeDog({
      stage: 'puppy',
      stats: { scent: 10, strength: 10, charm: 10, health: 10 },
      rarity: 'common',
    });
    expect(computeSellValue(lowPuppy)).toBeGreaterThanOrEqual(30);
    expect(Number.isInteger(computeSellValue(lowPuppy))).toBe(true);

    const basePuppy = makeDog({ stage: 'puppy' });
    const baseAdult = makeDog({ stage: 'adult' });
    expect(computeSellValue(baseAdult)).toBeCloseTo(computeSellValue(basePuppy) * 1.25, -1);
    expect(computeSellValue(baseAdult)).toBeGreaterThan(computeSellValue(basePuppy));

    const vaccinated = makeDog({ stage: 'puppy', vaccines: ['puppy-shield', 'coat-guard'] });
    expect(computeSellValue(vaccinated) - computeSellValue(basePuppy)).toBeGreaterThanOrEqual(60);

    const gen3 = makeDog({ stage: 'puppy', generation: 3 });
    expect(computeSellValue(gen3)).toBeGreaterThan(computeSellValue(basePuppy));

    const ribboned = makeDog({ stage: 'puppy', ribbons: { fashion: 2, popularity: 1 } });
    expect(computeSellValue(ribboned)).toBeGreaterThan(computeSellValue(basePuppy));

    const legendary = makeDog({
      stage: 'adult',
      stats: { scent: 75, strength: 75, charm: 75, health: 75 },
      rarity: 'legendary',
    });
    expect(computeSellValue(legendary)).toBeGreaterThan(computeSellValue(baseAdult) * 3);
  });

  it('prevents infinite coin exploits from immediately reselling rescue dogs', () => {
    const rescue = createRescueDog('female', 1000, () => 0.99);
    expect(computeSellValue(rescue)).toBeLessThan(RESCUE_ADOPT_COST);
  });
});

describe('generateDogName', () => {
  it('picks a name from DOG_NAMES while avoiding excluded names', () => {
    const name = generateDogName(() => 0);
    expect(DOG_NAMES).toContain(name);

    const excluded = DOG_NAMES.slice(0, DOG_NAMES.length - 1);
    const lastRemaining = generateDogName(() => 0, excluded);
    expect(lastRemaining).toBe(DOG_NAMES[DOG_NAMES.length - 1]);
  });

  it('handles full exclusion gracefully without throwing', () => {
    const fallback = generateDogName(() => 0.25, DOG_NAMES);
    expect(fallback.length).toBeGreaterThan(0);
    expect(DOG_NAMES).not.toContain(fallback);
  });
});

describe('createStarterPair and createRescueDog', () => {
  it('creates an adult male & female Gen 1 starter pair with contrasting cozy looks', () => {
    const [male, female] = createStarterPair(12345);
    expect(male.sex).toBe('male');
    expect(female.sex).toBe('female');
    expect(male.stage).toBe('adult');
    expect(female.stage).toBe('adult');
    expect(male.generation).toBe(1);
    expect(female.generation).toBe(1);
    expect(male.status).toBe('idle');
    expect(female.status).toBe('idle');
    expect(male.rarity).toBe('common');
    expect(female.rarity).toBe('common');
    expect(male.id).not.toBe(female.id);
    expect(male.name).not.toBe(female.name);

    for (const dog of [male, female]) {
      for (const val of Object.values(dog.stats)) {
        expect(val).toBeGreaterThanOrEqual(20);
        expect(val).toBeLessThanOrEqual(28);
      }
    }

    expect(male.genes.coatColor).not.toBe(female.genes.coatColor);
    expect(male.genes.earStyle).not.toBe(female.genes.earStyle);
    expect(male.genes.tailStyle).not.toBe(female.genes.tailStyle);
  });

  it('creates a valid idle adult rescue dog of the requested sex', () => {
    const rescue = createRescueDog('female', 5000, makeSequenceRng([0.1, 0.3, 0.5, 0.7]));
    expect(rescue.sex).toBe('female');
    expect(rescue.stage).toBe('adult');
    expect(rescue.generation).toBe(1);
    expect(rescue.status).toBe('idle');
    expect(COAT_COLORS).toContain(rescue.genes.coatColor);
    expect(MARKINGS).toContain(rescue.genes.marking);
    expect(EAR_STYLES).toContain(rescue.genes.earStyle);
    expect(TAIL_STYLES).toContain(rescue.genes.tailStyle);
    expect(EYE_COLORS).toContain(rescue.genes.eyeColor);
  });
});

describe('breedDogs', () => {
  it('inherits parent genes without mutation when rng is above mutation cap', () => {
    const mom = makeDog({
      id: 'mom-1',
      name: 'Maple',
      sex: 'female',
      genes: {
        coatColor: 'cream',
        marking: 'spots',
        earStyle: 'pointy',
        tailStyle: 'curly',
        eyeColor: 'amber',
      },
    });
    const dad = makeDog({
      id: 'dad-1',
      name: 'Barnaby',
      sex: 'male',
      genes: {
        coatColor: 'golden',
        marking: 'tuxedo',
        earStyle: 'floppy',
        tailStyle: 'wagging',
        eyeColor: 'espresso',
      },
    });

    // rng = 0.40 is always > 0.35 max mutation chance, and < 0.5 picks mom's gene
    const { puppy, mutatedGenes } = breedDogs(mom, dad, 10000, () => 0.4);
    expect(mutatedGenes).toEqual([]);
    expect(puppy.genes).toEqual(mom.genes);
    expect(puppy.stage).toBe('puppy');
    expect(puppy.status).toBe('growing');
    expect(puppy.generation).toBe(2);
    expect(puppy.parentNames).toEqual(['Maple', 'Barnaby']);
    expect(puppy.vaccines).toEqual([]);
    expect(puppy.ribbons).toEqual({ fashion: 0, popularity: 0 });
    expect(puppy.name).not.toBe('Maple');
    expect(puppy.name).not.toBe('Barnaby');
    expect(puppy.readyAt).toBe(10000 + computeGrowthDurationSec(puppy.rarity) * 1000);
  });

  it('mutates genes into novel values and respects vaccine rarityLift + 0.35 cap', () => {
    const mom = makeDog({
      name: 'Maple',
      sex: 'female',
      vaccines: ['champion-serum', 'endurance-booster'], // 0.15 + 0.08 = 0.23
      genes: {
        coatColor: 'cream',
        marking: 'spots',
        earStyle: 'pointy',
        tailStyle: 'curly',
        eyeColor: 'amber',
      },
    });
    const dad = makeDog({
      name: 'Barnaby',
      sex: 'male',
      vaccines: ['champion-serum', 'coat-guard'], // 0.15 + 0.05 = 0.20 => total lift 0.43 + 0.10 = 0.53 -> capped 0.35
      genes: {
        coatColor: 'golden',
        marking: 'tuxedo',
        earStyle: 'floppy',
        tailStyle: 'wagging',
        eyeColor: 'espresso',
      },
    });

    // At rng = 0.01, all 5 genes mutate away from both parents
    const allMutate = breedDogs(mom, dad, 1000, () => 0.01);
    expect(allMutate.mutatedGenes).toEqual([
      'coatColor',
      'marking',
      'earStyle',
      'tailStyle',
      'eyeColor',
    ]);
    expect(allMutate.puppy.genes.coatColor).not.toBe(mom.genes.coatColor);
    expect(allMutate.puppy.genes.coatColor).not.toBe(dad.genes.coatColor);

    // At rng = 0.20, vaccinated parents (capped 0.35) mutate, while unvaccinated (0.10) do not
    const unvaxMom = makeDog({ ...mom, vaccines: [] });
    const unvaxDad = makeDog({ ...dad, vaccines: [] });
    expect(breedDogs(mom, dad, 1000, () => 0.2).mutatedGenes).toHaveLength(5);
    expect(breedDogs(unvaxMom, unvaxDad, 1000, () => 0.2).mutatedGenes).toHaveLength(0);

    // At rng = 0.36 (> 0.35 cap), even heavily vaccinated parents do not mutate
    expect(breedDogs(mom, dad, 1000, () => 0.36).mutatedGenes).toHaveLength(0);
  });

  it('applies stat floor clamp, nutrition cap, vaccine floorBonus, and nutrition carryover', () => {
    const weakMom = makeDog({
      sex: 'female',
      stats: { scent: 10, strength: 10, charm: 10, health: 10 },
      nutritionBoost: 0,
    });
    const weakDad = makeDog({
      sex: 'male',
      stats: { scent: 10, strength: 10, charm: 10, health: 10 },
      nutritionBoost: 0,
    });
    // rng = 0 gives lowest variance (-3), stats must clamp at 10
    const clamped = breedDogs(weakMom, weakDad, 2000, () => 0);
    expect(clamped.puppy.stats).toEqual({ scent: 10, strength: 10, charm: 10, health: 10 });

    const strongMom = makeDog({
      sex: 'female',
      generation: 3,
      stats: { scent: 40, strength: 40, charm: 40, health: 40 },
      vaccines: ['champion-serum'], // floorBonus 8
      nutritionBoost: 100,
    });
    const strongDad = makeDog({
      sex: 'male',
      generation: 2,
      stats: { scent: 40, strength: 40, charm: 40, health: 40 },
      vaccines: ['puppy-shield'], // floorBonus 3 -> total 11 -> * 0.5 = 5.5
      nutritionBoost: 100, // (100+100)*0.25 = 50 -> capped at 12
    });
    // rng = 0.999 gives max variance (+8)
    // Expected each stat: round(40 + 12 + 5.5 + 8) = round(65.5) = 66
    const boosted = breedDogs(strongMom, strongDad, 2000, () => 0.999);
    expect(boosted.puppy.generation).toBe(4);
    expect(boosted.puppy.nutritionBoost).toBe(20); // round(200 * 0.1)
    expect(boosted.puppy.stats).toEqual({ scent: 66, strength: 66, charm: 66, health: 66 });
    expect(boosted.puppy.rarity).toBe('epic'); // 66 * 4 = 264 -> epic
  });
});
