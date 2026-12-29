export type Sex = 'male' | 'female';
export type LifeStage = 'puppy' | 'adult';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export type DogStatus = 'idle' | 'breeding' | 'cooldown' | 'growing' | 'on_job';
export type StatKey = 'vigor' | 'charm' | 'attitude' | 'wit';

export type CoatColor =
  | 'cream'
  | 'golden'
  | 'caramel'
  | 'chocolate'
  | 'charcoal'
  | 'silver'
  | 'ginger'
  | 'snow';
export type Marking = 'solid' | 'spots' | 'tuxedo' | 'mask' | 'belly';
export type EarStyle = 'floppy' | 'pointy' | 'folded' | 'curly';
export type TailStyle = 'wagging' | 'fluffy' | 'curly' | 'bob';
export type EyeColor = 'espresso' | 'amber' | 'hazel' | 'sky';

export interface DogGenes {
  coatColor: CoatColor;
  marking: Marking;
  earStyle: EarStyle;
  tailStyle: TailStyle;
  eyeColor: EyeColor;
}

export interface DogStats {
  vigor: number;
  charm: number;
  attitude: number;
  wit: number;
}

export interface StarterTemplate {
  id: string;
  suggestedName: string;
  sex: Sex;
  breed: string;
  tagline: string;
  genes: DogGenes;
  stats: DogStats;
}

export type PhotoRarity = 'classic' | 'golden' | 'iconic';

export interface GalleryPhoto {
  id: string;
  dogId: string;
  dogName: string;
  dogSex: Sex;
  dispatchId: string;
  dispatchName: string;
  caption: string;
  rarity: PhotoRarity;
  cost: number;
  takenAt: number;
  placement?: Placement;
}

export type TrickId = 'sit' | 'shake' | 'roll_over' | 'spin' | 'moonwalk';
export type InteractAction = 'throw_ball' | 'give_treat' | 'pet' | 'walk_park';

export interface InteractActionDef {
  id: InteractAction;
  label: string;
  icon: string;
  cost: number;
  connectionGain: number;
  cooldownSec: number;
  description: string;
}

export interface TrickDef {
  id: TrickId;
  name: string;
  icon: string;
  minConnection: number;
  cost: number;
  description: string;
}

export interface WeeklyTalentShowState {
  nextAt: number;
  lastEntryAt?: number;
  lastPlacement?: Placement;
  lastDogName?: string;
  lastCoins?: number;
  lastTrickCount?: number;
}

export type AccessorySlot = 'collar' | 'ribbon';

export interface AccessoryDef {
  id: string;
  name: string;
  slot: AccessorySlot;
  icon: string;
  cost: number;
  color: string;
  accent: string;
  description: string;
}

export type InventoryItemKind = 'food' | 'vaccine';

export interface InventoryItem {
  id: string;
  kind: InventoryItemKind;
  itemId: string;
  boughtAt: number;
  expiresAt?: number;
}

export interface Dog {
  id: string;
  name: string;
  sex: Sex;
  breed: string;
  stage: LifeStage;
  generation: number;
  parentNames?: [string, string];
  genes: DogGenes;
  stats: DogStats;
  vaccines: string[];
  nutritionBoost: number;
  fedCount?: number;
  petCount?: number;
  connection?: number;
  tricks?: TrickId[];
  interactCooldowns?: Partial<Record<InteractAction, number>>;
  sick?: boolean;
  sickReason?: string;
  equippedCollar?: string;
  equippedRibbon?: string;
  rarity: Rarity;
  status: DogStatus;
  readyAt?: number;
  dispatchId?: string;
  ribbons: {
    fashion: number;
    popularity: number;
  };
  gallery?: GalleryPhoto[];
}

export interface FoodItem {
  id: string;
  name: string;
  icon: string;
  cost: number;
  description: string;
  stats: Partial<DogStats>;
  nutritionGain: number;
}

export interface VaccineItem {
  id: string;
  name: string;
  icon: string;
  cost: number;
  tier: number;
  description: string;
  stats: Partial<DogStats>;
  rarityLift: number;
  floorBonus: number;
}

export type DispatchKind = 'job' | 'contest';

export interface DispatchDef {
  id: string;
  name: string;
  kind: DispatchKind;
  icon: string;
  durationSec: number;
  basePayout: number;
  primaryStat: StatKey;
  secondaryStat?: StatKey;
  recommendedVaccinated: boolean;
  description: string;
}

export interface ActiveDispatch {
  id: string;
  dogId: string;
  dispatchId: string;
  startedAt: number;
  endsAt: number;
}

export interface ActiveBreeding {
  id: string;
  maleId: string;
  femaleId: string;
  startedAt: number;
  endsAt: number;
  feePaid: number;
}

export type Placement = '1st' | '2nd' | '3rd' | 'finalist';

export interface ContestResult {
  placement: Placement;
  score: number;
  votes: number;
  maxVotes: number;
  ribbonAwarded: 'fashion' | 'popularity' | null;
}

export interface CollectedReward {
  dispatchId: string;
  dispatchName: string;
  kind: DispatchKind;
  dogId: string;
  dogName: string;
  coins: number;
  doubled: boolean;
  contest?: ContestResult;
  photoOffers?: GalleryPhoto[];
}

export type AdMode = 'bonus' | 'crazygames' | 'poki';
export type AdPlacement = 'speed_timer' | 'double_payout' | 'free_sample';

export interface SaveState {
  version: number;
  coins: number;
  kennelLevel: number;
  kennelCapacity: number;
  dogs: Dog[];
  activeBreedings: ActiveBreeding[];
  activeDispatches: ActiveDispatch[];
  bonusCooldowns: Partial<Record<AdPlacement, number>>;
  stats: {
    puppiesBred: number;
    puppiesSold: number;
    jobsCompleted: number;
    contestsWon: number;
    totalEarned: number;
  };
  starterChosen: boolean;
  onboardingDone: boolean;
  muted: boolean;
  weeklyTalentShow?: WeeklyTalentShowState;
  inventory?: InventoryItem[];
  ownedAccessories?: string[];
  ownerXp?: number;
  ownerLevel?: number;
}
