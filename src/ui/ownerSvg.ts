/**
 * Pure inline SVG renderer for the Pawline Kennel owner avatar.
 * Designed to pair with renderDogSvg() inside the Playroom & Park Walk scenes.
 */
export function renderOwnerSvg(options: { size?: number; className?: string } = {}): string {
  const size =
    typeof options.size === 'number' && Number.isFinite(options.size) && options.size > 0
      ? Math.round(options.size)
      : 108;
  const cls = options.className ? `owner-svg ${options.className}` : 'owner-svg';

  return `<svg class="${cls}" viewBox="0 0 120 150" width="${size}" height="${Math.round(size * 1.25)}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Owner avatar">
    <!-- Ground shadow -->
    <ellipse cx="60" cy="140" rx="28" ry="6" fill="rgba(58, 38, 26, 0.14)" />

    <!-- Legs / Sneakers -->
    <g class="owner-legs">
      <rect x="44" y="102" width="12" height="30" rx="6" fill="#4f6d8c" stroke="#3a261a" stroke-width="2.2" />
      <rect x="64" y="102" width="12" height="30" rx="6" fill="#4f6d8c" stroke="#3a261a" stroke-width="2.2" />
      <ellipse cx="52" cy="133" rx="9" ry="5" fill="#fffdf8" stroke="#3a261a" stroke-width="2" />
      <ellipse cx="72" cy="133" rx="9" ry="5" fill="#fffdf8" stroke="#3a261a" stroke-width="2" />
    </g>

    <!-- Cozy Sage Jacket Torso -->
    <rect x="38" y="64" width="44" height="44" rx="16" fill="#5e8b64" stroke="#3a261a" stroke-width="2.4" />
    <path d="M 52 65 L 60 79 L 68 65" fill="#fff8ee" stroke="#3a261a" stroke-width="2" stroke-linejoin="round" />
    <!-- Pocket heart badge -->
    <circle cx="70" cy="84" r="3.5" fill="#f3c563" />

    <!-- Arms -->
    <path d="M 39 74 C 28 80 26 94 31 102" fill="none" stroke="#5e8b64" stroke-width="11" stroke-linecap="round" />
    <path d="M 39 74 C 28 80 26 94 31 102" fill="none" stroke="#3a261a" stroke-width="2.2" stroke-linecap="round" opacity="0.2" />
    <circle cx="31" cy="103" r="5.5" fill="#f4c7a1" stroke="#3a261a" stroke-width="2" />

    <!-- Leash hand extended slightly toward dog -->
    <path d="M 81 74 C 92 80 98 90 102 96" fill="none" stroke="#5e8b64" stroke-width="11" stroke-linecap="round" />
    <circle cx="102" cy="96" r="5.5" fill="#f4c7a1" stroke="#3a261a" stroke-width="2" />

    <!-- Head -->
    <circle cx="60" cy="40" r="24" fill="#f6cca7" stroke="#3a261a" stroke-width="2.4" />
    <!-- Warm brown hair & cap -->
    <path d="M 36 38 C 35 18 85 18 84 38 C 78 27 42 27 36 38 Z" fill="#5c3b28" stroke="#3a261a" stroke-width="2" />
    <!-- Honey Amber Cap -->
    <path d="M 37 31 C 38 14 82 14 83 31 Z" fill="#e6a23c" stroke="#3a261a" stroke-width="2.2" />
    <path d="M 35 31 L 90 31 C 92 31 92 35 88 35 L 36 35 Z" fill="#cf8925" stroke="#3a261a" stroke-width="2" />
    <circle cx="60" cy="17" r="3" fill="#fff8ee" stroke="#3a261a" stroke-width="1.6" />

    <!-- Friendly eyes & rosy cheeks -->
    <circle cx="51" cy="43" r="3.2" fill="#3a261a" />
    <circle cx="69" cy="43" r="3.2" fill="#3a261a" />
    <circle cx="52" cy="42" r="1.1" fill="#ffffff" />
    <circle cx="70" cy="42" r="1.1" fill="#ffffff" />
    <ellipse cx="44" cy="49" rx="4.2" ry="2.4" fill="#eb8f8f" opacity="0.5" />
    <ellipse cx="76" cy="49" rx="4.2" ry="2.4" fill="#eb8f8f" opacity="0.5" />
    <!-- Warm smile -->
    <path d="M 52 52 Q 60 59 68 52" fill="none" stroke="#3a261a" stroke-width="2.2" stroke-linecap="round" />
  </svg>`;
}
