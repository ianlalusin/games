import { createAdAdapter } from '../game/ads';
import { soundFx } from '../game/audio';
import {
  buyAccessory,
  buyFoodToInventory,
  buyVaccineToInventory,
  discardInventoryItem,
  equipAccessory,
  isInventoryItemExpired,
  useInventoryItem,
  vetCheckup,
  vetTreatDog,
} from '../game/care';
import {
  ACCESSORIES,
  BREED_UNLOCK_LEVELS,
  DISPATCHES,
  FOOD_SHELF_LIFE_SEC,
  FOODS,
  INTERACT_ACTIONS,
  KENNEL_TIERS,
  KENNEL_UPGRADE_COSTS,
  RESCUE_ADOPT_COST,
  STARTER_DOGS,
  TRICKS,
  VACCINES,
  VET_CHECKUP_COST,
  VET_TREATMENT_COST,
} from '../game/data';
import {
  addOwnerXp,
  getOwnerLevel,
  getOwnerXp,
  xpForNextLevel,
} from '../game/levels';
import {
  adoptDog,
  applyFood,
  applyVaccine,
  buyGalleryPhoto,
  chooseStarterDog,
  collectDispatch,
  completeBreeding,
  enterWeeklyTalentShow,
  getInteractCooldownRemainingMs,
  getJobMatchRating,
  getPuppyCareStatus,
  getSellWarning,
  interactWithDog,
  learnTrick,
  petDog,
  resolvePuppy,
  sellDog,
  speedUpTimer,
  startBreeding,
  startDispatch,
  tickState,
  upgradeKennel,
} from '../game/economy';
import {
  computeBreedingDurationSec,
  computeBreedingFee,
  computeCooldownDurationSec,
  computeGrowthDurationSec,
  computeSellValue,
} from '../game/genetics';
import { clearState, createInitialState, loadState, saveState } from '../game/storage';
import type {
  AdPlacement,
  CollectedReward,
  DispatchDef,
  Dog,
  DogGenes,
  GalleryPhoto,
  InteractAction,
  Placement,
  Rarity,
  SaveState,
  Sex,
  StatKey,
  TrickId,
} from '../game/types';
import { renderDogSvg } from './dogSvg';
import { renderOwnerSvg } from './ownerSvg';

type TabId = 'kennel' | 'play' | 'breed' | 'jobs' | 'shop';

type ModalState =
  | { type: 'none' }
  | { type: 'dog'; dogId: string; confirmSell?: boolean }
  | {
      type: 'puppy_reveal';
      puppy: Dog;
      male: Dog;
      female: Dog;
      mutatedGenes: Array<keyof DogGenes>;
      resolved?: boolean;
    }
  | {
      type: 'send_anim';
      dog: Dog;
      dispatch: DispatchDef;
      estimatedMin: number;
      estimatedMax: number;
      restSec: number;
      endsAt: number;
    }
  | {
      type: 'care_anim';
      kind: 'pet' | 'vaccine';
      dog: Dog;
      title: string;
      subtitle: string;
      response: string;
      badge: string;
    }
  | { type: 'reward'; reward: CollectedReward; doubling?: boolean }
  | { type: 'reset' };

interface ToastItem {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'error';
}

const RARITY_ORDER: Record<Rarity, number> = {
  common: 0,
  uncommon: 1,
  rare: 2,
  epic: 3,
  legendary: 4,
};

const RARITY_LABEL: Record<Rarity, string> = {
  common: 'Common',
  uncommon: 'Uncommon',
  rare: 'Rare',
  epic: 'Epic',
  legendary: 'Legendary',
};

const STAT_META: Array<{ key: StatKey; label: string; short: string }> = [
  { key: 'vigor', label: 'Vigor', short: 'VIG' },
  { key: 'charm', label: 'Charm', short: 'CHM' },
  { key: 'attitude', label: 'Attitude', short: 'ATT' },
  { key: 'wit', label: 'Wit', short: 'WIT' },
];

const GENE_LABELS: Record<keyof DogGenes, string> = {
  coatColor: 'Coat',
  marking: 'Marking',
  earStyle: 'Ears',
  tailStyle: 'Tail',
  eyeColor: 'Eyes',
};

const FREE_SAMPLE_COINS = 45;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function titleCase(value: string): string {
  return value
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  if (totalSec < 60) return `${totalSec}s`;
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return secs === 0 ? `${mins}m` : `${mins}m ${secs}s`;
}

function formatStars(count: number): string {
  return '★'.repeat(count) + '☆'.repeat(Math.max(0, 5 - count));
}

function computeBestRarity(dogs: Dog[]): Rarity {
  let best: Rarity = 'common';
  for (const dog of dogs) {
    if (RARITY_ORDER[dog.rarity] > RARITY_ORDER[best]) {
      best = dog.rarity;
    }
  }
  return best;
}

function getDogTotalDurationMs(dog: Dog): number {
  if (dog.status === 'growing') return computeGrowthDurationSec(dog.rarity) * 1000;
  if (dog.status === 'cooldown') return computeCooldownDurationSec(dog.generation) * 1000;
  return 15_000;
}

function renderConfetti(): string {
  const colors = ['#E6A23C', '#5E8B64', '#E06D5B', '#5A8DB8', '#C774A7', '#F2C94C'];
  let pieces = '';
  for (let i = 0; i < 18; i += 1) {
    const left = (i * 5.5 + 3) % 94;
    const delay = (i % 6) * 0.12;
    const color = colors[i % colors.length];
    pieces += `<span class="confetti-piece" style="left:${left}%;background:${color};animation-delay:${delay}s;"></span>`;
  }
  return `<div class="confetti-layer" aria-hidden="true">${pieces}</div>`;
}

export function mountApp(root: HTMLElement): () => void {
  let state: SaveState = loadState();
  const ads = createAdAdapter('bonus');
  soundFx.setMuted(state.muted);
  ads.notifyGameplayStart();

  let activeTab: TabId = 'kennel';
  let modal: ModalState = { type: 'none' };
  let selectedMaleId: string | null = null;
  let selectedFemaleId: string | null = null;
  let selectedPlayDogId: string | null = null;
  let playSceneAnim: string | null = null;
  let playSceneTimer: number | null = null;
  let starterSex: Sex = 'male';
  let selectedStarterId: string =
    STARTER_DOGS.find((d) => d.sex === 'male')?.id ?? STARTER_DOGS[0].id;
  let starterName: string =
    STARTER_DOGS.find((d) => d.sex === 'male')?.suggestedName ?? 'Max';
  let starterNameDirty = false;
  let lastCoins = state.coins;
  let coinPopTimer: number | null = null;
  let highlightExpand = false;
  let toastSeq = 0;
  const toasts: ToastItem[] = [];
  const dispatchSelection = new Map<string, string>();
  const shopFoodTarget = new Map<string, string>();
  const shopVaccineTarget = new Map<string, string>();
  let busyAction = false;

  const readyBreedingSet = new Set<string>();
  const readyDispatchSet = new Set<string>();

  function persist(): void {
    saveState(state);
  }

  function grantXp(amount: number): void {
    const res = addOwnerXp(state, amount);
    if (res.leveledUp) {
      soundFx.playLevelUp();
      const unlocks =
        res.unlockedBreeds.length > 0
          ? ` Unlocked: ${res.unlockedBreeds.join(', ')}!`
          : '';
      showToast(`⭐ Level Up! You're now Owner Lv. ${res.newLevel}!${unlocks}`, 'success');
    }
  }

  function showToast(text: string, tone: ToastItem['tone'] = 'info'): void {
    const id = ++toastSeq;
    toasts.push({ id, text, tone });
    if (toasts.length > 3) {
      toasts.shift();
    }
    renderToasts();
    window.setTimeout(() => {
      const idx = toasts.findIndex((t) => t.id === id);
      if (idx !== -1) {
        toasts.splice(idx, 1);
        renderToasts();
      }
    }, 2800);
  }

  function triggerCoinPop(): void {
    if (state.coins !== lastCoins) {
      lastCoins = state.coins;
      const pill = root.querySelector<HTMLElement>('[data-coin-pill]');
      if (pill) {
        pill.classList.remove('coin-pop');
        void pill.offsetWidth;
        pill.classList.add('coin-pop');
        if (coinPopTimer !== null) window.clearTimeout(coinPopTimer);
        coinPopTimer = window.setTimeout(() => {
          pill.classList.remove('coin-pop');
        }, 400);
      }
    }
  }

  function syncBreedSelection(): void {
    const idleMales = state.dogs.filter(
      (d) => d.sex === 'male' && d.stage === 'adult' && d.status === 'idle'
    );
    const idleFemales = state.dogs.filter(
      (d) => d.sex === 'female' && d.stage === 'adult' && d.status === 'idle'
    );
    if (!selectedMaleId || !idleMales.some((d) => d.id === selectedMaleId)) {
      selectedMaleId = idleMales[0]?.id ?? null;
    }
    if (!selectedFemaleId || !idleFemales.some((d) => d.id === selectedFemaleId)) {
      selectedFemaleId = idleFemales[0]?.id ?? null;
    }
  }

  function renderToasts(): void {
    const container = root.querySelector<HTMLElement>('[data-toast-container]');
    if (!container) return;
    container.innerHTML = toasts
      .map(
        (t) =>
          `<div class="toast toast-${t.tone}" role="status">${escapeHtml(t.text)}</div>`
      )
      .join('');
  }

  function bonusButtonLabel(placement: AdPlacement, idleText: string, now: number): string {
    const remain = ads.getCooldownRemainingMs(state, placement, now);
    if (remain > 0) {
      return `Bonus (${formatDuration(remain)})`;
    }
    return idleText;
  }

  function renderProgressBar(
    startedAt: number,
    endsAt: number,
    now: number,
    opts: { key: string; variant?: 'sage' | 'amber' | 'ready'; readyText?: string }
  ): string {
    const total = Math.max(1000, endsAt - startedAt);
    const remain = Math.max(0, endsAt - now);
    const pct = Math.min(100, Math.max(0, ((total - remain) / total) * 100));
    const isReady = remain === 0;
    const fillClass = isReady
      ? 'is-ready'
      : opts.variant === 'amber'
        ? 'is-amber'
        : '';
    return `
      <div class="progress-track">
        <div
          class="progress-fill ${fillClass}"
          style="width:${pct.toFixed(1)}%"
          data-progress-bar="${escapeHtml(opts.key)}"
          data-started-at="${startedAt}"
          data-ends-at="${endsAt}"
        ></div>
      </div>
      <span data-timer-label="${escapeHtml(opts.key)}" data-ends-at="${endsAt}">
        ${isReady ? escapeHtml(opts.readyText ?? 'Ready!') : formatDuration(remain)}
      </span>
    `;
  }

  function renderStatBars(dog: Dog): string {
    return `
      <div class="stat-grid">
        ${STAT_META.map(({ key, label }) => {
          const val = dog.stats[key];
          const pct = Math.min(100, Math.max(6, val));
          return `
            <div class="stat-item">
              <div class="stat-label-row">
                <span>${label}</span>
                <strong>${val}</strong>
              </div>
              <div class="stat-track">
                <div class="stat-fill stat-${key}" style="width:${pct}%"></div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderHud(): string {
    const best = computeBestRarity(state.dogs);
    const slotsUsed = state.dogs.length;
    const slotsCap = state.kennelCapacity;
    const muteIcon = state.muted ? '🔇' : '🔊';
    const level = getOwnerLevel(state);
    const xp = getOwnerXp(state);
    const nextXp = xpForNextLevel(level);
    const xpPct = Math.min(100, Math.round((xp / nextXp) * 100));
    return `
      <header class="hud">
        <div class="hud-inner">
          <div class="brand">
            <div class="brand-mark" aria-hidden="true">🐾</div>
            <div class="brand-text">
              <span class="brand-title">Pawline Kennel</span>
              <span class="brand-sub">Cozy Dog Breeding &amp; Shows</span>
            </div>
          </div>
          <div class="hud-stats">
            <div class="hud-pill hud-pill-level" title="Owner Level (${xp}/${nextXp} XP)">
              <span aria-hidden="true">⭐</span>
              <span>Lv. ${level}</span>
              <span class="hud-xp-track" aria-hidden="true"><span class="hud-xp-fill" style="width:${xpPct}%"></span></span>
            </div>
            <div class="hud-pill hud-pill-coins" data-coin-pill title="Coins">
              <span aria-hidden="true">🪙</span>
              <span data-coin-value>${state.coins}</span>
            </div>
            <div class="hud-pill hud-pill-slots" title="Kennel Slots">
              <span aria-hidden="true">🏡</span>
              <span>${slotsUsed} / ${slotsCap}</span>
              <button
                type="button"
                class="hud-plus-btn"
                data-action="goto-expand"
                aria-label="Expand Kennel"
                title="Expand Kennel"
              >+</button>
            </div>
            <span class="badge rarity-${best}" title="Best Owned Rarity">
              ✨ ${RARITY_LABEL[best]}
            </span>
          </div>
          <div class="hud-actions">
            <button
              type="button"
              class="icon-btn"
              data-action="toggle-mute"
              aria-label="${state.muted ? 'Unmute Sound' : 'Mute Sound'}"
              title="${state.muted ? 'Unmute Sound' : 'Mute Sound'}"
            >${muteIcon}</button>
            <button
              type="button"
              class="icon-btn"
              data-action="open-reset"
              aria-label="Reset Save"
              title="Reset Save"
            >↺</button>
          </div>
        </div>
      </header>
    `;
  }

  function renderNav(): string {
    const now = Date.now();
    const readyBreeds = state.activeBreedings.filter((b) => now >= b.endsAt).length;
    const readyJobs = state.activeDispatches.filter((d) => now >= d.endsAt).length;
    const showPulse = !state.onboardingDone;

    const tabs: Array<{ id: TabId; icon: string; label: string; badge?: number; pulse?: boolean }> = [
      { id: 'kennel', icon: '🏡', label: 'Kennel' },
      { id: 'play', icon: '🎾', label: 'Play' },
      {
        id: 'breed',
        icon: '💕',
        label: 'Breed',
        badge: readyBreeds || undefined,
        pulse: showPulse && !readyBreeds,
      },
      {
        id: 'jobs',
        icon: '🏆',
        label: 'Jobs & Shows',
        badge: readyJobs || undefined,
        pulse: showPulse && !readyJobs,
      },
      { id: 'shop', icon: '🛍️', label: 'Shop' },
    ];

    return `
      <nav class="nav-bar" aria-label="Main navigation">
        ${tabs
          .map(
            (tab) => `
          <button
            type="button"
            class="nav-tab ${activeTab === tab.id ? 'is-active' : ''}"
            data-action="tab"
            data-tab="${tab.id}"
            aria-current="${activeTab === tab.id ? 'page' : 'false'}"
          >
            <span class="nav-icon" aria-hidden="true">${tab.icon}</span>
            <span>${tab.label}</span>
            ${tab.badge ? `<span class="nav-badge">${tab.badge}</span>` : ''}
            ${tab.pulse ? `<span class="pulse-dot" aria-hidden="true"></span>` : ''}
          </button>
        `
          )
          .join('')}
      </nav>
    `;
  }

  function renderOnboardingBanner(): string {
    if (state.onboardingDone) return '';
    if (state.dogs.length < 2) {
      return `
        <div class="onboarding-banner" role="region" aria-label="Getting started">
          <div class="onboarding-text">
            <span aria-hidden="true">✨</span>
            <span>Welcome! <strong>1.</strong> Play &amp; pet your dog · <strong>2.</strong> Do a first Job/Show · <strong>3.</strong> Adopt a mate (${RESCUE_ADOPT_COST}c) to breed puppies!</span>
          </div>
          <div class="onboarding-actions">
            <button type="button" class="btn btn-sm btn-secondary" data-action="tab" data-tab="play">🎾 Play</button>
            <button type="button" class="btn btn-sm btn-amber" data-action="tab" data-tab="jobs">🏆 Jobs &amp; Shows</button>
            <button type="button" class="btn btn-sm btn-primary" data-action="tab" data-tab="shop">🛍️ Shop</button>
          </div>
        </div>
      `;
    }
    return `
      <div class="onboarding-banner" role="region" aria-label="Getting started">
        <div class="onboarding-text">
          <span aria-hidden="true">✨</span>
          <span>Great pack! Breed your pair for a Gen-2 puppy or send a dog to Gala Night!</span>
        </div>
        <div class="onboarding-actions">
          <button type="button" class="btn btn-sm btn-primary" data-action="tab" data-tab="breed">💕 Breed Pair</button>
          <button type="button" class="btn btn-sm btn-amber" data-action="tab" data-tab="jobs">🏆 Jobs &amp; Shows</button>
        </div>
      </div>
    `;
  }

  function renderDogStatusBlock(dog: Dog, now: number): string {
    if (dog.status === 'idle') {
      return `
        <div class="status-box">
          <div class="status-row">
            <span>Status</span>
            <strong>Ready to play</strong>
          </div>
        </div>
      `;
    }

    const readyAt = dog.readyAt ?? now;
    const remain = Math.max(0, readyAt - now);
    const isReady = remain === 0;
    const speedCooldown = ads.getCooldownRemainingMs(state, 'speed_timer', now);

    if (dog.status === 'breeding') {
      const activeBreed = state.activeBreedings.find(
        (b) => b.maleId === dog.id || b.femaleId === dog.id
      );
      const startedAt = activeBreed?.startedAt ?? readyAt - 15_000;
      return `
        <div class="status-box">
          <div class="status-row">
            <span>💕 Expecting puppy</span>
            ${isReady ? '<strong>Ready!</strong>' : `<span data-timer-label="dog-${dog.id}" data-ends-at="${readyAt}">${formatDuration(remain)}</span>`}
          </div>
          <div class="progress-track">
            <div class="progress-fill ${isReady ? 'is-ready' : 'is-amber'}" style="width:${Math.min(100, Math.max(0, ((now - startedAt) / Math.max(1000, readyAt - startedAt)) * 100)).toFixed(1)}%" data-progress-bar="dog-${dog.id}" data-started-at="${startedAt}" data-ends-at="${readyAt}"></div>
          </div>
          ${
            isReady
              ? `<button type="button" class="btn btn-sm btn-coral btn-glow" data-action="tab" data-tab="breed">Meet Puppy!</button>`
              : activeBreed
                ? `<button type="button" class="btn btn-sm btn-secondary" data-action="speed-timer" data-target-type="breeding" data-target-id="${escapeHtml(activeBreed.id)}" data-bonus-btn="speed_timer" ${speedCooldown > 0 ? 'disabled' : ''}>⚡ ${bonusButtonLabel('speed_timer', 'Instant Skip', now)}</button>`
                : ''
          }
        </div>
      `;
    }

    if (dog.status === 'on_job') {
      const activeJob = state.activeDispatches.find((d) => d.dogId === dog.id);
      const dispatchDef = DISPATCHES.find((d) => d.id === dog.dispatchId);
      const startedAt = activeJob?.startedAt ?? readyAt - (dispatchDef?.durationSec ?? 20) * 1000;
      return `
        <div class="status-box">
          <div class="status-row">
            <span>${dispatchDef ? escapeHtml(`${dispatchDef.icon} ${dispatchDef.name}`) : 'On Dispatch'}</span>
            ${isReady ? '<strong>Done!</strong>' : `<span data-timer-label="dog-${dog.id}" data-ends-at="${readyAt}">${formatDuration(remain)}</span>`}
          </div>
          <div class="progress-track">
            <div class="progress-fill ${isReady ? 'is-ready' : ''}" style="width:${Math.min(100, Math.max(0, ((now - startedAt) / Math.max(1000, readyAt - startedAt)) * 100)).toFixed(1)}%" data-progress-bar="dog-${dog.id}" data-started-at="${startedAt}" data-ends-at="${readyAt}"></div>
          </div>
          ${
            isReady
              ? `<button type="button" class="btn btn-sm btn-coral btn-glow" data-action="tab" data-tab="jobs">Collect Reward</button>`
              : activeJob
                ? `<button type="button" class="btn btn-sm btn-secondary" data-action="speed-timer" data-target-type="dispatch" data-target-id="${escapeHtml(activeJob.id)}" data-bonus-btn="speed_timer" ${speedCooldown > 0 ? 'disabled' : ''}>⚡ ${bonusButtonLabel('speed_timer', 'Instant Skip', now)}</button>`
                : ''
          }
        </div>
      `;
    }

    const totalMs = getDogTotalDurationMs(dog);
    const startedAt = readyAt - totalMs;
    const isGrowing = dog.status === 'growing';
    const care = isGrowing ? getPuppyCareStatus(dog) : null;
    const label = isGrowing
      ? isReady && !care?.allDone
        ? '🌱 Needs care to grow'
        : '🌱 Growing up'
      : '😴 Resting';
    const targetType = isGrowing ? 'growth' : 'cooldown';

    const careChecklist =
      isGrowing && care
        ? `<div class="care-checklist" aria-label="Puppy growth requirements">
             <span class="care-chip ${care.fed ? 'is-done' : ''}">${care.fed ? '✓' : '○'} 🥣 Fed</span>
             <span class="care-chip ${care.vaccinated ? 'is-done' : ''}">${care.vaccinated ? '✓' : '○'} 🛡️ Vaccinated</span>
             <span class="care-chip ${care.pet ? 'is-done' : ''}">${care.pet ? '✓' : '○'} 🤚 Pet</span>
           </div>`
        : '';

    return `
      <div class="status-box">
        <div class="status-row">
          <span>${label}</span>
          ${isGrowing && isReady && !care?.allDone ? '<strong>Ready!</strong>' : `<span data-timer-label="dog-${dog.id}" data-ends-at="${readyAt}">${formatDuration(remain)}</span>`}
        </div>
        <div class="progress-track">
          <div class="progress-fill ${isReady && (!isGrowing || care?.allDone) ? 'is-ready' : 'is-amber'}" style="width:${Math.min(100, Math.max(0, ((now - startedAt) / Math.max(1000, readyAt - startedAt)) * 100)).toFixed(1)}%" data-progress-bar="dog-${dog.id}" data-started-at="${startedAt}" data-ends-at="${readyAt}"></div>
        </div>
        ${careChecklist}
        ${
          !isReady
            ? `<button type="button" class="btn btn-sm btn-secondary" data-action="speed-timer" data-target-type="${targetType}" data-target-id="${escapeHtml(dog.id)}" data-bonus-btn="speed_timer" ${speedCooldown > 0 ? 'disabled' : ''}>⚡ ${bonusButtonLabel('speed_timer', 'Instant Skip', now)}</button>`
            : ''
        }
      </div>
    `;
  }

  function renderKennelTab(): string {
    const now = Date.now();
    const emptySlots = Math.max(0, state.kennelCapacity - state.dogs.length);
    const isFull = emptySlots === 0;
    const canUpgrade = state.kennelLevel < KENNEL_UPGRADE_COSTS.length;

    const dogCards = state.dogs
      .map((dog) => {
        const sexSymbol = dog.sex === 'male' ? '♂' : '♀';
        const sexClass = dog.sex === 'male' ? 'sex-male' : 'sex-female';
        const pips = [0, 1, 2, 3]
          .map(
            (i) =>
              `<span class="shield-pip ${i < dog.vaccines.length ? 'is-filled' : ''}" title="${i < dog.vaccines.length ? 'Vaccinated' : 'Unvaccinated'}">${i < dog.vaccines.length ? '✓' : ''}</span>`
          )
          .join('');

        const isResting = dog.status === 'cooldown';
        return `
          <article class="dog-card ${isResting ? 'is-resting-card' : ''}">
            <div class="dog-card-top">
              <div class="dog-portrait ${isResting ? 'is-resting' : ''}">
                ${renderDogSvg(dog, { size: 96, showBadge: true })}
                ${
                  isResting
                    ? `<div class="zzz-layer" aria-hidden="true"><span class="zzz z1">z</span><span class="zzz z2">Z</span><span class="zzz z3">💤</span></div>`
                    : ''
                }
              </div>
              <div class="dog-meta">
                <div class="dog-name-row">
                  <h3 class="dog-name">${escapeHtml(dog.name)}</h3>
                  <span class="sex-icon ${sexClass}" title="${dog.sex}">${sexSymbol}</span>
                </div>
                <div class="dog-breed-line">${escapeHtml(dog.breed)}</div>
                <div class="badge-row">
                  <span class="badge rarity-${dog.rarity}">${RARITY_LABEL[dog.rarity]}</span>
                  <span class="badge badge-stage-${dog.stage}">${dog.stage === 'puppy' ? 'Puppy' : 'Adult'}</span>
                  <span class="badge badge-gen">Gen ${dog.generation}</span>
                  ${dog.sick ? `<span class="badge badge-sick">🤒 Sick</span>` : ''}
                </div>
                <div class="pip-row">
                  <div class="shield-pips" aria-label="${dog.vaccines.length} of 4 vaccines">
                    <span>🛡️</span>${pips}
                  </div>
                  <div class="ribbon-count" title="Show Ribbons & Gallery Shots">
                    <span>🎀 ${dog.ribbons.fashion}</span>
                    <span>🏆 ${dog.ribbons.popularity}</span>
                    <span>📸 ${dog.gallery?.length ?? 0}</span>
                  </div>
                </div>
              </div>
            </div>
            ${renderStatBars(dog)}
            ${renderDogStatusBlock(dog, now)}
            <div class="dog-card-actions">
              <button type="button" class="btn btn-sm btn-secondary" data-action="pet-dog" data-dog-id="${escapeHtml(dog.id)}">
                🤚 Pet
              </button>
              <button type="button" class="btn btn-sm btn-primary btn-block" data-action="open-dog" data-dog-id="${escapeHtml(dog.id)}">
                Care &amp; Details
              </button>
            </div>
          </article>
        `;
      })
      .join('');

    const emptyCards: string[] = [];
    for (let i = 0; i < Math.min(emptySlots, 3); i += 1) {
      emptyCards.push(`
        <div class="empty-slot-card">
          <span class="empty-slot-icon" aria-hidden="true">🐾</span>
          <strong>Open Kennel Slot</strong>
          <span>Breed a puppy or adopt a rescue dog in the Shop.</span>
        </div>
      `);
    }

    const expandCard =
      (isFull || emptySlots > 3) && canUpgrade
        ? `
        <div class="empty-slot-card">
          <span class="empty-slot-icon" aria-hidden="true">🏡</span>
          <strong>${isFull ? 'Kennel is Full' : `${emptySlots} Open Slots`}</strong>
          <span>Expand to ${KENNEL_TIERS[state.kennelLevel + 1]} slots for more dogs!</span>
          <button type="button" class="btn btn-sm btn-amber" data-action="goto-expand">+ Expand Kennel</button>
        </div>
      `
        : '';

    return `
      <section aria-label="Kennel">
        <div class="section-header">
          <div>
            <h1 class="section-title">🏡 Your Kennel</h1>
            <p class="section-subtitle">${state.dogs.length} of ${state.kennelCapacity} slots filled • ${state.stats.puppiesBred} puppies bred • ${state.stats.contestsWon} ribbons won</p>
          </div>
          <button type="button" class="btn btn-sm btn-secondary" data-action="tab" data-tab="breed">💕 Go Breed</button>
        </div>
        <div class="kennel-grid" style="margin-top:12px;">
          ${dogCards}
          ${emptyCards.join('')}
          ${expandCard}
        </div>
      </section>
    `;
  }

  function renderBreedTab(): string {
    syncBreedSelection();
    const now = Date.now();
    const idleMales = state.dogs.filter(
      (d) => d.sex === 'male' && d.stage === 'adult' && d.status === 'idle'
    );
    const idleFemales = state.dogs.filter(
      (d) => d.sex === 'female' && d.stage === 'adult' && d.status === 'idle'
    );
    const male = idleMales.find((d) => d.id === selectedMaleId) ?? null;
    const female = idleFemales.find((d) => d.id === selectedFemaleId) ?? null;
    const freeSlots = Math.max(
      0,
      state.kennelCapacity - state.dogs.length - state.activeBreedings.length
    );

    const fee = male && female ? computeBreedingFee(male, female) : 0;
    const durationSec = male && female ? computeBreedingDurationSec(male, female) : 0;
    const canBreed = Boolean(male && female && freeSlots > 0 && state.coins >= fee);
    const speedCooldown = ads.getCooldownRemainingMs(state, 'speed_timer', now);

    const malePicker = idleMales.length
      ? idleMales
          .map(
            (d) => `
          <button
            type="button"
            class="pick-card ${d.id === selectedMaleId ? 'is-selected' : ''}"
            data-action="select-male"
            data-dog-id="${escapeHtml(d.id)}"
          >
            ${renderDogSvg(d, { size: 68 })}
            <strong style="font-size:0.82rem;">${escapeHtml(d.name)} <span class="sex-male">♂</span></strong>
            <span class="pick-breed">${escapeHtml(d.breed)}</span>
            <span class="badge rarity-${d.rarity}">${RARITY_LABEL[d.rarity]}</span>
            <span style="font-size:0.7rem;color:var(--ink-muted);">Gen ${d.generation}</span>
          </button>
        `
          )
          .join('')
      : `<div class="mate-nudge">
           <p class="section-subtitle">No idle adult males yet. Adopt a male mate in the Shop (${RESCUE_ADOPT_COST} coins)!</p>
           <button type="button" class="btn btn-sm btn-amber" data-action="tab" data-tab="shop">Adopt Mate in Shop</button>
         </div>`;

    const femalePicker = idleFemales.length
      ? idleFemales
          .map(
            (d) => `
          <button
            type="button"
            class="pick-card ${d.id === selectedFemaleId ? 'is-selected' : ''}"
            data-action="select-female"
            data-dog-id="${escapeHtml(d.id)}"
          >
            ${renderDogSvg(d, { size: 68 })}
            <strong style="font-size:0.82rem;">${escapeHtml(d.name)} <span class="sex-female">♀</span></strong>
            <span class="pick-breed">${escapeHtml(d.breed)}</span>
            <span class="badge rarity-${d.rarity}">${RARITY_LABEL[d.rarity]}</span>
            <span style="font-size:0.7rem;color:var(--ink-muted);">Gen ${d.generation}</span>
          </button>
        `
          )
          .join('')
      : `<div class="mate-nudge">
           <p class="section-subtitle">No idle adult females yet. Adopt a female mate in the Shop (${RESCUE_ADOPT_COST} coins)!</p>
           <button type="button" class="btn btn-sm btn-amber" data-action="tab" data-tab="shop">Adopt Mate in Shop</button>
         </div>`;

    const activeCards = state.activeBreedings
      .map((b) => {
        const mom = state.dogs.find((d) => d.id === b.femaleId);
        const dad = state.dogs.find((d) => d.id === b.maleId);
        const isReady = now >= b.endsAt;
        return `
          <div class="active-card ${isReady ? 'is-ready' : ''}">
            <div class="status-row">
              <strong>💕 ${escapeHtml(mom?.name ?? 'Mom')} + ${escapeHtml(dad?.name ?? 'Dad')}</strong>
              <span class="badge ${isReady ? 'rarity-legendary' : 'badge-gen'}">${isReady ? 'Ready!' : 'Expecting'}</span>
            </div>
            <div class="status-row">
              ${renderProgressBar(b.startedAt, b.endsAt, now, {
                key: `breed-${b.id}`,
                variant: 'amber',
                readyText: 'Puppy arrived!',
              })}
            </div>
            <div class="dog-card-actions">
              ${
                isReady
                  ? `<button type="button" class="btn btn-sm btn-coral btn-block btn-glow" data-action="meet-puppy" data-breeding-id="${escapeHtml(b.id)}">🎉 Meet Puppy!</button>`
                  : `<button type="button" class="btn btn-sm btn-secondary btn-block" data-action="speed-timer" data-target-type="breeding" data-target-id="${escapeHtml(b.id)}" data-bonus-btn="speed_timer" ${speedCooldown > 0 ? 'disabled' : ''}>⚡ ${bonusButtonLabel('speed_timer', 'Instant Skip', now)}</button>`
              }
            </div>
          </div>
        `;
      })
      .join('');

    return `
      <section aria-label="Breeding">
        <div class="section-header">
          <div>
            <h1 class="section-title">💕 Breed a New Puppy</h1>
            <p class="section-subtitle">Combine coats, markings, and stats to unlock rarer bloodlines.</p>
          </div>
          <span class="badge ${freeSlots > 0 ? 'badge-soft-rec' : 'rarity-epic'}">${freeSlots} open slot${freeSlots === 1 ? '' : 's'}</span>
        </div>

        <div class="breed-layout" style="margin-top:12px;">
          <div style="display:flex;flex-direction:column;gap:12px;">
            <div class="card">
              <h2 class="subsection-title"><span class="sex-male">♂</span> Choose Adult Male</h2>
              <div class="breed-picker-grid">${malePicker}</div>
            </div>
            <div class="card">
              <h2 class="subsection-title"><span class="sex-female">♀</span> Choose Adult Female</h2>
              <div class="breed-picker-grid">${femalePicker}</div>
            </div>
          </div>

          <aside class="card breed-preview">
            <h2 class="subsection-title" style="margin-bottom:0;">Pair Preview</h2>
            <div class="breed-pair-visual">
              <div class="breed-parent-slot">
                ${female ? renderDogSvg(female, { size: 76 }) : '<span>Mom</span>'}
              </div>
              <span class="breed-arrow">+</span>
              <div class="breed-parent-slot">
                ${male ? renderDogSvg(male, { size: 76 }) : '<span>Dad</span>'}
              </div>
              <span class="breed-arrow">→</span>
              <div class="breed-parent-slot">
                <span style="font-size:1.6rem;">🐾</span>
              </div>
            </div>
            <p style="font-size:0.86rem;font-weight:700;">
              ${female && male ? `${escapeHtml(female.name)} + ${escapeHtml(male.name)} → Expected Puppy` : 'Select 1 idle male and 1 idle female'}
            </p>
            <div class="breed-meta-pills">
              <span class="badge badge-gen">Fee: ${fee === 0 ? 'Free' : `${fee} coins`}</span>
              <span class="badge badge-stage-adult">Time: ${durationSec > 0 ? `${durationSec}s` : '—'}</span>
              <span class="badge ${freeSlots > 0 ? 'badge-soft-rec' : 'sell-warning'}">Slots: ${freeSlots}</span>
            </div>
            <button
              type="button"
              class="btn btn-primary btn-block"
              data-action="start-breed"
              ${canBreed ? '' : 'disabled'}
            >
              💕 Breed Pair
            </button>
            ${
              freeSlots === 0
                ? `<button type="button" class="btn btn-sm btn-amber btn-block" data-action="goto-expand">+ Expand Kennel for More Slots</button>`
                : ''
            }
          </aside>
        </div>

        ${
          state.activeBreedings.length > 0
            ? `
          <div style="margin-top:16px;">
            <h2 class="subsection-title">Active Breedings</h2>
            <div class="active-list">${activeCards}</div>
          </div>
        `
            : ''
        }
      </section>
    `;
  }

  function renderDispatchCard(def: DispatchDef, idleAdults: Dog[], now: number): string {
    const active = state.activeDispatches.find((d) => d.dispatchId === def.id);
    const speedCooldown = ads.getCooldownRemainingMs(state, 'speed_timer', now);

    if (active) {
      const dog = state.dogs.find((d) => d.id === active.dogId);
      const isReady = now >= active.endsAt;
      return `
        <article class="dispatch-card ${isReady ? 'active-card is-ready' : ''}">
          <div class="dispatch-head">
            <div class="dispatch-icon" aria-hidden="true">${def.icon}</div>
            <div class="dispatch-info">
              <h3 class="dispatch-title">${escapeHtml(def.name)}</h3>
              <div class="badge-row">
                <span class="badge badge-gen">${escapeHtml(dog?.name ?? 'Dog')} on duty</span>
                ${def.recommendedVaccinated ? `<span class="badge badge-soft-rec">Recommended: Vaccinated</span>` : ''}
              </div>
            </div>
          </div>
          <div class="status-box">
            <div class="status-row">
              ${renderProgressBar(active.startedAt, active.endsAt, now, {
                key: `dispatch-${active.id}`,
                variant: def.kind === 'contest' ? 'amber' : 'sage',
                readyText: 'Finished!',
              })}
            </div>
            ${
              isReady
                ? `<button type="button" class="btn btn-sm btn-coral btn-block btn-glow" data-action="collect-dispatch" data-active-id="${escapeHtml(active.id)}">🎁 Collect Reward</button>`
                : `<button type="button" class="btn btn-sm btn-secondary btn-block" data-action="speed-timer" data-target-type="dispatch" data-target-id="${escapeHtml(active.id)}" data-bonus-btn="speed_timer" ${speedCooldown > 0 ? 'disabled' : ''}>⚡ ${bonusButtonLabel('speed_timer', 'Instant Skip', now)}</button>`
            }
          </div>
        </article>
      `;
    }

    let selectedId = dispatchSelection.get(def.id) ?? idleAdults[0]?.id ?? '';
    if (!idleAdults.some((d) => d.id === selectedId)) {
      selectedId = idleAdults[0]?.id ?? '';
      if (selectedId) dispatchSelection.set(def.id, selectedId);
    }
    const chosenDog = idleAdults.find((d) => d.id === selectedId) ?? null;
    const match = chosenDog ? getJobMatchRating(chosenDog, def) : null;

    return `
      <article class="dispatch-card">
        <div class="dispatch-head">
          <div class="dispatch-icon" aria-hidden="true">${def.icon}</div>
          <div class="dispatch-info">
            <h3 class="dispatch-title">${escapeHtml(def.name)}</h3>
            <p class="dispatch-desc">${escapeHtml(def.description)}</p>
          </div>
        </div>
        <div class="badge-row">
          <span class="badge badge-gen">⏱️ ${def.kind === 'contest' ? 'Show' : 'Work'}: ${formatDuration(def.durationSec * 1000)}</span>
          <span class="badge badge-rest">😴 Rest: ${formatDuration(def.durationSec * 10 * 1000)} (10×)</span>
          <span class="badge rarity-uncommon">Focus: ${titleCase(def.primaryStat)}${def.secondaryStat ? ` + ${titleCase(def.secondaryStat)}` : ''}</span>
          ${def.recommendedVaccinated ? `<span class="badge badge-soft-rec">Recommended: Vaccinated</span>` : ''}
        </div>
        <div class="dispatch-selector-row">
          ${
            idleAdults.length > 0
              ? `
            <select class="select-input" data-dispatch-select="${escapeHtml(def.id)}" aria-label="Select dog for ${escapeHtml(def.name)}">
              ${idleAdults
                .map((d) => {
                  const r = getJobMatchRating(d, def);
                  return `<option value="${escapeHtml(d.id)}" ${d.id === selectedId ? 'selected' : ''}>${escapeHtml(d.name)} (${r.stars}★ • ${r.estimatedMin}–${r.estimatedMax}c)</option>`;
                })
                .join('')}
            </select>
            ${
              match
                ? `
              <div class="match-preview">
                <span class="stars" aria-label="${match.stars} out of 5 stars">${formatStars(match.stars)}</span>
                <span>Est. 🪙 ${match.estimatedMin}–${match.estimatedMax}</span>
              </div>
            `
                : ''
            }
            <button type="button" class="btn btn-sm btn-primary btn-block" data-action="start-dispatch" data-dispatch-id="${escapeHtml(def.id)}">
              ${def.kind === 'contest' ? 'Enter Show' : 'Send to Job'}
            </button>
          `
              : `<p class="section-subtitle">No idle adult dogs available right now.</p>`
          }
        </div>
      </article>
    `;
  }

  function formatLongDuration(ms: number): string {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    if (days > 0) return `${days}d ${hours}h`;
    const mins = Math.floor((totalSec % 3600) / 60);
    if (hours > 0) return `${hours}h ${mins}m`;
    const secs = totalSec % 60;
    return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
  }

  function renderPlayTab(): string {
    const now = Date.now();
    if (state.dogs.length === 0) {
      return `<section class="section-header"><h1 class="section-title">🎾 Playroom</h1></section>`;
    }

    if (!selectedPlayDogId || !state.dogs.some((d) => d.id === selectedPlayDogId)) {
      selectedPlayDogId = state.dogs[0].id;
    }
    const dog = state.dogs.find((d) => d.id === selectedPlayDogId) ?? state.dogs[0];
    const conn = dog.connection ?? 0;
    const learned = dog.tricks ?? [];
    const isParkWalk = playSceneAnim === 'walk_park';

    const dogPills = state.dogs
      .map(
        (d) => `
          <button
            type="button"
            class="play-dog-pill ${d.id === dog.id ? 'is-active' : ''}"
            data-action="play-select"
            data-dog-id="${escapeHtml(d.id)}"
          >
            ${escapeHtml(d.name)} <span class="${d.sex === 'male' ? 'sex-male' : 'sex-female'}">${d.sex === 'male' ? '♂' : '♀'}</span>
            <small>♥ ${d.connection ?? 0}</small>
          </button>
        `
      )
      .join('');

    const stageClass = isParkWalk
      ? 'scene-park is-walking'
      : playSceneAnim === 'throw_ball'
        ? 'scene-playroom is-ball'
        : playSceneAnim === 'give_treat'
          ? 'scene-playroom is-treat'
          : playSceneAnim === 'pet'
            ? 'scene-playroom is-pet'
            : playSceneAnim?.startsWith('trick_')
              ? `scene-playroom is-${playSceneAnim}`
              : 'scene-playroom';

    const sceneLabel = isParkWalk
      ? `Walking to the sunny park with ${dog.name}!`
      : playSceneAnim === 'throw_ball'
        ? `${dog.name} chased the bouncing ball!`
        : playSceneAnim === 'give_treat'
          ? `Yum! ${dog.name} loved that crunchy treat!`
          : playSceneAnim === 'pet'
            ? `Happy tail wags & sweet head pats!`
            : playSceneAnim?.startsWith('trick_')
              ? `${dog.name} is showing off a trick! ✨`
              : `Spending 1-on-1 time with ${dog.name}`;

    const sceneFx = isParkWalk
      ? `<div class="park-sun" aria-hidden="true">☀️</div>
         <div class="park-cloud c1" aria-hidden="true">☁️</div>
         <div class="park-cloud c2" aria-hidden="true">☁️</div>
         <div class="park-tree t1" aria-hidden="true">🌳</div>
         <div class="park-tree t2" aria-hidden="true">🌲</div>
         <div class="park-path" aria-hidden="true"></div>
         <span class="scene-float sf1" aria-hidden="true">🌸</span>
         <span class="scene-float sf3" aria-hidden="true">🍃</span>`
      : playSceneAnim === 'throw_ball'
        ? `<span class="flying-ball" aria-hidden="true">🎾</span>
           <span class="scene-float sf2" aria-hidden="true">✨</span>`
        : playSceneAnim === 'give_treat'
          ? `<span class="flying-treat" aria-hidden="true">🦴</span>
             <span class="scene-float sf1" aria-hidden="true">💖</span>`
          : playSceneAnim === 'pet'
            ? `<span class="pet-hand-fx" aria-hidden="true">🤚</span>
               <span class="scene-float sf1" aria-hidden="true">💖</span>
               <span class="scene-float sf2" aria-hidden="true">💕</span>`
            : `<span class="scene-float sf1" aria-hidden="true">✨</span>
               <span class="scene-float sf2" aria-hidden="true">💛</span>`;

    const actionButtons = INTERACT_ACTIONS.map((act) => {
      const remain = getInteractCooldownRemainingMs(dog, act.id, now);
      const canAfford = state.coins >= act.cost;
      const disabled = remain > 0 || !canAfford;
      return `
        <button
          type="button"
          class="interact-card ${remain > 0 ? 'is-cooldown' : ''}"
          data-action="play-interact"
          data-dog-id="${escapeHtml(dog.id)}"
          data-interact-id="${act.id}"
          ${disabled ? 'disabled' : ''}
        >
          <span class="interact-icon" aria-hidden="true">${act.icon}</span>
          <strong class="interact-label">${escapeHtml(act.label)}</strong>
          <span class="interact-meta">
            +<strong>${act.connectionGain}</strong> ♥ · ${act.cost === 0 ? 'Free' : `🪙 ${act.cost}`}
          </span>
          <span class="interact-cd" data-interact-cd="${act.id}" data-dog-id="${escapeHtml(dog.id)}" data-ends-at="${dog.interactCooldowns?.[act.id] ?? 0}">
            ${remain > 0 ? `Rest ${formatLongDuration(remain)}` : `Ready (${Math.round(act.cooldownSec / 60)}m cd)`}
          </span>
        </button>
      `;
    }).join('');

    const trickCards = TRICKS.map((trick) => {
      const hasTrick = learned.includes(trick.id);
      const unlocked = conn >= trick.minConnection;
      const canBuy = unlocked && !hasTrick && state.coins >= trick.cost;
      return `
        <div class="trick-card ${hasTrick ? 'is-learned' : !unlocked ? 'is-locked' : ''}">
          <div class="trick-head">
            <span class="trick-icon" aria-hidden="true">${trick.icon}</span>
            <div style="min-width:0;flex:1;">
              <strong>${escapeHtml(trick.name)}</strong>
              <p>${escapeHtml(trick.description)}</p>
            </div>
          </div>
          <div class="trick-foot">
            <span class="badge ${unlocked || hasTrick ? 'badge-soft-rec' : 'badge-gen'}">
              ${hasTrick ? 'Learned ✓' : `♥ ${trick.minConnection} Connection`}
            </span>
            ${
              hasTrick
                ? `<button type="button" class="btn btn-sm btn-secondary" data-action="play-demo-trick" data-trick-id="${trick.id}">▶ Demo</button>`
                : `<button type="button" class="btn btn-sm btn-primary" data-action="play-learn-trick" data-dog-id="${escapeHtml(dog.id)}" data-trick-id="${trick.id}" ${canBuy ? '' : 'disabled'}>Learn 🪙 ${trick.cost}</button>`
            }
          </div>
        </div>
      `;
    }).join('');

    return `
      <section aria-label="Interactive Playroom">
        <div class="section-header">
          <div>
            <h1 class="section-title">🎾 Interactive Playroom</h1>
            <p class="section-subtitle">Bond 1-on-1 with your dog, walk to the park with your owner avatar, and teach tricks for the Weekly Talent Show!</p>
          </div>
          <span class="badge rarity-epic">Tricks: ${learned.length}/${TRICKS.length}</span>
        </div>

        <div class="play-dog-switcher" role="tablist" aria-label="Choose 1 dog to interact with">
          ${dogPills}
        </div>

        <div class="playroom-stage-card">
          <div class="play-stage playroom-stage ${stageClass}">
            ${sceneFx}
            <div class="owner-dog-duo ${isParkWalk ? 'is-strolling' : ''}">
              <div class="owner-actor">
                ${renderOwnerSvg({ size: isParkWalk ? 78 : 70 })}
              </div>
              <svg class="leash-svg" viewBox="0 0 80 44" width="64" height="36" aria-hidden="true">
                <path d="M 4 8 Q 40 40 76 24" fill="none" stroke="#c8553d" stroke-width="3.2" stroke-linecap="round" stroke-dasharray="${isParkWalk ? 'none' : 'none'}" />
              </svg>
              <div class="duo-dog-actor ${playSceneAnim ? `anim-${playSceneAnim}` : ''}">
                ${renderDogSvg(dog, {
                  size: isParkWalk ? 94 : 98,
                  showBadge: true,
                  pose: isParkWalk
                    ? 'walk'
                    : playSceneAnim === 'throw_ball'
                      ? 'run'
                      : 'sit',
                })}
              </div>
            </div>
            <span class="happy-badge">${escapeHtml(sceneLabel)}</span>
          </div>

          <div class="connection-panel">
            <div class="status-row">
              <strong>♥ Connection with ${escapeHtml(dog.name)}</strong>
              <strong>${conn} / 100</strong>
            </div>
            <div class="connection-track">
              <div class="connection-fill" style="width:${conn}%"></div>
              <span class="conn-tick" style="left:20%" title="Sit & Smile"></span>
              <span class="conn-tick" style="left:40%" title="Paw Shake"></span>
              <span class="conn-tick" style="left:60%" title="Roll Over"></span>
              <span class="conn-tick" style="left:80%" title="Happy Spin"></span>
              <span class="conn-tick" style="left:95%" title="Moonwalk"></span>
            </div>
            <p class="section-subtitle" style="margin:4px 0 0;">Bonding has lengthy cooldowns — raise Connection slowly to unlock impressive tricks!</p>
          </div>

          <div class="interact-grid">
            ${actionButtons}
          </div>
        </div>

        <div style="margin-top:18px;">
          <h2 class="subsection-title">✨ Teach New Tricks</h2>
          <div class="tricks-grid">
            ${trickCards}
          </div>
        </div>
      </section>
    `;
  }

  function renderJobsTab(): string {
    const now = Date.now();
    const idleAdults = state.dogs.filter((d) => d.stage === 'adult' && d.status === 'idle');
    const talentEligible = idleAdults.filter((d) => (d.tricks?.length ?? 0) > 0);
    const jobs = DISPATCHES.filter((d) => d.kind === 'job');
    const contests = DISPATCHES.filter((d) => d.kind === 'contest');
    const weeklyNext = state.weeklyTalentShow?.nextAt ?? 0;
    const weeklyRemain = Math.max(0, weeklyNext - now);
    const weeklyOpen = weeklyRemain === 0;
    const lastWeekly = state.weeklyTalentShow;

    return `
      <section aria-label="Jobs and Shows">
        <div class="section-header">
          <div>
            <h1 class="section-title">🏆 Jobs &amp; Shows</h1>
            <p class="section-subtitle">Playful outings earn coins &amp; podium ribbons. Dogs rest 10× afterward with happy naps!</p>
          </div>
          <span class="badge badge-soft-rec">${idleAdults.length} idle adult${idleAdults.length === 1 ? '' : 's'}</span>
        </div>

        <div class="weekly-talent-card">
          <div class="weekly-head">
            <div>
              <span class="badge rarity-legendary">🌟 Weekly Grand Event</span>
              <h2 class="weekly-title">Weekly Talent Show</h2>
              <p class="section-subtitle">Hosted once every 7 days! Enter an adult dog who knows at least 1 trick from the Playroom for huge prizes &amp; ribbons.</p>
            </div>
            <div class="weekly-timer-pill">
              ${weeklyOpen ? '<strong>OPEN NOW!</strong>' : `<span>Next show:</span><strong data-weekly-timer data-ends-at="${weeklyNext}">${formatLongDuration(weeklyRemain)}</strong>`}
            </div>
          </div>
          ${
            lastWeekly?.lastDogName
              ? `<p class="weekly-last">Last Champion: <strong>${escapeHtml(lastWeekly.lastDogName)}</strong> (${lastWeekly.lastPlacement === 'finalist' ? 'Finalist' : `${lastWeekly.lastPlacement} Place`} · 🪙 ${lastWeekly.lastCoins ?? 0} · ${lastWeekly.lastTrickCount ?? 0} trick${lastWeekly.lastTrickCount === 1 ? '' : 's'})</p>`
              : ''
          }
          <div class="dispatch-selector-row">
            ${
              !weeklyOpen
                ? `<button type="button" class="btn btn-sm btn-secondary" disabled>Come back in ${formatLongDuration(weeklyRemain)}</button>`
                : talentEligible.length > 0
                  ? `<div style="display:flex;gap:8px;flex-wrap:wrap;">
                      <select class="select-input" data-weekly-select aria-label="Select dog for Weekly Talent Show" style="flex:1;min-width:180px;">
                        ${talentEligible
                          .map(
                            (d) =>
                              `<option value="${escapeHtml(d.id)}">${escapeHtml(d.name)} (${d.tricks?.length ?? 0} tricks · ♥ ${d.connection ?? 0})</option>`
                          )
                          .join('')}
                      </select>
                      <button type="button" class="btn btn-amber" data-action="enter-weekly-show">🌟 Enter Talent Show</button>
                    </div>`
                  : `<button type="button" class="btn btn-sm btn-primary" data-action="tab" data-tab="play">🎾 Teach a Trick in Playroom First</button>`
            }
          </div>
        </div>

        <div style="margin-top:14px;">
          <h2 class="subsection-title">🦺 Working Dog Rentals (Happy Playtime!)</h2>
          <div class="dispatch-grid">
            ${jobs.map((def) => renderDispatchCard(def, idleAdults, now)).join('')}
          </div>
        </div>

        <div style="margin-top:18px;">
          <h2 class="subsection-title">🎀 Shows &amp; Contests</h2>
          <div class="dispatch-grid">
            ${contests.map((def) => renderDispatchCard(def, idleAdults, now)).join('')}
          </div>
        </div>
      </section>
    `;
  }

  function renderShopTab(): string {
    const now = Date.now();
    const sampleCooldown = ads.getCooldownRemainingMs(state, 'free_sample', now);
    const maxLevel = KENNEL_UPGRADE_COSTS.length;
    const isMaxKennel = state.kennelLevel >= maxLevel;
    const upgradeCost = isMaxKennel ? 0 : KENNEL_UPGRADE_COSTS[state.kennelLevel];
    const nextCap = isMaxKennel ? state.kennelCapacity : KENNEL_TIERS[state.kennelLevel + 1];
    const freeSlots = Math.max(
      0,
      state.kennelCapacity - state.dogs.length - state.activeBreedings.length
    );

    const inventory = state.inventory ?? [];
    const ownedAcc = state.ownedAccessories ?? [];

    const inventoryRows = inventory.length
      ? inventory
          .map((entry) => {
            const expired = isInventoryItemExpired(entry, now);
            const remainMs = Math.max(0, (entry.expiresAt ?? now) - now);
            const def =
              entry.kind === 'food'
                ? FOODS.find((f) => f.id === entry.itemId)
                : VACCINES.find((v) => v.id === entry.itemId);
            if (!def) return '';
            const defaultDog =
              entry.kind === 'vaccine'
                ? state.dogs.find((d) => !d.vaccines.includes(entry.itemId))?.id ??
                  state.dogs[0]?.id ??
                  ''
                : state.dogs[0]?.id ?? '';
            return `
              <div class="inv-row ${expired ? 'is-expired' : ''}">
                <div class="inv-info">
                  <strong>${def.icon} ${escapeHtml(def.name)}</strong>
                  <span class="inv-expiry ${expired ? 'is-expired' : ''}" data-inv-expiry="${escapeHtml(entry.id)}" data-ends-at="${entry.expiresAt ?? 0}">
                    ${expired ? '⚠️ EXPIRED — unsafe to eat!' : `Fresh · ${formatLongDuration(remainMs)} left`}
                  </span>
                </div>
                <div class="inv-actions">
                  <select class="select-input inv-select" data-inv-dog="${escapeHtml(entry.id)}" aria-label="Choose dog for ${escapeHtml(def.name)}">
                    ${state.dogs
                      .map((d) => {
                        const already =
                          entry.kind === 'vaccine' && d.vaccines.includes(entry.itemId);
                        return `<option value="${escapeHtml(d.id)}" ${d.id === defaultDog ? 'selected' : ''}>${escapeHtml(d.name)}${already ? ' ✓' : ''}</option>`;
                      })
                      .join('')}
                  </select>
                  <button type="button" class="btn btn-sm ${expired && entry.kind === 'food' ? 'btn-coral' : 'btn-primary'}" data-action="use-inv" data-entry-id="${escapeHtml(entry.id)}" ${state.dogs.length === 0 || (expired && entry.kind === 'vaccine') ? 'disabled' : ''}>
                    ${entry.kind === 'food' ? 'Feed' : 'Vaccinate'}
                  </button>
                  <button type="button" class="btn btn-sm btn-secondary" data-action="discard-inv" data-entry-id="${escapeHtml(entry.id)}" title="Discard item">
                    🗑️
                  </button>
                </div>
              </div>
            `;
          })
          .join('')
      : `<p class="section-subtitle" style="margin:4px 0 0;">Your bag is empty. Buy foods or vaccines below — they go into your inventory first!</p>`;

    const vetRows = state.dogs
      .map(
        (d) => `
          <div class="vet-row ${d.sick ? 'is-sick' : ''}">
            <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;">
              ${renderDogSvg(d, { size: 46, showBadge: false })}
              <div style="min-width:0;">
                <strong>${escapeHtml(d.name)}</strong>
                <span class="vet-status">${d.sick ? `🤒 Unwell: ${escapeHtml(d.sickReason ?? 'Upset tummy')}` : `💚 Healthy · 🛡️ ${d.vaccines.length}/4 vaccines`}</span>
              </div>
            </div>
            <div class="vet-actions">
              <button type="button" class="btn btn-sm btn-secondary" data-action="vet-checkup" data-dog-id="${escapeHtml(d.id)}" ${state.coins < VET_CHECKUP_COST ? 'disabled' : ''}>
                Checkup 🪙 ${VET_CHECKUP_COST}
              </button>
              ${
                d.sick
                  ? `<button type="button" class="btn btn-sm btn-coral" data-action="vet-treat" data-dog-id="${escapeHtml(d.id)}" ${state.coins < VET_TREATMENT_COST ? 'disabled' : ''}>
                      Cure 🪙 ${VET_TREATMENT_COST}
                    </button>`
                  : ''
              }
            </div>
          </div>
        `
      )
      .join('');

    const foodCards = FOODS.map((food) => {
      const statChips = STAT_META.filter(({ key }) => (food.stats[key] ?? 0) > 0)
        .map(({ key, short }) => `+${food.stats[key]} ${short}`)
        .join(' · ');
      const shelfMin = Math.round((FOOD_SHELF_LIFE_SEC[food.id] ?? 900) / 60);

      return `
        <article class="shop-card">
          <div class="shop-card-head">
            <div class="shop-icon" aria-hidden="true">${food.icon}</div>
            <div style="min-width:0;">
              <h3 style="font-size:0.95rem;">${escapeHtml(food.name)}</h3>
              <span style="font-size:0.72rem;font-weight:700;color:var(--sage-dark);">${escapeHtml(statChips)} · Shelf: ${shelfMin}m</span>
            </div>
            <span class="shop-price">🪙 ${food.cost}</span>
          </div>
          <p class="shop-desc">${escapeHtml(food.description)}</p>
          <button type="button" class="btn btn-sm btn-primary btn-block" data-action="buy-food" data-food-id="${escapeHtml(food.id)}" ${state.coins < food.cost ? 'disabled' : ''}>
            Buy to Inventory (🪙 ${food.cost})
          </button>
        </article>
      `;
    }).join('');

    const vaccineCards = VACCINES.map((vac) => `
      <article class="shop-card">
        <div class="shop-card-head">
          <div class="shop-icon" aria-hidden="true">${vac.icon}</div>
          <div style="min-width:0;">
            <h3 style="font-size:0.95rem;">${escapeHtml(vac.name)}</h3>
            <span style="font-size:0.72rem;font-weight:700;color:var(--sky);">Tier ${vac.tier} · +${Math.round(vac.rarityLift * 100)}% Rare Lift</span>
          </div>
          <span class="shop-price">🪙 ${vac.cost}</span>
        </div>
        <p class="shop-desc">${escapeHtml(vac.description)}</p>
        <button type="button" class="btn btn-sm btn-primary btn-block" data-action="buy-vaccine" data-vaccine-id="${escapeHtml(vac.id)}" ${state.coins < vac.cost ? 'disabled' : ''}>
          Buy to Inventory (🪙 ${vac.cost})
        </button>
      </article>
    `).join('');

    const accessoryCards = ACCESSORIES.map((acc) => {
      const owned = ownedAcc.includes(acc.id);
      return `
        <article class="shop-card">
          <div class="shop-card-head">
            <div class="shop-icon" aria-hidden="true">${acc.icon}</div>
            <div style="min-width:0;">
              <h3 style="font-size:0.95rem;">${escapeHtml(acc.name)}</h3>
              <span style="font-size:0.72rem;font-weight:700;color:var(--ink-muted);">${acc.slot === 'collar' ? 'Collar' : 'Ribbon'}</span>
            </div>
            <span class="shop-price">${owned ? 'Owned' : `🪙 ${acc.cost}`}</span>
          </div>
          <p class="shop-desc">${escapeHtml(acc.description)}</p>
          <button type="button" class="btn btn-sm ${owned ? 'btn-secondary' : 'btn-amber'} btn-block" data-action="buy-accessory" data-accessory-id="${escapeHtml(acc.id)}" ${owned || state.coins < acc.cost ? 'disabled' : ''}>
            ${owned ? 'Owned ✓ (Equip in Care)' : `Buy ${acc.slot === 'collar' ? 'Collar' : 'Ribbon'} (🪙 ${acc.cost})`}
          </button>
        </article>
      `;
    }).join('');

    return `
      <section aria-label="Shop">
        <div class="section-header">
          <div>
            <h1 class="section-title">🛍️ Shop, Inventory &amp; Vet Clinic</h1>
            <p class="section-subtitle">Bought foods &amp; vaccines go to your Inventory first — watch expiry dates so your pups don't get sick!</p>
          </div>
          <span class="badge badge-gen">🎒 ${inventory.length} in bag</span>
        </div>

        <div class="inv-panel" id="owner-inventory-panel">
          <div class="status-row" style="margin-bottom:8px;">
            <h2 class="subsection-title" style="margin:0;">🎒 Owner Inventory (${inventory.length})</h2>
            <span style="font-size:0.74rem;color:var(--ink-muted);">Expired food causes sickness!</span>
          </div>
          <div class="inv-list">${inventoryRows}</div>
        </div>

        <div class="vet-panel" id="vet-clinic-panel">
          <h2 class="subsection-title" style="margin:0 0 8px;">🏥 Vet Clinic — Checkups, Vaccines &amp; Treatment</h2>
          <div class="vet-list">${vetRows}</div>
        </div>

        <div class="shop-top-grid" style="margin-top:12px;">
          <article class="shop-card shop-card-highlight">
            <div class="shop-card-head">
              <div class="shop-icon" aria-hidden="true">🎁</div>
              <div>
                <h3 style="font-size:0.96rem;">Free Bonus Boost</h3>
                <span style="font-size:0.72rem;font-weight:700;color:#7a4e0c;">+${FREE_SAMPLE_COINS} coins sample</span>
              </div>
            </div>
            <p class="shop-desc">Claim a complimentary snack allowance every 3 minutes to keep your kennel bustling.</p>
            <button type="button" class="btn btn-sm btn-amber btn-block" data-action="claim-sample" data-bonus-btn="free_sample" ${sampleCooldown > 0 ? 'disabled' : ''}>
              ${bonusButtonLabel('free_sample', `Claim +${FREE_SAMPLE_COINS} Coins`, now)}
            </button>
          </article>

          <article class="shop-card ${highlightExpand ? 'expand-pulse' : ''}" id="kennel-expansion-card">
            <div class="shop-card-head">
              <div class="shop-icon" aria-hidden="true">🏡</div>
              <div>
                <h3 style="font-size:0.96rem;">Kennel Expansion</h3>
                <span style="font-size:0.72rem;font-weight:700;color:var(--sage-dark);">${isMaxKennel ? 'Max Capacity' : `${state.kennelCapacity} → ${nextCap} slots`}</span>
              </div>
              ${!isMaxKennel ? `<span class="shop-price">🪙 ${upgradeCost}</span>` : ''}
            </div>
            <p class="shop-desc">Tiers: ${KENNEL_TIERS.join(' → ')} slots. Room for bigger packs and breeding lines.</p>
            <button type="button" class="btn btn-sm btn-primary btn-block" data-action="upgrade-kennel" ${isMaxKennel || state.coins < upgradeCost ? 'disabled' : ''}>
              ${isMaxKennel ? 'Fully Expanded ✓' : `Upgrade to ${nextCap} Slots`}
            </button>
          </article>

          <article class="shop-card">
            <div class="shop-card-head">
              <div class="shop-icon" aria-hidden="true">🐕</div>
              <div>
                <h3 style="font-size:0.96rem;">Rescue Adoption</h3>
                <span style="font-size:0.72rem;font-weight:700;color:var(--ink-muted);">Gen 1 Adult · ${freeSlots} open</span>
              </div>
              <span class="shop-price">🪙 ${RESCUE_ADOPT_COST}</span>
            </div>
            <p class="shop-desc">Adopt a friendly Gen-1 dog anytime so your breeding pairs always have a match.</p>
            <div class="modal-actions-spread">
              <button type="button" class="btn btn-sm btn-secondary" data-action="adopt" data-sex="male" ${freeSlots === 0 || state.coins < RESCUE_ADOPT_COST ? 'disabled' : ''}>
                <span class="sex-male">♂</span> Adopt Male
              </button>
              <button type="button" class="btn btn-sm btn-secondary" data-action="adopt" data-sex="female" ${freeSlots === 0 || state.coins < RESCUE_ADOPT_COST ? 'disabled' : ''}>
                <span class="sex-female">♀</span> Adopt Female
              </button>
            </div>
          </article>
        </div>

        <div class="breed-unlock-panel">
          <div class="status-row" style="margin-bottom:8px;">
            <h2 class="subsection-title" style="margin:0;">🐾 Breed Unlocks (Owner Lv. ${getOwnerLevel(state)})</h2>
            <span class="badge badge-gen">XP: ${getOwnerXp(state)} / ${xpForNextLevel(getOwnerLevel(state))}</span>
          </div>
          <div class="breed-unlock-grid">
            ${BREED_UNLOCK_LEVELS.map((entry) => {
              const unlocked = getOwnerLevel(state) >= entry.unlockLevel;
              return `<span class="breed-unlock-chip ${unlocked ? 'is-unlocked' : 'is-locked'}">${unlocked ? '✓' : '🔒'} ${escapeHtml(entry.breed)} ${unlocked ? '' : `<small>Lv.${entry.unlockLevel}</small>`}</span>`;
            }).join('')}
          </div>
        </div>

        <div style="margin-top:16px;">
          <h2 class="subsection-title">🥣 Selected Foods (Goes to Inventory)</h2>
          <div class="shop-grid">${foodCards}</div>
        </div>

        <div style="margin-top:18px;">
          <h2 class="subsection-title">🛡️ Vaccines (Goes to Inventory)</h2>
          <div class="shop-grid">${vaccineCards}</div>
        </div>

        <div style="margin-top:18px;">
          <h2 class="subsection-title">🎀 Collars &amp; Ribbons</h2>
          <div class="shop-grid">${accessoryCards}</div>
        </div>
      </section>
    `;
  }

  function renderPolaroidCard(
    dog: Dog,
    photo: GalleryPhoto,
    opts: { mode: 'offer' | 'saved'; owned?: boolean }
  ): string {
    const isGala = photo.dispatchId === 'fashion-show';
    const sceneClass = isGala
      ? 'scene-gala'
      : photo.dispatchId === 'popularity-contest'
        ? 'scene-popularity'
        : photo.dispatchId === 'sled-pull'
          ? 'scene-sled'
          : photo.dispatchId === 'search-rescue'
            ? 'scene-rescue'
            : 'scene-scent';

    const outfitOverlay = isGala
      ? photo.dogSex === 'male'
        ? `<div class="dog-outfit outfit-mini" aria-hidden="true"><span class="outfit-tophat-sm">🎩</span><span class="outfit-bowtie-sm">🎀</span></div>`
        : `<div class="dog-outfit outfit-mini" aria-hidden="true"><span class="outfit-tiara-sm">👑</span><span class="outfit-bow-sm">🎀</span></div>`
      : '';

    const rarityLabel =
      photo.rarity === 'iconic' ? 'Iconic' : photo.rarity === 'golden' ? 'Golden' : 'Classic';
    const canAfford = state.coins >= photo.cost;

    const photoPose: 'walk' | 'run' =
      photo.dispatchId === 'sled-pull' || photo.dispatchId === 'search-rescue'
        ? 'run'
        : 'walk';

    return `
      <div class="polaroid-card photo-${photo.rarity}">
        <div class="polaroid-frame ${sceneClass}">
          ${isGala ? '<div class="runway-carpet-sm" aria-hidden="true"></div>' : ''}
          <div class="polaroid-dog">
            ${renderDogSvg(dog, { size: 62, showBadge: false, pose: photoPose })}
            ${outfitOverlay}
          </div>
          <span class="photo-tier-tag tier-${photo.rarity}">${rarityLabel}</span>
        </div>
        <div class="polaroid-caption">
          <strong>${escapeHtml(photo.caption)}</strong>
          <span>${escapeHtml(photo.dispatchName)}</span>
        </div>
        ${
          opts.mode === 'offer'
            ? opts.owned
              ? `<button type="button" class="btn btn-sm btn-secondary btn-block" disabled>Saved ✓</button>`
              : `<button type="button" class="btn btn-sm btn-amber btn-block" data-action="buy-photo" data-dog-id="${escapeHtml(photo.dogId)}" data-photo-id="${escapeHtml(photo.id)}" ${canAfford ? '' : 'disabled'}>Buy 🪙 ${photo.cost}</button>`
            : photo.placement
              ? `<span class="badge badge-gen" style="align-self:center;">${photo.placement === 'finalist' ? 'Finalist' : `${photo.placement} Place`}</span>`
              : ''
        }
      </div>
    `;
  }

  function renderModal(): string {
    if (modal.type === 'none') return '';

    if (modal.type === 'dog') {
      const modalDogId = modal.dogId;
      const dog = state.dogs.find((d) => d.id === modalDogId);
      if (!dog) return '';
      const sellValue = computeSellValue(dog);
      const sellWarning = getSellWarning(state, dog.id);
      const canSell = dog.status !== 'breeding' && dog.status !== 'on_job';
      const sexSymbol = dog.sex === 'male' ? '♂' : '♀';

      return `
        <div class="modal-backdrop" data-action="modal-backdrop">
          <div class="modal-card" role="dialog" aria-modal="true" aria-label="${escapeHtml(dog.name)} details">
            <button type="button" class="modal-close" data-action="close-modal" aria-label="Close">×</button>
            <div class="dog-card-top">
              <div class="dog-portrait" style="width:104px;height:104px;">
                ${renderDogSvg(dog, { size: 96, showBadge: true })}
              </div>
              <div class="dog-meta">
                <h2 class="modal-title" style="padding-right:28px;">${escapeHtml(dog.name)} <span class="${dog.sex === 'male' ? 'sex-male' : 'sex-female'}">${sexSymbol}</span></h2>
                <div class="badge-row">
                  <span class="badge rarity-${dog.rarity}">${RARITY_LABEL[dog.rarity]}</span>
                  <span class="badge badge-stage-${dog.stage}">${dog.stage === 'puppy' ? 'Puppy' : 'Adult'}</span>
                  <span class="badge badge-gen">Gen ${dog.generation}</span>
                </div>
                <p style="font-size:0.78rem;color:var(--ink-muted);">
                  ${dog.parentNames ? `Parents: ${escapeHtml(dog.parentNames[0])} &amp; ${escapeHtml(dog.parentNames[1])}` : 'Founder bloodline'} · Sell value: <strong>🪙 ${sellValue}</strong>
                </p>
              </div>
            </div>

            <div class="modal-section">
              <strong style="font-size:0.86rem;">Stats</strong>
              ${renderStatBars(dog)}
              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px;">
                <button type="button" class="btn btn-sm btn-amber" data-action="goto-jobs">🏆 Send to Job / Show</button>
              </div>
            </div>

            <div class="modal-section">
              <div class="status-row" style="margin-bottom:6px;">
                <strong style="font-size:0.86rem;">🎒 Feed &amp; Vaccinate from Inventory (${(state.inventory ?? []).length})</strong>
                <button type="button" class="btn btn-sm btn-secondary" data-action="tab" data-tab="shop">Buy in Shop</button>
              </div>
              ${(() => {
                const nowMs = Date.now();
                const items = state.inventory ?? [];
                if (items.length === 0) {
                  return `<p class="section-subtitle" style="margin:2px 0 0;">Your inventory is empty. Buy foods &amp; vaccines in the Shop first!</p>`;
                }
                return items
                  .map((entry) => {
                    const expired = isInventoryItemExpired(entry, nowMs);
                    const remainMs = Math.max(0, (entry.expiresAt ?? nowMs) - nowMs);
                    const def =
                      entry.kind === 'food'
                        ? FOODS.find((f) => f.id === entry.itemId)
                        : VACCINES.find((v) => v.id === entry.itemId);
                    if (!def) return '';
                    const already =
                      entry.kind === 'vaccine' && dog.vaccines.includes(entry.itemId);
                    return `
                      <div class="modal-list-row ${expired ? 'is-expired' : ''}">
                        <div class="modal-list-info">
                          <strong>${def.icon} ${escapeHtml(def.name)}</strong>
                          <span data-inv-expiry="${escapeHtml(entry.id)}" data-ends-at="${entry.expiresAt ?? 0}" class="${expired ? 'inv-expiry is-expired' : ''}">
                            ${expired ? '⚠️ EXPIRED — unsafe!' : `Fresh · ${formatLongDuration(remainMs)} left`}
                          </span>
                        </div>
                        <div style="display:flex;gap:6px;">
                          <button type="button" class="btn btn-sm ${expired && entry.kind === 'food' ? 'btn-coral' : 'btn-primary'}" data-action="use-inv" data-entry-id="${escapeHtml(entry.id)}" data-dog-id="${escapeHtml(dog.id)}" ${already || (expired && entry.kind === 'vaccine') ? 'disabled' : ''}>
                            ${already ? 'Owned' : entry.kind === 'food' ? 'Feed' : 'Vaccinate'}
                          </button>
                          <button type="button" class="btn btn-sm btn-secondary" data-action="discard-inv" data-entry-id="${escapeHtml(entry.id)}" title="Discard">🗑️</button>
                        </div>
                      </div>
                    `;
                  })
                  .join('');
              })()}
            </div>

            ${
              dog.sick
                ? `<div class="sell-warning" style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                    <span>🤒 Unwell: ${escapeHtml(dog.sickReason ?? 'Upset tummy')}. Needs vet care!</span>
                    <button type="button" class="btn btn-sm btn-coral" data-action="vet-treat" data-dog-id="${escapeHtml(dog.id)}" ${state.coins < VET_TREATMENT_COST ? 'disabled' : ''}>Cure at Vet 🪙 ${VET_TREATMENT_COST}</button>
                  </div>`
                : ''
            }

            <div class="modal-section">
              <strong style="font-size:0.86rem;">🎀 Collars &amp; Ribbons Closet</strong>
              ${(['collar', 'ribbon'] as const)
                .map((slot) => {
                  const owned = ACCESSORIES.filter(
                    (a) => a.slot === slot && (state.ownedAccessories ?? []).includes(a.id)
                  );
                  const equippedId =
                    slot === 'collar' ? dog.equippedCollar : dog.equippedRibbon;
                  return `
                    <div class="closet-row">
                      <span class="closet-label">${slot === 'collar' ? 'Collar:' : 'Ribbon:'}</span>
                      <div class="closet-chips">
                        <button type="button" class="btn btn-sm ${!equippedId ? 'btn-primary' : 'btn-secondary'}" data-action="equip-accessory" data-dog-id="${escapeHtml(dog.id)}" data-slot="${slot}" data-accessory-id="">None</button>
                        ${owned
                          .map(
                            (acc) =>
                              `<button type="button" class="btn btn-sm ${equippedId === acc.id ? 'btn-primary' : 'btn-secondary'}" data-action="equip-accessory" data-dog-id="${escapeHtml(dog.id)}" data-slot="${slot}" data-accessory-id="${escapeHtml(acc.id)}">${acc.icon} ${escapeHtml(acc.name)}</button>`
                          )
                          .join('')}
                        ${owned.length === 0 ? `<span style="font-size:0.74rem;color:var(--ink-muted);">Buy ${slot}s in Shop!</span>` : ''}
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>

            <div class="modal-section">
              <strong style="font-size:0.86rem;">📸 Personal Gallery (${dog.gallery?.length ?? 0})</strong>
              ${
                dog.gallery && dog.gallery.length > 0
                  ? `<div class="gallery-grid">
                      ${dog.gallery
                        .map((photo) => renderPolaroidCard(dog, photo, { mode: 'saved' }))
                        .join('')}
                    </div>`
                  : `<p class="section-subtitle" style="margin:4px 0 0;">No shots saved yet. Finish a job or show to buy best-moment keepsake photos!</p>`
              }
            </div>

            <div class="modal-section">
              <strong style="font-size:0.86rem;">Sell Dog</strong>
              ${
                modal.confirmSell && sellWarning
                  ? `
                <div class="sell-warning">⚠️ ${escapeHtml(sellWarning)}</div>
                <div class="modal-actions">
                  <button type="button" class="btn btn-sm btn-secondary" data-action="cancel-sell">Keep ${escapeHtml(dog.name)}</button>
                  <button type="button" class="btn btn-sm btn-coral" data-action="confirm-sell" data-dog-id="${escapeHtml(dog.id)}">Confirm Sell (🪙 ${sellValue})</button>
                </div>
              `
                  : `
                <div class="status-row">
                  <span>${canSell ? `Rehome ${escapeHtml(dog.name)} to a loving family.` : 'Cannot sell while busy breeding or on a job.'}</span>
                  <button type="button" class="btn btn-sm btn-coral" data-action="request-sell" data-dog-id="${escapeHtml(dog.id)}" ${canSell ? '' : 'disabled'}>Sell 🪙 ${sellValue}</button>
                </div>
              `
              }
            </div>
          </div>
        </div>
      `;
    }

    if (modal.type === 'puppy_reveal') {
      const { puppy, male, female, mutatedGenes } = modal;
      const sellValue = computeSellValue(puppy);
      return `
        <div class="modal-backdrop">
          <div class="modal-card" role="dialog" aria-modal="true" aria-label="New puppy arrived">
            ${renderConfetti()}
            <div class="reveal-stage">
              <span class="badge badge-gen">🎉 New Puppy Arrived!</span>
              <h2 class="modal-title" style="padding:0;">Meet ${escapeHtml(puppy.name)}!</h2>
              <div class="breed-pair-visual" style="gap:6px;">
                <div class="breed-parent-slot" style="width:52px;height:52px;">${renderDogSvg(female, { size: 48 })}</div>
                <span class="breed-arrow">+</span>
                <div class="breed-parent-slot" style="width:52px;height:52px;">${renderDogSvg(male, { size: 48 })}</div>
                <span class="breed-arrow">→</span>
                <div class="reveal-puppy-frame">
                  ${renderDogSvg(puppy, { size: 136, showBadge: true })}
                </div>
              </div>
              <div class="badge-row" style="justify-content:center;">
                <span class="badge rarity-${puppy.rarity}">✨ ${RARITY_LABEL[puppy.rarity]}</span>
                <span class="badge badge-gen">Gen ${puppy.generation}</span>
                <span class="badge badge-stage-puppy">${puppy.sex === 'male' ? '♂ Boy' : '♀ Girl'}</span>
              </div>
              ${
                mutatedGenes.length > 0
                  ? `
                <div class="badge-row" style="justify-content:center;">
                  ${mutatedGenes
                    .map(
                      (g) =>
                        `<span class="badge badge-mutated">🌟 Mutated ${GENE_LABELS[g]}: ${escapeHtml(titleCase(puppy.genes[g]))}</span>`
                    )
                    .join('')}
                </div>
              `
                  : `<span style="font-size:0.78rem;color:var(--ink-muted);">Inherited classic traits from ${escapeHtml(female.name)} &amp; ${escapeHtml(male.name)}.</span>`
              }
              <div class="modal-section" style="width:100%;">
                ${renderStatBars(puppy)}
              </div>
              <div class="modal-actions-spread" style="width:100%;">
                <button type="button" class="btn btn-primary" data-action="puppy-resolve" data-choice="raise" data-puppy-id="${escapeHtml(puppy.id)}">🏡 Raise in Kennel</button>
                <button type="button" class="btn btn-amber" data-action="puppy-resolve" data-choice="sell" data-puppy-id="${escapeHtml(puppy.id)}">🪙 Sell for ${sellValue}</button>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    if (modal.type === 'reward') {
      const { reward } = modal;
      const now = Date.now();
      const doubleCooldown = ads.getCooldownRemainingMs(state, 'double_payout', now);
      const canDouble = !reward.doubled && doubleCooldown === 0;
      const placementMap: Record<Placement, { label: string; icon: string }> = {
        '1st': { label: '1st Place · Gold', icon: '🥇' },
        '2nd': { label: '2nd Place · Silver', icon: '🥈' },
        '3rd': { label: '3rd Place · Bronze', icon: '🥉' },
        finalist: { label: 'Finalist', icon: '🎀' },
      };
      const isPodiumWin = reward.contest && reward.contest.placement !== 'finalist';

      return `
        <div class="modal-backdrop">
          <div class="modal-card" role="dialog" aria-modal="true" aria-label="Reward summary">
            ${isPodiumWin ? renderConfetti() : ''}
            <div class="reveal-stage">
              <span class="badge badge-gen">${reward.kind === 'contest' ? 'Show Results' : 'Job Complete'}</span>
              <h2 class="modal-title" style="padding:0;">${escapeHtml(reward.dispatchName)}</h2>
              <p class="section-subtitle">${escapeHtml(reward.dogName)} returned happy and proud!</p>
              ${
                reward.contest
                  ? `
                <div class="podium-badge podium-${reward.contest.placement}">
                  <span>${placementMap[reward.contest.placement].icon}</span>
                  <span>${placementMap[reward.contest.placement].label}</span>
                </div>
                <div class="vote-bar-wrap">
                  <div class="status-row">
                    <span>Crowd Vote Tally</span>
                    <strong>${reward.contest.votes} / ${reward.contest.maxVotes}</strong>
                  </div>
                  <div class="vote-bar-track">
                    <div class="vote-bar-fill" style="width:${Math.min(100, Math.round((reward.contest.votes / reward.contest.maxVotes) * 100))}%"></div>
                  </div>
                </div>
                ${
                  reward.contest.ribbonAwarded
                    ? `<span class="badge rarity-epic">🎀 ${titleCase(reward.contest.ribbonAwarded)} Ribbon Awarded!</span>`
                    : ''
                }
              `
                  : ''
              }
              <div class="modal-section" style="width:100%;align-items:center;">
                <span style="font-size:0.82rem;color:var(--ink-muted);font-weight:700;">Coins Earned</span>
                <div style="font-size:1.7rem;font-weight:900;color:#6b430a;">🪙 +${reward.coins}</div>
                ${reward.doubled ? `<span class="badge rarity-uncommon">2× Bonus Applied!</span>` : ''}
              </div>
              ${
                state.dogs.length === 1
                  ? `<div class="sell-warning" style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;background:#edf7ee;border-color:#b7dec0;color:#2f6838;">
                      <span>💤 ${escapeHtml(reward.dogName)} is taking a cozy 10× nap! Adopt a 2nd dog (${RESCUE_ADOPT_COST}c) so someone's always ready to play.</span>
                      <button type="button" class="btn btn-sm btn-primary" data-action="tab" data-tab="shop">Go to Shop</button>
                    </div>`
                  : ''
              }
              ${
                reward.photoOffers && reward.photoOffers.length > 0
                  ? (() => {
                      const rewardDog = state.dogs.find((d) => d.id === reward.dogId);
                      if (!rewardDog) return '';
                      return `
                        <div class="modal-section" style="width:100%;margin-top:6px;">
                          <div class="photo-offer-head">
                            <strong style="font-size:0.86rem;">📸 Best Moments — Save to ${escapeHtml(rewardDog.name)}'s Gallery?</strong>
                            <span class="badge badge-gen">🪙 ${state.coins}</span>
                          </div>
                          <div class="photo-offer-grid">
                            ${reward.photoOffers
                              .map((photo) => {
                                const owned = (rewardDog.gallery ?? []).some((p) => p.id === photo.id);
                                return renderPolaroidCard(rewardDog, photo, { mode: 'offer', owned });
                              })
                              .join('')}
                          </div>
                        </div>
                      `;
                    })()
                  : ''
              }
              <div class="modal-actions-spread" style="width:100%;">
                <button type="button" class="btn btn-primary" data-action="close-modal">Collect</button>
                <button type="button" class="btn btn-amber" data-action="double-reward" ${reward.doubled ? '' : `data-bonus-btn="double_payout" data-base-coins="${reward.coins}"`} ${canDouble ? '' : 'disabled'}>
                  ${reward.doubled ? '2× Claimed ✓' : doubleCooldown > 0 ? `Bonus (${formatDuration(doubleCooldown)})` : `2× Bonus (+${reward.coins})`}
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    if (modal.type === 'care_anim') {
      const { kind, dog, title, subtitle, response, badge } = modal;
      const isPet = kind === 'pet';
      return `
        <div class="modal-backdrop" data-action="modal-backdrop">
          <div class="modal-card care-anim-card" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
            <button type="button" class="modal-close" data-action="close-modal" aria-label="Close">×</button>
            <div style="text-align:center;">
              <span class="badge ${isPet ? 'rarity-rare' : 'badge-soft-rec'}">${escapeHtml(badge)}</span>
              <h2 class="modal-title" style="margin-top:8px;">${escapeHtml(title)}</h2>
              <p class="section-subtitle">${escapeHtml(subtitle)}</p>
            </div>
            <div class="play-stage care-stage ${isPet ? 'scene-pet-care' : 'scene-vet-care'}">
              ${
                isPet
                  ? `<span class="stroke-hand" aria-hidden="true">🤚</span>
                     <span class="care-float cf1" aria-hidden="true">💖</span>
                     <span class="care-float cf2" aria-hidden="true">💕</span>
                     <span class="care-float cf3" aria-hidden="true">✨</span>`
                  : `<span class="vet-needle" aria-hidden="true">💉</span>
                     <span class="vet-shield-pop" aria-hidden="true">🛡️</span>
                     <span class="care-float cf1" aria-hidden="true">✨</span>
                     <span class="care-float cf2" aria-hidden="true">💚</span>
                     <span class="care-float cf3" aria-hidden="true">🦴</span>`
              }
              <div class="care-dog-actor ${isPet ? 'dog-pet-happy' : 'dog-vax-brave'}">
                ${renderDogSvg(dog, { size: 118, showBadge: true })}
              </div>
              <span class="happy-badge">${escapeHtml(isPet ? '♥ Purring… well, wagging!' : 'Brave pup! 🛡️')}</span>
            </div>
            <div class="care-response-bubble">
              <span class="care-response-icon" aria-hidden="true">${isPet ? '🐶' : '🩺'}</span>
              <p>${escapeHtml(response)}</p>
            </div>
            <button type="button" class="btn btn-primary btn-block" data-action="close-modal">
              ${isPet ? `Aww, Good ${escapeHtml(dog.name)}!` : `All Done, Brave ${escapeHtml(dog.name)}!`}
            </button>
          </div>
        </div>
      `;
    }

    if (modal.type === 'send_anim') {
      const { dog, dispatch, estimatedMin, estimatedMax, restSec, endsAt } = modal;
      const isGala = dispatch.id === 'fashion-show';
      const isPop = dispatch.id === 'popularity-contest';
      const isSled = dispatch.id === 'sled-pull';
      const isRescue = dispatch.id === 'search-rescue';
      const sceneClass = isGala
        ? 'scene-gala'
        : isPop
          ? 'scene-popularity'
          : isSled
            ? 'scene-sled'
            : isRescue
              ? 'scene-rescue'
              : 'scene-scent';

      const sceneCopy = isGala
        ? dog.sex === 'male'
          ? `All dressed up in a top hat & bow tie — strutting the gala runway!`
          : `All dressed up in a golden tiara & satin bow — sparkling on the gala runway!`
        : isPop
          ? `So happy to meet the cheering crowd!`
          : isSled
            ? `Wheee! Joyful snow-day dash through the pines!`
            : isRescue
              ? `Happy trail explorer ready for adventure!`
              : `Playing sniff-and-seek for hidden treats!`;

      const outfitOverlay = isGala
        ? dog.sex === 'male'
          ? `<div class="dog-outfit outfit-male" aria-hidden="true">
               <span class="outfit-tophat">🎩</span>
               <span class="outfit-bowtie">🎀</span>
             </div>`
          : `<div class="dog-outfit outfit-female" aria-hidden="true">
               <span class="outfit-tiara">👑</span>
               <span class="outfit-bow">🎀</span>
             </div>`
        : '';

      const sceneProps = isGala
        ? `<div class="runway-carpet" aria-hidden="true"></div>
           <span class="scene-float sf1" aria-hidden="true">✨</span>
           <span class="scene-float sf2" aria-hidden="true">📸</span>
           <span class="scene-float sf3" aria-hidden="true">💛</span>`
        : isPop
          ? `<span class="scene-float sf1" aria-hidden="true">💖</span>
             <span class="scene-float sf2" aria-hidden="true">🌟</span>
             <span class="scene-float sf3" aria-hidden="true">👏</span>`
          : isSled
            ? `<span class="scene-float sf1" aria-hidden="true">❄️</span>
               <span class="scene-float sf2" aria-hidden="true">🛷</span>
               <span class="scene-float sf3" aria-hidden="true">❄️</span>`
            : isRescue
              ? `<span class="scene-float sf1" aria-hidden="true">🌲</span>
                 <span class="scene-float sf2" aria-hidden="true">✨</span>
                 <span class="scene-float sf3" aria-hidden="true">🐾</span>`
              : `<span class="scene-float sf1" aria-hidden="true">🦴</span>
                 <span class="scene-float sf2" aria-hidden="true">🔍</span>
                 <span class="scene-float sf3" aria-hidden="true">✨</span>`;

      const remainMs = Math.max(0, endsAt - Date.now());

      return `
        <div class="modal-backdrop" data-action="modal-backdrop">
          <div class="modal-card send-anim-card" role="dialog" aria-modal="true" aria-label="${escapeHtml(dispatch.name)} playtime">
            <button type="button" class="modal-close" data-action="close-modal" aria-label="Close">×</button>
            <div style="text-align:center;">
              <span class="badge ${isGala || isPop ? 'rarity-epic' : 'rarity-uncommon'}">${dispatch.icon} ${escapeHtml(dispatch.name)}</span>
              <h2 class="modal-title" style="margin-top:8px;">${escapeHtml(dog.name)} is having a blast!</h2>
              <p class="section-subtitle">${escapeHtml(sceneCopy)}</p>
            </div>
            <div class="play-stage ${sceneClass}">
              ${sceneProps}
              <div class="play-dog-actor ${isGala ? 'actor-runway' : 'actor-play'}">
                <div class="actor-inner">
                  ${renderDogSvg(dog, {
                    size: 112,
                    showBadge: true,
                    pose: isSled || isRescue ? 'run' : 'walk',
                  })}
                  ${outfitOverlay}
                </div>
              </div>
              <span class="happy-badge" aria-hidden="true">😊 Happy!</span>
            </div>
            <div class="send-summary-grid">
              <div class="send-summary-pill">
                <span>⏱️ Duration</span>
                <strong data-timer-label="send-${escapeHtml(dog.id)}" data-ends-at="${endsAt}">${formatDuration(remainMs)}</strong>
              </div>
              <div class="send-summary-pill">
                <span>🪙 Est. Earnings</span>
                <strong>${estimatedMin}–${estimatedMax}</strong>
              </div>
              <div class="send-summary-pill">
                <span>😴 Rest After (10×)</span>
                <strong>${formatDuration(restSec * 1000)}</strong>
              </div>
            </div>
            <button type="button" class="btn btn-primary btn-block" data-action="close-modal">
              Yay! Have Fun, ${escapeHtml(dog.name)}!
            </button>
          </div>
        </div>
      `;
    }

    if (modal.type === 'reset') {
      return `
        <div class="modal-backdrop" data-action="modal-backdrop">
          <div class="modal-card" role="dialog" aria-modal="true" aria-label="Reset save">
            <button type="button" class="modal-close" data-action="close-modal" aria-label="Close">×</button>
            <h2 class="modal-title">Reset Kennel Save?</h2>
            <p class="section-subtitle">This clears your dogs, coins, ribbons, and upgrades and returns you to the free starter dog picker.</p>
            <div class="modal-actions">
              <button type="button" class="btn btn-sm btn-secondary" data-action="close-modal">Cancel</button>
              <button type="button" class="btn btn-sm btn-coral" data-action="confirm-reset">Yes, Reset Save</button>
            </div>
          </div>
        </div>
      `;
    }

    return '';
  }

  function renderStarterScreen(): string {
    const options = STARTER_DOGS.filter((d) => d.sex === starterSex);
    const selected =
      options.find((d) => d.id === selectedStarterId) ?? options[0];
    if (selected && selected.id !== selectedStarterId) {
      selectedStarterId = selected.id;
      if (!starterNameDirty) starterName = selected.suggestedName;
    }

    const cards = options
      .map((tpl) => {
        const previewDog: Dog = {
          id: tpl.id,
          name: tpl.suggestedName,
          sex: tpl.sex,
          breed: tpl.breed,
          stage: 'adult',
          generation: 1,
          genes: tpl.genes,
          stats: tpl.stats,
          vaccines: [],
          nutritionBoost: 0,
          rarity: 'common',
          status: 'idle',
          ribbons: { fashion: 0, popularity: 0 },
        };
        const isSelected = tpl.id === selected.id;
        return `
          <button
            type="button"
            class="starter-card ${isSelected ? 'is-selected' : ''}"
            data-action="starter-select"
            data-starter-id="${escapeHtml(tpl.id)}"
            aria-pressed="${isSelected}"
          >
            <div class="starter-card-top">
              <div class="dog-portrait starter-portrait">
                ${renderDogSvg(previewDog, { size: 90, showBadge: false })}
              </div>
              <div class="starter-info">
                <div class="starter-breed-row">
                  <strong class="starter-breed">${escapeHtml(tpl.breed)}</strong>
                  <span class="sex-icon ${tpl.sex === 'male' ? 'sex-male' : 'sex-female'}">${tpl.sex === 'male' ? '♂' : '♀'}</span>
                </div>
                <p class="starter-tagline">${escapeHtml(tpl.tagline)}</p>
              </div>
            </div>
            ${renderStatBars(previewDog)}
          </button>
        `;
      })
      .join('');

    return `
      <div class="app-shell starter-shell">
        <header class="starter-header">
          <div class="brand-mark starter-brand">
            <span class="brand-logo" aria-hidden="true">🐾</span>
            <div>
              <h1 class="brand-title">Pawline Kennel</h1>
              <p class="brand-sub">Choose your FREE first dog &amp; give them a name</p>
            </div>
          </div>
          <div class="starter-sex-toggle" role="tablist" aria-label="Choose dog sex">
            <button
              type="button"
              class="starter-sex-btn ${starterSex === 'male' ? 'is-active' : ''}"
              data-action="starter-sex"
              data-sex="male"
            >
              ♂ Males (${STARTER_DOGS.filter((d) => d.sex === 'male').length} Breeds)
            </button>
            <button
              type="button"
              class="starter-sex-btn ${starterSex === 'female' ? 'is-active' : ''}"
              data-action="starter-sex"
              data-sex="female"
            >
              ♀ Females (${STARTER_DOGS.filter((d) => d.sex === 'female').length} Breeds)
            </button>
          </div>
        </header>

        <main class="starter-main">
          <div class="starter-grid">
            ${cards}
          </div>
        </main>

        <footer class="starter-footer">
          <div class="starter-footer-inner">
            <div class="starter-name-group">
              <label for="starter-name-input" class="starter-name-label">
                Name your <strong>${escapeHtml(selected.breed)}</strong>
              </label>
              <input
                id="starter-name-input"
                type="text"
                class="starter-name-input"
                maxlength="20"
                value="${escapeHtml(starterName)}"
                placeholder="${escapeHtml(selected.suggestedName)}"
                data-starter-name-input
              />
            </div>
            <button
              type="button"
              class="btn btn-primary btn-lg starter-confirm-btn"
              data-action="starter-confirm"
            >
              🐾 Adopt FREE Starter
            </button>
          </div>
        </footer>
        <div class="toast-container" data-toast-container></div>
      </div>
    `;
  }

  function render(): void {
    if (!state.starterChosen) {
      root.innerHTML = renderStarterScreen();
      renderToasts();
      return;
    }

    const content =
      activeTab === 'kennel'
        ? renderKennelTab()
        : activeTab === 'play'
          ? renderPlayTab()
          : activeTab === 'breed'
            ? renderBreedTab()
            : activeTab === 'jobs'
              ? renderJobsTab()
              : renderShopTab();

    root.innerHTML = `
      <div class="app-shell">
        <div class="top-chrome">
          ${renderHud()}
          ${renderNav()}
        </div>
        <main class="main-content">
          ${renderOnboardingBanner()}
          ${content}
        </main>
        ${renderModal()}
        <div class="toast-container" data-toast-container></div>
      </div>
    `;
    renderToasts();
  }

  function refreshLiveTimers(now: number): void {
    root.querySelectorAll<HTMLElement>('[data-timer-label]').forEach((el) => {
      const endsAt = Number(el.dataset.endsAt ?? 0);
      if (!Number.isFinite(endsAt)) return;
      const remain = Math.max(0, endsAt - now);
      el.textContent = remain === 0 ? 'Ready!' : formatDuration(remain);
    });

    root.querySelectorAll<HTMLElement>('[data-progress-bar]').forEach((el) => {
      const startedAt = Number(el.dataset.startedAt ?? 0);
      const endsAt = Number(el.dataset.endsAt ?? 0);
      if (!Number.isFinite(startedAt) || !Number.isFinite(endsAt)) return;
      const total = Math.max(1000, endsAt - startedAt);
      const remain = Math.max(0, endsAt - now);
      const pct = Math.min(100, Math.max(0, ((total - remain) / total) * 100));
      el.style.width = `${pct.toFixed(1)}%`;
      if (remain === 0) el.classList.add('is-ready');
    });

    root.querySelectorAll<HTMLButtonElement>('[data-bonus-btn]').forEach((btn) => {
      const placement = btn.dataset.bonusBtn as AdPlacement | undefined;
      if (!placement) return;
      const remain = ads.getCooldownRemainingMs(state, placement, now);
      if (remain > 0) {
        btn.disabled = true;
        btn.textContent =
          placement === 'speed_timer'
            ? `⚡ Bonus (${formatDuration(remain)})`
            : `Bonus (${formatDuration(remain)})`;
      } else if (btn.disabled) {
        btn.disabled = false;
        if (placement === 'speed_timer') {
          btn.textContent = '⚡ Instant Skip';
        } else if (placement === 'double_payout') {
          const baseCoins = Number(btn.dataset.baseCoins ?? 0);
          btn.textContent = baseCoins > 0 ? `2× Bonus (+${baseCoins})` : '2× Bonus';
        } else {
          btn.textContent = `Claim +${FREE_SAMPLE_COINS} Coins`;
        }
      }
    });

    root.querySelectorAll<HTMLElement>('[data-interact-cd]').forEach((el) => {
      const endsAt = Number(el.dataset.endsAt ?? 0);
      if (!Number.isFinite(endsAt) || endsAt <= 0) return;
      const remain = Math.max(0, endsAt - now);
      if (remain > 0) {
        el.textContent = `Rest ${formatLongDuration(remain)}`;
      } else {
        const card = el.closest<HTMLButtonElement>('button[data-interact-id]');
        if (card) {
          card.classList.remove('is-cooldown');
          const actId = card.dataset.interactId as InteractAction | undefined;
          const actDef = INTERACT_ACTIONS.find((a) => a.id === actId);
          if (actDef && state.coins >= actDef.cost) card.disabled = false;
          el.textContent = actDef ? `Ready (${Math.round(actDef.cooldownSec / 60)}m cd)` : 'Ready!';
        }
      }
    });

    root.querySelectorAll<HTMLElement>('[data-inv-expiry]').forEach((el) => {
      const endsAt = Number(el.dataset.endsAt ?? 0);
      if (!Number.isFinite(endsAt) || endsAt <= 0) return;
      const remain = Math.max(0, endsAt - now);
      if (remain > 0) {
        el.textContent = `Fresh · ${formatLongDuration(remain)} left`;
      } else {
        el.textContent = '⚠️ EXPIRED — unsafe to eat!';
        el.classList.add('is-expired');
        el.closest('.inv-row, .modal-list-row')?.classList.add('is-expired');
      }
    });

    root.querySelectorAll<HTMLElement>('[data-weekly-timer]').forEach((el) => {
      const endsAt = Number(el.dataset.endsAt ?? 0);
      if (!Number.isFinite(endsAt)) return;
      const remain = Math.max(0, endsAt - now);
      el.textContent = remain === 0 ? 'OPEN NOW!' : formatLongDuration(remain);
    });
  }

  function snapshotReadyIds(): void {
    readyBreedingSet.clear();
    readyDispatchSet.clear();
    const now = Date.now();
    for (const b of state.activeBreedings) {
      if (now >= b.endsAt) readyBreedingSet.add(b.id);
    }
    for (const d of state.activeDispatches) {
      if (now >= d.endsAt) readyDispatchSet.add(d.id);
    }
  }

  snapshotReadyIds();
  render();

  const onClick = async (event: MouseEvent): Promise<void> => {
    soundFx.unlock();
    const rawTarget = event.target as HTMLElement | null;
    if (rawTarget?.closest('.care-dog-actor, .duo-dog-actor, .dog-portrait')) {
      const icons = ['💖', '💕', '✨', '♥'];
      for (let i = 0; i < 3; i += 1) {
        const spark = document.createElement('span');
        spark.className = 'tap-heart-burst';
        spark.textContent = icons[(Math.floor(Math.random() * icons.length))];
        spark.style.left = `${event.clientX + (i - 1) * 18}px`;
        spark.style.top = `${event.clientY - i * 8}px`;
        spark.style.animationDelay = `${i * 0.06}s`;
        document.body.appendChild(spark);
        window.setTimeout(() => spark.remove(), 1100);
      }
      if (rawTarget.closest('.care-dog-actor, .duo-dog-actor')) {
        soundFx.playPop();
      }
    }

    const target = rawTarget?.closest<HTMLElement>('[data-action]');
    if (!target) return;
    const action = target.dataset.action;
    if (!action) return;

    if (action === 'modal-backdrop') {
      if (event.target === target) {
        modal = { type: 'none' };
        render();
      }
      return;
    }

    if (busyAction) return;

    switch (action) {
      case 'starter-sex': {
        const nextSex = target.dataset.sex as Sex | undefined;
        if (nextSex === 'male' || nextSex === 'female') {
          soundFx.playPop();
          starterSex = nextSex;
          const first = STARTER_DOGS.find((d) => d.sex === nextSex);
          if (first) {
            selectedStarterId = first.id;
            if (!starterNameDirty) starterName = first.suggestedName;
          }
          render();
        }
        break;
      }
      case 'starter-select': {
        const id = target.dataset.starterId;
        const tpl = STARTER_DOGS.find((d) => d.id === id);
        if (tpl) {
          soundFx.playPop();
          selectedStarterId = tpl.id;
          if (!starterNameDirty) starterName = tpl.suggestedName;
          render();
        }
        break;
      }
      case 'starter-confirm': {
        const inputEl = root.querySelector<HTMLInputElement>('[data-starter-name-input]');
        const rawName = inputEl ? inputEl.value : starterName;
        const res = chooseStarterDog(state, selectedStarterId, rawName, Date.now());
        if (res.ok) {
          soundFx.playFanfare();
          activeTab = 'kennel';
          persist();
          render();
          showToast(res.message ?? 'Welcome to Pawline Kennel!', 'success');
        } else {
          showToast(res.error ?? 'Could not adopt starter dog.', 'error');
        }
        break;
      }
      case 'play-select': {
        const dogId = target.dataset.dogId;
        if (dogId) {
          soundFx.playPop();
          selectedPlayDogId = dogId;
          playSceneAnim = null;
          render();
        }
        break;
      }
      case 'play-interact': {
        const dogId = target.dataset.dogId;
        const actionId = target.dataset.interactId as InteractAction | undefined;
        if (!dogId || !actionId) return;
        const res = interactWithDog(state, dogId, actionId, Date.now());
        if (res.ok) {
          const tick = tickState(state, Date.now());
          if (tick.maturedIds.includes(dogId)) soundFx.playFanfare();
          else if (actionId === 'walk_park') soundFx.playFanfare();
          else soundFx.playBark();
          playSceneAnim = actionId;
          if (playSceneTimer !== null) window.clearTimeout(playSceneTimer);
          playSceneTimer = window.setTimeout(() => {
            playSceneAnim = null;
            if (activeTab === 'play' && modal.type === 'none') render();
          }, actionId === 'walk_park' ? 4200 : 2800);
          grantXp(actionId === 'walk_park' ? 18 : 12);
          persist();
          render();
          triggerCoinPop();
          showToast(res.message ?? 'Great bonding time!', 'success');
        } else {
          showToast(res.error ?? 'Could not interact right now.', 'error');
        }
        break;
      }
      case 'play-learn-trick': {
        const dogId = target.dataset.dogId;
        const trickId = target.dataset.trickId as TrickId | undefined;
        if (!dogId || !trickId) return;
        const res = learnTrick(state, dogId, trickId);
        if (res.ok) {
          soundFx.playRibbon();
          playSceneAnim = `trick_${trickId}`;
          if (playSceneTimer !== null) window.clearTimeout(playSceneTimer);
          playSceneTimer = window.setTimeout(() => {
            playSceneAnim = null;
            if (activeTab === 'play' && modal.type === 'none') render();
          }, 2600);
          grantXp(25);
          persist();
          render();
          triggerCoinPop();
          showToast(res.message ?? 'New trick learned!', 'success');
        } else {
          showToast(res.error ?? 'Could not learn trick.', 'error');
        }
        break;
      }
      case 'play-demo-trick': {
        const trickId = target.dataset.trickId as TrickId | undefined;
        if (!trickId) return;
        soundFx.playPop();
        playSceneAnim = `trick_${trickId}`;
        if (playSceneTimer !== null) window.clearTimeout(playSceneTimer);
        playSceneTimer = window.setTimeout(() => {
          playSceneAnim = null;
          if (activeTab === 'play' && modal.type === 'none') render();
        }, 2400);
        render();
        break;
      }
      case 'enter-weekly-show': {
        const selectEl = root.querySelector<HTMLSelectElement>('[data-weekly-select]');
        const dogId = selectEl?.value;
        if (!dogId) return;
        const res = enterWeeklyTalentShow(state, dogId, Date.now());
        if (res.ok && res.reward) {
          soundFx.playFanfare();
          grantXp(80);
          persist();
          modal = { type: 'reward', reward: res.reward };
          render();
          triggerCoinPop();
        } else {
          showToast(res.error ?? 'Could not enter Weekly Talent Show.', 'error');
        }
        break;
      }
      case 'tab': {
        const nextTab = target.dataset.tab as TabId | undefined;
        if (nextTab) {
          soundFx.playPop();
          activeTab = nextTab;
          highlightExpand = false;
          render();
        }
        break;
      }
      case 'goto-expand': {
        soundFx.playPop();
        activeTab = 'shop';
        highlightExpand = true;
        render();
        window.setTimeout(() => {
          root.querySelector('#kennel-expansion-card')?.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
          });
        }, 60);
        break;
      }
      case 'goto-jobs': {
        soundFx.playPop();
        modal = { type: 'none' };
        activeTab = 'jobs';
        render();
        break;
      }
      case 'toggle-mute': {
        state.muted = !state.muted;
        soundFx.setMuted(state.muted);
        persist();
        if (!state.muted) soundFx.playPop();
        render();
        break;
      }
      case 'open-reset': {
        soundFx.playPop();
        modal = { type: 'reset' };
        render();
        break;
      }
      case 'confirm-reset': {
        clearState();
        state = createInitialState();
        soundFx.setMuted(state.muted);
        soundFx.playBark();
        modal = { type: 'none' };
        activeTab = 'kennel';
        starterSex = 'male';
        selectedStarterId =
          STARTER_DOGS.find((d) => d.sex === 'male')?.id ?? STARTER_DOGS[0].id;
        starterName =
          STARTER_DOGS.find((d) => d.sex === 'male')?.suggestedName ?? 'Max';
        starterNameDirty = false;
        lastCoins = state.coins;
        snapshotReadyIds();
        persist();
        render();
        showToast('Started a fresh kennel!', 'success');
        break;
      }
      case 'close-modal': {
        soundFx.playPop();
        modal = { type: 'none' };
        render();
        break;
      }
      case 'open-dog': {
        const dogId = target.dataset.dogId;
        if (dogId) {
          soundFx.playPop();
          modal = { type: 'dog', dogId };
          render();
        }
        break;
      }
      case 'select-male': {
        selectedMaleId = target.dataset.dogId ?? null;
        soundFx.playPop();
        render();
        break;
      }
      case 'select-female': {
        selectedFemaleId = target.dataset.dogId ?? null;
        soundFx.playPop();
        render();
        break;
      }
      case 'start-breed': {
        if (!selectedMaleId || !selectedFemaleId) return;
        const res = startBreeding(state, selectedMaleId, selectedFemaleId, Date.now());
        if (res.ok) {
          soundFx.playBark();
          persist();
          render();
          triggerCoinPop();
          showToast(res.message ?? 'Breeding started!', 'success');
        } else {
          showToast(res.error ?? 'Could not start breeding.', 'error');
        }
        break;
      }
      case 'meet-puppy': {
        const breedingId = target.dataset.breedingId;
        if (!breedingId) return;
        busyAction = true;
        try {
          const breeding = state.activeBreedings.find((b) => b.id === breedingId);
          const male = state.dogs.find((d) => d.id === breeding?.maleId);
          const female = state.dogs.find((d) => d.id === breeding?.femaleId);
          const res = completeBreeding(state, breedingId, Date.now());
          if (res.ok && res.puppy && male && female) {
            soundFx.playFanfare();
            grantXp(30);
            readyBreedingSet.delete(breedingId);
            persist();
            modal = {
              type: 'puppy_reveal',
              puppy: res.puppy,
              male,
              female,
              mutatedGenes: res.mutatedGenes ?? [],
            };
            render();
          } else {
            showToast(res.error ?? 'Puppy is not ready yet.', 'error');
          }
        } finally {
          busyAction = false;
        }
        break;
      }
      case 'puppy-resolve': {
        if (modal.type !== 'puppy_reveal' || modal.resolved) return;
        const choice = target.dataset.choice as 'raise' | 'sell' | undefined;
        const puppyId = target.dataset.puppyId;
        if (!choice || !puppyId) return;
        modal.resolved = true;
        busyAction = true;
        try {
          const res = resolvePuppy(state, puppyId, choice);
          if (res.ok) {
            if (choice === 'sell') soundFx.playCoin();
            else soundFx.playBark();
            modal = { type: 'none' };
            persist();
            render();
            triggerCoinPop();
            showToast(res.message ?? 'Updated kennel!', 'success');
          } else {
            modal.resolved = false;
            showToast(res.error ?? 'Action failed.', 'error');
          }
        } finally {
          busyAction = false;
        }
        break;
      }
      case 'start-dispatch': {
        const dispatchId = target.dataset.dispatchId;
        if (!dispatchId) return;
        const selectEl = root.querySelector<HTMLSelectElement>(
          `[data-dispatch-select="${dispatchId}"]`
        );
        const dogId = selectEl?.value ?? dispatchSelection.get(dispatchId);
        if (!dogId) return;
        const dog = state.dogs.find((d) => d.id === dogId);
        const def = DISPATCHES.find((d) => d.id === dispatchId);
        const now = Date.now();
        const match = dog && def ? getJobMatchRating(dog, def) : null;
        const res = startDispatch(state, dogId, dispatchId, now);
        if (res.ok && dog && def && match) {
          soundFx.playFanfare();
          persist();
          modal = {
            type: 'send_anim',
            dog,
            dispatch: def,
            estimatedMin: match.estimatedMin,
            estimatedMax: match.estimatedMax,
            restSec: def.durationSec * 10,
            endsAt: dog.readyAt ?? now + def.durationSec * 1000,
          };
          render();
        } else if (res.ok) {
          soundFx.playBark();
          persist();
          render();
          showToast(res.message ?? 'Dispatch started!', 'success');
        } else {
          showToast(res.error ?? 'Could not start dispatch.', 'error');
        }
        break;
      }
      case 'collect-dispatch': {
        const activeId = target.dataset.activeId;
        if (!activeId) return;
        busyAction = true;
        try {
          const res = collectDispatch(state, activeId, false, Date.now());
          if (res.ok && res.reward) {
            readyDispatchSet.delete(activeId);
            grantXp(res.reward.kind === 'contest' ? 35 : 25);
            if (res.reward.contest?.ribbonAwarded) soundFx.playRibbon();
            else soundFx.playCoin();
            persist();
            modal = { type: 'reward', reward: res.reward };
            render();
            triggerCoinPop();
          } else {
            showToast(res.error ?? 'Not ready to collect yet.', 'error');
          }
        } finally {
          busyAction = false;
        }
        break;
      }
      case 'buy-photo': {
        if (modal.type !== 'reward' || !modal.reward.photoOffers) return;
        const photoId = target.dataset.photoId;
        const dogId = target.dataset.dogId;
        if (!photoId || !dogId) return;
        const photo = modal.reward.photoOffers.find((p) => p.id === photoId);
        if (!photo) return;
        const res = buyGalleryPhoto(state, dogId, photo);
        if (res.ok) {
          soundFx.playShutter();
          grantXp(10);
          persist();
          render();
          triggerCoinPop();
          showToast(res.message ?? 'Saved to gallery!', 'success');
        } else {
          showToast(res.error ?? 'Could not buy photo.', 'error');
        }
        break;
      }
      case 'double-reward': {
        if (modal.type !== 'reward' || modal.reward.doubled || modal.doubling) return;
        modal.doubling = true;
        busyAction = true;
        try {
          const bonus = await ads.requestReward(state, 'double_payout', Date.now());
          if (bonus.granted) {
            const extra = modal.reward.coins;
            state.coins += extra;
            state.stats.totalEarned += extra;
            modal.reward.coins *= 2;
            modal.reward.doubled = true;
            soundFx.playCoin();
            persist();
            render();
            triggerCoinPop();
            showToast(`2× Bonus claimed! +${extra} coins`, 'success');
          } else {
            showToast('Bonus is still on cooldown.', 'error');
          }
        } finally {
          if (modal.type === 'reward') modal.doubling = false;
          busyAction = false;
        }
        break;
      }
      case 'speed-timer': {
        const targetType = target.dataset.targetType as
          | 'breeding'
          | 'growth'
          | 'dispatch'
          | 'cooldown'
          | undefined;
        const targetId = target.dataset.targetId;
        if (!targetType || !targetId) return;
        busyAction = true;
        try {
          const now = Date.now();
          const bonus = await ads.requestReward(state, 'speed_timer', now);
          if (!bonus.granted) {
            showToast('Bonus Boost is on cooldown.', 'error');
            return;
          }
          const res = speedUpTimer(state, targetType, targetId, now);
          if (res.ok) {
            soundFx.playFanfare();
            persist();
            snapshotReadyIds();
            render();
            showToast(res.message ?? 'Timer completed!', 'success');
          } else {
            showToast(res.error ?? 'Could not speed up timer.', 'error');
          }
        } finally {
          busyAction = false;
        }
        break;
      }
      case 'claim-sample': {
        busyAction = true;
        try {
          const bonus = await ads.requestReward(state, 'free_sample', Date.now());
          if (bonus.granted) {
            state.coins += FREE_SAMPLE_COINS;
            state.stats.totalEarned += FREE_SAMPLE_COINS;
            soundFx.playCoin();
            persist();
            render();
            triggerCoinPop();
            showToast(`Bonus sample claimed! +${FREE_SAMPLE_COINS} coins`, 'success');
          } else {
            showToast('Free sample is still on cooldown.', 'error');
          }
        } finally {
          busyAction = false;
        }
        break;
      }
      case 'buy-food': {
        const foodId = target.dataset.foodId;
        if (!foodId) return;
        const res = buyFoodToInventory(state, foodId, Date.now());
        if (res.ok) {
          soundFx.playCoin();
          persist();
          render();
          triggerCoinPop();
          showToast(res.message ?? 'Added food to inventory!', 'success');
        } else {
          showToast(res.error ?? 'Could not buy food.', 'error');
        }
        break;
      }
      case 'buy-vaccine': {
        const vaccineId = target.dataset.vaccineId;
        if (!vaccineId) return;
        const res = buyVaccineToInventory(state, vaccineId, Date.now());
        if (res.ok) {
          soundFx.playCoin();
          persist();
          render();
          triggerCoinPop();
          showToast(res.message ?? 'Added vaccine to inventory!', 'success');
        } else {
          showToast(res.error ?? 'Could not buy vaccine.', 'error');
        }
        break;
      }
      case 'use-inv': {
        const entryId = target.dataset.entryId;
        if (!entryId) return;
        const selectEl = root.querySelector<HTMLSelectElement>(
          `[data-inv-dog="${entryId}"]`
        );
        const dogId = target.dataset.dogId ?? selectEl?.value ?? state.dogs[0]?.id;
        if (!dogId) return;
        const invEntry = (state.inventory ?? []).find((item) => item.id === entryId);
        const dog = state.dogs.find((d) => d.id === dogId);
        const vacDef =
          invEntry?.kind === 'vaccine'
            ? VACCINES.find((v) => v.id === invEntry.itemId)
            : undefined;
        const res = useInventoryItem(state, entryId, dogId, Date.now());
        if (res.ok) {
          const tick = tickState(state, Date.now());
          const matured = tick.maturedIds.includes(dogId);
          if (res.gotSick) {
            soundFx.playSad();
            showToast(res.message ?? 'Dog ate expired food and got sick!', 'error');
          } else if (vacDef && dog) {
            soundFx.playFanfare();
            grantXp(20);
            modal = {
              type: 'care_anim',
              kind: 'vaccine',
              dog,
              badge: `${vacDef.icon} ${vacDef.name}`,
              title: matured ? `${dog.name} Grew Up! 🎉` : `Vaccinating ${dog.name}`,
              subtitle: `Quick, gentle Tier ${vacDef.tier} wellness shield (+${Math.round(vacDef.rarityLift * 100)}% Rare Lift).`,
              response: matured
                ? `${dog.name} was super brave for the vet, earned their shield, and grew into an adult!`
                : `Boop — all done! ${dog.name} gave a tiny brave bark and earned a shiny treat & health shield! 🛡️`,
            };
          } else if (matured) {
            soundFx.playFanfare();
            grantXp(20);
            showToast(`${res.message} They grew into an adult! 🎉`, 'success');
          } else {
            soundFx.playMunch();
            grantXp(12);
            showToast(res.message ?? 'Used item!', 'success');
          }
          persist();
          render();
        } else {
          showToast(res.error ?? 'Could not use item.', 'error');
        }
        break;
      }
      case 'discard-inv': {
        const entryId = target.dataset.entryId;
        if (!entryId) return;
        const res = discardInventoryItem(state, entryId);
        if (res.ok) {
          soundFx.playPop();
          persist();
          render();
          showToast(res.message ?? 'Discarded.', 'info');
        }
        break;
      }
      case 'buy-accessory': {
        const accId = target.dataset.accessoryId;
        if (!accId) return;
        const res = buyAccessory(state, accId);
        if (res.ok) {
          soundFx.playRibbon();
          grantXp(10);
          persist();
          render();
          triggerCoinPop();
          showToast(res.message ?? 'Accessory purchased!', 'success');
        } else {
          showToast(res.error ?? 'Could not buy accessory.', 'error');
        }
        break;
      }
      case 'equip-accessory': {
        const dogId = target.dataset.dogId;
        const slot = target.dataset.slot as 'collar' | 'ribbon' | undefined;
        const accId = target.dataset.accessoryId || null;
        if (!dogId || !slot) return;
        const res = equipAccessory(state, dogId, slot, accId);
        if (res.ok) {
          soundFx.playPop();
          persist();
          render();
          showToast(res.message ?? 'Updated look!', 'success');
        } else {
          showToast(res.error ?? 'Could not equip accessory.', 'error');
        }
        break;
      }
      case 'vet-checkup': {
        const dogId = target.dataset.dogId;
        if (!dogId) return;
        const res = vetCheckup(state, dogId);
        if (res.ok) {
          soundFx.playPop();
          grantXp(15);
          persist();
          render();
          triggerCoinPop();
          showToast(res.message ?? 'Checkup complete!', 'info');
        } else {
          showToast(res.error ?? 'Could not do checkup.', 'error');
        }
        break;
      }
      case 'vet-treat': {
        const dogId = target.dataset.dogId;
        if (!dogId) return;
        const res = vetTreatDog(state, dogId);
        if (res.ok) {
          soundFx.playFanfare();
          grantXp(15);
          persist();
          render();
          triggerCoinPop();
          showToast(res.message ?? 'Dog cured!', 'success');
        } else {
          showToast(res.error ?? 'Could not treat dog.', 'error');
        }
        break;
      }
      case 'pet-dog': {
        const dogId = target.dataset.dogId;
        if (!dogId) return;
        const dog = state.dogs.find((d) => d.id === dogId);
        const res = petDog(state, dogId);
        if (res.ok && dog) {
          const tick = tickState(state, Date.now());
          const matured = tick.maturedIds.includes(dogId);
          if (matured) soundFx.playFanfare();
          else soundFx.playPet();
          persist();
          modal = {
            type: 'care_anim',
            kind: 'pet',
            dog,
            badge: '🤚 Gentle Petting',
            title: matured ? `${dog.name} Grew Up! 🎉` : `Petting ${dog.name}`,
            subtitle: 'Soft, slow strokes along the ears and head.',
            response: matured
              ? `${dog.name} soaked up all the love and grew into a happy, confident adult!`
              : `${dog.name} leans into your hand, closes their eyes happily, and wags their tail nonstop! ♥`,
          };
          render();
        } else {
          showToast(res.error ?? 'Could not pet dog.', 'error');
        }
        break;
      }
      case 'modal-feed': {
        const dogId = target.dataset.dogId;
        const foodId = target.dataset.foodId;
        if (!dogId || !foodId) return;
        const res = applyFood(state, dogId, foodId);
        if (res.ok) {
          const tick = tickState(state, Date.now());
          if (tick.maturedIds.includes(dogId)) soundFx.playFanfare();
          else soundFx.playPop();
          persist();
          render();
          triggerCoinPop();
          showToast(
            tick.maturedIds.includes(dogId)
              ? `${res.message} They grew into an adult! 🎉`
              : (res.message ?? 'Fed dog!'),
            'success'
          );
        } else {
          showToast(res.error ?? 'Could not feed dog.', 'error');
        }
        break;
      }
      case 'modal-vaccine': {
        const dogId = target.dataset.dogId;
        const vaccineId = target.dataset.vaccineId;
        if (!dogId || !vaccineId) return;
        const dog = state.dogs.find((d) => d.id === dogId);
        const vac = VACCINES.find((v) => v.id === vaccineId);
        const res = applyVaccine(state, dogId, vaccineId);
        if (res.ok && dog && vac) {
          const tick = tickState(state, Date.now());
          const matured = tick.maturedIds.includes(dogId);
          soundFx.playFanfare();
          grantXp(20);
          persist();
          modal = {
            type: 'care_anim',
            kind: 'vaccine',
            dog,
            badge: `${vac.icon} ${vac.name}`,
            title: matured ? `${dog.name} Grew Up! 🎉` : `Vaccinating ${dog.name}`,
            subtitle: `Quick, gentle Tier ${vac.tier} wellness shield (+${Math.round(vac.rarityLift * 100)}% Rare Lift).`,
            response: matured
              ? `${dog.name} was super brave for the vet, earned their shield, and grew into an adult!`
              : `Boop — all done! ${dog.name} gave a tiny brave bark and earned a shiny treat & health shield! 🛡️`,
          };
          render();
          triggerCoinPop();
        } else {
          showToast(res.error ?? 'Could not apply vaccine.', 'error');
        }
        break;
      }
      case 'request-sell': {
        const dogId = target.dataset.dogId;
        if (!dogId || modal.type !== 'dog') return;
        const warn = getSellWarning(state, dogId);
        if (warn) {
          modal.confirmSell = true;
          render();
          return;
        }
        const res = sellDog(state, dogId);
        if (res.ok) {
          soundFx.playCoin();
          modal = { type: 'none' };
          persist();
          render();
          triggerCoinPop();
          showToast(res.message ?? 'Dog sold.', 'success');
        } else {
          showToast(res.error ?? 'Could not sell dog.', 'error');
        }
        break;
      }
      case 'cancel-sell': {
        if (modal.type === 'dog') {
          modal.confirmSell = false;
          render();
        }
        break;
      }
      case 'confirm-sell': {
        const dogId = target.dataset.dogId;
        if (!dogId) return;
        busyAction = true;
        try {
          const res = sellDog(state, dogId);
          if (res.ok) {
            soundFx.playCoin();
            modal = { type: 'none' };
            persist();
            render();
            triggerCoinPop();
            showToast(res.message ?? 'Dog sold.', 'success');
          } else {
            showToast(res.error ?? 'Could not sell dog.', 'error');
          }
        } finally {
          busyAction = false;
        }
        break;
      }
      case 'upgrade-kennel': {
        const res = upgradeKennel(state);
        if (res.ok) {
          soundFx.playFanfare();
          highlightExpand = false;
          persist();
          render();
          triggerCoinPop();
          showToast(res.message ?? 'Kennel expanded!', 'success');
        } else {
          showToast(res.error ?? 'Could not expand kennel.', 'error');
        }
        break;
      }
      case 'adopt': {
        const sex = target.dataset.sex as 'male' | 'female' | undefined;
        if (!sex) return;
        const res = adoptDog(state, sex, Date.now());
        if (res.ok) {
          soundFx.playBark();
          persist();
          render();
          triggerCoinPop();
          showToast(res.message ?? 'Rescue adopted!', 'success');
        } else {
          showToast(res.error ?? 'Could not adopt dog.', 'error');
        }
        break;
      }
    }
  };

  const onChange = (event: Event): void => {
    const el = event.target as HTMLSelectElement | null;
    if (!el) return;
    if (el.dataset.dispatchSelect) {
      dispatchSelection.set(el.dataset.dispatchSelect, el.value);
      if (modal.type === 'none') render();
      return;
    }
    if (el.dataset.foodSelect) {
      shopFoodTarget.set(el.dataset.foodSelect, el.value);
      return;
    }
    if (el.dataset.vaccineSelect) {
      shopVaccineTarget.set(el.dataset.vaccineSelect, el.value);
      if (modal.type === 'none') render();
    }
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape' && (modal.type === 'dog' || modal.type === 'reset')) {
      modal = { type: 'none' };
      render();
    }
  };

  const ticker = window.setInterval(() => {
    const now = Date.now();
    const result = tickState(state, now);
    let newlyReady = false;

    for (const id of result.readyBreedingIds) {
      if (!readyBreedingSet.has(id)) {
        readyBreedingSet.add(id);
        newlyReady = true;
      }
    }
    for (const id of result.readyDispatchIds) {
      if (!readyDispatchSet.has(id)) {
        readyDispatchSet.add(id);
        newlyReady = true;
      }
    }

    const transitioned =
      result.maturedIds.length > 0 ||
      result.cooldownDoneIds.length > 0 ||
      newlyReady;

    if (transitioned) {
      persist();
      if (result.maturedIds.length > 0) {
        soundFx.playFanfare();
        showToast('A puppy grew into an adult! 🎉', 'success');
      } else if (newlyReady) {
        soundFx.playPop();
      }
      if (modal.type === 'none') {
        render();
        return;
      }
    }

    refreshLiveTimers(now);
  }, 1000);

  const onInput = (event: Event): void => {
    const el = event.target as HTMLInputElement | null;
    if (!el || !el.hasAttribute('data-starter-name-input')) return;
    starterName = el.value;
    starterNameDirty = el.value.trim().length > 0;
  };

  const cleanup = (): void => {
    window.clearInterval(ticker);
    soundFx.stopBgm();
    if (coinPopTimer !== null) window.clearTimeout(coinPopTimer);
    root.removeEventListener('click', onClick);
    root.removeEventListener('change', onChange);
    root.removeEventListener('input', onInput);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('beforeunload', cleanup);
    ads.notifyGameplayStop();
  };

  root.addEventListener('click', onClick);
  root.addEventListener('change', onChange);
  root.addEventListener('input', onInput);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('beforeunload', cleanup);

  return cleanup;
}
