import {
  COAT_COLORS,
  DOG_NAMES,
  EAR_STYLES,
  EYE_COLORS,
  MARKINGS,
  TAIL_STYLES,
  VACCINES,
} from './data';
import type {
  Dog,
  DogGenes,
  DogStats,
  Rarity,
  Sex,
  StatKey,
  VaccineItem,
} from './types';

const RARITY_ORDER: Record<Rarity, number> = {
  common: 0,
  uncommon: 1,
  rare: 2,
  epic: 3,
  legendary: 4,
};

const RARITY_BY_ORDER: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

const RARITY_SELL_BASE: Record<Rarity, number> = {
  common: 45,
  uncommon: 85,
  rare: 155,
  epic: 260,
  legendary: 420,
};

const BREEDING_FEES: Record<Rarity, number> = {
  common: 0,
  uncommon: 0,
  rare: 60,
  epic: 140,
  legendary: 260,
};

const BREEDING_DURATIONS_SEC: Record<Rarity, number> = {
  common: 15,
  uncommon: 15,
  rare: 28,
  epic: 42,
  legendary: 55,
};

const GROWTH_DURATIONS_SEC: Record<Rarity, number> = {
  common: 25,
  uncommon: 32,
  rare: 42,
  epic: 55,
  legendary: 70,
};

const STAT_KEYS: readonly StatKey[] = ['scent', 'strength', 'charm', 'health'];

const VACCINE_MAP: ReadonlyMap<string, VaccineItem> = new Map(
  VACCINES.map((vaccine) => [vaccine.id, vaccine])
);

function pickRandom<T>(items: readonly T[], rng: () => number): T {
  const idx = Math.max(0, Math.min(items.length - 1, Math.floor(rng() * items.length)));
  return items[idx];
}

function higherRarity(a: Rarity, b: Rarity): Rarity {
  return RARITY_BY_ORDER[Math.max(RARITY_ORDER[a], RARITY_ORDER[b])];
}

function makeDogId(now: number, rng: () => number): string {
  const suffix = Math.floor(Math.max(0, Math.min(0.999999, rng())) * 1_000_000)
    .toString(36)
    .padStart(4, '0');
  return `dog-${now}-${suffix}`;
}

export function computeRarity(stats: DogStats, vaccineCount: number): Rarity {
  const totalScore =
    stats.scent + stats.strength + stats.charm + stats.health + vaccineCount * 10;

  if (totalScore >= 280) return 'legendary';
  if (totalScore >= 210) return 'epic';
  if (totalScore >= 155) return 'rare';
  if (totalScore >= 110) return 'uncommon';
  return 'common';
}

export function computeSellValue(dog: Dog): number {
  const base = RARITY_SELL_BASE[dog.rarity];
  const statSum =
    dog.stats.scent + dog.stats.strength + dog.stats.charm + dog.stats.health;
  const statFactor = statSum * 0.2;
  const vaccineBonus = dog.vaccines.length * 30;
  const generationBonus = Math.max(0, dog.generation - 1) * 15;
  const ribbonsBonus = (dog.ribbons.fashion + dog.ribbons.popularity) * 25;
  const stageMultiplier = dog.stage === 'adult' ? 1.25 : 1;

  const raw =
    (base + statFactor + vaccineBonus + generationBonus + ribbonsBonus) * stageMultiplier;
  return Math.max(30, Math.round(raw));
}

export function computeBreedingFee(parentA: Dog, parentB: Dog): number {
  return BREEDING_FEES[higherRarity(parentA.rarity, parentB.rarity)];
}

export function computeBreedingDurationSec(parentA: Dog, parentB: Dog): number {
  return BREEDING_DURATIONS_SEC[higherRarity(parentA.rarity, parentB.rarity)];
}

export function computeGrowthDurationSec(rarity: Rarity): number {
  return GROWTH_DURATIONS_SEC[rarity];
}

export function computeCooldownDurationSec(generation: number): number {
  const normalizedGen = Math.max(1, generation);
  return Math.min(60, 25 + (normalizedGen - 1) * 5);
}

export function generateDogName(
  rng: () => number = Math.random,
  exclude: string[] = []
): string {
  const excluded = new Set(exclude.map((name) => name.toLowerCase()));
  const available = DOG_NAMES.filter((name) => !excluded.has(name.toLowerCase()));
  if (available.length > 0) {
    return pickRandom(available, rng);
  }

  const base = pickRandom(DOG_NAMES, rng);
  const suffixes = ['II', 'III', 'IV', 'Jr.'];
  for (const suffix of suffixes) {
    const candidate = `${base} ${suffix}`;
    if (!excluded.has(candidate.toLowerCase())) {
      return candidate;
    }
  }

  let n = 2;
  while (excluded.has(`${base} #${n}`.toLowerCase())) {
    n += 1;
  }
  return `${base} #${n}`;
}

export function createStarterPair(now: number = Date.now()): [Dog, Dog] {
  const maleStats: DogStats = { scent: 24, strength: 26, charm: 21, health: 23 };
  const femaleStats: DogStats = { scent: 22, strength: 20, charm: 26, health: 24 };

  const male: Dog = {
    id: `starter-male-${now}`,
    name: 'Barnaby',
    sex: 'male',
    stage: 'adult',
    generation: 1,
    genes: {
      coatColor: 'golden',
      marking: 'tuxedo',
      earStyle: 'floppy',
      tailStyle: 'wagging',
      eyeColor: 'espresso',
    },
    stats: maleStats,
    vaccines: [],
    nutritionBoost: 0,
    rarity: computeRarity(maleStats, 0),
    status: 'idle',
    ribbons: { fashion: 0, popularity: 0 },
  };

  const female: Dog = {
    id: `starter-female-${now}`,
    name: 'Maple',
    sex: 'female',
    stage: 'adult',
    generation: 1,
    genes: {
      coatColor: 'cream',
      marking: 'spots',
      earStyle: 'pointy',
      tailStyle: 'curly',
      eyeColor: 'amber',
    },
    stats: femaleStats,
    vaccines: [],
    nutritionBoost: 0,
    rarity: computeRarity(femaleStats, 0),
    status: 'idle',
    ribbons: { fashion: 0, popularity: 0 },
  };

  return [male, female];
}

export function createRescueDog(
  sex: Sex,
  now: number = Date.now(),
  rng: () => number = Math.random
): Dog {
  const rollStat = () => 16 + Math.max(0, Math.min(6, Math.floor(rng() * 7)));
  const stats: DogStats = {
    scent: rollStat(),
    strength: rollStat(),
    charm: rollStat(),
    health: rollStat(),
  };

  return {
    id: makeDogId(now, rng),
    name: generateDogName(rng),
    sex,
    stage: 'adult',
    generation: 1,
    genes: {
      coatColor: pickRandom(COAT_COLORS, rng),
      marking: pickRandom(MARKINGS, rng),
      earStyle: pickRandom(EAR_STYLES, rng),
      tailStyle: pickRandom(TAIL_STYLES, rng),
      eyeColor: pickRandom(EYE_COLORS, rng),
    },
    stats,
    vaccines: [],
    nutritionBoost: 0,
    rarity: computeRarity(stats, 0),
    status: 'idle',
    ribbons: { fashion: 0, popularity: 0 },
  };
}

function sumParentVaccineMetrics(mom: Dog, dad: Dog): {
  rarityLift: number;
  floorBonus: number;
} {
  let rarityLift = 0;
  let floorBonus = 0;

  for (const vaccineId of [...mom.vaccines, ...dad.vaccines]) {
    const vaccine = VACCINE_MAP.get(vaccineId);
    if (vaccine) {
      rarityLift += vaccine.rarityLift;
      floorBonus += vaccine.floorBonus;
    }
  }

  return { rarityLift, floorBonus };
}

function inheritGene<K extends keyof DogGenes>(
  key: K,
  pool: readonly DogGenes[K][],
  mom: Dog,
  dad: Dog,
  mutationChance: number,
  rng: () => number,
  mutatedGenes: Array<keyof DogGenes>
): DogGenes[K] {
  if (rng() < mutationChance) {
    mutatedGenes.push(key);
    const novel = pool.filter(
      (value) => value !== mom.genes[key] && value !== dad.genes[key]
    );
    return pickRandom(novel.length > 0 ? novel : pool, rng);
  }
  return rng() < 0.5 ? mom.genes[key] : dad.genes[key];
}

export function breedDogs(
  mom: Dog,
  dad: Dog,
  now: number = Date.now(),
  rng: () => number = Math.random
): { puppy: Dog; mutatedGenes: Array<keyof DogGenes> } {
  const { rarityLift, floorBonus } = sumParentVaccineMetrics(mom, dad);
  const mutationChance = Math.min(0.35, 0.1 + rarityLift);

  const mutatedGenes: Array<keyof DogGenes> = [];
  const genes: DogGenes = {
    coatColor: inheritGene('coatColor', COAT_COLORS, mom, dad, mutationChance, rng, mutatedGenes),
    marking: inheritGene('marking', MARKINGS, mom, dad, mutationChance, rng, mutatedGenes),
    earStyle: inheritGene('earStyle', EAR_STYLES, mom, dad, mutationChance, rng, mutatedGenes),
    tailStyle: inheritGene('tailStyle', TAIL_STYLES, mom, dad, mutationChance, rng, mutatedGenes),
    eyeColor: inheritGene('eyeColor', EYE_COLORS, mom, dad, mutationChance, rng, mutatedGenes),
  };

  const nutritionBonus = Math.min(
    12,
    Math.floor((mom.nutritionBoost + dad.nutritionBoost) * 0.25)
  );

  const stats: DogStats = {
    scent: 10,
    strength: 10,
    charm: 10,
    health: 10,
  };

  for (const key of STAT_KEYS) {
    const variance = Math.max(-3, Math.min(8, Math.floor(rng() * 12) - 3));
    const avg = (mom.stats[key] + dad.stats[key]) / 2;
    stats[key] = Math.max(
      10,
      Math.round(avg + nutritionBonus + floorBonus * 0.5 + variance)
    );
  }

  const rarity = computeRarity(stats, 0);
  const growthDurationSec = computeGrowthDurationSec(rarity);

  const puppy: Dog = {
    id: makeDogId(now, rng),
    name: generateDogName(rng, [mom.name, dad.name]),
    sex: rng() < 0.5 ? 'female' : 'male',
    stage: 'puppy',
    generation: Math.max(mom.generation, dad.generation) + 1,
    parentNames: [mom.name, dad.name],
    genes,
    stats,
    vaccines: [],
    nutritionBoost: Math.round((mom.nutritionBoost + dad.nutritionBoost) * 0.1),
    rarity,
    status: 'growing',
    readyAt: now + growthDurationSec * 1000,
    ribbons: { fashion: 0, popularity: 0 },
  };

  return { puppy, mutatedGenes };
}
