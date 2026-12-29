import {
  ACCESSORIES,
  FOOD_SHELF_LIFE_SEC,
  FOODS,
  VACCINE_SHELF_LIFE_SEC,
  VACCINES,
  VET_CHECKUP_COST,
  VET_TREATMENT_COST,
} from './data';
import type { ActionResult } from './economy';
import { computeRarity } from './genetics';
import type { AccessorySlot, InventoryItem, SaveState, StatKey } from './types';

const STAT_KEYS: readonly StatKey[] = ['vigor', 'charm', 'attitude', 'wit'];

let itemSeq = 0;

function makeInventoryId(now: number, itemId: string): string {
  itemSeq += 1;
  return `inv-${itemId}-${now}-${itemSeq}`;
}

export function isInventoryItemExpired(
  entry: InventoryItem,
  now: number = Date.now()
): boolean {
  return typeof entry.expiresAt === 'number' && now >= entry.expiresAt;
}

export function buyFoodToInventory(
  state: SaveState,
  foodId: string,
  now: number = Date.now()
): ActionResult & { entry?: InventoryItem } {
  const food = FOODS.find((f) => f.id === foodId);
  if (!food) {
    return { ok: false, error: 'Food item not found.' };
  }
  if (state.coins < food.cost) {
    return { ok: false, error: `Need ${food.cost} coins to buy ${food.name}.` };
  }

  state.coins -= food.cost;
  const shelfSec = FOOD_SHELF_LIFE_SEC[food.id] ?? 900;
  const entry: InventoryItem = {
    id: makeInventoryId(now, food.id),
    kind: 'food',
    itemId: food.id,
    boughtAt: now,
    expiresAt: now + shelfSec * 1000,
  };
  state.inventory = [...(state.inventory ?? []), entry];
  return {
    ok: true,
    entry,
    message: `Bought ${food.name}! Added to your Inventory (fresh for ${Math.round(shelfSec / 60)}m).`,
  };
}

export function buyVaccineToInventory(
  state: SaveState,
  vaccineId: string,
  now: number = Date.now()
): ActionResult & { entry?: InventoryItem } {
  const vaccine = VACCINES.find((v) => v.id === vaccineId);
  if (!vaccine) {
    return { ok: false, error: 'Vaccine not found.' };
  }
  if (state.coins < vaccine.cost) {
    return { ok: false, error: `Need ${vaccine.cost} coins to buy ${vaccine.name}.` };
  }

  state.coins -= vaccine.cost;
  const entry: InventoryItem = {
    id: makeInventoryId(now, vaccine.id),
    kind: 'vaccine',
    itemId: vaccine.id,
    boughtAt: now,
    expiresAt: now + VACCINE_SHELF_LIFE_SEC * 1000,
  };
  state.inventory = [...(state.inventory ?? []), entry];
  return {
    ok: true,
    entry,
    message: `Bought ${vaccine.name}! Use it in your Inventory or at the Vet Clinic.`,
  };
}

export function useInventoryItem(
  state: SaveState,
  entryId: string,
  dogId: string,
  now: number = Date.now()
): ActionResult & { gotSick?: boolean } {
  const inventory = state.inventory ?? [];
  const idx = inventory.findIndex((item) => item.id === entryId);
  if (idx === -1) {
    return { ok: false, error: 'Item not found in inventory.' };
  }

  const dog = state.dogs.find((d) => d.id === dogId);
  if (!dog) {
    return { ok: false, error: 'Dog not found.' };
  }

  const entry = inventory[idx];
  const expired = isInventoryItemExpired(entry, now);

  if (entry.kind === 'food') {
    const food = FOODS.find((f) => f.id === entry.itemId);
    if (!food) {
      return { ok: false, error: 'Food definition missing.' };
    }

    // Consume the item from inventory either way
    state.inventory = inventory.filter((item) => item.id !== entryId);
    dog.fedCount = (dog.fedCount ?? 0) + 1;

    if (expired) {
      dog.sick = true;
      dog.sickReason = `Ate expired ${food.name}`;
      return {
        ok: true,
        gotSick: true,
        message: `Oh no! ${dog.name} ate expired ${food.name} and got sick! Visit the Vet Clinic to treat them.`,
      };
    }

    for (const key of STAT_KEYS) {
      const delta = food.stats[key];
      if (delta) {
        dog.stats[key] += delta;
      }
    }
    dog.nutritionBoost += food.nutritionGain;
    dog.rarity = computeRarity(dog.stats, dog.vaccines.length);
    return {
      ok: true,
      gotSick: false,
      message: `Fed fresh ${food.name} to ${dog.name}!`,
    };
  }

  // Vaccine from inventory
  const vaccine = VACCINES.find((v) => v.id === entry.itemId);
  if (!vaccine) {
    return { ok: false, error: 'Vaccine definition missing.' };
  }
  if (expired) {
    return {
      ok: false,
      error: `${vaccine.name} is expired! Discard it safely and buy a fresh dose.`,
    };
  }
  if (dog.vaccines.includes(vaccine.id)) {
    return {
      ok: false,
      error: `${dog.name} already has ${vaccine.name}.`,
    };
  }

  state.inventory = inventory.filter((item) => item.id !== entryId);
  dog.vaccines.push(vaccine.id);
  for (const key of STAT_KEYS) {
    const delta = vaccine.stats[key];
    if (delta) {
      dog.stats[key] += delta;
    }
  }
  dog.rarity = computeRarity(dog.stats, dog.vaccines.length);
  return {
    ok: true,
    message: `Vet administered ${vaccine.name} to ${dog.name}! 🛡️`,
  };
}

export function discardInventoryItem(state: SaveState, entryId: string): ActionResult {
  const inventory = state.inventory ?? [];
  const target = inventory.find((item) => item.id === entryId);
  if (!target) {
    return { ok: false, error: 'Item not found in inventory.' };
  }
  state.inventory = inventory.filter((item) => item.id !== entryId);
  return { ok: true, message: 'Item discarded safely.' };
}

export function vetCheckup(state: SaveState, dogId: string): ActionResult {
  const dog = state.dogs.find((d) => d.id === dogId);
  if (!dog) {
    return { ok: false, error: 'Dog not found.' };
  }
  if (state.coins < VET_CHECKUP_COST) {
    return { ok: false, error: `Need ${VET_CHECKUP_COST} coins for a vet checkup.` };
  }

  state.coins -= VET_CHECKUP_COST;
  if (dog.sick) {
    return {
      ok: true,
      message: `Checkup: ${dog.name} is unwell (${dog.sickReason ?? 'upset tummy'}). Use Vet Treatment to cure them!`,
    };
  }

  dog.stats.vigor += 2;
  dog.rarity = computeRarity(dog.stats, dog.vaccines.length);
  return {
    ok: true,
    message: `Checkup: ${dog.name} is happy & healthy! (+2 Vigor)`,
  };
}

export function vetTreatDog(state: SaveState, dogId: string): ActionResult {
  const dog = state.dogs.find((d) => d.id === dogId);
  if (!dog) {
    return { ok: false, error: 'Dog not found.' };
  }
  if (!dog.sick) {
    return { ok: false, error: `${dog.name} is already healthy!` };
  }
  if (state.coins < VET_TREATMENT_COST) {
    return { ok: false, error: `Need ${VET_TREATMENT_COST} coins for vet treatment.` };
  }

  state.coins -= VET_TREATMENT_COST;
  dog.sick = false;
  delete dog.sickReason;
  return {
    ok: true,
    message: `All better! The vet cured ${dog.name} with medicine and cuddles! 💚`,
  };
}

export function buyAccessory(state: SaveState, accessoryId: string): ActionResult {
  const acc = ACCESSORIES.find((a) => a.id === accessoryId);
  if (!acc) {
    return { ok: false, error: 'Accessory not found.' };
  }
  const owned = state.ownedAccessories ?? [];
  if (owned.includes(acc.id)) {
    return { ok: false, error: `You already own ${acc.name}.` };
  }
  if (state.coins < acc.cost) {
    return { ok: false, error: `Need ${acc.cost} coins to buy ${acc.name}.` };
  }

  state.coins -= acc.cost;
  state.ownedAccessories = [...owned, acc.id];
  return {
    ok: true,
    message: `Bought ${acc.name}! Put it on any dog in Care & Details.`,
  };
}

export function equipAccessory(
  state: SaveState,
  dogId: string,
  slot: AccessorySlot,
  accessoryId: string | null
): ActionResult {
  const dog = state.dogs.find((d) => d.id === dogId);
  if (!dog) {
    return { ok: false, error: 'Dog not found.' };
  }

  if (accessoryId === null) {
    if (slot === 'collar') delete dog.equippedCollar;
    else delete dog.equippedRibbon;
    return { ok: true, message: `Removed ${slot} from ${dog.name}.` };
  }

  const owned = state.ownedAccessories ?? [];
  if (!owned.includes(accessoryId)) {
    return { ok: false, error: 'Buy this accessory in the Shop first.' };
  }

  const acc = ACCESSORIES.find((a) => a.id === accessoryId && a.slot === slot);
  if (!acc) {
    return { ok: false, error: 'Accessory does not match slot.' };
  }

  if (slot === 'collar') dog.equippedCollar = acc.id;
  else dog.equippedRibbon = acc.id;

  return { ok: true, message: `Put ${acc.name} on ${dog.name}!` };
}
