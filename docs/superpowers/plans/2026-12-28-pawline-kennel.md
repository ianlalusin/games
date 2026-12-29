# Pawline Kennel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and package *Pawline Kennel*, a cozy, mobile-and-desktop responsive HTML5 dog breeding tycoon game ready to upload to itch.io and later wire to CrazyGames/Poki ad SDKs.

**Architecture:** Zero-backend static Vite + TypeScript app using pure, testable domain modules (`src/game/*`), a procedural layered SVG cartoon dog renderer (`src/ui/dogSvg.ts`), and a lightweight vanilla DOM UI (`src/ui/app.ts`). State persists in `localStorage`, timers use epoch timestamps so progress survives reloads, and monetization routes through a single `src/game/ads.ts` adapter (`'bonus'` cooldown-gated mode for itch.io, stubbed `'crazygames'` and `'poki'` branches).

**Tech Stack:** Vite 6, TypeScript 5, Vitest (unit tests), vanilla DOM/CSS, inline SVG, Web Audio API.

**Spec:** [2026-12-28-paws-and-prosper-design.md](../specs/2026-12-28-paws-and-prosper-design.md)

## Global Constraints

- Upfront cost \$0; zero external art, font-download, or audio asset dependencies.
- Build output is a self-contained static `dist/` folder with `base: './'` for itch.io/portal iframes.
- No manual customization of dog appearance — traits come solely from genetics + small mutation chance; upgrades come strictly from foods and vaccines.
- No login walls; instant play on load; saves persisted in `localStorage`.
- Kid-friendly all-ages working-dog wording (`K9 Scent Squad`, `Snow Sled Pull`, `Search & Rescue`, `Dog Fashion Show`, `Popularity Contest`).
- Responsive from `360px` mobile width to `1440px` desktop width.
- Both puppies and adults can be fed, vaccinated, and sold; breeding and jobs/contests require Adult stage.
- Each job/event accepts one dog at a time.
- Vaccines provide soft bonuses and a "Recommended: Vaccinated" badge — never hard-locking events.
- Default itch.io ad mode is `'bonus'` (cooldown-gated Bonus Boosts, ~3 min cooldown) — no "TEST AD" overlay.

## Review Focus

1. **Corrupted or outdated `localStorage` data** — loading malformed JSON or an older schema version must cleanly fall back to a fresh valid initial state without crashing on startup.
2. **Timer completion across reload / clock jump** — breeding, puppy growth, parent cooldown, and job/contest timers must resolve cleanly using `Date.now()` timestamps even if the user closes the tab and returns hours later.
3. **Breeding slot & sex guardrails** — starting a breed with no empty kennel slot, with a puppy/busy dog, or with two dogs of the same sex must be rejected cleanly with a clear user message and zero state mutation.
4. **Selling last adult Male or Female / Rare+ dog** — selling must trigger a confirmation guardrail in UI and must never leave `coins === 0` with no way to earn (bonus sample / free breeding for Common–Uncommon / cheap jobs remain available).
5. **Rapid double-click on Collect / Apply / Breed** — collecting a completed dispatch or applying a vaccine twice must be idempotent (never double-paying coins or double-applying a one-time vaccine).

---

### Task 1: Project Scaffold, Types & Static Game Data

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`
- Create: `src/game/types.ts`
- Create: `src/game/data.ts`
- Test: `tests/data.test.ts`

**Interfaces:**
- Produces:
  - `Sex`, `LifeStage`, `Rarity`, `DogStatus`, `StatKey`, `CoatColor`, `Marking`, `EarStyle`, `TailStyle`, `EyeColor`, `DogGenes`, `DogStats`, `Dog`, `FoodItem`, `VaccineItem`, `DispatchDef`, `DispatchKind`, `ActiveDispatch`, `ActiveBreeding`, `SaveState`, `AdMode`, `AdPlacement`, `ContestResult`, `CollectedReward` from `src/game/types.ts`.
  - `FOODS: FoodItem[]` (5 items), `VACCINES: VaccineItem[]` (4 items), `DISPATCHES: DispatchDef[]` (3 working jobs + 2 contests), `KENNEL_TIERS: number[]` (`[4, 6, 8, 10, 12, 16]`), `KENNEL_UPGRADE_COSTS: number[]`, `COAT_COLORS`, `MARKINGS`, `EAR_STYLES`, `TAIL_STYLES`, `EYE_COLORS`, `DOG_NAMES` from `src/game/data.ts`.

- [ ] **Step 1: Scaffold `package.json`, `tsconfig.json`, `vite.config.ts`, and `index.html`**
  - Add scripts: `dev`, `build` (`tsc --noEmit && vite build`), `preview`, `test` (`vitest run`).
  - Configure `vite.config.ts` with `base: './'`.
  - Install `vite`, `typescript`, `vitest` via `npm install --save-dev`.
- [ ] **Step 2: Write `src/game/types.ts` and `src/game/data.ts`**
  - Include all 5 foods (`Classic Crunch Kibble`, `Salmon Gloss Bites`, `Alpine Power Stew`, `Berry Shine Mix`, `Royal Truffle Feast`), 4 vaccines (`Puppy Starter Shield`, `Coat Guard Vaccine`, `Endurance Booster`, `Champion Bloodline Serum`), and 5 dispatches (`k9-scent`, `sled-pull`, `search-rescue`, `fashion-show`, `popularity-contest`).
- [ ] **Step 3: Write failing test `tests/data.test.ts`**
  - Assert `FOODS.length === 5`, `VACCINES.length === 4`, `DISPATCHES.length === 5`, `KENNEL_TIERS` equals `[4, 6, 8, 10, 12, 16]`, every dispatch has positive duration & base payout, and every item has unique `id` and positive cost.
- [ ] **Step 4: Run `npm test` to verify Task 1 passes**
- [ ] **Step 5: Commit** (`feat: scaffold Vite TS project, game types, and static data`)

---

### Task 2: Genetics, Inheritance, Rarity & Sell Value

**Files:**
- Create: `src/game/genetics.ts`
- Test: `tests/genetics.test.ts`

**Interfaces:**
- Consumes: types from `src/game/types.ts`, pools/names from `src/game/data.ts`.
- Produces:
  - `computeRarity(stats: DogStats, vaccineCount: number): Rarity`
  - `computeSellValue(dog: Dog): number`
  - `computeBreedingFee(parentA: Dog, parentB: Dog): number`
  - `createStarterPair(now?: number): [Dog, Dog]` (1 Adult Male, 1 Adult Female, Gen 1)
  - `createRescueDog(sex: Sex, now?: number): Dog`
  - `breedDogs(mom: Dog, dad: Dog, now?: number, rng?: () => number): { puppy: Dog; mutatedGenes: Array<keyof DogGenes> }`

- [ ] **Step 1: Write failing tests in `tests/genetics.test.ts`**
  - `createStarterPair` returns exactly 1 male and 1 female, both `adult`, `generation === 1`, `status === 'idle'`.
  - `breedDogs` produces a `puppy` with `generation === Math.max(mom.generation, dad.generation) + 1`, `parentNames` matching both parents, `status === 'growing'`, and `readyAt > now`.
  - Deterministic RNG proves each visual gene inherits from either mom or dad when above mutation threshold (`0.10`), and mutates when below threshold.
  - Vaccinated / well-fed parents produce higher average offspring stats than un-upgraded parents.
  - `computeBreedingFee` returns `0` for Common/Uncommon pairs and `> 0` when either parent is Rare+.
  - `computeSellValue` increases with rarity, vaccines, generation, and adulthood.
- [ ] **Step 2: Run `npx vitest run tests/genetics.test.ts` to verify failure**
- [ ] **Step 3: Implement `src/game/genetics.ts`**
- [ ] **Step 4: Run `npx vitest run tests/genetics.test.ts` to verify pass**
- [ ] **Step 5: Commit** (`feat: add dog genetics, inheritance, rarity, and sell pricing`)

---

### Task 3: Economy, Upgrades, Breeding & Dispatch Scoring

**Files:**
- Create: `src/game/economy.ts`
- Test: `tests/economy.test.ts`

**Interfaces:**
- Consumes: `src/game/types.ts`, `src/game/data.ts`, `src/game/genetics.ts`.
- Produces:
  - `applyFood(state: SaveState, dogId: string, foodId: string): ActionResult`
  - `applyVaccine(state: SaveState, dogId: string, vaccineId: string): ActionResult`
  - `getJobMatchRating(dog: Dog, dispatch: DispatchDef): { stars: 1 | 2 | 3 | 4 | 5; score: number; estimatedMin: number; estimatedMax: number }`
  - `startBreeding(state: SaveState, maleId: string, femaleId: string, now?: number): ActionResult`
  - `completeBreeding(state: SaveState, breedingId: string, now?: number, rng?: () => number): { ok: boolean; puppy?: Dog; mutatedGenes?: Array<keyof DogGenes>; error?: string }`
  - `resolvePuppy(state: SaveState, puppyId: string, action: 'raise' | 'sell'): ActionResult`
  - `startDispatch(state: SaveState, dogId: string, dispatchId: string, now?: number): ActionResult`
  - `collectDispatch(state: SaveState, dispatchId: string, doubled?: boolean, now?: number, rng?: () => number): { ok: boolean; reward?: CollectedReward; error?: string }`
  - `upgradeKennel(state: SaveState): ActionResult`
  - `sellDog(state: SaveState, dogId: string): ActionResult`
  - `adoptDog(state: SaveState, sex: Sex, now?: number): ActionResult`
  - `getSellWarning(state: SaveState, dogId: string): string | null`
  - `tickState(state: SaveState, now?: number): { maturedIds: string[]; cooldownDoneIds: string[]; readyBreedingIds: string[]; readyDispatchIds: string[] }`
  - `speedUpTimer(state: SaveState, targetType: 'breeding' | 'growth' | 'dispatch' | 'cooldown', id: string, now?: number): ActionResult`

- [ ] **Step 1: Write failing tests in `tests/economy.test.ts`**
  - Feeding a puppy boosts stats and persists when `tickState` matures the puppy into an adult.
  - Applying the same vaccine twice fails cleanly without deducting coins.
  - `startBreeding` rejects when kennel is full, when either dog is a puppy/busy/on cooldown, or when both dogs share the same sex.
  - `startDispatch` rejects a second dog on an already-occupied job/event slot (exclusivity).
  - `collectDispatch` is idempotent (calling twice returns error the second time) and awards ribbons + podium placement for Fashion Show & Popularity Contest.
  - `tickState` resolves overdue breeding, growth, cooldown, and dispatch timers cleanly after a large forward time jump.
  - `getSellWarning` flags `Rare+` dogs and the player's last adult Male or Female.
- [ ] **Step 2: Run `npx vitest run tests/economy.test.ts` to verify failure**
- [ ] **Step 3: Implement `src/game/economy.ts`**
- [ ] **Step 4: Run `npx vitest run tests/economy.test.ts` to verify pass**
- [ ] **Step 5: Commit** (`feat: add kennel economy, breeding flow, upgrades, and dispatch scoring`)

---

### Task 4: Persistence, Ads Adapter & Web Audio

**Files:**
- Create: `src/game/storage.ts`
- Create: `src/game/ads.ts`
- Create: `src/game/audio.ts`
- Test: `tests/storage-ads.test.ts`

**Interfaces:**
- Produces:
  - `STORAGE_KEY`, `SAVE_VERSION`, `createInitialState(now?: number): SaveState`, `loadState(storage?: StorageLike, now?: number): SaveState`, `saveState(state: SaveState, storage?: StorageLike): void`, `clearState(storage?: StorageLike): void` from `src/game/storage.ts`.
  - `createAdAdapter(mode?: AdMode)` returning `{ mode, canClaimBonus(state, placement, now), getCooldownRemainingMs(state, placement, now), requestReward(state, placement, now), notifyGameplayStart(), notifyGameplayStop(), showInterstitial() }` from `src/game/ads.ts`.
  - `soundFx` (`playCoin`, `playPop`, `playFanfare`, `playRibbon`, `playBark`, `setMuted`, `isMuted`) from `src/game/audio.ts`.

- [ ] **Step 1: Write failing tests in `tests/storage-ads.test.ts`**
  - `loadState` returns fresh valid state on empty storage, corrupted JSON, or mismatched `version`.
  - `saveState` → `loadState` round-trips coins, dogs, dispatches, and `bonusCooldowns`.
  - `ads.ts` in `'bonus'` mode allows claiming once, enforces the 180s cooldown, and allows claiming again after 180s.
- [ ] **Step 2: Run `npx vitest run tests/storage-ads.test.ts` to verify failure**
- [ ] **Step 3: Implement `storage.ts`, `ads.ts`, and `audio.ts`**
- [ ] **Step 4: Run `npx vitest run tests/storage-ads.test.ts` to verify pass**
- [ ] **Step 5: Commit** (`feat: add localStorage persistence, portal ad adapter, and Web Audio chimes`)

---

### Task 5: Procedural Layered SVG Dog Renderer

**Files:**
- Create: `src/ui/dogSvg.ts`
- Test: `tests/dogSvg.test.ts`

**Interfaces:**
- Consumes: `Dog` from `src/game/types.ts`.
- Produces:
  - `renderDogSvg(dog: Dog, options?: { size?: number; className?: string; showBadge?: boolean }): string`

- [ ] **Step 1: Write failing tests in `tests/dogSvg.test.ts`**
  - Returns valid `<svg ...>...</svg>` string with no `undefined` or `NaN`.
  - Produces distinct SVG markup for different `coatColor`, `earStyle`, `tailStyle`, `marking`, and `stage` (`puppy` vs `adult`).
  - Includes rarity shimmer/ribbon element for `Rare`, `Epic`, and `Legendary` dogs.
- [ ] **Step 2: Run `npx vitest run tests/dogSvg.test.ts` to verify failure**
- [ ] **Step 3: Implement `src/ui/dogSvg.ts`**
  - Warm, expressive cartoon proportions: big friendly eyes, soft nose/smile, fluffy/curly/wagging/bob tail, floppy/pointy/folded/curly ears, distinct marking layers (`spots`, `tuxedo`, `mask`, `belly`), puppy bigger-head proportions, and subtle CSS wag class.
- [ ] **Step 4: Run `npx vitest run tests/dogSvg.test.ts` to verify pass**
- [ ] **Step 5: Commit** (`feat: add procedural layered SVG cartoon dog renderer`)

---

### Task 6: Cozy Responsive UI, Modals & Build Verification

**Files:**
- Create: `src/style.css`
- Create: `src/ui/app.ts`
- Create: `src/main.ts`

**Interfaces:**
- Consumes: all modules from Tasks 1–5.
- Produces: mounted interactive *Pawline Kennel* app in `#app`.

- [ ] **Step 1: Write `src/style.css`**
  - Warm sunlit cream (`#FFF8EE`), honey amber, sage green, berry coral, espresso ink (`#3A261A`), responsive grid cards, sticky bottom tab bar on mobile (`< 720px`) / top pills on desktop, subtle wag/bounce/confetti animations, high contrast focus states, accessible button sizes (`>= 40px` touch target).
- [ ] **Step 2: Write `src/ui/app.ts` and `src/main.ts`**
  - Top HUD: Coins, Kennel Slots (`X / Y` + quick `+` expand), Best Rarity badge, Sound toggle, Reset button.
  - 4 tabs: **Kennel**, **Breed**, **Jobs & Shows**, **Shop**.
  - Live 1s ticker updating countdown bars & auto-saving state on every action.
  - Modals: Puppy Reveal (Mom + Dad → Puppy SVG, mutated trait pills, Raise / Sell Now), Job & Contest Results (podium / vote bar animation, ribbons, Collect / 2× Bonus Collect), Dog Quick-Action Drawer (Feed, Vaccinate, Dispatch, Sell with warning guardrail), Free Bonus Sample button.
  - Subtle first-load pulsing hint guiding the player to breed or send a dog out.
- [ ] **Step 3: Run full verification**
  - `npm test` — all unit tests passing.
  - `npx tsc --noEmit` — zero TypeScript errors.
  - `npm run build` — clean static `dist/` build with relative paths.
- [ ] **Step 4: Commit** (`feat: build Pawline Kennel responsive UI, modals, and audio wiring`)
