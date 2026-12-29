import { describe, expect, it } from 'vitest';
import { DISPATCHES, STARTER_DOGS } from '../src/game/data';
import {
  buyGalleryPhoto,
  chooseStarterDog,
  collectDispatch,
  startDispatch,
} from '../src/game/economy';
import { createInitialState } from '../src/game/storage';

describe('job/show best-moment photos & pet gallery', () => {
  it('offers 3 tiered keepsake photos after collecting a dispatch reward', () => {
    const state = createInitialState(1_000);
    chooseStarterDog(state, STARTER_DOGS[0].id, 'Max', 1_000);
    const dog = state.dogs[0];
    const gala = DISPATCHES.find((d) => d.id === 'fashion-show')!;

    expect(startDispatch(state, dog.id, gala.id, 1_000).ok).toBe(true);
    const active = state.activeDispatches[0];
    const collected = collectDispatch(state, active.id, false, active.endsAt, () => 0.5);

    expect(collected.ok).toBe(true);
    expect(collected.reward?.photoOffers).toHaveLength(3);
    expect(collected.reward!.photoOffers!.map((p) => p.rarity)).toEqual([
      'classic',
      'golden',
      'iconic',
    ]);
    expect(collected.reward!.photoOffers![0].dogSex).toBe('male');
    expect(collected.reward!.photoOffers![0].cost).toBeLessThan(
      collected.reward!.photoOffers![1].cost
    );
    expect(collected.reward!.photoOffers![1].cost).toBeLessThan(
      collected.reward!.photoOffers![2].cost
    );
  });

  it('deducts coins, saves photo to the pet gallery, and prevents duplicate purchase', () => {
    const state = createInitialState(1_000);
    chooseStarterDog(state, STARTER_DOGS[0].id, 'Max', 1_000);
    const dog = state.dogs[0];
    const job = DISPATCHES[0];

    startDispatch(state, dog.id, job.id, 1_000);
    const active = state.activeDispatches[0];
    const collected = collectDispatch(state, active.id, false, active.endsAt, () => 0.5);
    const photo = collected.reward!.photoOffers![0];

    const coinsBefore = state.coins;
    const buyRes = buyGalleryPhoto(state, dog.id, photo);
    expect(buyRes.ok).toBe(true);
    expect(state.coins).toBe(coinsBefore - photo.cost);
    expect(dog.gallery).toHaveLength(1);
    expect(dog.gallery![0].id).toBe(photo.id);

    // Duplicate purchase rejected idempotently
    const dupRes = buyGalleryPhoto(state, dog.id, photo);
    expect(dupRes.ok).toBe(false);
    expect(state.coins).toBe(coinsBefore - photo.cost);
    expect(dog.gallery).toHaveLength(1);
  });

  it('rejects purchase cleanly when player lacks coins', () => {
    const state = createInitialState(1_000);
    chooseStarterDog(state, STARTER_DOGS[0].id, 'Max', 1_000);
    const dog = state.dogs[0];
    const job = DISPATCHES[0];

    startDispatch(state, dog.id, job.id, 1_000);
    const active = state.activeDispatches[0];
    const collected = collectDispatch(state, active.id, false, active.endsAt, () => 0.5);
    const iconic = collected.reward!.photoOffers![2];

    state.coins = iconic.cost - 1;
    const res = buyGalleryPhoto(state, dog.id, iconic);
    expect(res.ok).toBe(false);
    expect(state.coins).toBe(iconic.cost - 1);
    expect(dog.gallery ?? []).toHaveLength(0);
  });
});
