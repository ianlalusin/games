import { describe, expect, it } from 'vitest';
import {
  COAT_COLORS,
  EAR_STYLES,
  EYE_COLORS,
  MARKINGS,
  TAIL_STYLES,
} from '../src/game/data';
import type { Dog, DogGenes, LifeStage, Rarity } from '../src/game/types';
import { renderDogSvg } from '../src/ui/dogSvg';

function makeTestDog(overrides: Partial<Dog> = {}): Dog {
  const defaultGenes: DogGenes = {
    coatColor: 'golden',
    marking: 'solid',
    earStyle: 'floppy',
    tailStyle: 'wagging',
    eyeColor: 'espresso',
  };

  return {
    id: 'dog-test-1',
    name: 'Biscuit',
    sex: 'female',
    breed: 'Golden Retriever',
    stage: 'adult',
    generation: 1,
    stats: {
      wit: 25,
      vigor: 25,
      charm: 25,
      attitude: 25,
    },
    vaccines: [],
    nutritionBoost: 0,
    rarity: 'common',
    status: 'idle',
    ribbons: {
      fashion: 0,
      popularity: 0,
    },
    ...overrides,
    genes: {
      ...defaultGenes,
      ...(overrides.genes ?? {}),
    },
  };
}

describe('renderDogSvg', () => {
  it('returns a valid inline SVG with viewBox 0 0 160 160 and no undefined or NaN', () => {
    const dog = makeTestDog();
    const svg = renderDogSvg(dog);

    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg.trim().endsWith('</svg>')).toBe(true);
    expect(svg).toContain('viewBox="0 0 160 160"');
    expect(svg).not.toContain('undefined');
    expect(svg).not.toContain('NaN');
  });

  it('applies size, className, stage, rarity, and dog-tail classes safely', () => {
    const puppy = makeTestDog({ stage: 'puppy', rarity: 'rare' });
    const svg = renderDogSvg(puppy, { size: 96, className: 'kennel-avatar' });

    expect(svg).toContain('width="96"');
    expect(svg).toContain('height="96"');
    expect(svg).toContain('kennel-avatar');
    expect(svg).toContain('is-puppy');
    expect(svg).not.toContain('is-adult');
    expect(svg).toContain('rarity-rare');
    expect(svg).toContain('dog-tail');

    const adult = makeTestDog({ stage: 'adult', rarity: 'common' });
    const adultSvg = renderDogSvg(adult, { size: Number.NaN });
    expect(adultSvg).toContain('width="160"');
    expect(adultSvg).toContain('height="160"');
    expect(adultSvg).toContain('is-adult');
    expect(adultSvg).toContain('rarity-common');
    expect(adultSvg).not.toContain('NaN');
    expect(adultSvg).not.toContain('undefined');
  });

  it('produces distinct SVG output for every coatColor', () => {
    const outputs = COAT_COLORS.map((coatColor) =>
      renderDogSvg(makeTestDog({ genes: { coatColor, marking: 'solid', earStyle: 'floppy', tailStyle: 'wagging', eyeColor: 'espresso' } }))
    );

    expect(new Set(outputs).size).toBe(COAT_COLORS.length);
    for (const svg of outputs) {
      expect(svg).not.toContain('undefined');
      expect(svg).not.toContain('NaN');
    }
  });

  it('produces distinct SVG output for every earStyle', () => {
    const outputs = EAR_STYLES.map((earStyle) =>
      renderDogSvg(makeTestDog({ genes: { coatColor: 'caramel', marking: 'solid', earStyle, tailStyle: 'wagging', eyeColor: 'espresso' } }))
    );

    expect(new Set(outputs).size).toBe(EAR_STYLES.length);
    for (const svg of outputs) {
      expect(svg).not.toContain('undefined');
      expect(svg).not.toContain('NaN');
    }
  });

  it('produces distinct SVG output for every tailStyle', () => {
    const outputs = TAIL_STYLES.map((tailStyle) =>
      renderDogSvg(makeTestDog({ genes: { coatColor: 'caramel', marking: 'solid', earStyle: 'floppy', tailStyle, eyeColor: 'espresso' } }))
    );

    expect(new Set(outputs).size).toBe(TAIL_STYLES.length);
    for (const svg of outputs) {
      expect(svg).toContain('dog-tail');
      const tailGroupMatch = svg.match(/<g\b[^>]*class="[^"]*\bdog-tail\b[^"]*"[^>]*>/);
      expect(tailGroupMatch).not.toBeNull();
      expect(tailGroupMatch?.[0]).not.toContain('translate(');
      expect(tailGroupMatch?.[0]).toContain('transform-origin: 0 0');
      expect(svg).not.toContain('undefined');
      expect(svg).not.toContain('NaN');
    }
  });

  it('produces distinct SVG output for every marking', () => {
    const outputs = MARKINGS.map((marking) =>
      renderDogSvg(makeTestDog({ genes: { coatColor: 'chocolate', marking, earStyle: 'pointy', tailStyle: 'curly', eyeColor: 'amber' } }))
    );

    expect(new Set(outputs).size).toBe(MARKINGS.length);
    for (const svg of outputs) {
      expect(svg).not.toContain('undefined');
      expect(svg).not.toContain('NaN');
    }
  });

  it('produces distinct SVG output for every eyeColor', () => {
    const outputs = EYE_COLORS.map((eyeColor) =>
      renderDogSvg(makeTestDog({ genes: { coatColor: 'cream', marking: 'solid', earStyle: 'folded', tailStyle: 'bob', eyeColor } }))
    );

    expect(new Set(outputs).size).toBe(EYE_COLORS.length);
    for (const svg of outputs) {
      expect(svg).not.toContain('undefined');
      expect(svg).not.toContain('NaN');
    }
  });

  it('distinguishes puppy and adult proportions and expressions', () => {
    const stages: LifeStage[] = ['puppy', 'adult'];
    const [puppySvg, adultSvg] = stages.map((stage) =>
      renderDogSvg(makeTestDog({ stage }))
    );

    expect(puppySvg).not.toBe(adultSvg);
    expect(puppySvg).toContain('is-puppy');
    expect(adultSvg).toContain('is-adult');
  });

  it('renders rarity-aura for rare, epic, legendary and omits it for common/uncommon or showBadge=false', () => {
    const highRarities: Rarity[] = ['rare', 'epic', 'legendary'];
    const highOutputs = highRarities.map((rarity) =>
      renderDogSvg(makeTestDog({ rarity }))
    );

    for (const svg of highOutputs) {
      expect(svg).toContain('rarity-aura');
      expect(svg).not.toContain('undefined');
      expect(svg).not.toContain('NaN');
    }
    expect(new Set(highOutputs).size).toBe(3);

    const commonSvg = renderDogSvg(makeTestDog({ rarity: 'common' }));
    expect(commonSvg).not.toContain('rarity-aura');

    const uncommonSvg = renderDogSvg(makeTestDog({ rarity: 'uncommon' }));
    expect(uncommonSvg).not.toContain('rarity-aura');

    for (const rarity of highRarities) {
      const hiddenBadgeSvg = renderDogSvg(makeTestDog({ rarity }), {
        showBadge: false,
      });
      expect(hiddenBadgeSvg).not.toContain('rarity-aura');
    }
  });

  it('escapes special characters in dog names cleanly', () => {
    const dog = makeTestDog({ name: 'Peanut & "Butter" <3' });
    const svg = renderDogSvg(dog);

    expect(svg).toContain('&amp;');
    expect(svg).toContain('&quot;');
    expect(svg).toContain('&lt;3');
    expect(svg).not.toContain('undefined');
    expect(svg).not.toContain('NaN');
  });

  it('never emits undefined or NaN across gene, stage, and rarity combinations', () => {
    const stages: LifeStage[] = ['puppy', 'adult'];
    const rarities: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

    for (const stage of stages) {
      for (const rarity of rarities) {
        for (const coatColor of COAT_COLORS) {
          for (const marking of MARKINGS) {
            const earStyle = EAR_STYLES[(COAT_COLORS.indexOf(coatColor) + MARKINGS.indexOf(marking)) % EAR_STYLES.length];
            const tailStyle = TAIL_STYLES[(COAT_COLORS.indexOf(coatColor) + MARKINGS.indexOf(marking)) % TAIL_STYLES.length];
            const eyeColor = EYE_COLORS[(COAT_COLORS.indexOf(coatColor) + MARKINGS.indexOf(marking)) % EYE_COLORS.length];

            const svg = renderDogSvg(
              makeTestDog({
                stage,
                rarity,
                genes: { coatColor, marking, earStyle, tailStyle, eyeColor },
              })
            );

            expect(svg.startsWith('<svg')).toBe(true);
            expect(svg.endsWith('</svg>')).toBe(true);
            expect(svg).not.toContain('undefined');
            expect(svg).not.toContain('NaN');
          }
        }
      }
    }
  });

  it('renders articulated side-view walking and running poses distinctly from sitting', () => {
    const dog = makeTestDog({
      equippedCollar: 'collar-coral',
      equippedRibbon: 'ribbon-pink',
    });
    const sit = renderDogSvg(dog, { pose: 'sit' });
    const walk = renderDogSvg(dog, { pose: 'walk' });
    const run = renderDogSvg(dog, { pose: 'run' });

    expect(walk).not.toBe(sit);
    expect(run).not.toBe(walk);
    for (const svg of [walk, run]) {
      expect(svg).toContain('dog-leg-fl');
      expect(svg).toContain('dog-leg-fr');
      expect(svg).toContain('dog-leg-bl');
      expect(svg).toContain('dog-leg-br');
      expect(svg).toContain('dog-tail');
      expect(svg).toContain('equipped-collar');
      expect(svg).toContain('equipped-ribbon');
      expect(svg).not.toContain('undefined');
      expect(svg).not.toContain('NaN');
    }
    expect(walk).toContain('pose-walk');
    expect(run).toContain('pose-run');
  });
});
