import type {
  AccessoryDef,
  CoatColor,
  DispatchDef,
  EarStyle,
  EyeColor,
  FoodItem,
  InteractActionDef,
  Marking,
  StarterTemplate,
  TailStyle,
  TrickDef,
  VaccineItem,
} from './types';

export const FOODS: FoodItem[] = [
  {
    id: 'classic-kibble',
    name: 'Classic Crunch Kibble',
    icon: '🥣',
    cost: 25,
    description: 'Wholesome everyday crunch for steady vigor and upbeat attitude.',
    stats: { vigor: 3, attitude: 2 },
    nutritionGain: 1,
  },
  {
    id: 'salmon-bites',
    name: 'Salmon Gloss Bites',
    icon: '🐟',
    cost: 55,
    description: 'Omega-rich treats that brighten charm and sharpen quick wit.',
    stats: { charm: 5, wit: 4 },
    nutritionGain: 2,
  },
  {
    id: 'alpine-stew',
    name: 'Alpine Power Stew',
    icon: '🍲',
    cost: 65,
    description: 'Hearty mountain meal built for trail vigor and bold attitude.',
    stats: { vigor: 6, attitude: 4 },
    nutritionGain: 2,
  },
  {
    id: 'berry-shine',
    name: 'Berry Shine Mix',
    icon: '🫐',
    cost: 85,
    description: 'Show-prep superfruit blend for stage charm and confident poise.',
    stats: { charm: 8, attitude: 2 },
    nutritionGain: 3,
  },
  {
    id: 'royal-truffle',
    name: 'Royal Truffle Feast',
    icon: '👑',
    cost: 160,
    description: 'Gourmet kennel delicacy that boosts every attribute and puppy heritage.',
    stats: { vigor: 6, charm: 6, attitude: 6, wit: 6 },
    nutritionGain: 5,
  },
];

export const VACCINES: VaccineItem[] = [
  {
    id: 'puppy-shield',
    name: 'Puppy Starter Shield',
    icon: '🛡️',
    cost: 70,
    tier: 1,
    description: 'Core wellness shield that guards vigor and lifts puppy stat floors.',
    stats: { vigor: 6 },
    rarityLift: 0.03,
    floorBonus: 3,
  },
  {
    id: 'coat-guard',
    name: 'Coat Guard Vaccine',
    icon: '✨',
    cost: 140,
    tier: 2,
    description: 'Protects coat luster and charm while adding +5% rare bloodline lift.',
    stats: { charm: 6, attitude: 6 },
    rarityLift: 0.05,
    floorBonus: 4,
  },
  {
    id: 'endurance-booster',
    name: 'Endurance Booster',
    icon: '⚡',
    cost: 240,
    tier: 3,
    description: 'Builds working-dog vigor and sharp wit for demanding shifts.',
    stats: { vigor: 8, wit: 8 },
    rarityLift: 0.08,
    floorBonus: 5,
  },
  {
    id: 'champion-serum',
    name: 'Champion Bloodline Serum',
    icon: '💎',
    cost: 420,
    tier: 4,
    description: 'Premier kennel care that elevates all attributes and rare puppy odds.',
    stats: { vigor: 8, charm: 8, attitude: 8, wit: 8 },
    rarityLift: 0.15,
    floorBonus: 8,
  },
];

export const DISPATCHES: DispatchDef[] = [
  {
    id: 'k9-scent',
    name: 'K9 Scent Squad',
    kind: 'job',
    icon: '🔍',
    durationSec: 18,
    basePayout: 38,
    primaryStat: 'wit',
    recommendedVaccinated: false,
    description: 'Sniff out lost mail parcels and hidden treats at the town depot.',
  },
  {
    id: 'sled-pull',
    name: 'Snow Sled Pull',
    kind: 'job',
    icon: '🛷',
    durationSec: 24,
    basePayout: 52,
    primaryStat: 'vigor',
    recommendedVaccinated: false,
    description: 'Haul cozy supply crates across brisk pinewood trails.',
  },
  {
    id: 'search-rescue',
    name: 'Search & Rescue',
    kind: 'job',
    icon: '🦺',
    durationSec: 35,
    basePayout: 85,
    primaryStat: 'wit',
    secondaryStat: 'vigor',
    recommendedVaccinated: true,
    description: 'Guide lost hikers safely back to lodge camp. Vaccinated dogs earn a bonus!',
  },
  {
    id: 'fashion-show',
    name: 'Gala Night Fashion Show',
    kind: 'contest',
    icon: '🎀',
    durationSec: 28,
    basePayout: 75,
    primaryStat: 'charm',
    secondaryStat: 'attitude',
    recommendedVaccinated: true,
    description: 'Dress to impress and walk the sunlit gala runway for podium ribbons and prize coins.',
  },
  {
    id: 'popularity-contest',
    name: 'Popularity Contest',
    kind: 'contest',
    icon: '🏆',
    durationSec: 40,
    basePayout: 115,
    primaryStat: 'charm',
    secondaryStat: 'attitude',
    recommendedVaccinated: true,
    description: 'Win over cheering judges and crowd votes for grand kennel prestige.',
  },
];

export const KENNEL_TIERS: number[] = [4, 6, 8, 10, 12, 16];

export const KENNEL_UPGRADE_COSTS: number[] = [220, 480, 900, 1600, 2800];

export const COAT_COLORS: CoatColor[] = [
  'cream',
  'golden',
  'caramel',
  'chocolate',
  'charcoal',
  'silver',
  'ginger',
  'snow',
];

export const MARKINGS: Marking[] = ['solid', 'spots', 'tuxedo', 'mask', 'belly'];

export const EAR_STYLES: EarStyle[] = ['floppy', 'pointy', 'folded', 'curly'];

export const TAIL_STYLES: TailStyle[] = ['wagging', 'fluffy', 'curly', 'bob'];

export const EYE_COLORS: EyeColor[] = ['espresso', 'amber', 'hazel', 'sky'];

export const DOG_NAMES: string[] = [
  'Biscuit',
  'Maple',
  'Clover',
  'Barnaby',
  'Mochi',
  'Pepper',
  'Waffles',
  'Hazel',
  'Cinnamon',
  'Ollie',
  'Daisy',
  'Toby',
  'Nutmeg',
  'Scout',
  'Poppy',
  'Roscoe',
  'Honey',
  'Bruno',
  'Buttercup',
  'Chester',
  'Penny',
  'Milo',
  'Willow',
  'Archie',
  'Ginger',
  'Jasper',
  'Olive',
  'Theo',
  'Juniper',
  'Louie',
  'Peaches',
  'Cooper',
  'Sunny',
  'Winston',
  'Brioche',
  'Teddy',
  'Acorn',
  'Pebble',
  'Pumpkin',
  'Barnacle',
  'Truffle',
  'Clove',
  'Marley',
  'Pippin',
];

export const RESCUE_ADOPT_COST = 80;

export const COMMON_BREEDS: string[] = [
  'Golden Retriever',
  'Siberian Husky',
  'Pembroke Corgi',
  'Beagle',
  'French Bulldog',
  'Toy Poodle',
  'Labrador Retriever',
  'Shiba Inu',
  'Pomeranian',
  'Dachshund',
];

export interface BreedUnlockEntry {
  breed: string;
  unlockLevel: number;
}

export const BREED_UNLOCK_LEVELS: BreedUnlockEntry[] = [
  ...COMMON_BREEDS.map((breed) => ({ breed, unlockLevel: 1 })),
  { breed: 'Samoyed', unlockLevel: 2 },
  { breed: 'Australian Shepherd', unlockLevel: 2 },
  { breed: 'Border Collie', unlockLevel: 3 },
  { breed: 'Cavalier King Charles', unlockLevel: 3 },
  { breed: 'Akita Inu', unlockLevel: 4 },
  { breed: 'Cocker Spaniel', unlockLevel: 4 },
  { breed: 'Chow Chow', unlockLevel: 5 },
  { breed: 'Alaskan Malamute', unlockLevel: 5 },
];

export const STARTER_DOGS: StarterTemplate[] = [
  // 5 Male Starters
  {
    id: 'starter-m-golden',
    suggestedName: 'Max',
    sex: 'male',
    breed: 'Golden Retriever',
    tagline: 'Loyal all-rounder with warm charm and eager brains.',
    genes: {
      coatColor: 'golden',
      marking: 'belly',
      earStyle: 'floppy',
      tailStyle: 'fluffy',
      eyeColor: 'amber',
    },
    stats: { vigor: 26, charm: 27, attitude: 20, wit: 25 },
  },
  {
    id: 'starter-m-husky',
    suggestedName: 'Koda',
    sex: 'male',
    breed: 'Siberian Husky',
    tagline: 'High-vigor trail runner built for snow sledding.',
    genes: {
      coatColor: 'silver',
      marking: 'mask',
      earStyle: 'pointy',
      tailStyle: 'curly',
      eyeColor: 'sky',
    },
    stats: { vigor: 30, charm: 22, attitude: 26, wit: 20 },
  },
  {
    id: 'starter-m-corgi',
    suggestedName: 'Teddy',
    sex: 'male',
    breed: 'Pembroke Corgi',
    tagline: 'Spunky crowd-pleaser packed with charm and sass.',
    genes: {
      coatColor: 'ginger',
      marking: 'tuxedo',
      earStyle: 'pointy',
      tailStyle: 'bob',
      eyeColor: 'espresso',
    },
    stats: { vigor: 21, charm: 29, attitude: 26, wit: 22 },
  },
  {
    id: 'starter-m-beagle',
    suggestedName: 'Scout',
    sex: 'male',
    breed: 'Beagle',
    tagline: 'Razor-sharp wit for K9 Scent Squad and rescue runs.',
    genes: {
      coatColor: 'caramel',
      marking: 'spots',
      earStyle: 'floppy',
      tailStyle: 'wagging',
      eyeColor: 'hazel',
    },
    stats: { vigor: 25, charm: 21, attitude: 22, wit: 30 },
  },
  {
    id: 'starter-m-frenchie',
    suggestedName: 'Bruno',
    sex: 'male',
    breed: 'French Bulldog',
    tagline: 'Unstoppable attitude born to steal the runway.',
    genes: {
      coatColor: 'charcoal',
      marking: 'tuxedo',
      earStyle: 'folded',
      tailStyle: 'bob',
      eyeColor: 'espresso',
    },
    stats: { vigor: 23, charm: 25, attitude: 30, wit: 20 },
  },
  {
    id: 'starter-m-pom',
    suggestedName: 'Pip',
    sex: 'male',
    breed: 'Pomeranian',
    tagline: 'Fluffy dapper gent with dazzling charm and runway flair.',
    genes: {
      coatColor: 'cream',
      marking: 'belly',
      earStyle: 'pointy',
      tailStyle: 'fluffy',
      eyeColor: 'amber',
    },
    stats: { vigor: 20, charm: 30, attitude: 27, wit: 21 },
  },

  // 5 Female Starters
  {
    id: 'starter-f-poodle',
    suggestedName: 'Bella',
    sex: 'female',
    breed: 'Toy Poodle',
    tagline: 'Natural fashion icon with silky curls and poise.',
    genes: {
      coatColor: 'cream',
      marking: 'solid',
      earStyle: 'curly',
      tailStyle: 'curly',
      eyeColor: 'espresso',
    },
    stats: { vigor: 20, charm: 30, attitude: 24, wit: 24 },
  },
  {
    id: 'starter-f-lab',
    suggestedName: 'Daisy',
    sex: 'female',
    breed: 'Labrador Retriever',
    tagline: 'Boundless vigor and steady heart for any working job.',
    genes: {
      coatColor: 'chocolate',
      marking: 'solid',
      earStyle: 'floppy',
      tailStyle: 'wagging',
      eyeColor: 'amber',
    },
    stats: { vigor: 29, charm: 24, attitude: 21, wit: 24 },
  },
  {
    id: 'starter-f-shiba',
    suggestedName: 'Mochi',
    sex: 'female',
    breed: 'Shiba Inu',
    tagline: 'Bold attitude and quick wits with an iconic curled tail.',
    genes: {
      coatColor: 'ginger',
      marking: 'belly',
      earStyle: 'pointy',
      tailStyle: 'curly',
      eyeColor: 'amber',
    },
    stats: { vigor: 22, charm: 23, attitude: 28, wit: 25 },
  },
  {
    id: 'starter-f-pom',
    suggestedName: 'Lulu',
    sex: 'female',
    breed: 'Pomeranian',
    tagline: 'Fluffy cloud of pure charm ready for popularity wins.',
    genes: {
      coatColor: 'snow',
      marking: 'solid',
      earStyle: 'pointy',
      tailStyle: 'fluffy',
      eyeColor: 'sky',
    },
    stats: { vigor: 19, charm: 31, attitude: 26, wit: 22 },
  },
  {
    id: 'starter-f-dachshund',
    suggestedName: 'Pepper',
    sex: 'female',
    breed: 'Dachshund',
    tagline: 'Clever little tracker with big heart and sharp wit.',
    genes: {
      coatColor: 'chocolate',
      marking: 'belly',
      earStyle: 'floppy',
      tailStyle: 'wagging',
      eyeColor: 'hazel',
    },
    stats: { vigor: 24, charm: 22, attitude: 23, wit: 29 },
  },
];

export const WEEKLY_TALENT_SHOW_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000;

export const INTERACT_ACTIONS: InteractActionDef[] = [
  {
    id: 'pet',
    label: 'Gentle Pet',
    icon: '🤚',
    cost: 0,
    connectionGain: 4,
    cooldownSec: 300,
    description: 'Sweet head pats that build quiet trust. (5m cooldown)',
  },
  {
    id: 'throw_ball',
    label: 'Throw Ball',
    icon: '🎾',
    cost: 0,
    connectionGain: 6,
    cooldownSec: 600,
    description: 'Playful fetch session for big wagging energy! (10m cooldown)',
  },
  {
    id: 'give_treat',
    label: 'Give Treat',
    icon: '🦴',
    cost: 20,
    connectionGain: 9,
    cooldownSec: 900,
    description: 'Crunchy favorite snack for deep bonding. (15m cooldown)',
  },
  {
    id: 'walk_park',
    label: 'Park Walk',
    icon: '🌳',
    cost: 0,
    connectionGain: 12,
    cooldownSec: 1200,
    description: 'Walk together to the sunny park on a cozy stroll! (20m cooldown)',
  },
];

export const TRICKS: TrickDef[] = [
  {
    id: 'sit',
    name: 'Sit & Smile',
    icon: '🪑',
    minConnection: 20,
    cost: 40,
    description: 'A polite golden smile that charms the judges.',
  },
  {
    id: 'shake',
    name: 'Paw Shake',
    icon: '🤝',
    minConnection: 40,
    cost: 75,
    description: 'Crisp gentleman/lady paw wave on cue.',
  },
  {
    id: 'roll_over',
    name: 'Roll Over',
    icon: '🌀',
    minConnection: 60,
    cost: 120,
    description: 'Joyful tumble that always draws happy gasps.',
  },
  {
    id: 'spin',
    name: 'Happy Spin',
    icon: '💃',
    minConnection: 80,
    cost: 180,
    description: 'Fast twirl burst bursting with star attitude.',
  },
  {
    id: 'moonwalk',
    name: 'Showstop Moonwalk',
    icon: '✨',
    minConnection: 95,
    cost: 280,
    description: 'Legendary weekly talent show finale move!',
  },
];

export const VET_CHECKUP_COST = 30;
export const VET_TREATMENT_COST = 60;

export const FOOD_SHELF_LIFE_SEC: Record<string, number> = {
  'classic-kibble': 1800, // 30m
  'salmon-bites': 600,    // 10m
  'alpine-stew': 900,     // 15m
  'berry-shine': 720,     // 12m
  'royal-truffle': 1200,  // 20m
};

export const VACCINE_SHELF_LIFE_SEC = 3600; // 60m

export const ACCESSORIES: AccessoryDef[] = [
  // Collars
  {
    id: 'collar-coral',
    name: 'Coral Classic Collar',
    slot: 'collar',
    icon: '🔴',
    cost: 45,
    color: '#d9534f',
    accent: '#f4c542',
    description: 'Soft leather everyday collar with a bright brass bell.',
  },
  {
    id: 'collar-sage',
    name: 'Sage Park Collar',
    slot: 'collar',
    icon: '🟢',
    cost: 75,
    color: '#4e8a59',
    accent: '#f5e6c8',
    description: 'Outdoorsy woven collar built for sunny park walks.',
  },
  {
    id: 'collar-royal',
    name: 'Royal Gold Collar',
    slot: 'collar',
    icon: '🟡',
    cost: 160,
    color: '#3f3060',
    accent: '#f6c945',
    description: 'Velvet gala collar trimmed with a gleaming gold charm.',
  },
  // Ribbons
  {
    id: 'ribbon-pink',
    name: 'Blush Satin Ribbon',
    slot: 'ribbon',
    icon: '🎀',
    cost: 50,
    color: '#e879a5',
    accent: '#ffd3e4',
    description: 'Sweet satin bow pinned gently behind the ear.',
  },
  {
    id: 'ribbon-mint',
    name: 'Mint Sparkle Ribbon',
    slot: 'ribbon',
    icon: '💚',
    cost: 85,
    color: '#4db89c',
    accent: '#d8f8ee',
    description: 'Fresh mint ribbon that catches the runway lights.',
  },
  {
    id: 'ribbon-gold',
    name: 'Starlight Gold Ribbon',
    slot: 'ribbon',
    icon: '🌟',
    cost: 175,
    color: '#e6a23c',
    accent: '#fff1b8',
    description: 'Champion-grade shimmer bow for true show stars.',
  },
];



