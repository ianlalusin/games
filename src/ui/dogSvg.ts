import { ACCESSORIES } from '../game/data';
import type {
  CoatColor,
  Dog,
  EarStyle,
  EyeColor,
  LifeStage,
  Marking,
  Rarity,
  TailStyle,
} from '../game/types';

export interface DogSvgOptions {
  size?: number;
  className?: string;
  showBadge?: boolean;
  pose?: 'sit' | 'walk' | 'run';
}

interface CoatPalette {
  main: string;
  shade: string;
  highlight: string;
  muzzle: string;
  belly: string;
  spot: string;
  earInner: string;
}

interface EyePalette {
  iris: string;
  rim: string;
  glow: string;
}

interface RarityTheme {
  ring: string;
  glow: string;
  sparkle: string;
  collar: string;
  ribbon: string;
  medal: string;
}

interface StageGeometry {
  headCx: number;
  headCy: number;
  headRx: number;
  headRy: number;
  cheekRx: number;
  cheekCy: number;
  bodyCx: number;
  bodyCy: number;
  bodyRx: number;
  bodyRy: number;
  neckY: number;
  legXOffset: number;
  legTopY: number;
  legBottomY: number;
  legWidth: number;
  pawRx: number;
  pawRy: number;
  hindXOffset: number;
  hindY: number;
  hindRx: number;
  hindRy: number;
  tailBaseX: number;
  tailBaseY: number;
  tailScale: number;
  earOffsetX: number;
  earAttachY: number;
  earScale: number;
  eyeOffsetX: number;
  eyeY: number;
  eyeRx: number;
  eyeRy: number;
  browY: number;
  blushOffsetX: number;
  blushY: number;
  blushRx: number;
  blushRy: number;
  muzzleY: number;
  muzzleRx: number;
  muzzleRy: number;
  noseY: number;
  noseRx: number;
  noseRy: number;
  mouthY: number;
  auraCy: number;
  auraR: number;
}

const OUTLINE = '#3B2820';

const COAT_PALETTES: Record<CoatColor, CoatPalette> = {
  cream: {
    main: '#F7E7CE',
    shade: '#DEC49E',
    highlight: '#FFF8EE',
    muzzle: '#FFFDF8',
    belly: '#FFFFFF',
    spot: '#C89B6E',
    earInner: '#F4C5B6',
  },
  golden: {
    main: '#F2BC59',
    shade: '#CF8E2C',
    highlight: '#FFE09A',
    muzzle: '#FFF2D0',
    belly: '#FFF9EA',
    spot: '#B86E1D',
    earInner: '#F1B49E',
  },
  caramel: {
    main: '#D98543',
    shade: '#AA5C22',
    highlight: '#F3B076',
    muzzle: '#FAE0C4',
    belly: '#FFF5E6',
    spot: '#7D3B16',
    earInner: '#E8A38F',
  },
  chocolate: {
    main: '#7A4B32',
    shade: '#522E1C',
    highlight: '#A26B4C',
    muzzle: '#D7B296',
    belly: '#F6E7D8',
    spot: '#412113',
    earInner: '#BA7B6E',
  },
  charcoal: {
    main: '#4B505C',
    shade: '#2E323B',
    highlight: '#707788',
    muzzle: '#A5ACBA',
    belly: '#E5E9F0',
    spot: '#22252C',
    earInner: '#8D747E',
  },
  silver: {
    main: '#C6CDD8',
    shade: '#98A2B3',
    highlight: '#E8ECF4',
    muzzle: '#F7F9FC',
    belly: '#FFFFFF',
    spot: '#6F7A8D',
    earInner: '#E2B7BC',
  },
  ginger: {
    main: '#E16E3C',
    shade: '#B2471C',
    highlight: '#F79B6D',
    muzzle: '#FDE1CF',
    belly: '#FFF6EE',
    spot: '#8F3114',
    earInner: '#EF9F8E',
  },
  snow: {
    main: '#F4F6FA',
    shade: '#D5DEE9',
    highlight: '#FFFFFF',
    muzzle: '#FFFFFF',
    belly: '#E8EEF6',
    spot: '#9AA8BC',
    earInner: '#F6C4C8',
  },
};

const EYE_PALETTES: Record<EyeColor, EyePalette> = {
  espresso: {
    iris: '#2E1B12',
    rim: '#1A0E09',
    glow: '#613E2C',
  },
  amber: {
    iris: '#D97B1E',
    rim: '#7D3D08',
    glow: '#F8BA5C',
  },
  hazel: {
    iris: '#6E7D3B',
    rim: '#3D491D',
    glow: '#AAB966',
  },
  sky: {
    iris: '#3B99E5',
    rim: '#1B5A94',
    glow: '#8ED4FF',
  },
};

const RARITY_THEMES: Record<'rare' | 'epic' | 'legendary', RarityTheme> = {
  rare: {
    ring: '#53B4F5',
    glow: '#BBE5FF',
    sparkle: '#53B4F5',
    collar: '#3A8FD6',
    ribbon: '#66C7FF',
    medal: '#E7F6FF',
  },
  epic: {
    ring: '#A366F5',
    glow: '#E4CEFF',
    sparkle: '#B67EFF',
    collar: '#7C3AED',
    ribbon: '#C084FC',
    medal: '#F5E8FF',
  },
  legendary: {
    ring: '#F4AE1A',
    glow: '#FFE99E',
    sparkle: '#FFD147',
    collar: '#D94350',
    ribbon: '#F6B922',
    medal: '#FFF4C2',
  },
};

const STAGE_GEOMETRY: Record<LifeStage, StageGeometry> = {
  puppy: {
    headCx: 80,
    headCy: 66,
    headRx: 33,
    headRy: 29.5,
    cheekRx: 36,
    cheekCy: 71,
    bodyCx: 80,
    bodyCy: 112,
    bodyRx: 24,
    bodyRy: 22,
    neckY: 95,
    legXOffset: 11.5,
    legTopY: 108,
    legBottomY: 131,
    legWidth: 11.5,
    pawRx: 8.2,
    pawRy: 6.2,
    hindXOffset: 23.5,
    hindY: 124,
    hindRx: 9,
    hindRy: 10.5,
    tailBaseX: 101,
    tailBaseY: 117,
    tailScale: 0.9,
    earOffsetX: 26,
    earAttachY: 50,
    earScale: 0.95,
    eyeOffsetX: 13.5,
    eyeY: 63,
    eyeRx: 5.5,
    eyeRy: 6.3,
    browY: 53.5,
    blushOffsetX: 21,
    blushY: 72,
    blushRx: 5.6,
    blushRy: 3.5,
    muzzleY: 75,
    muzzleRx: 14.2,
    muzzleRy: 10.2,
    noseY: 71.5,
    noseRx: 4.9,
    noseRy: 3.5,
    mouthY: 76.5,
    auraCy: 84,
    auraR: 66,
  },
  adult: {
    headCx: 80,
    headCy: 55,
    headRx: 29.5,
    headRy: 27,
    cheekRx: 32,
    cheekCy: 60,
    bodyCx: 80,
    bodyCy: 106,
    bodyRx: 26,
    bodyRy: 28,
    neckY: 83,
    legXOffset: 12.5,
    legTopY: 101,
    legBottomY: 134,
    legWidth: 11,
    pawRx: 8,
    pawRy: 5.8,
    hindXOffset: 25,
    hindY: 123,
    hindRx: 10.5,
    hindRy: 12.5,
    tailBaseX: 103,
    tailBaseY: 114,
    tailScale: 1.05,
    earOffsetX: 24,
    earAttachY: 41,
    earScale: 1.05,
    eyeOffsetX: 12.5,
    eyeY: 52.5,
    eyeRx: 4.8,
    eyeRy: 5.5,
    browY: 44,
    blushOffsetX: 19.5,
    blushY: 61,
    blushRx: 4.9,
    blushRy: 3.1,
    muzzleY: 64,
    muzzleRx: 13.4,
    muzzleRy: 9.6,
    noseY: 60.5,
    noseRx: 4.8,
    noseRy: 3.4,
    mouthY: 65,
    auraCy: 80,
    auraR: 68,
  },
};

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatNum(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function renderSparkle(cx: number, cy: number, r: number, fill: string): string {
  const inner = r * 0.34;
  return `<path d="M ${formatNum(cx)} ${formatNum(cy - r)} Q ${formatNum(cx + inner)} ${formatNum(cy - inner)} ${formatNum(cx + r)} ${formatNum(cy)} Q ${formatNum(cx + inner)} ${formatNum(cy + inner)} ${formatNum(cx)} ${formatNum(cy + r)} Q ${formatNum(cx - inner)} ${formatNum(cy + inner)} ${formatNum(cx - r)} ${formatNum(cy)} Q ${formatNum(cx - inner)} ${formatNum(cy - inner)} ${formatNum(cx)} ${formatNum(cy - r)} Z" fill="${fill}" />`;
}

function isBadgeRarity(rarity: Rarity): rarity is 'rare' | 'epic' | 'legendary' {
  return rarity === 'rare' || rarity === 'epic' || rarity === 'legendary';
}

function renderRarityAura(rarity: Rarity, g: StageGeometry, showBadge: boolean): string {
  if (!showBadge || !isBadgeRarity(rarity)) return '';

  const theme = RARITY_THEMES[rarity];
  const cy = g.auraCy;
  const r = g.auraR;

  const extraRing =
    rarity === 'epic' || rarity === 'legendary'
      ? `<circle cx="80" cy="${cy}" r="${r - 5}" fill="none" stroke="${theme.glow}" stroke-width="2" opacity="0.7" />`
      : '';

  const legendaryRays =
    rarity === 'legendary'
      ? `<circle cx="80" cy="${cy}" r="${r + 4}" fill="none" stroke="${theme.sparkle}" stroke-width="2" stroke-dasharray="3 8" opacity="0.75" />`
      : '';

  const sparkles: string[] = [
    renderSparkle(24, cy - 36, 5.5, theme.sparkle),
    renderSparkle(137, cy - 30, 5, theme.sparkle),
  ];

  if (rarity === 'epic' || rarity === 'legendary') {
    sparkles.push(
      renderSparkle(20, cy + 28, 4.5, theme.sparkle),
      renderSparkle(140, cy + 26, 4.8, theme.sparkle)
    );
  }
  if (rarity === 'legendary') {
    sparkles.push(
      renderSparkle(80, cy - r - 2, 5.5, theme.sparkle),
      renderSparkle(130, cy - 48, 3.8, '#FFFFFF')
    );
  }

  return `<g class="rarity-aura rarity-aura-${rarity}">
    <circle cx="80" cy="${cy}" r="${r}" fill="${theme.glow}" opacity="0.14" />
    ${extraRing}
    <circle cx="80" cy="${cy}" r="${r}" fill="none" stroke="${theme.ring}" stroke-width="2.4" stroke-dasharray="${rarity === 'rare' ? '7 5' : '9 4'}" opacity="0.82" />
    ${legendaryRays}
    ${sparkles.join('')}
  </g>`;
}

function renderCollarBadge(rarity: Rarity, g: StageGeometry, showBadge: boolean): string {
  if (!showBadge || !isBadgeRarity(rarity)) return '';

  const theme = RARITY_THEMES[rarity];
  const y = g.neckY;

  return `<g class="rarity-collar rarity-collar-${rarity}">
    <path d="M 59 ${y - 2} Q 80 ${y + 9} 101 ${y - 2}" fill="none" stroke="${OUTLINE}" stroke-width="6.5" stroke-linecap="round" />
    <path d="M 59 ${y - 2} Q 80 ${y + 9} 101 ${y - 2}" fill="none" stroke="${theme.collar}" stroke-width="4" stroke-linecap="round" />
    <path d="M 80 ${y + 5} L 72 ${y + 1} L 73 ${y + 9} Z" fill="${theme.ribbon}" stroke="${OUTLINE}" stroke-width="1.5" stroke-linejoin="round" />
    <path d="M 80 ${y + 5} L 88 ${y + 1} L 87 ${y + 9} Z" fill="${theme.ribbon}" stroke="${OUTLINE}" stroke-width="1.5" stroke-linejoin="round" />
    <circle cx="80" cy="${y + 7}" r="4.5" fill="${theme.medal}" stroke="${OUTLINE}" stroke-width="1.6" />
    <circle cx="80" cy="${y + 7}" r="2" fill="${theme.sparkle}" />
  </g>`;
}

function renderTail(tailStyle: TailStyle, palette: CoatPalette, g: StageGeometry): string {
  const bx = g.tailBaseX;
  const by = g.tailBaseY;
  const s = g.tailScale;

  let shape = '';
  switch (tailStyle) {
    case 'wagging':
      shape = `<path d="M 0 0 C 12 -4 23 -15 26 -30 C 28 -37 20 -40 16 -33 C 12 -24 6 -15 -2 -10 Z" fill="${palette.main}" stroke="${OUTLINE}" stroke-width="2.2" stroke-linejoin="round" />
      <path d="M 18 -33 C 20 -36 24 -35 23 -29 C 22 -24 18 -20 15 -22 Z" fill="${palette.highlight}" opacity="0.85" />`;
      break;
    case 'fluffy':
      shape = `<path d="M -2 0 C 10 2 24 -4 30 -16 C 35 -25 32 -37 22 -40 C 15 -42 10 -35 12 -29 C 5 -31 0 -24 3 -17 C -2 -14 -4 -6 -2 0 Z" fill="${palette.main}" stroke="${OUTLINE}" stroke-width="2.2" stroke-linejoin="round" />
      <path d="M 19 -36 C 26 -36 29 -27 25 -19 C 22 -14 15 -14 15 -19 C 17 -24 14 -32 19 -36 Z" fill="${palette.highlight}" opacity="0.7" />
      <path d="M 4 -8 C 12 -7 18 -11 21 -16" fill="none" stroke="${palette.shade}" stroke-width="2" stroke-linecap="round" />`;
      break;
    case 'curly':
      shape = `<path d="M -2 2 C 13 3 26 -6 27 -19 C 28 -31 18 -39 8 -36 C -1 -33 -3 -22 4 -17 C 9 -13 15 -17 13 -22" fill="${palette.main}" stroke="${OUTLINE}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
      <circle cx="13" cy="-21" r="10.5" fill="${palette.main}" stroke="${OUTLINE}" stroke-width="2.2" />
      <path d="M 10 -26 C 16 -27 19 -22 16 -18 C 14 -16 10 -17 11 -20" fill="none" stroke="${OUTLINE}" stroke-width="2" stroke-linecap="round" />
      <path d="M 7 -31 C 13 -33 19 -30 21 -25" fill="none" stroke="${palette.highlight}" stroke-width="2.2" stroke-linecap="round" opacity="0.75" />`;
      break;
    case 'bob':
      shape = `<circle cx="9" cy="-7" r="10.5" fill="${palette.main}" stroke="${OUTLINE}" stroke-width="2.2" />
      <circle cx="11" cy="-10" r="4.5" fill="${palette.highlight}" opacity="0.75" />
      <path d="M 3 -2 C 7 2 14 1 17 -4" fill="none" stroke="${palette.shade}" stroke-width="2" stroke-linecap="round" />`;
      break;
  }

  return `<g transform="translate(${bx}, ${by}) scale(${formatNum(s)})"><g class="dog-tail dog-tail-${tailStyle}" style="transform-origin: 0 0">${shape}</g></g>`;
}

function renderBody(
  stage: LifeStage,
  marking: Marking,
  palette: CoatPalette,
  g: StageGeometry
): string {
  const { bodyCx, bodyCy, bodyRx, bodyRy, hindXOffset, hindY, hindRx, hindRy } = g;

  const hindLegs = `<g class="dog-hind-legs">
    <ellipse cx="${bodyCx - hindXOffset}" cy="${hindY}" rx="${hindRx}" ry="${hindRy}" fill="${palette.shade}" stroke="${OUTLINE}" stroke-width="2.2" />
    <ellipse cx="${bodyCx + hindXOffset}" cy="${hindY}" rx="${hindRx}" ry="${hindRy}" fill="${palette.shade}" stroke="${OUTLINE}" stroke-width="2.2" />
    <ellipse cx="${bodyCx - hindXOffset - 2}" cy="${hindY + hindRy - 3}" rx="6.5" ry="4.5" fill="${palette.main}" stroke="${OUTLINE}" stroke-width="2" />
    <ellipse cx="${bodyCx + hindXOffset + 2}" cy="${hindY + hindRy - 3}" rx="6.5" ry="4.5" fill="${palette.main}" stroke="${OUTLINE}" stroke-width="2" />
  </g>`;

  const topY = bodyCy - bodyRy;
  const bottomY = bodyCy + bodyRy;
  const bodyPath =
    stage === 'puppy'
      ? `M ${bodyCx - bodyRx * 0.72} ${topY + 4} C ${bodyCx - bodyRx * 1.05} ${bodyCy - 2} ${bodyCx - bodyRx} ${bottomY - 6} ${bodyCx} ${bottomY} C ${bodyCx + bodyRx} ${bottomY - 6} ${bodyCx + bodyRx * 1.05} ${bodyCy - 2} ${bodyCx + bodyRx * 0.72} ${topY + 4} Z`
      : `M ${bodyCx - bodyRx * 0.68} ${topY + 2} C ${bodyCx - bodyRx * 1.08} ${bodyCy - 4} ${bodyCx - bodyRx * 0.96} ${bottomY - 5} ${bodyCx} ${bottomY} C ${bodyCx + bodyRx * 0.96} ${bottomY - 5} ${bodyCx + bodyRx * 1.08} ${bodyCy - 4} ${bodyCx + bodyRx * 0.68} ${topY + 2} Z`;

  let bodyMarkings = '';
  switch (marking) {
    case 'solid':
      bodyMarkings = `<ellipse cx="${bodyCx}" cy="${bodyCy + 4}" rx="${bodyRx * 0.56}" ry="${bodyRy * 0.56}" fill="${palette.highlight}" opacity="0.35" />`;
      break;
    case 'spots':
      bodyMarkings = `<g class="marking-spots">
        <ellipse cx="${bodyCx - 12}" cy="${bodyCy - 1}" rx="6" ry="5" transform="rotate(-15 ${bodyCx - 12} ${bodyCy - 1})" fill="${palette.spot}" />
        <circle cx="${bodyCx + 13}" cy="${bodyCy + 5}" r="5.2" fill="${palette.spot}" />
        <circle cx="${bodyCx - 5}" cy="${bodyCy + 11}" r="3.6" fill="${palette.spot}" />
        <circle cx="${bodyCx + 6}" cy="${bodyCy - 9}" r="3.2" fill="${palette.spot}" />
      </g>`;
      break;
    case 'tuxedo':
      bodyMarkings = `<g class="marking-tuxedo">
        <path d="M ${bodyCx - 12} ${topY + 4} Q ${bodyCx} ${topY + 12} ${bodyCx + 12} ${topY + 4} C ${bodyCx + 14} ${bodyCy} ${bodyCx + 8} ${bottomY - 6} ${bodyCx} ${bottomY - 4} C ${bodyCx - 8} ${bottomY - 6} ${bodyCx - 14} ${bodyCy} ${bodyCx - 12} ${topY + 4} Z" fill="${palette.belly}" stroke="${palette.shade}" stroke-width="1.2" />
      </g>`;
      break;
    case 'mask':
      bodyMarkings = `<g class="marking-mask-body">
        <path d="M ${bodyCx - bodyRx * 0.66} ${topY + 3} Q ${bodyCx} ${topY + 15} ${bodyCx + bodyRx * 0.66} ${topY + 3} C ${bodyCx + bodyRx * 0.92} ${bodyCy - 8} ${bodyCx + bodyRx * 0.88} ${bodyCy + 4} ${bodyCx + 13} ${bodyCy + 2} Q ${bodyCx} ${bodyCy - 4} ${bodyCx - 13} ${bodyCy + 2} C ${bodyCx - bodyRx * 0.88} ${bodyCy + 4} ${bodyCx - bodyRx * 0.92} ${bodyCy - 8} ${bodyCx - bodyRx * 0.66} ${topY + 3} Z" fill="${palette.spot}" opacity="0.82" />
      </g>`;
      break;
    case 'belly':
      bodyMarkings = `<g class="marking-belly">
        <ellipse cx="${bodyCx}" cy="${bodyCy + 4}" rx="${bodyRx * 0.58}" ry="${bodyRy * 0.65}" fill="${palette.belly}" stroke="${palette.shade}" stroke-width="1.2" />
      </g>`;
      break;
  }

  const lx = bodyCx - g.legXOffset;
  const rx = bodyCx + g.legXOffset;
  const legFill = marking === 'tuxedo' ? palette.belly : palette.main;
  const pawFill = marking === 'tuxedo' ? palette.belly : palette.highlight;
  const halfW = g.legWidth / 2;

  const frontLegs = `<g class="dog-front-legs">
    <path d="M ${lx - halfW} ${g.legTopY} L ${lx - halfW + 1} ${g.legBottomY} L ${lx + halfW - 1} ${g.legBottomY} L ${lx + halfW} ${g.legTopY}" fill="${palette.main}" stroke="${OUTLINE}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
    <path d="M ${rx - halfW} ${g.legTopY} L ${rx - halfW + 1} ${g.legBottomY} L ${rx + halfW - 1} ${g.legBottomY} L ${rx + halfW} ${g.legTopY}" fill="${palette.main}" stroke="${OUTLINE}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
    ${
      marking === 'tuxedo'
        ? `<rect x="${formatNum(lx - halfW + 2.1)}" y="${g.legBottomY - 9}" width="${formatNum(g.legWidth - 4.2)}" height="9" rx="2.5" fill="${legFill}" />
           <rect x="${formatNum(rx - halfW + 2.1)}" y="${g.legBottomY - 9}" width="${formatNum(g.legWidth - 4.2)}" height="9" rx="2.5" fill="${legFill}" />`
        : ''
    }
    <ellipse cx="${lx - 1}" cy="${g.legBottomY + 2}" rx="${g.pawRx}" ry="${g.pawRy}" fill="${pawFill}" stroke="${OUTLINE}" stroke-width="2.2" />
    <ellipse cx="${rx + 1}" cy="${g.legBottomY + 2}" rx="${g.pawRx}" ry="${g.pawRy}" fill="${pawFill}" stroke="${OUTLINE}" stroke-width="2.2" />
    <path d="M ${lx - 3.5} ${g.legBottomY + 2} L ${lx - 3.5} ${g.legBottomY + 6.5} M ${lx + 1} ${g.legBottomY + 2} L ${lx + 1} ${g.legBottomY + 6.8}" stroke="${OUTLINE}" stroke-width="1.5" stroke-linecap="round" />
    <path d="M ${rx - 1} ${g.legBottomY + 2} L ${rx - 1} ${g.legBottomY + 6.8} M ${rx + 3.5} ${g.legBottomY + 2} L ${rx + 3.5} ${g.legBottomY + 6.5}" stroke="${OUTLINE}" stroke-width="1.5" stroke-linecap="round" />
  </g>`;

  return `${hindLegs}
  <g class="dog-body">
    <path d="${bodyPath}" fill="${palette.main}" stroke="${OUTLINE}" stroke-width="2.4" stroke-linejoin="round" />
    ${bodyMarkings}
  </g>
  ${frontLegs}`;
}

function renderEars(earStyle: EarStyle, palette: CoatPalette, g: StageGeometry): string {
  const lx = g.headCx - g.earOffsetX;
  const rx = g.headCx + g.earOffsetX;
  const y = g.earAttachY;
  const s = g.earScale;

  switch (earStyle) {
    case 'floppy':
      return `<g class="dog-ears dog-ears-floppy">
        <g transform="translate(${lx}, ${y}) scale(${formatNum(s)})">
          <path d="M 4 -2 C -10 -1 -19 14 -16 30 C -14 39 -4 40 1 32 C 5 24 6 10 4 -2 Z" fill="${palette.shade}" stroke="${OUTLINE}" stroke-width="2.3" stroke-linejoin="round" />
          <path d="M -2 6 C -9 10 -11 21 -8 28" fill="none" stroke="${palette.main}" stroke-width="2.5" stroke-linecap="round" opacity="0.6" />
        </g>
        <g transform="translate(${rx}, ${y}) scale(${formatNum(-s)}, ${formatNum(s)})">
          <path d="M 4 -2 C -10 -1 -19 14 -16 30 C -14 39 -4 40 1 32 C 5 24 6 10 4 -2 Z" fill="${palette.shade}" stroke="${OUTLINE}" stroke-width="2.3" stroke-linejoin="round" />
          <path d="M -2 6 C -9 10 -11 21 -8 28" fill="none" stroke="${palette.main}" stroke-width="2.5" stroke-linecap="round" opacity="0.6" />
        </g>
      </g>`;
    case 'pointy':
      return `<g class="dog-ears dog-ears-pointy">
        <g transform="translate(${lx + 5}, ${y - 6}) scale(${formatNum(s)})">
          <path d="M -11 10 C -15 -7 -13 -24 -6 -27 C 1 -29 9 -14 11 4 Z" fill="${palette.main}" stroke="${OUTLINE}" stroke-width="2.3" stroke-linejoin="round" />
          <path d="M -7 5 C -9 -6 -8 -16 -4 -18 C 0 -19 4 -9 6 1 Z" fill="${palette.earInner}" />
        </g>
        <g transform="translate(${rx - 5}, ${y - 6}) scale(${formatNum(-s)}, ${formatNum(s)})">
          <path d="M -11 10 C -15 -7 -13 -24 -6 -27 C 1 -29 9 -14 11 4 Z" fill="${palette.main}" stroke="${OUTLINE}" stroke-width="2.3" stroke-linejoin="round" />
          <path d="M -7 5 C -9 -6 -8 -16 -4 -18 C 0 -19 4 -9 6 1 Z" fill="${palette.earInner}" />
        </g>
      </g>`;
    case 'folded':
      return `<g class="dog-ears dog-ears-folded">
        <g transform="translate(${lx + 3}, ${y - 5}) scale(${formatNum(s)})">
          <path d="M 8 -1 C -2 -10 -14 -7 -17 4 C -19 11 -13 21 -7 22 C -2 23 1 13 6 7 Z" fill="${palette.shade}" stroke="${OUTLINE}" stroke-width="2.3" stroke-linejoin="round" />
          <path d="M -13 5 C -9 10 -6 14 -5 18" fill="none" stroke="${OUTLINE}" stroke-width="1.8" stroke-linecap="round" />
        </g>
        <g transform="translate(${rx - 3}, ${y - 5}) scale(${formatNum(-s)}, ${formatNum(s)})">
          <path d="M 8 -1 C -2 -10 -14 -7 -17 4 C -19 11 -13 21 -7 22 C -2 23 1 13 6 7 Z" fill="${palette.shade}" stroke="${OUTLINE}" stroke-width="2.3" stroke-linejoin="round" />
          <path d="M -13 5 C -9 10 -6 14 -5 18" fill="none" stroke="${OUTLINE}" stroke-width="1.8" stroke-linecap="round" />
        </g>
      </g>`;
    case 'curly':
      return `<g class="dog-ears dog-ears-curly">
        <g transform="translate(${lx}, ${y + 2}) scale(${formatNum(s)})">
          <path d="M 4 -6 C -5 -10 -14 -4 -13 4 C -19 8 -19 19 -12 23 C -15 31 -6 37 1 32 C 6 29 7 20 5 12 Z" fill="${palette.shade}" stroke="${OUTLINE}" stroke-width="2.3" stroke-linejoin="round" />
          <path d="M -6 3 C -9 5 -9 10 -5 12 M -8 17 C -10 21 -7 25 -3 25" fill="none" stroke="${palette.highlight}" stroke-width="2" stroke-linecap="round" opacity="0.7" />
        </g>
        <g transform="translate(${rx}, ${y + 2}) scale(${formatNum(-s)}, ${formatNum(s)})">
          <path d="M 4 -6 C -5 -10 -14 -4 -13 4 C -19 8 -19 19 -12 23 C -15 31 -6 37 1 32 C 6 29 7 20 5 12 Z" fill="${palette.shade}" stroke="${OUTLINE}" stroke-width="2.3" stroke-linejoin="round" />
          <path d="M -6 3 C -9 5 -9 10 -5 12 M -8 17 C -10 21 -7 25 -3 25" fill="none" stroke="${palette.highlight}" stroke-width="2" stroke-linecap="round" opacity="0.7" />
        </g>
      </g>`;
  }
}

function renderHeadMarkings(
  marking: Marking,
  palette: CoatPalette,
  g: StageGeometry
): string {
  const { headCx, headCy, headRx, headRy, eyeOffsetX, eyeY } = g;

  switch (marking) {
    case 'solid':
      return `<ellipse cx="${headCx - 7}" cy="${headCy - headRy * 0.52}" rx="${headRx * 0.42}" ry="${headRy * 0.22}" fill="${palette.highlight}" opacity="0.45" />`;
    case 'spots':
      return `<g class="marking-head-spots">
        <ellipse cx="${headCx - eyeOffsetX - 1}" cy="${eyeY - 1}" rx="10.5" ry="9.5" transform="rotate(-12 ${headCx - eyeOffsetX - 1} ${eyeY - 1})" fill="${palette.spot}" opacity="0.88" />
        <circle cx="${headCx + 15}" cy="${headCy - 14}" r="4.5" fill="${palette.spot}" opacity="0.85" />
      </g>`;
    case 'tuxedo':
      return `<g class="marking-head-tuxedo">
        <path d="M ${headCx - 5.5} ${headCy - headRy * 0.65} C ${headCx - 3} ${headCy - 12} ${headCx - 8} ${eyeY + 3} ${headCx - 11} ${g.muzzleY + 2} Q ${headCx} ${g.muzzleY + 12} ${headCx + 11} ${g.muzzleY + 2} C ${headCx + 8} ${eyeY + 3} ${headCx + 3} ${headCy - 12} ${headCx + 5.5} ${headCy - headRy * 0.65} Q ${headCx} ${headCy - headRy * 0.78} ${headCx - 5.5} ${headCy - headRy * 0.65} Z" fill="${palette.belly}" />
      </g>`;
    case 'mask':
      return `<g class="marking-head-mask">
        <path d="M ${headCx - headRx * 0.84} ${eyeY - 4} C ${headCx - headRx * 0.65} ${headCy - headRy * 0.72} ${headCx - 6} ${headCy - headRy * 0.5} ${headCx} ${headCy - 10} C ${headCx + 6} ${headCy - headRy * 0.5} ${headCx + headRx * 0.65} ${headCy - headRy * 0.72} ${headCx + headRx * 0.84} ${eyeY - 4} C ${headCx + headRx * 0.75} ${eyeY + 10} ${headCx + 10} ${eyeY + 10} ${headCx} ${eyeY + 3} C ${headCx - 10} ${eyeY + 10} ${headCx - headRx * 0.75} ${eyeY + 10} ${headCx - headRx * 0.84} ${eyeY - 4} Z" fill="${palette.spot}" opacity="0.88" />
      </g>`;
    case 'belly':
      return `<g class="marking-head-belly">
        <ellipse cx="${headCx}" cy="${headCy + headRy * 0.42}" rx="${headRx * 0.65}" ry="${headRy * 0.44}" fill="${palette.belly}" opacity="0.85" />
      </g>`;
  }
}

function renderFace(
  stage: LifeStage,
  coatColor: CoatColor,
  eyeColor: EyeColor,
  palette: CoatPalette,
  g: StageGeometry
): string {
  const {
    headCx,
    eyeOffsetX,
    eyeY,
    eyeRx,
    eyeRy,
    browY,
    blushOffsetX,
    blushY,
    blushRx,
    blushRy,
    muzzleY,
    muzzleRx,
    muzzleRy,
    noseY,
    noseRx,
    noseRy,
    mouthY,
  } = g;

  const eyes = EYE_PALETTES[eyeColor];
  const browStroke = coatColor === 'charcoal' ? '#8C94A6' : palette.shade;
  const lx = headCx - eyeOffsetX;
  const rx = headCx + eyeOffsetX;

  const puppyTongue =
    stage === 'puppy'
      ? `<g class="puppy-tongue">
          <path d="M ${headCx - 4.2} ${mouthY + 4} C ${headCx - 4.2} ${mouthY + 12} ${headCx + 4.2} ${mouthY + 12} ${headCx + 4.2} ${mouthY + 4} Z" fill="#FF7B95" stroke="${OUTLINE}" stroke-width="1.6" stroke-linejoin="round" />
          <line x1="${headCx}" y1="${mouthY + 4.5}" x2="${headCx}" y2="${mouthY + 8.8}" stroke="#D94E6A" stroke-width="1.2" stroke-linecap="round" />
        </g>`
      : '';

  return `<g class="dog-face">
    <ellipse cx="${headCx}" cy="${muzzleY}" rx="${muzzleRx}" ry="${muzzleRy}" fill="${palette.muzzle}" />

    <path d="M ${lx - 4.5} ${browY} Q ${lx} ${browY - 3} ${lx + 4.5} ${browY}" fill="none" stroke="${browStroke}" stroke-width="2.2" stroke-linecap="round" />
    <path d="M ${rx - 4.5} ${browY} Q ${rx} ${browY - 3} ${rx + 4.5} ${browY}" fill="none" stroke="${browStroke}" stroke-width="2.2" stroke-linecap="round" />

    <ellipse cx="${headCx - blushOffsetX}" cy="${blushY}" rx="${blushRx}" ry="${blushRy}" fill="#FF8CA1" opacity="0.46" />
    <ellipse cx="${headCx + blushOffsetX}" cy="${blushY}" rx="${blushRx}" ry="${blushRy}" fill="#FF8CA1" opacity="0.46" />

    <g class="dog-eye dog-eye-left">
      <ellipse cx="${lx}" cy="${eyeY}" rx="${eyeRx}" ry="${eyeRy}" fill="${eyes.iris}" stroke="${eyes.rim}" stroke-width="1.5" />
      <ellipse cx="${lx}" cy="${eyeY + 1.1}" rx="${formatNum(eyeRx * 0.65)}" ry="${formatNum(eyeRy * 0.55)}" fill="${eyes.glow}" opacity="0.35" />
      <circle cx="${lx}" cy="${eyeY}" r="${formatNum(eyeRx * 0.52)}" fill="#19100D" />
      <circle cx="${lx - 1.7}" cy="${eyeY - 2}" r="2.1" fill="#FFFFFF" />
      <circle cx="${lx + 1.5}" cy="${eyeY + 1.6}" r="0.9" fill="#FFFFFF" opacity="0.9" />
    </g>

    <g class="dog-eye dog-eye-right">
      <ellipse cx="${rx}" cy="${eyeY}" rx="${eyeRx}" ry="${eyeRy}" fill="${eyes.iris}" stroke="${eyes.rim}" stroke-width="1.5" />
      <ellipse cx="${rx}" cy="${eyeY + 1.1}" rx="${formatNum(eyeRx * 0.65)}" ry="${formatNum(eyeRy * 0.55)}" fill="${eyes.glow}" opacity="0.35" />
      <circle cx="${rx}" cy="${eyeY}" r="${formatNum(eyeRx * 0.52)}" fill="#19100D" />
      <circle cx="${rx - 1.7}" cy="${eyeY - 2}" r="2.1" fill="#FFFFFF" />
      <circle cx="${rx + 1.5}" cy="${eyeY + 1.6}" r="0.9" fill="#FFFFFF" opacity="0.9" />
    </g>

    ${puppyTongue}

    <path d="M ${headCx - 6.5} ${mouthY + 1} Q ${headCx - 3.2} ${mouthY + 5.5} ${headCx} ${mouthY + 2} Q ${headCx + 3.2} ${mouthY + 5.5} ${headCx + 6.5} ${mouthY + 1}" fill="none" stroke="${OUTLINE}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" />
    <line x1="${headCx}" y1="${noseY + noseRy - 0.5}" x2="${headCx}" y2="${mouthY + 2}" stroke="${OUTLINE}" stroke-width="1.9" stroke-linecap="round" />

    <ellipse cx="${headCx}" cy="${noseY}" rx="${noseRx}" ry="${noseRy}" fill="#2A1E1B" />
    <ellipse cx="${headCx - 1.4}" cy="${noseY - 1.1}" rx="1.6" ry="0.9" fill="#FFFFFF" opacity="0.55" />
  </g>`;
}

function renderHead(dog: Dog, palette: CoatPalette, g: StageGeometry): string {
  const { headCx, headCy, headRx, headRy, cheekRx, cheekCy } = g;
  const { earStyle, marking, coatColor, eyeColor } = dog.genes;

  const headSilhouette = `<path d="M ${headCx - headRx} ${headCy - 2} C ${headCx - headRx} ${headCy - headRy * 1.12} ${headCx + headRx} ${headCy - headRy * 1.12} ${headCx + headRx} ${headCy - 2} C ${headCx + cheekRx} ${cheekCy + 10} ${headCx + headRx * 0.72} ${headCy + headRy} ${headCx} ${headCy + headRy} C ${headCx - headRx * 0.72} ${headCy + headRy} ${headCx - cheekRx} ${cheekCy + 10} ${headCx - headRx} ${headCy - 2} Z" fill="${palette.main}" stroke="${OUTLINE}" stroke-width="2.4" stroke-linejoin="round" />`;

  const earsBack = earStyle === 'pointy' || earStyle === 'curly' ? renderEars(earStyle, palette, g) : '';
  const earsFront = earStyle === 'floppy' || earStyle === 'folded' ? renderEars(earStyle, palette, g) : '';

  return `${earsBack}
  <g class="dog-head">
    ${headSilhouette}
    ${renderHeadMarkings(marking, palette, g)}
    ${renderFace(dog.stage, coatColor, eyeColor, palette, g)}
  </g>
  ${earsFront}`;
}

function renderEquippedCollar(collarId: string | undefined, g: StageGeometry): string {
  if (!collarId) return '';
  const acc = ACCESSORIES.find((a) => a.id === collarId && a.slot === 'collar');
  if (!acc) return '';
  const y = formatNum(g.headCy + g.headRy - 3);
  const bellY = formatNum(g.headCy + g.headRy + 8);
  return `<g class="equipped-collar">
    <path d="M 55 ${y} Q 80 ${bellY} 105 ${y}" fill="none" stroke="${OUTLINE}" stroke-width="11" stroke-linecap="round" />
    <path d="M 55 ${y} Q 80 ${bellY} 105 ${y}" fill="none" stroke="${acc.color}" stroke-width="7" stroke-linecap="round" />
    <circle cx="80" cy="${bellY}" r="5.5" fill="${acc.accent}" stroke="${OUTLINE}" stroke-width="1.8" />
    <circle cx="78.5" cy="${formatNum(g.headCy + g.headRy + 6.5)}" r="1.4" fill="#ffffff" opacity="0.85" />
  </g>`;
}

function renderEquippedRibbon(ribbonId: string | undefined, g: StageGeometry): string {
  if (!ribbonId) return '';
  const acc = ACCESSORIES.find((a) => a.id === ribbonId && a.slot === 'ribbon');
  if (!acc) return '';
  const rx = g.headCx + g.headRx * 0.56;
  const ry = g.headCy - g.headRy * 0.72;
  return `<g class="equipped-ribbon" transform="translate(${formatNum(rx)}, ${formatNum(ry)}) rotate(18)">
    <path d="M -11 -6 Q -2 0 -11 6 Q -15 0 -11 -6 Z" fill="${acc.color}" stroke="${OUTLINE}" stroke-width="1.7" />
    <path d="M 11 -6 Q 2 0 11 6 Q 15 0 11 -6 Z" fill="${acc.color}" stroke="${OUTLINE}" stroke-width="1.7" />
    <circle cx="0" cy="0" r="3.6" fill="${acc.accent}" stroke="${OUTLINE}" stroke-width="1.6" />
  </g>`;
}

function renderSideTail(tailStyle: TailStyle, palette: CoatPalette): string {
  let shape = '';
  switch (tailStyle) {
    case 'fluffy':
      shape = `<path d="M 0 0 C -14 -4 -22 -18 -14 -28 C -8 -34 2 -28 -2 -16 C -4 -9 0 -3 0 0 Z" fill="${palette.main}" stroke="${OUTLINE}" stroke-width="2.2" stroke-linejoin="round" />
        <path d="M -10 -12 C -14 -19 -11 -25 -7 -24" fill="none" stroke="${palette.highlight}" stroke-width="2.5" stroke-linecap="round" />`;
      break;
    case 'curly':
      shape = `<path d="M 0 0 C -12 -6 -18 -20 -10 -26 C -2 -32 8 -24 3 -15 C 0 -10 -6 -10 -6 -16" fill="none" stroke="${OUTLINE}" stroke-width="11" stroke-linecap="round" />
        <path d="M 0 0 C -12 -6 -18 -20 -10 -26 C -2 -32 8 -24 3 -15 C 0 -10 -6 -10 -6 -16" fill="none" stroke="${palette.main}" stroke-width="6.8" stroke-linecap="round" />`;
      break;
    case 'bob':
      shape = `<ellipse cx="-6" cy="-4" rx="7.5" ry="6.5" fill="${palette.main}" stroke="${OUTLINE}" stroke-width="2.2" />
        <circle cx="-7" cy="-6" r="2.2" fill="${palette.highlight}" opacity="0.7" />`;
      break;
    case 'wagging':
    default:
      shape = `<path d="M 0 0 C -10 -8 -18 -20 -14 -30 C -10 -34 -3 -30 -4 -22 C -4 -14 -1 -6 0 0 Z" fill="${palette.main}" stroke="${OUTLINE}" stroke-width="2.2" stroke-linejoin="round" />`;
      break;
  }
  return `<g transform="translate(38, 86)"><g class="dog-tail dog-tail-${tailStyle}" style="transform-origin: 0 0">${shape}</g></g>`;
}

function renderSideEar(earStyle: EarStyle, palette: CoatPalette): string {
  switch (earStyle) {
    case 'pointy':
      return `<path d="M -8 -14 L -15 -34 L 2 -18 Z" fill="${palette.main}" stroke="${OUTLINE}" stroke-width="2.2" stroke-linejoin="round" />
        <path d="M -8 -16 L -12 -28 L -1 -19 Z" fill="${palette.earInner}" />`;
    case 'folded':
      return `<path d="M -8 -12 C -20 -18 -24 -4 -14 0 C -9 2 -5 -4 -4 -10 Z" fill="${palette.shade}" stroke="${OUTLINE}" stroke-width="2.2" stroke-linejoin="round" />`;
    case 'curly':
      return `<g fill="${palette.main}" stroke="${OUTLINE}" stroke-width="2">
        <circle cx="-11" cy="-8" r="7.5" />
        <circle cx="-14" cy="1" r="6.5" />
        <circle cx="-9" cy="8" r="5.5" />
      </g>`;
    case 'floppy':
    default:
      return `<path d="M -6 -10 C -18 -8 -24 10 -15 20 C -9 24 -2 18 0 6 Z" fill="${palette.shade}" stroke="${OUTLINE}" stroke-width="2.2" stroke-linejoin="round" />
        <path d="M -7 -5 C -14 0 -17 10 -12 15" fill="none" stroke="${palette.earInner}" stroke-width="2.2" stroke-linecap="round" opacity="0.65" />`;
  }
}

function renderSideLeg(
  cls: string,
  x: number,
  y: number,
  legH: number,
  fill: string,
  pawFill: string
): string {
  return `<g transform="translate(${x}, ${y})">
    <g class="${cls}" style="transform-origin: 0 0">
      <rect x="-6.5" y="0" width="13" height="${legH}" rx="6.5" fill="${fill}" stroke="${OUTLINE}" stroke-width="2.2" />
      <ellipse cx="3" cy="${legH + 1}" rx="8.5" ry="5" fill="${pawFill}" stroke="${OUTLINE}" stroke-width="2.2" />
    </g>
  </g>`;
}

function renderMovingDogSvg(
  dog: Dog,
  pose: 'walk' | 'run',
  size: number,
  showBadge: boolean,
  extraClass: string
): string {
  const palette = COAT_PALETTES[dog.genes.coatColor];
  const eyePalette = EYE_PALETTES[dog.genes.eyeColor];
  const isPuppy = dog.stage === 'puppy';
  const legH = isPuppy ? 20 : 28;
  const legY = isPuppy ? 105 : 102;
  const bodyScale = isPuppy ? 0.88 : 1;
  const headScale = isPuppy ? 1.12 : 1;
  const pawFill = dog.genes.marking === 'tuxedo' ? palette.belly : palette.main;

  const collarAcc = dog.equippedCollar
    ? ACCESSORIES.find((a) => a.id === dog.equippedCollar && a.slot === 'collar')
    : undefined;
  const ribbonAcc = dog.equippedRibbon
    ? ACCESSORIES.find((a) => a.id === dog.equippedRibbon && a.slot === 'ribbon')
    : undefined;

  const bodyMarking =
    dog.genes.marking === 'spots'
      ? `<circle cx="58" cy="84" r="6.5" fill="${palette.spot}" opacity="0.88" />
         <circle cx="80" cy="90" r="5" fill="${palette.spot}" opacity="0.82" />`
      : dog.genes.marking === 'tuxedo' || dog.genes.marking === 'belly'
        ? `<path d="M 48 99 Q 72 110 98 98 L 94 108 Q 72 116 52 108 Z" fill="${palette.belly}" opacity="0.92" />`
        : '';

  const headMarking =
    dog.genes.marking === 'mask'
      ? `<path d="M -2 -18 C 12 -18 22 -8 24 4 C 16 12 4 12 -4 4 C -8 -6 -8 -14 -2 -18 Z" fill="${palette.spot}" opacity="0.86" />`
      : dog.genes.marking === 'spots'
        ? `<circle cx="2" cy="-12" r="5.5" fill="${palette.spot}" opacity="0.82" />`
        : '';

  const collarLayer = collarAcc
    ? `<g class="equipped-collar">
         <path d="M 86 78 Q 97 86 105 93" fill="none" stroke="${OUTLINE}" stroke-width="9" stroke-linecap="round" />
         <path d="M 86 78 Q 97 86 105 93" fill="none" stroke="${collarAcc.color}" stroke-width="5.5" stroke-linecap="round" />
         <circle cx="101" cy="92" r="4.8" fill="${collarAcc.accent}" stroke="${OUTLINE}" stroke-width="1.6" />
       </g>`
    : showBadge && (dog.rarity === 'rare' || dog.rarity === 'epic' || dog.rarity === 'legendary')
      ? `<g class="rarity-collar">
           <path d="M 86 78 Q 97 86 105 93" fill="none" stroke="${OUTLINE}" stroke-width="8" stroke-linecap="round" />
           <path d="M 86 78 Q 97 86 105 93" fill="none" stroke="${RARITY_THEMES[dog.rarity].collar}" stroke-width="4.8" stroke-linecap="round" />
           <circle cx="101" cy="92" r="4.2" fill="${RARITY_THEMES[dog.rarity].medal}" stroke="${OUTLINE}" stroke-width="1.4" />
         </g>`
      : '';

  const ribbonLayer = ribbonAcc
    ? `<g class="equipped-ribbon" transform="translate(-4, -22) rotate(-14)">
         <path d="M -9 -5 Q -2 0 -9 5 Q -13 0 -9 -5 Z" fill="${ribbonAcc.color}" stroke="${OUTLINE}" stroke-width="1.5" />
         <path d="M 9 -5 Q 2 0 9 5 Q 13 0 9 -5 Z" fill="${ribbonAcc.color}" stroke="${OUTLINE}" stroke-width="1.5" />
         <circle cx="0" cy="0" r="3" fill="${ribbonAcc.accent}" stroke="${OUTLINE}" stroke-width="1.4" />
       </g>`
    : '';

  const classes = [
    'dog-svg',
    `is-${dog.stage}`,
    `rarity-${dog.rarity}`,
    `pose-${pose}`,
    extraClass,
  ]
    .filter(Boolean)
    .join(' ');
  const safeLabel = escapeXml(`${dog.name} (${pose === 'run' ? 'running' : 'walking'})`);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="${formatNum(size)}" height="${formatNum(size)}" class="${escapeXml(classes)}" role="img" aria-label="${safeLabel}">
  <ellipse class="dog-move-shadow" cx="76" cy="138" rx="40" ry="6.5" fill="${OUTLINE}" opacity="0.14" />
  <g class="dog-move-rig" transform="translate(8, ${isPuppy ? 6 : 0}) scale(${formatNum(bodyScale)})">
    <!-- Far legs (slightly darker shade for depth) -->
    ${renderSideLeg('dog-leg-bl', 44, legY - 2, legH, palette.shade, pawFill)}
    ${renderSideLeg('dog-leg-fl', 84, legY - 2, legH, palette.shade, pawFill)}

    <!-- Tail behind body -->
    ${renderSideTail(dog.genes.tailStyle, palette)}

    <!-- Torso -->
    <g class="dog-body-bounce">
      <rect x="34" y="74" width="66" height="35" rx="18" fill="${palette.main}" stroke="${OUTLINE}" stroke-width="2.4" />
      <ellipse cx="66" cy="81" rx="22" ry="5.5" fill="${palette.highlight}" opacity="0.35" />
      ${bodyMarking}
      ${collarLayer}
    </g>

    <!-- Near legs -->
    ${renderSideLeg('dog-leg-br', 52, legY, legH, palette.main, pawFill)}
    ${renderSideLeg('dog-leg-fr', 92, legY, legH, palette.main, pawFill)}

    <!-- Side-view Head (facing right) -->
    <g transform="translate(106, ${isPuppy ? 60 : 62}) scale(${formatNum(headScale)})">
      <g class="dog-head-bob">
        <!-- Head silhouette -->
        <ellipse cx="0" cy="-2" rx="22" ry="20" fill="${palette.main}" stroke="${OUTLINE}" stroke-width="2.4" />
        ${headMarking}
        <!-- Snout / muzzle -->
        <ellipse cx="18" cy="4" rx="12" ry="9" fill="${palette.muzzle}" stroke="${OUTLINE}" stroke-width="2.2" />
        <!-- Happy tongue peek when running or puppy -->
        ${pose === 'run' || isPuppy ? `<path d="M 19 9 Q 25 18 19 19 Q 14 17 15 10 Z" fill="#f07e8c" stroke="${OUTLINE}" stroke-width="1.4" />` : ''}
        <!-- Nose & smile -->
        <ellipse cx="27" cy="1" rx="4.5" ry="3.2" fill="${OUTLINE}" />
        <circle cx="26" cy="0" r="1.2" fill="#ffffff" opacity="0.7" />
        <path d="M 18 7 Q 22 11 26 6" fill="none" stroke="${OUTLINE}" stroke-width="1.8" stroke-linecap="round" />
        <!-- Cheerful eye -->
        <circle cx="9" cy="-4" r="4.6" fill="${eyePalette.iris}" stroke="${OUTLINE}" stroke-width="1.4" />
        <circle cx="10.4" cy="-5.4" r="1.7" fill="#ffffff" />
        <!-- Rosy cheek -->
        <ellipse cx="10" cy="5" rx="3.8" ry="2.2" fill="#ef8f96" opacity="0.5" />
        <!-- Articulated ear -->
        <g class="dog-ear-bounce" style="transform-origin: -6px -10px">
          ${renderSideEar(dog.genes.earStyle, palette)}
        </g>
        ${ribbonLayer}
      </g>
    </g>
  </g>
</svg>`;
}

export function renderDogSvg(dog: Dog, options: DogSvgOptions = {}): string {
  const size =
    typeof options.size === 'number' && Number.isFinite(options.size) && options.size > 0
      ? options.size
      : 160;
  const showBadge = options.showBadge !== false;
  const extraClass = options.className ? options.className.trim() : '';

  if (options.pose === 'walk' || options.pose === 'run') {
    return renderMovingDogSvg(dog, options.pose, size, showBadge, extraClass);
  }

  const palette = COAT_PALETTES[dog.genes.coatColor];
  const g = STAGE_GEOMETRY[dog.stage];

  const classes = ['dog-svg', `is-${dog.stage}`, `rarity-${dog.rarity}`, extraClass]
    .filter(Boolean)
    .join(' ');

  const safeLabel = escapeXml(`${dog.name} (${dog.rarity} ${dog.stage})`);

  const layers = [
    renderRarityAura(dog.rarity, g, showBadge),
    `<ellipse cx="80" cy="141" rx="37" ry="6.5" fill="${OUTLINE}" opacity="0.11" />`,
    renderTail(dog.genes.tailStyle, palette, g),
    renderBody(dog.stage, dog.genes.marking, palette, g),
    dog.equippedCollar
      ? renderEquippedCollar(dog.equippedCollar, g)
      : renderCollarBadge(dog.rarity, g, showBadge),
    renderHead(dog, palette, g),
    renderEquippedRibbon(dog.equippedRibbon, g),
  ]
    .filter(Boolean)
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="${formatNum(size)}" height="${formatNum(size)}" class="${escapeXml(classes)}" role="img" aria-label="${safeLabel}">\n  ${layers}\n</svg>`;
}
