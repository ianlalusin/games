# Design Document: Pawline Kennel (Browser Dog Breeding Tycoon)

**Date:** 2026-12-28
**Status:** Draft (pending builder check & user approval)
**Repository:** `ianlalusin/games`

## 1. Intent & Why

Build and publish a free-to-play browser game that generates revenue through **browser game portals** — starting with **itch.io** to validate player retention and polish, then submitting to **CrazyGames** and **Poki** for ad-revenue sharing.

The user brings the core game idea (a cozy dog breeding, upgrading, and rental/contest tycoon) and wants a realistic, zero-upfront-cost path to launching and monetizing a first game.

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Ship a complete, fun, polished HTML5 game that hooks casual browser players within the first 30 seconds.
- Preserve every core rule requested by the user:
  - Own male and female dogs; breed them to produce puppies.
  - **No manual customization** — dogs can only be improved via selected **foods** and **vaccines**, which also improve future puppies.
  - Choose to **raise** puppies or **sell** them for coins.
  - **Limited kennel room** that can be expanded with earned coins.
  - Rent dogs out for **working jobs** (e.g., K9 scent/bomb-sniffing, sled pulling, search & rescue) and enter them in **dog fashion shows** and **popularity contests** for cash rewards.
- Make rewarded-ad monetization seamless and natural through an adapter layer ready for CrazyGames/Poki SDKs.
- Auto-save progress locally so returning players keep their kennel.
- Run smoothly on both desktop browsers (laptops/Chromebooks) and mobile browsers (360px+ width).

### Non-Goals (v1)
- No backend server, user accounts, cloud saves, or multiplayer trading.
- No playable arcade mini-games for jobs or shows (timer-based dispatch with lively result cards was chosen for v1).
- No real-money in-app purchases or payment gateways.
- No external art or audio asset licensing dependencies.

### Anti-Goals (would make this a failure even if it works)
- Letting players manually change dog colors, outfits, or physical traits (violates the core rule that upgrades come strictly from breeding, food, and vaccines).
- Long, frustrating wait timers in the first 5 minutes (browser portal players bounce immediately).
- Heavy reading walls or forced tutorials before the player can act.
- Imagery or wording that triggers all-ages portal rejections (keep working-dog tasks lighthearted/cartoonish, e.g., "K9 Scent Squad" / "Package Sniffer" rather than graphic weapons/explosives).

## 3. Constraints

- **Upfront cost:** \$0 (no paid store fees, no paid assets, no hosting servers).
- **Build output:** Self-contained static `dist/` folder that uploads directly to itch.io, CrazyGames, and Poki.
- **No login walls:** Instant play on load; saves stored in `localStorage`.
- **Single-language UI (English)** with clear icons and short labels.

## 4. Approaches Considered

| Approach | Summary | Tradeoff | Decision |
|---|---|---|---|
| **1. Vite + TypeScript + Responsive UI + Procedural SVG Dogs** | Cozy dashboard UI with layered vector cartoon dogs whose appearance is generated from inherited genetics, plus a clean `ads.ts` portal adapter. | Less suited for complex action physics, but far sharper, faster, and cleaner on desktop & mobile for a management game. | **Chosen** — best balance of charm, speed to ship, bundle size, and ad-SDK readiness. |
| **2. Full Canvas Engine (Phaser / PixiJS)** | Single `<canvas>` scene with wandering dogs. | Better for arcade mini-games later, but slower to build crisp responsive menus/cards and heavier for portals. | Rejected for v1 (possible v2 evolution if mini-games are added). |
| **3. Single-File Vanilla HTML/JS** | One standalone `index.html`. | Fast throwaway demo, but gets messy once genetics, timers, shop, saves, audio, and ad SDKs are added. | Rejected. |

## 5. Core Game Design

### 5.1 Title & Tone *(proposed call)*
- **Title:** *Pawline Kennel*
- **Tone:** Warm, sunny, cozy cartoon kennel — approachable for ages 13–25 and casual break-time players.

### 5.2 Core Loop
1. Start with **2 adult dogs** (1 Male, 1 Female, Gen 1), **4 kennel slots**, and **150 Coins**.
2. **Feed** and **vaccinate** dogs to boost their stats, charm, health, and breeding quality.
3. **Breed** a male + female pair → short countdown → **puppy reveal** (looks like a mix of both parents).
4. Choose to **Raise** the puppy (grows into an adult and joins the kennel) or **Sell** it immediately for coins.
5. **Dispatch** adult dogs on **Working Jobs** (Scent Squad, Sled Pull, Search & Rescue) or enter them in **Events** (Dog Fashion Show, Popularity Contest) to earn coins and ribbons.
6. Spend coins on better foods/vaccines and **expand kennel capacity** to raise rarer, higher-earning bloodlines (Common → Uncommon → Rare → Epic → Legendary).

### 5.3 Dog Data Model & Inherited Visuals *(no manual customization)*
Each dog has:
- **Identity:** `id`, auto-generated cozy name, `sex` (`male` | `female`), `stage` (`puppy` | `adult`), `generation` (Gen 1, 2, …), `parentNames` (if bred).
- **4 Core Stats** (starting ~15–35 for Gen 1, able to grow well past 100 across generations):
  - `scent` — key for K9 Scent Squad & Search & Rescue
  - `strength` — key for Sled Pulling
  - `charm` — key for Dog Fashion Show & Popularity Contest
  - `health` — boosts puppy inheritance floor, job bonus, and Popularity Contest score
- **Upgrades applied:**
  - `vaccines`: list/count of vaccines received (permanent immunity/prestige badges; raises offspring stat floor and rarity odds).
  - `nutritionBoost`: permanent small stat/quality bonus accumulated from selected foods (carries over permanently from `puppy` to `adult`, with gentle diminishing returns so players keep wanting better foods and new generations).
- **Rarity Tier** (computed from stat sum + vaccine prestige): `Common`, `Uncommon`, `Rare`, `Epic`, `Legendary`.
- **Procedural SVG Genetics** (immutable, inherited 50/50 from parents with ~10% mutation chance on breeding):
  - `coatColor` (warm palette: cream, golden, caramel, chocolate, charcoal, silver, ginger, snow)
  - `marking` (`solid`, `spots`, `tuxedo`, `mask`, `belly`)
  - `earStyle` (`floppy`, `pointy`, `folded`, `curly`)
  - `tailStyle` (`wagging`, `fluffy`, `curly`, `bob`)
  - `eyeColor` (espresso, amber, hazel, sky blue)
  - `rarityAura` (subtle ribbon/shimmer badge automatically shown for Rare+ dogs — never manually chosen).
- **Status:** `idle`, `breeding` (with arrival timer), `cooldown` (brief post-birth rest for parents), `growing` (puppy timer), `on_job` (with job/event id & end timestamp).
- **Honors:** ribbon counts won (Fashion Show & Popularity Contest trophies).

### 5.4 Foods & Vaccines (Shop)
Players buy from two curated shelves and apply directly to any owned dog (both **growing puppies** and **adults** can be fed, vaccinated, and sold; only breeding and jobs/contests require Adult stage):
- **Selected Foods** (consumable, boosts stats immediately + adds to breeding quality):
  1. *Classic Crunch Kibble* — small balanced boost to `health` & `strength`.
  2. *Salmon Gloss Bites* — strong boost to `charm` & `scent`.
  3. *Alpine Power Stew* — strong boost to `strength` & `health`.
  4. *Berry Shine Mix* — strong boost to `charm` (great before Fashion Show / Popularity Contest).
  5. *Royal Truffle Feast* — premium boost to all 4 stats + higher rare-puppy bonus.
- **Vaccines** (one-time per dog per tier, displayed as shield badges; permanently improves breeding outcomes and provides **soft bonuses** — never hard-gating events *(our call)* — to higher-tier event payouts and podium odds):
  1. *Puppy Starter Shield* — raises `health` & prevents weak-stat rolls on offspring.
  2. *Coat Guard Vaccine* — boosts `health` & `charm`, adds +5% mutation/rarity lift.
  3. *Endurance Booster* — boosts `strength` & `scent` bonus for working jobs.
  4. *Champion Bloodline Serum* — expensive high-tier vaccine that meaningfully elevates offspring rarity tier odds.

*(Anti-softlock rule: Starter food is always cheap, and all 5 jobs/contests are immediately playable without mandatory vaccine gates.)*

### 5.5 Breeding & Puppy Rules
- Requires: 1 idle Adult Male + 1 idle Adult Female (neither on cooldown, job, or breeding).
- Checking kennel space: require at least 1 empty slot before starting breeding so the reveal is never blocked; player can still choose **Sell Immediately** on the reveal card.
- **Cost & cooldown *(our call)*:** Breeding is **free** for Common/Uncommon pairs (so new players can never soft-lock) with a **small scaling coin fee** for Rare+ pairs, plus a short post-birth parent rest cooldown (~25s for Gen 1, scaling gently) to prevent free infinite breed→sell spam.
- **Snappy early timers:**
  - Breeding arrival: ~15 seconds for Gen 1 (scaling gently with rarity up to ~45–60 seconds).
  - Puppy growth to Adult: ~25 seconds for Gen 1 (scaling gently up to ~60–90 seconds).
- **Inheritance:**
  - Each visual gene picked 50/50 from Mom or Dad, with a ~10% chance of a fun mutation (rarer coat/eye/marking).
  - Each stat = average of parents + small bonus from parents' `nutritionBoost` and `vaccines` + small random variance (`-3` to `+8` so breeding generally trends upward when dogs are cared for).
- **Reveal card:** Shows Mom + Dad → New Puppy (live SVG), rarity badge, inherited/mutated tags, estimated sell value, and two clear actions: **Raise in Kennel** or **Sell for X Coins**.

### 5.6 Jobs & Contests (Option A — Timer-Based Dispatch)
All dispatches run on short real-time countdowns (15s–90s) that continue counting properly using timestamps (survives tab switches/reloads). **Each job/event accepts one dog at a time** *(our call)*, encouraging players to expand their kennel and raise specialists across `scent`, `strength`, and `charm` rather than stacking every dog into one event.

#### Working Dog Rentals
1. **K9 Scent Squad** *(primary stat: `scent`)* — Kid-friendly cartoon package/security sniffing shift.
2. **Snow Sled Pull** *(primary stat: `strength`)* — Pulling supply sleds across snowy trails.
3. **Search & Rescue** *(primary stats: `scent` + `health`)* — Higher payout, with a "Recommended: Vaccinated" badge for bonus payouts.

#### Contests & Shows
4. **Dog Fashion Show** *(primary stat: `charm` + rarity bonus)* — Results screen reveals a podium placement (**1st Gold**, **2nd Silver**, **3rd Bronze**, or **Finalist**) with confetti/ribbons and scaled payout.
5. **Popularity Contest** *(primary stats: `charm` + `health` + ribbons/generation prestige)* — Shows a lively vote tally bar (simulated cute judges/crowd) and awards a ribbon + big coin payout.

Every job/event card clearly displays:
- Required/matching stat icons and a quick **Match Rating** (e.g., 1–5 stars) for the selected dog before sending.
- Estimated payout range and duration.
- **Rewarded Ad button** on completion: **2× Payout** (optional).

### 5.7 Kennel Upgrades & Selling
- **Kennel Capacity:** Starts at `4` slots. Upgradeable step-by-step: `4 → 6 → 8 → 10 → 12 → 16` slots with escalating coin prices.
- **Selling Dogs:** Instant coin sale based on rarity, total stats, vaccines, stage, and generation.
  - Guardrail: warn before selling a `Rare+` dog or the player's only adult Male or Female (preventing accidental breeding soft-locks). If a player ever has 0 coins and only 1 sex, allow buying a cheap **Rescue Adoption** dog from the Shop/Kennel once affordable, or claiming a cooldown-gated Bonus Boost for coins.

### 5.8 Monetization Adapter (`src/game/ads.ts`)
A small, clean abstraction so zero game logic depends on a specific ad network:
- **v1 scope *(our call)*:** Stubbed portal SDK interfaces only (`'bonus' | 'crazygames' | 'poki'`). Live CrazyGames/Poki `<script>` loading and lifecycle calls (`gameplayStart`/`gameplayStop`, `loadingStart`/`loadingStop`, ad-mute/pause) are kept as clean adapter stubs to wire up once accepted onto those portals.
- **Default itch.io mode (`'bonus'`):** Instead of showing an unfinished "TEST AD" overlay to real players, rewarded-ad slots appear as tasteful **cooldown-gated Bonus Boosts** (e.g., every 3 minutes: instant timer skip, 2× payout, or free food/coin sample). This preserves real economy pacing for retention testing on itch.io while keeping every ad slot ready to flip to CrazyGames/Poki rewarded ads in one config change.
- **Rewarded Ad Placements:**
  1. `speed_timer` — Finish an active breeding, puppy growth, or job timer immediately.
  2. `double_payout` — Double the coins collected from a completed job or contest.
  3. `free_sample` — Claim a free rotating food/vaccine boost or emergency coins (cooldown-gated).
- **Interstitial hooks** (no-op in `'bonus'` mode, safe cooldown-gated stubs for CrazyGames/Poki later).

### 5.9 UI, Layout & Polish
- **Theme:** Cozy sunlit wood & cream palette (`#FFF8EE` background, crisp warm cards, sage green & honey amber accents, high-contrast espresso ink text).
- **Persistent Top Bar:** Coins, Kennel Slots (`X / Y` + quick `+` expand button), Best Rarity badge, Sound toggle, Reset/About icon.
- **Navigation Tabs** (sticky bottom bar on mobile, clean top pills on desktop):
  1. **Kennel** — Visual grid of owned dogs (live SVG portraits, sex icon, stage badge, stats summary, quick actions: Feed, Vaccinate, Dispatch, Sell).
  2. **Breed** — Pick 1 Male + 1 Female, preview expected rarity range, start breeding, view active breeding/puppy timers, and open the Puppy Reveal modal.
  3. **Jobs & Shows** — Split cleanly into *Working Rentals* and *Shows & Contests*, active dispatches at the top with live countdown bars and one-tap **Collect** / **2× Collect**.
  4. **Shop** — Foods shelf, Vaccines shelf, Kennel Expansion card, and a basic **Adopt Starter Dog** card (in case a player wants to replace or add a Male/Female directly).
- **Audio:** Lightweight Web Audio API synthesized chimes (coin clink, puppy arrival fanfare, ribbon pop, gentle bark chime) — muted cleanly with one tap.
- **First-load onboarding:** Subtle pulsing dot/tag guiding the player to tap their first **Breed** or **Job** action — no walls of text.

## 6. Architecture Overview
- **Stack:** Vite + TypeScript + vanilla DOM/CSS (or lightweight component rendering — builder's choice; React is unnecessary overhead for bundle size unless preferred, vanilla TS modules keep the zip tiny for Poki/CrazyGames).
- **Suggested structure:**
  - `src/game/types.ts` — Dog, Gene, Item, Job, Contest, SaveState types.
  - `src/game/data.ts` — Foods, vaccines, jobs, contests, kennel upgrade tiers, dog names.
  - `src/game/genetics.ts` — Starter dog generator, breeding inheritance, mutation, rarity & sell-value calculation.
  - `src/game/economy.ts` — Job/contest payout & placement scoring, food/vaccine application, anti-softlock helpers.
  - `src/game/ads.ts` — Portal-ready ad adapter (`demo`, `crazygames`, `poki`).
  - `src/game/storage.ts` — `localStorage` persistence with schema version & safe fallback.
  - `src/game/audio.ts` — Synthesized Web Audio sound effects.
  - `src/ui/dogSvg.ts` — Layered procedural SVG cartoon dog renderer (puppy & adult sizes, coat/marking/ear/tail/eye layers, idle gentle wag animation via CSS).
  - `src/ui/app.ts` — State loop, ticker for countdown timers, tab rendering, modals (Puppy Reveal, Show Results, Ad Preview, Sell Confirm).
  - `src/style.css` — Cozy responsive theme (mobile-first grid, animations, accessible contrast).

## 7. What's Left to the Builder
- Exact SVG path coordinates and color hex tuning within the described cozy palette.
- Exact numeric balancing of food/vaccine prices, stat gains, and payout tables (tuned so a player can breed, feed, run a job/show, and buy their first kennel upgrade within ~3–5 minutes of play).
- Exact synthesized Web Audio oscillator notes and timings.
- Whether to include a lightweight `vite.config.ts` with `base: './'` so the built `dist/` zip works cleanly on itch.io iframes and relative portal paths.
