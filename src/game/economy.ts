import {
  DISPATCHES,
  FOODS,
  INTERACT_ACTIONS,
  KENNEL_TIERS,
  KENNEL_UPGRADE_COSTS,
  RESCUE_ADOPT_COST,
  STARTER_DOGS,
  TRICKS,
  VACCINES,
  WEEKLY_TALENT_SHOW_INTERVAL_MS,
} from './data';
import {
  breedDogs,
  computeBreedingDurationSec,
  computeBreedingFee,
  computeCooldownDurationSec,
  computeRarity,
  computeSellValue,
  createDogFromStarter,
  createRescueDog,
} from './genetics';
import type {
  CollectedReward,
  ContestResult,
  DispatchDef,
  Dog,
  DogGenes,
  GalleryPhoto,
  InteractAction,
  PhotoRarity,
  Placement,
  Rarity,
  SaveState,
  Sex,
  StatKey,
  TrickId,
} from './types';

export interface ActionResult {
  ok: boolean;
  error?: string;
  message?: string;
}

const STAT_KEYS: readonly StatKey[] = ['vigor', 'charm', 'attitude', 'wit'];

const FASHION_RARITY_BONUS: Record<Rarity, number> = {
  common: 0,
  uncommon: 6,
  rare: 14,
  epic: 24,
  legendary: 36,
};

function clampRng(rng: () => number): number {
  const val = rng();
  if (!Number.isFinite(val)) return 0.5;
  return Math.max(0, Math.min(0.999999, val));
}

function getPlacementForPerformance(performance: number): {
  placement: Placement;
  multiplier: number;
  votes: number;
} {
  if (performance >= 65) {
    return {
      placement: '1st',
      multiplier: 1.45,
      votes: Math.min(99, Math.max(82, Math.round(78 + (performance - 65) * 0.4))),
    };
  }
  if (performance >= 45) {
    return {
      placement: '2nd',
      multiplier: 1.25,
      votes: Math.min(81, Math.max(66, Math.round(66 + (performance - 45) * 0.7))),
    };
  }
  if (performance >= 30) {
    return {
      placement: '3rd',
      multiplier: 1.1,
      votes: Math.min(65, Math.max(50, Math.round(50 + (performance - 30) * 1.0))),
    };
  }
  return {
    placement: 'finalist',
    multiplier: 1.0,
    votes: Math.min(49, Math.max(25, Math.round(25 + performance * 0.8))),
  };
}

function getStarsForScore(score: number): 1 | 2 | 3 | 4 | 5 {
  if (score >= 80) return 5;
  if (score >= 60) return 4;
  if (score >= 40) return 3;
  if (score >= 22) return 2;
  return 1;
}

export function chooseStarterDog(
  state: SaveState,
  starterId: string,
  customName: string,
  now: number = Date.now()
): ActionResult & { dog?: Dog } {
  if (state.starterChosen) {
    return { ok: false, error: 'You have already chosen your free starter dog.' };
  }

  const template = STARTER_DOGS.find((s) => s.id === starterId);
  if (!template) {
    return { ok: false, error: 'Starter dog not found.' };
  }

  const dog = createDogFromStarter(template, customName, now);
  state.dogs.push(dog);
  state.starterChosen = true;
  return {
    ok: true,
    dog,
    message: `Welcome home, ${dog.name} the ${dog.breed}!`,
  };
}

export function getPuppyCareStatus(dog: Dog): {
  fed: boolean;
  vaccinated: boolean;
  pet: boolean;
  allDone: boolean;
} {
  const fed = (dog.fedCount ?? 0) > 0;
  const vaccinated = dog.vaccines.length > 0;
  const pet = (dog.petCount ?? 0) > 0;
  return { fed, vaccinated, pet, allDone: fed && vaccinated && pet };
}

export function petDog(state: SaveState, dogId: string): ActionResult {
  const dog = state.dogs.find((d) => d.id === dogId);
  if (!dog) {
    return { ok: false, error: 'Dog not found.' };
  }

  dog.petCount = (dog.petCount ?? 0) + 1;
  return {
    ok: true,
    message: `${dog.name} wagged happily! ♥`,
  };
}

export function applyFood(state: SaveState, dogId: string, foodId: string): ActionResult {
  const dog = state.dogs.find((d) => d.id === dogId);
  if (!dog) {
    return { ok: false, error: 'Dog not found.' };
  }

  const food = FOODS.find((f) => f.id === foodId);
  if (!food) {
    return { ok: false, error: 'Food item not found.' };
  }

  if (state.coins < food.cost) {
    return { ok: false, error: 'Not enough coins.' };
  }

  state.coins -= food.cost;
  for (const key of STAT_KEYS) {
    const delta = food.stats[key];
    if (delta) {
      dog.stats[key] += delta;
    }
  }
  dog.nutritionBoost += food.nutritionGain;
  dog.fedCount = (dog.fedCount ?? 0) + 1;
  dog.rarity = computeRarity(dog.stats, dog.vaccines.length);

  return { ok: true, message: `Fed ${dog.name} ${food.name}!` };
}

export function applyVaccine(
  state: SaveState,
  dogId: string,
  vaccineId: string
): ActionResult {
  const dog = state.dogs.find((d) => d.id === dogId);
  if (!dog) {
    return { ok: false, error: 'Dog not found.' };
  }

  const vaccine = VACCINES.find((v) => v.id === vaccineId);
  if (!vaccine) {
    return { ok: false, error: 'Vaccine not found.' };
  }

  if (dog.vaccines.includes(vaccine.id)) {
    return { ok: false, error: `${dog.name} already has ${vaccine.name}.` };
  }

  if (state.coins < vaccine.cost) {
    return { ok: false, error: 'Not enough coins.' };
  }

  state.coins -= vaccine.cost;
  dog.vaccines.push(vaccine.id);
  for (const key of STAT_KEYS) {
    const delta = vaccine.stats[key];
    if (delta) {
      dog.stats[key] += delta;
    }
  }
  dog.rarity = computeRarity(dog.stats, dog.vaccines.length);

  return { ok: true, message: `${dog.name} received ${vaccine.name}!` };
}

export function getJobMatchRating(
  dog: Dog,
  dispatch: DispatchDef
): { stars: 1 | 2 | 3 | 4 | 5; score: number; estimatedMin: number; estimatedMax: number } {
  const primary = dog.stats[dispatch.primaryStat];
  const baseStatScore = dispatch.secondaryStat
    ? primary * 0.65 + dog.stats[dispatch.secondaryStat] * 0.35
    : primary;

  const vaccineSoftBonus = dog.vaccines.length * 6;
  const rarityBonus =
    dispatch.id === 'fashion-show' ? FASHION_RARITY_BONUS[dog.rarity] : 0;
  const prestigeBonus =
    dispatch.id === 'popularity-contest'
      ? (dog.ribbons.fashion + dog.ribbons.popularity) * 5 +
        Math.max(0, dog.generation - 1) * 4
      : 0;

  const score = Math.round(baseStatScore + vaccineSoftBonus + rarityBonus + prestigeBonus);
  const stars = getStarsForScore(score);

  const scoreMultiplier = 0.75 + score / 60;
  const vaccinatedBonusMult =
    dispatch.recommendedVaccinated && dog.vaccines.length > 0 ? 1.15 : 1;
  const baseScaled = dispatch.basePayout * scoreMultiplier * vaccinatedBonusMult;

  if (dispatch.kind === 'contest') {
    const minMult = getPlacementForPerformance(score - 4).multiplier;
    const maxMult = getPlacementForPerformance(score + 10).multiplier;
    const estimatedMin = Math.max(10, Math.round(baseScaled * minMult * 0.95));
    const estimatedMax = Math.max(estimatedMin, Math.round(baseScaled * maxMult * 1.1));
    return { stars, score, estimatedMin, estimatedMax };
  }

  const estimatedMin = Math.max(10, Math.round(baseScaled * 0.95));
  const estimatedMax = Math.max(estimatedMin, Math.round(baseScaled * 1.1));
  return { stars, score, estimatedMin, estimatedMax };
}

export function startBreeding(
  state: SaveState,
  maleId: string,
  femaleId: string,
  now: number = Date.now()
): ActionResult {
  if (state.dogs.length + state.activeBreedings.length >= state.kennelCapacity) {
    return { ok: false, error: 'Kennel is full! Expand your kennel or sell a dog first.' };
  }

  const dogA = state.dogs.find((d) => d.id === maleId);
  const dogB = state.dogs.find((d) => d.id === femaleId);
  if (!dogA || !dogB) {
    return { ok: false, error: 'Selected dogs not found.' };
  }

  if (dogA.id === dogB.id || dogA.sex === dogB.sex) {
    return { ok: false, error: 'Breeding requires one male and one female dog.' };
  }

  const male = dogA.sex === 'male' ? dogA : dogB;
  const female = dogA.sex === 'female' ? dogA : dogB;

  if (male.stage !== 'adult' || female.stage !== 'adult') {
    return { ok: false, error: 'Only adult dogs can breed.' };
  }

  if (male.status !== 'idle' || female.status !== 'idle') {
    return { ok: false, error: 'Both dogs must be idle to breed.' };
  }

  if (male.sick || female.sick) {
    return { ok: false, error: 'Sick dogs need a Vet Clinic treatment before breeding.' };
  }

  const fee = computeBreedingFee(male, female);
  if (state.coins < fee) {
    return { ok: false, error: 'Not enough coins for breeding fee.' };
  }

  const durationSec = computeBreedingDurationSec(male, female);
  const endsAt = now + durationSec * 1000;

  state.coins -= fee;
  male.status = 'breeding';
  male.readyAt = endsAt;
  female.status = 'breeding';
  female.readyAt = endsAt;

  state.activeBreedings.push({
    id: `breed-${now}-${male.id}-${female.id}`,
    maleId: male.id,
    femaleId: female.id,
    startedAt: now,
    endsAt,
    feePaid: fee,
  });
  state.onboardingDone = true;

  return { ok: true, message: `${male.name} and ${female.name} are expecting a puppy!` };
}

export function completeBreeding(
  state: SaveState,
  breedingId: string,
  now: number = Date.now(),
  rng: () => number = Math.random
): { ok: boolean; puppy?: Dog; mutatedGenes?: Array<keyof DogGenes>; error?: string } {
  const index = state.activeBreedings.findIndex((b) => b.id === breedingId);
  if (index === -1) {
    return { ok: false, error: 'Breeding record not found.' };
  }

  const breeding = state.activeBreedings[index];
  if (now < breeding.endsAt) {
    return { ok: false, error: 'Breeding is still in progress.' };
  }

  const male = state.dogs.find((d) => d.id === breeding.maleId);
  const female = state.dogs.find((d) => d.id === breeding.femaleId);
  if (!male || !female) {
    return { ok: false, error: 'Parent dogs not found.' };
  }

  if (state.dogs.length >= state.kennelCapacity) {
    return { ok: false, error: 'Kennel is full!' };
  }

  const { puppy, mutatedGenes } = breedDogs(female, male, now, rng);
  if (state.dogs.some((d) => d.id === puppy.id)) {
    puppy.id = `${puppy.id}-${state.dogs.length}`;
  }

  state.dogs.push(puppy);
  state.activeBreedings.splice(index, 1);

  male.status = 'cooldown';
  male.readyAt = now + computeCooldownDurationSec(male.generation) * 1000;
  female.status = 'cooldown';
  female.readyAt = now + computeCooldownDurationSec(female.generation) * 1000;

  state.stats.puppiesBred += 1;

  return { ok: true, puppy, mutatedGenes };
}

export function resolvePuppy(
  state: SaveState,
  puppyId: string,
  action: 'raise' | 'sell'
): ActionResult {
  const puppy = state.dogs.find((d) => d.id === puppyId);
  if (!puppy) {
    return { ok: false, error: 'Puppy not found.' };
  }

  if (action === 'raise') {
    state.onboardingDone = true;
    return { ok: true, message: `${puppy.name} is staying in the kennel!` };
  }

  const sold = sellDog(state, puppyId);
  if (sold.ok) {
    state.onboardingDone = true;
  }
  return sold;
}

export function startDispatch(
  state: SaveState,
  dogId: string,
  dispatchId: string,
  now: number = Date.now()
): ActionResult {
  const dog = state.dogs.find((d) => d.id === dogId);
  if (!dog) {
    return { ok: false, error: 'Dog not found.' };
  }

  const dispatch = DISPATCHES.find((d) => d.id === dispatchId);
  if (!dispatch) {
    return { ok: false, error: 'Dispatch not found.' };
  }

  if (dog.stage !== 'adult') {
    return { ok: false, error: 'Only adult dogs can go on jobs or contests.' };
  }

  if (dog.status !== 'idle') {
    return { ok: false, error: `${dog.name} is currently busy.` };
  }

  if (dog.sick) {
    return { ok: false, error: `${dog.name} is feeling unwell! Visit the Vet Clinic first.` };
  }

  if (state.activeDispatches.some((d) => d.dispatchId === dispatchId)) {
    return { ok: false, error: `${dispatch.name} already has a dog assigned.` };
  }

  const endsAt = now + dispatch.durationSec * 1000;
  dog.status = 'on_job';
  dog.readyAt = endsAt;
  dog.dispatchId = dispatch.id;

  state.activeDispatches.push({
    id: `dispatch-${now}-${dispatch.id}-${dog.id}`,
    dogId: dog.id,
    dispatchId: dispatch.id,
    startedAt: now,
    endsAt,
  });
  state.onboardingDone = true;

  return { ok: true, message: `${dog.name} started ${dispatch.name}!` };
}

export function collectDispatch(
  state: SaveState,
  activeDispatchId: string,
  doubled: boolean = false,
  now: number = Date.now(),
  rng: () => number = Math.random
): { ok: boolean; reward?: CollectedReward; error?: string } {
  const index = state.activeDispatches.findIndex((d) => d.id === activeDispatchId);
  if (index === -1) {
    return { ok: false, error: 'Active dispatch not found.' };
  }

  const active = state.activeDispatches[index];
  if (now < active.endsAt) {
    return { ok: false, error: 'Dispatch is not finished yet.' };
  }

  const dog = state.dogs.find((d) => d.id === active.dogId);
  const dispatch = DISPATCHES.find((d) => d.id === active.dispatchId);
  if (!dog || !dispatch) {
    return { ok: false, error: 'Dispatch details not found.' };
  }

  const { score } = getJobMatchRating(dog, dispatch);
  const scoreMultiplier = 0.75 + score / 60;
  const vaccinatedBonusMult =
    dispatch.recommendedVaccinated && dog.vaccines.length > 0 ? 1.15 : 1;
  const roll = clampRng(rng);
  const varianceMult = 0.95 + roll * 0.15;

  let contest: ContestResult | undefined;
  let placementMult = 1;

  if (dispatch.kind === 'contest') {
    const perfRoll = Math.round(clampRng(rng) * 14) - 4;
    const performance = score + perfRoll;
    const { placement, multiplier, votes } = getPlacementForPerformance(performance);
    placementMult = multiplier;

    const ribbonType: 'fashion' | 'popularity' =
      dispatch.id === 'fashion-show' ? 'fashion' : 'popularity';
    const ribbonAwarded =
      placement === '1st' || placement === '2nd' || placement === '3rd' ? ribbonType : null;

    contest = {
      placement,
      score,
      votes,
      maxVotes: 100,
      ribbonAwarded,
    };

    if (ribbonAwarded) {
      dog.ribbons[ribbonAwarded] += 1;
      state.stats.contestsWon += 1;
    }
  } else {
    state.stats.jobsCompleted += 1;
  }

  let coins = Math.max(
    10,
    Math.round(
      dispatch.basePayout * scoreMultiplier * vaccinatedBonusMult * placementMult * varianceMult
    )
  );
  if (doubled) {
    coins *= 2;
  }

  state.activeDispatches.splice(index, 1);
  dog.status = 'cooldown';
  dog.readyAt = now + dispatch.durationSec * 10 * 1000;
  delete dog.dispatchId;

  state.coins += coins;
  state.stats.totalEarned += coins;

  const photoOffers = generatePhotoOffers(dog, dispatch, coins, now, contest);

  const reward: CollectedReward = {
    dispatchId: dispatch.id,
    dispatchName: dispatch.name,
    kind: dispatch.kind,
    dogId: dog.id,
    dogName: dog.name,
    coins,
    doubled,
    ...(contest ? { contest } : {}),
    photoOffers,
  };

  return { ok: true, reward };
}

const PHOTO_CAPTIONS: Record<string, Record<PhotoRarity, string>> = {
  'fashion-show': {
    classic: 'Red Carpet Smile',
    golden: 'Spotlight Runway Strut',
    iconic: 'Cover Star Finale',
  },
  'popularity-contest': {
    classic: 'Fan Wave Moment',
    golden: 'Heart Stealer Pose',
    iconic: 'Standing Ovation',
  },
  'k9-scent': {
    classic: 'Happy Sniffing Trail',
    golden: 'Golden Treat Found',
    iconic: 'Master Detective Leap',
  },
  'sled-pull': {
    classic: 'Snowy Trail Grin',
    golden: 'Powder Dash Shot',
    iconic: 'Alpine Legend Sprint',
  },
  'search-rescue': {
    classic: 'Trail Scout Smile',
    golden: 'Pinewood Summit Pose',
    iconic: 'Heroic Horizon Shot',
  },
};

export function generatePhotoOffers(
  dog: Dog,
  dispatch: DispatchDef,
  earnedCoins: number,
  now: number,
  contest?: ContestResult
): GalleryPhoto[] {
  const captions = PHOTO_CAPTIONS[dispatch.id] ?? {
    classic: 'Happy Candid',
    golden: 'Best Moment',
    iconic: 'Iconic Keepsake',
  };
  const tiers: Array<{ rarity: PhotoRarity; mult: number; minCost: number }> = [
    { rarity: 'classic', mult: 0.4, minCost: 30 },
    { rarity: 'golden', mult: 0.85, minCost: 65 },
    { rarity: 'iconic', mult: 1.5, minCost: 125 },
  ];

  return tiers.map(({ rarity, mult, minCost }, idx) => ({
    id: `photo-${dog.id}-${dispatch.id}-${now}-${idx}`,
    dogId: dog.id,
    dogName: dog.name,
    dogSex: dog.sex,
    dispatchId: dispatch.id,
    dispatchName: dispatch.name,
    caption: captions[rarity],
    rarity,
    cost: Math.max(minCost, Math.round((earnedCoins * mult) / 5) * 5),
    takenAt: now,
    ...(contest ? { placement: contest.placement } : {}),
  }));
}

export function buyGalleryPhoto(
  state: SaveState,
  dogId: string,
  photo: GalleryPhoto
): ActionResult {
  const dog = state.dogs.find((d) => d.id === dogId);
  if (!dog) {
    return { ok: false, error: 'Dog not found.' };
  }

  const gallery = dog.gallery ?? [];
  if (gallery.some((p) => p.id === photo.id)) {
    return { ok: false, error: 'Photo is already in gallery.' };
  }

  if (state.coins < photo.cost) {
    return { ok: false, error: `Need ${photo.cost} coins to buy this shot.` };
  }

  state.coins -= photo.cost;
  dog.gallery = [...gallery, photo];
  return {
    ok: true,
    message: `Saved "${photo.caption}" to ${dog.name}'s gallery!`,
  };
}

export function upgradeKennel(state: SaveState): ActionResult {
  if (state.kennelLevel >= KENNEL_UPGRADE_COSTS.length) {
    return { ok: false, error: 'Kennel is already at maximum capacity.' };
  }

  const cost = KENNEL_UPGRADE_COSTS[state.kennelLevel];
  if (state.coins < cost) {
    return { ok: false, error: 'Not enough coins to upgrade kennel.' };
  }

  state.coins -= cost;
  state.kennelLevel += 1;
  state.kennelCapacity = KENNEL_TIERS[state.kennelLevel];

  return { ok: true, message: `Kennel expanded to ${state.kennelCapacity} slots!` };
}

export function getSellWarning(state: SaveState, dogId: string): string | null {
  const dog = state.dogs.find((d) => d.id === dogId);
  if (!dog) return null;

  const isHighRarity =
    dog.rarity === 'rare' || dog.rarity === 'epic' || dog.rarity === 'legendary';
  const isLastAdultOfSex =
    dog.stage === 'adult' &&
    state.dogs.filter((d) => d.stage === 'adult' && d.sex === dog.sex).length <= 1;

  if (isHighRarity && isLastAdultOfSex) {
    return `${dog.name} is a ${dog.rarity} dog and your last adult ${dog.sex}! Selling them will pause breeding.`;
  }
  if (isHighRarity) {
    return `${dog.name} is a ${dog.rarity} dog — are you sure you want to sell?`;
  }
  if (isLastAdultOfSex) {
    return `${dog.name} is your last adult ${dog.sex}. You won't be able to breed until you raise or adopt another ${dog.sex}.`;
  }
  return null;
}

export function sellDog(
  state: SaveState,
  dogId: string
): ActionResult & { coinsEarned?: number } {
  const index = state.dogs.findIndex((d) => d.id === dogId);
  if (index === -1) {
    return { ok: false, error: 'Dog not found.' };
  }

  const dog = state.dogs[index];
  if (dog.status === 'breeding' || dog.status === 'on_job') {
    return {
      ok: false,
      error: `Cannot sell ${dog.name} while ${dog.status === 'breeding' ? 'breeding' : 'on a dispatch'}.`,
    };
  }

  const coinsEarned = computeSellValue(dog);
  state.coins += coinsEarned;
  state.stats.puppiesSold += 1;
  state.stats.totalEarned += coinsEarned;
  state.dogs.splice(index, 1);

  return { ok: true, coinsEarned, message: `Sold ${dog.name} for ${coinsEarned} coins.` };
}

export function adoptDog(
  state: SaveState,
  sex: Sex,
  now: number = Date.now(),
  rng: () => number = Math.random
): ActionResult & { dog?: Dog } {
  if (state.dogs.length + state.activeBreedings.length >= state.kennelCapacity) {
    return { ok: false, error: 'Kennel is full!' };
  }

  if (state.coins < RESCUE_ADOPT_COST) {
    return { ok: false, error: 'Not enough coins to adopt a rescue dog.' };
  }

  const dog = createRescueDog(sex, now, rng, state.ownerLevel ?? 1);
  if (state.dogs.some((d) => d.id === dog.id)) {
    dog.id = `${dog.id}-${state.dogs.length}`;
  }

  state.coins -= RESCUE_ADOPT_COST;
  state.dogs.push(dog);

  return { ok: true, dog, message: `Adopted ${dog.name}!` };
}

export function tickState(
  state: SaveState,
  now: number = Date.now()
): {
  maturedIds: string[];
  cooldownDoneIds: string[];
  readyBreedingIds: string[];
  readyDispatchIds: string[];
} {
  const maturedIds: string[] = [];
  const cooldownDoneIds: string[] = [];

  for (const dog of state.dogs) {
    if (dog.readyAt === undefined || now < dog.readyAt) continue;

    if (dog.status === 'growing') {
      if (!getPuppyCareStatus(dog).allDone) continue;
      dog.stage = 'adult';
      dog.status = 'idle';
      delete dog.readyAt;
      maturedIds.push(dog.id);
    } else if (dog.status === 'cooldown') {
      dog.status = 'idle';
      delete dog.readyAt;
      cooldownDoneIds.push(dog.id);
    }
  }

  const readyBreedingIds = state.activeBreedings
    .filter((b) => now >= b.endsAt)
    .map((b) => b.id);

  const readyDispatchIds = state.activeDispatches
    .filter((d) => now >= d.endsAt)
    .map((d) => d.id);

  return { maturedIds, cooldownDoneIds, readyBreedingIds, readyDispatchIds };
}

export function speedUpTimer(
  state: SaveState,
  targetType: 'breeding' | 'growth' | 'dispatch' | 'cooldown',
  id: string,
  now: number = Date.now()
): ActionResult {
  if (targetType === 'breeding') {
    const breeding = state.activeBreedings.find((b) => b.id === id);
    if (!breeding) {
      return { ok: false, error: 'Active breeding not found.' };
    }
    breeding.endsAt = now;
    for (const parentId of [breeding.maleId, breeding.femaleId]) {
      const parent = state.dogs.find((d) => d.id === parentId);
      if (parent && parent.status === 'breeding') {
        parent.readyAt = now;
      }
    }
    return { ok: true, message: 'Breeding timer completed!' };
  }

  if (targetType === 'dispatch') {
    const dispatch = state.activeDispatches.find((d) => d.id === id);
    if (!dispatch) {
      return { ok: false, error: 'Active dispatch not found.' };
    }
    dispatch.endsAt = now;
    const dog = state.dogs.find((d) => d.id === dispatch.dogId);
    if (dog && dog.status === 'on_job') {
      dog.readyAt = now;
    }
    return { ok: true, message: 'Dispatch timer completed!' };
  }

  if (targetType === 'growth') {
    const dog = state.dogs.find((d) => d.id === id);
    if (!dog || dog.status !== 'growing') {
      return { ok: false, error: 'Growing puppy not found.' };
    }
    dog.readyAt = now;
    const res = tickState(state, now);
    if (res.maturedIds.includes(dog.id)) {
      return { ok: true, message: `${dog.name} grew into an adult!` };
    }
    const care = getPuppyCareStatus(dog);
    const missing: string[] = [];
    if (!care.fed) missing.push('Fed');
    if (!care.vaccinated) missing.push('Vaccinated');
    if (!care.pet) missing.push('Pet');
    return {
      ok: true,
      message: `${dog.name}'s timer is ready! Finish care: ${missing.join(', ')}.`,
    };
  }

  if (targetType === 'cooldown') {
    const dog = state.dogs.find((d) => d.id === id);
    if (!dog || dog.status !== 'cooldown') {
      return { ok: false, error: 'Dog is not on cooldown.' };
    }
    dog.readyAt = now;
    tickState(state, now);
    return { ok: true, message: `${dog.name} is ready!` };
  }

  return { ok: false, error: 'Unknown timer type.' };
}

export function getInteractCooldownRemainingMs(
  dog: Dog,
  action: InteractAction,
  now: number = Date.now()
): number {
  const readyAt = dog.interactCooldowns?.[action];
  if (typeof readyAt !== 'number' || !Number.isFinite(readyAt)) return 0;
  return Math.max(0, readyAt - now);
}

export function interactWithDog(
  state: SaveState,
  dogId: string,
  action: InteractAction,
  now: number = Date.now()
): ActionResult & { connectionGain?: number; newConnection?: number } {
  const dog = state.dogs.find((d) => d.id === dogId);
  if (!dog) {
    return { ok: false, error: 'Dog not found.' };
  }

  const def = INTERACT_ACTIONS.find((a) => a.id === action);
  if (!def) {
    return { ok: false, error: 'Unknown interaction.' };
  }

  const remain = getInteractCooldownRemainingMs(dog, action, now);
  if (remain > 0) {
    return { ok: false, error: `${dog.name} needs a break before ${def.label.toLowerCase()} again.` };
  }

  if (state.coins < def.cost) {
    return { ok: false, error: `Need ${def.cost} coins for ${def.label}.` };
  }

  state.coins -= def.cost;
  const prevConn = dog.connection ?? 0;
  const newConnection = Math.min(100, prevConn + def.connectionGain);
  dog.connection = newConnection;
  if (action === 'pet') {
    dog.petCount = (dog.petCount ?? 0) + 1;
  }
  dog.interactCooldowns = {
    ...(dog.interactCooldowns ?? {}),
    [action]: now + def.cooldownSec * 1000,
  };

  const verb =
    action === 'walk_park'
      ? `loved strolling to the park with you!`
      : action === 'throw_ball'
        ? `happily chased the ball!`
        : action === 'give_treat'
          ? `munched the treat happily!`
          : `nuzzled happily into your hand!`;

  return {
    ok: true,
    connectionGain: newConnection - prevConn,
    newConnection,
    message: `${dog.name} ${verb} (+${def.connectionGain} Connection)`,
  };
}

export function learnTrick(
  state: SaveState,
  dogId: string,
  trickId: TrickId
): ActionResult {
  const dog = state.dogs.find((d) => d.id === dogId);
  if (!dog) {
    return { ok: false, error: 'Dog not found.' };
  }

  const trick = TRICKS.find((t) => t.id === trickId);
  if (!trick) {
    return { ok: false, error: 'Trick not found.' };
  }

  const owned = dog.tricks ?? [];
  if (owned.includes(trickId)) {
    return { ok: false, error: `${dog.name} already knows ${trick.name}!` };
  }

  const conn = dog.connection ?? 0;
  if (conn < trick.minConnection) {
    return {
      ok: false,
      error: `Needs ${trick.minConnection} Connection to learn ${trick.name} (currently ${conn}).`,
    };
  }

  if (state.coins < trick.cost) {
    return { ok: false, error: `Need ${trick.cost} coins to teach ${trick.name}.` };
  }

  state.coins -= trick.cost;
  dog.tricks = [...owned, trickId];

  return {
    ok: true,
    message: `${dog.name} learned ${trick.name}! ${trick.icon}`,
  };
}

export function enterWeeklyTalentShow(
  state: SaveState,
  dogId: string,
  now: number = Date.now(),
  rng: () => number = Math.random
): { ok: boolean; reward?: CollectedReward; error?: string } {
  const dog = state.dogs.find((d) => d.id === dogId);
  if (!dog) {
    return { ok: false, error: 'Dog not found.' };
  }

  if (dog.stage !== 'adult') {
    return { ok: false, error: 'Only adult dogs can enter the Weekly Talent Show.' };
  }

  if (dog.status !== 'idle') {
    return { ok: false, error: `${dog.name} is currently busy or resting.` };
  }

  if (dog.sick) {
    return { ok: false, error: `${dog.name} is feeling unwell! Visit the Vet Clinic first.` };
  }

  const tricks = dog.tricks ?? [];
  if (tricks.length === 0) {
    return {
      ok: false,
      error: `${dog.name} must learn at least 1 trick in Playroom first!`,
    };
  }

  const nextAt = state.weeklyTalentShow?.nextAt ?? 0;
  if (now < nextAt) {
    return { ok: false, error: 'Weekly Talent Show is on cooldown until next week.' };
  }

  const conn = dog.connection ?? 0;
  const statScore = (dog.stats.charm + dog.stats.wit + dog.stats.attitude) / 3;
  const performance = Math.round(
    tricks.length * 16 + conn * 0.4 + statScore * 0.5 + (clampRng(rng) * 10 - 3)
  );
  const { placement, multiplier, votes } = getPlacementForPerformance(performance);

  const basePrize = 220 + tricks.length * 90;
  const coins = Math.round(basePrize * multiplier);
  const ribbonAwarded: 'popularity' | null =
    placement === '1st' || placement === '2nd' || placement === '3rd' ? 'popularity' : null;

  const contest: ContestResult = {
    placement,
    score: performance,
    votes,
    maxVotes: 100,
    ribbonAwarded,
  };

  if (ribbonAwarded) {
    dog.ribbons.popularity += 1;
    state.stats.contestsWon += 1;
  }

  state.coins += coins;
  state.stats.totalEarned += coins;
  state.weeklyTalentShow = {
    nextAt: now + WEEKLY_TALENT_SHOW_INTERVAL_MS,
    lastEntryAt: now,
    lastPlacement: placement,
    lastDogName: dog.name,
    lastCoins: coins,
    lastTrickCount: tricks.length,
  };

  const talentDef: DispatchDef = {
    id: 'popularity-contest',
    name: 'Weekly Talent Show',
    kind: 'contest',
    icon: '🌟',
    durationSec: 0,
    basePayout: basePrize,
    primaryStat: 'charm',
    secondaryStat: 'wit',
    recommendedVaccinated: false,
    description: 'Grand weekly stage showcasing tricks & owner bond!',
  };

  const photoOffers = generatePhotoOffers(dog, talentDef, coins, now, contest).map(
    (photo, idx) => ({
      ...photo,
      id: `talent-photo-${dog.id}-${now}-${idx}`,
      dispatchName: 'Weekly Talent Show',
      caption:
        idx === 0
          ? 'Stage Bow Smile'
          : idx === 1
            ? 'Signature Trick Flash'
            : 'Weekly Champion Spotlight',
    })
  );

  return {
    ok: true,
    reward: {
      dispatchId: 'weekly-talent-show',
      dispatchName: 'Weekly Talent Show',
      kind: 'contest',
      dogId: dog.id,
      dogName: dog.name,
      coins,
      doubled: false,
      contest,
      photoOffers,
    },
  };
}

