import { describe, expect, it } from 'vitest';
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
} from '../src/game/care';
import { ACCESSORIES, DISPATCHES, STARTER_DOGS, VET_CHECKUP_COST, VET_TREATMENT_COST } from '../src/game/data';
import { chooseStarterDog, enterWeeklyTalentShow, startDispatch } from '../src/game/economy';
import { createInitialState } from '../src/game/storage';
import { renderDogSvg } from '../src/ui/dogSvg';

describe('inventory, expiration, sickness, vet clinic, and accessories', () => {
  it('buys food into inventory first and boosts stats when used fresh', () => {
    const state = createInitialState(1_000);
    chooseStarterDog(state, STARTER_DOGS[0].id, 'Max', 1_000);
    const dog = state.dogs[0];
    const startVigor = dog.stats.vigor;

    const buy = buyFoodToInventory(state, 'classic-kibble', 1_000);
    expect(buy.ok).toBe(true);
    expect(state.inventory).toHaveLength(1);
    expect(dog.stats.vigor).toBe(startVigor); // Not fed yet!
    expect(isInventoryItemExpired(buy.entry!, 1_000)).toBe(false);

    const used = useInventoryItem(state, buy.entry!.id, dog.id, 2_000);
    expect(used.ok).toBe(true);
    expect(used.gotSick).toBe(false);
    expect(state.inventory).toHaveLength(0);
    expect(dog.stats.vigor).toBeGreaterThan(startVigor);
    expect(dog.fedCount).toBe(1);
  });

  it('makes a dog sick when fed expired food and blocks jobs/shows until vet treats them', () => {
    const state = createInitialState(1_000);
    state.coins = 300;
    chooseStarterDog(state, STARTER_DOGS[0].id, 'Max', 1_000);
    const dog = state.dogs[0];
    dog.tricks = ['sit'];

    const buy = buyFoodToInventory(state, 'salmon-bites', 1_000);
    const afterExpiry = buy.entry!.expiresAt! + 1_000;
    expect(isInventoryItemExpired(buy.entry!, afterExpiry)).toBe(true);

    const used = useInventoryItem(state, buy.entry!.id, dog.id, afterExpiry);
    expect(used.ok).toBe(true);
    expect(used.gotSick).toBe(true);
    expect(dog.sick).toBe(true);

    // Sick dog cannot work or enter weekly talent show
    expect(startDispatch(state, dog.id, DISPATCHES[0].id, afterExpiry).ok).toBe(false);
    expect(enterWeeklyTalentShow(state, dog.id, afterExpiry).ok).toBe(false);

    // Vet checkup reports illness; Vet treatment cures it
    const coinsBeforeCheckup = state.coins;
    const check = vetCheckup(state, dog.id);
    expect(check.ok).toBe(true);
    expect(state.coins).toBe(coinsBeforeCheckup - VET_CHECKUP_COST);

    const coinsBeforeCure = state.coins;
    const cure = vetTreatDog(state, dog.id);
    expect(cure.ok).toBe(true);
    expect(state.coins).toBe(coinsBeforeCure - VET_TREATMENT_COST);
    expect(dog.sick).toBe(false);
    expect(startDispatch(state, dog.id, DISPATCHES[0].id, afterExpiry).ok).toBe(true);
  });

  it('stores vaccines in inventory, rejects expired vaccines, and supports discard', () => {
    const state = createInitialState(1_000);
    state.coins = 300;
    chooseStarterDog(state, STARTER_DOGS[0].id, 'Max', 1_000);
    const dog = state.dogs[0];

    const buy = buyVaccineToInventory(state, 'puppy-shield', 1_000);
    expect(buy.ok).toBe(true);
    expect(dog.vaccines).toHaveLength(0);

    // Expired vaccine safely rejected
    const expiredUse = useInventoryItem(
      state,
      buy.entry!.id,
      dog.id,
      buy.entry!.expiresAt! + 1
    );
    expect(expiredUse.ok).toBe(false);
    expect(dog.vaccines).toHaveLength(0);

    // Fresh use vaccinates cleanly
    const freshUse = useInventoryItem(state, buy.entry!.id, dog.id, 5_000);
    expect(freshUse.ok).toBe(true);
    expect(dog.vaccines).toEqual(['puppy-shield']);

    const extra = buyFoodToInventory(state, 'classic-kibble', 5_000);
    expect(discardInventoryItem(state, extra.entry!.id).ok).toBe(true);
    expect(state.inventory).toHaveLength(0);
  });

  it('buys and equips collars & ribbons and renders them in dog SVG', () => {
    const state = createInitialState(1_000);
    state.coins = 400;
    chooseStarterDog(state, STARTER_DOGS[0].id, 'Max', 1_000);
    const dog = state.dogs[0];
    const collar = ACCESSORIES.find((a) => a.slot === 'collar')!;
    const ribbon = ACCESSORIES.find((a) => a.slot === 'ribbon')!;

    expect(buyAccessory(state, collar.id).ok).toBe(true);
    expect(buyAccessory(state, ribbon.id).ok).toBe(true);
    expect(equipAccessory(state, dog.id, 'collar', collar.id).ok).toBe(true);
    expect(equipAccessory(state, dog.id, 'ribbon', ribbon.id).ok).toBe(true);

    const svg = renderDogSvg(dog, { size: 120 });
    expect(svg).toContain('equipped-collar');
    expect(svg).toContain('equipped-ribbon');

    expect(equipAccessory(state, dog.id, 'collar', null).ok).toBe(true);
    expect(renderDogSvg(dog, { size: 120 })).not.toContain('equipped-collar');
  });
});
