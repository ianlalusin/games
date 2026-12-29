import type { AdMode, AdPlacement, SaveState } from './types';

export const BONUS_COOLDOWN_MS = 180_000;

export interface AdAdapter {
  mode: AdMode;
  canClaimBonus(state: SaveState, placement: AdPlacement, now?: number): boolean;
  getCooldownRemainingMs(state: SaveState, placement: AdPlacement, now?: number): number;
  requestReward(
    state: SaveState,
    placement: AdPlacement,
    now?: number
  ): Promise<{ granted: boolean; reason?: string }>;
  notifyGameplayStart(): void;
  notifyGameplayStop(): void;
  showInterstitial(): Promise<void>;
}

function computeCooldownRemaining(
  state: SaveState,
  placement: AdPlacement,
  now: number
): number {
  const readyAt = state.bonusCooldowns[placement] ?? 0;
  return Math.max(0, readyAt - now);
}

function createBonusAdapter(): AdAdapter {
  return {
    mode: 'bonus',
    canClaimBonus(state, placement, now = Date.now()) {
      return computeCooldownRemaining(state, placement, now) === 0;
    },
    getCooldownRemainingMs(state, placement, now = Date.now()) {
      return computeCooldownRemaining(state, placement, now);
    },
    async requestReward(state, placement, now = Date.now()) {
      if (!this.canClaimBonus(state, placement, now)) {
        return { granted: false, reason: 'cooldown' };
      }
      state.bonusCooldowns[placement] = now + BONUS_COOLDOWN_MS;
      return { granted: true };
    },
    notifyGameplayStart() {
      // No-op in standalone / itch.io bonus mode.
    },
    notifyGameplayStop() {
      // No-op in standalone / itch.io bonus mode.
    },
    async showInterstitial() {
      // No-op in standalone / itch.io bonus mode.
    },
  };
}

function createCrazyGamesAdapter(): AdAdapter {
  return {
    mode: 'crazygames',
    canClaimBonus(_state, _placement, _now = Date.now()) {
      // TODO: Check CrazyGames SDK availability + cooldown once SDK is loaded.
      return false;
    },
    getCooldownRemainingMs(state, placement, now = Date.now()) {
      return computeCooldownRemaining(state, placement, now);
    },
    async requestReward(_state, _placement, _now = Date.now()) {
      // TODO: Load window.CrazyGames.SDK, mute soundFx during adFinished/adStarted hooks,
      // and invoke window.CrazyGames.SDK.ad.requestAd('rewarded', callbacks).
      return { granted: false, reason: 'sdk_not_configured' };
    },
    notifyGameplayStart() {
      // TODO: Call window.CrazyGames?.SDK?.game?.gameplayStart?.().
    },
    notifyGameplayStop() {
      // TODO: Call window.CrazyGames?.SDK?.game?.gameplayStop?.().
    },
    async showInterstitial() {
      // TODO: Mute soundFx and invoke window.CrazyGames.SDK.ad.requestAd('midgame', callbacks).
    },
  };
}

function createPokiAdapter(): AdAdapter {
  return {
    mode: 'poki',
    canClaimBonus(_state, _placement, _now = Date.now()) {
      // TODO: Check PokiSDK availability + cooldown once SDK is loaded.
      return false;
    },
    getCooldownRemainingMs(state, placement, now = Date.now()) {
      return computeCooldownRemaining(state, placement, now);
    },
    async requestReward(_state, _placement, _now = Date.now()) {
      // TODO: Load window.PokiSDK, mute soundFx around window.PokiSDK.rewardedBreak(),
      // and restore mute state after the break finishes.
      return { granted: false, reason: 'sdk_not_configured' };
    },
    notifyGameplayStart() {
      // TODO: Call window.PokiSDK?.gameplayStart?.().
    },
    notifyGameplayStop() {
      // TODO: Call window.PokiSDK?.gameplayStop?.().
    },
    async showInterstitial() {
      // TODO: Mute soundFx around window.PokiSDK.commercialBreak().
    },
  };
}

export function createAdAdapter(mode: AdMode = 'bonus'): AdAdapter {
  switch (mode) {
    case 'crazygames':
      return createCrazyGamesAdapter();
    case 'poki':
      return createPokiAdapter();
    case 'bonus':
    default:
      return createBonusAdapter();
  }
}
