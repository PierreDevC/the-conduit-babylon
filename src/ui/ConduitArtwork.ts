import type { WeaponId } from '../core/types';

/**
 * 1-to-1 Metallic Silver "THE CONDUIT" wordmark with horizontal slate-blue cipher band,
 * flared classical serif lettering, larger outer C and T, silver framing rules, and TM mark.
 */
export function renderConduitWordmarkSvg(idPrefix = 'cm'): string {
  return `<svg class="conduit-wordmark-svg" viewBox="0 0 760 132" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="THE CONDUIT">
    <defs>
      <linearGradient id="${idPrefix}-silver" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#FFFFFF"/>
        <stop offset="38%" stop-color="#CFD9EA"/>
        <stop offset="53%" stop-color="#7D8DA8"/>
        <stop offset="72%" stop-color="#C6D4E8"/>
        <stop offset="100%" stop-color="#F2F7FF"/>
      </linearGradient>
      <linearGradient id="${idPrefix}-band" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#1A2B52" stop-opacity="0"/>
        <stop offset="16%" stop-color="#223A6E" stop-opacity="0.72"/>
        <stop offset="50%" stop-color="#2A4A8C" stop-opacity="0.82"/>
        <stop offset="84%" stop-color="#223A6E" stop-opacity="0.72"/>
        <stop offset="100%" stop-color="#1A2B52" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="${idPrefix}-band-line" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#5A82C8" stop-opacity="0"/>
        <stop offset="22%" stop-color="#6E99E6" stop-opacity="0.65"/>
        <stop offset="78%" stop-color="#6E99E6" stop-opacity="0.65"/>
        <stop offset="100%" stop-color="#5A82C8" stop-opacity="0"/>
      </linearGradient>
      <filter id="${idPrefix}-shadow" x="-6%" y="-12%" width="112%" height="130%">
        <feDropShadow dx="0" dy="3" stdDeviation="3.5" flood-color="#02050D" flood-opacity="0.92"/>
      </filter>
    </defs>

    <!-- Translucent slate-blue horizontal cipher band slicing behind/through the wordmark -->
    <rect x="0" y="61" width="760" height="17" fill="url(#${idPrefix}-band)"/>
    <line x1="20" y1="61" x2="740" y2="61" stroke="url(#${idPrefix}-band-line)" stroke-width="1"/>
    <line x1="20" y1="78" x2="740" y2="78" stroke="url(#${idPrefix}-band-line)" stroke-width="1"/>
    <!-- Subtle technical alien cipher ticks along the band -->
    <g stroke="#7CA8F5" stroke-opacity="0.34" stroke-width="1">
      <line x1="92" y1="66" x2="112" y2="66"/><line x1="120" y1="72" x2="136" y2="72"/>
      <line x1="158" y1="65" x2="158" y2="74"/><line x1="196" y1="68" x2="226" y2="68"/>
      <line x1="274" y1="65" x2="294" y2="73"/><line x1="340" y1="66" x2="365" y2="66"/>
      <line x1="418" y1="72" x2="442" y2="72"/><line x1="498" y1="66" x2="520" y2="66"/>
      <line x1="564" y1="65" x2="564" y2="74"/><line x1="604" y1="70" x2="640" y2="70"/>
      <line x1="652" y1="65" x2="668" y2="65"/>
    </g>

    <g filter="url(#${idPrefix}-shadow)">
      <!-- Top silver framing rules flanking "T H E" -->
      <line x1="214" y1="24" x2="328" y2="24" stroke="url(#${idPrefix}-silver)" stroke-width="1.6"/>
      <line x1="432" y1="24" x2="546" y2="24" stroke="url(#${idPrefix}-silver)" stroke-width="1.6"/>
      <text x="380" y="31" text-anchor="middle" fill="url(#${idPrefix}-silver)"
        font-family="'Palatino Linotype', 'Book Antiqua', Georgia, serif"
        font-size="19" font-weight="600" letter-spacing="18">THE</text>

      <!-- Large outer C -->
      <text x="128" y="106" text-anchor="middle" fill="url(#${idPrefix}-silver)"
        font-family="'Palatino Linotype', 'Book Antiqua', Georgia, serif"
        font-size="96" font-weight="500">C</text>

      <!-- Inner O N D U I -->
      <text x="382" y="97" text-anchor="middle" fill="url(#${idPrefix}-silver)"
        font-family="'Palatino Linotype', 'Book Antiqua', Georgia, serif"
        font-size="68" font-weight="500" letter-spacing="18">ONDUI</text>

      <!-- Large outer T -->
      <text x="632" y="106" text-anchor="middle" fill="url(#${idPrefix}-silver)"
        font-family="'Palatino Linotype', 'Book Antiqua', Georgia, serif"
        font-size="96" font-weight="500">T</text>

      <!-- Lower silver rule beneath O N D U I -->
      <line x1="184" y1="112" x2="578" y2="112" stroke="url(#${idPrefix}-silver)" stroke-width="1.8"/>

      <!-- TM superscript -->
      <text x="676" y="47" fill="#C4D4EC" font-family="'Segoe UI', sans-serif" font-size="13" font-weight="600" letter-spacing="1">TM</text>
    </g>
  </svg>`;
}

/**
 * Animated rotating All-Seeing Eye + Technical Blueprint Reticle SVG
 * matching the left focal motif of ref_01_title_screen.png and ref_05_main_menu.png.
 */
export function renderAseBlueprintReticleSvg(size = 340): string {
  return `<svg class="conduit-ase-motif-svg" viewBox="0 0 340 340" width="${size}" height="${size}" fill="none" xmlns="http://www.w3.org/2000/svg">
    <!-- Subtle outer radial engraved rings -->
    <circle cx="170" cy="170" r="158" stroke="#4E74B8" stroke-opacity="0.28" stroke-width="1"/>
    <circle cx="170" cy="170" r="144" stroke="#4E74B8" stroke-opacity="0.22" stroke-width="1" stroke-dasharray="6 8"/>

    <!-- Counter-rotating segmented blueprint outer ring -->
    <g class="conduit-spin-slow">
      <circle cx="170" cy="170" r="126" stroke="#628AD4" stroke-opacity="0.58" stroke-width="2" stroke-dasharray="46 18 14 22"/>
      <circle cx="170" cy="170" r="114" stroke="#4E74B8" stroke-opacity="0.42" stroke-width="8" stroke-dasharray="18 12 4 12 28 16"/>
      <line x1="170" y1="22" x2="170" y2="48" stroke="#80ACFA" stroke-opacity="0.65" stroke-width="1.4"/>
      <line x1="170" y1="292" x2="170" y2="318" stroke="#80ACFA" stroke-opacity="0.65" stroke-width="1.4"/>
      <line x1="22" y1="170" x2="48" y2="170" stroke="#80ACFA" stroke-opacity="0.65" stroke-width="1.4"/>
      <line x1="292" y1="170" x2="318" y2="170" stroke="#80ACFA" stroke-opacity="0.65" stroke-width="1.4"/>
    </g>

    <!-- Reverse-rotating inner technical dial -->
    <g class="conduit-spin-reverse">
      <circle cx="170" cy="170" r="88" stroke="#75A0EE" stroke-opacity="0.6" stroke-width="1.8" stroke-dasharray="28 14 8 14"/>
      <circle cx="170" cy="170" r="72" stroke="#4E74B8" stroke-opacity="0.5" stroke-width="4" stroke-dasharray="2 6"/>
      <path d="M170 98 L178 112 L162 112 Z" fill="#7CA8F5" fill-opacity="0.6"/>
      <path d="M170 242 L178 228 L162 228 Z" fill="#7CA8F5" fill-opacity="0.6"/>
    </g>

    <!-- Central engraved All-Seeing Eye emblem -->
    <g opacity="0.88">
      <path d="M104 170 C124 136 147 124 170 124 C193 124 216 136 236 170 C216 204 193 216 170 216 C147 216 124 204 104 170 Z"
        stroke="#8BB6FF" stroke-width="1.8" fill="rgba(34, 62, 118, 0.28)"/>
      <circle cx="170" cy="170" r="28" stroke="#9AC2FF" stroke-width="1.6" fill="rgba(52, 94, 170, 0.34)"/>
      <circle cx="170" cy="170" r="14" stroke="#C8E0FF" stroke-width="1.2" stroke-dasharray="3 3"/>
      <circle cx="170" cy="170" r="6" fill="#D8ECFF"/>
    </g>

    <!-- Subtle technical crosshairs -->
    <g stroke="#5D84C9" stroke-opacity="0.38" stroke-width="1">
      <line x1="170" y1="112" x2="170" y2="132"/>
      <line x1="170" y1="208" x2="170" y2="228"/>
      <line x1="112" y1="170" x2="132" y2="170"/>
      <line x1="208" y1="170" x2="228" y2="170"/>
    </g>
  </svg>`;
}

/**
 * 1-to-1 Conduit Slanted Circuit-Rail SVG behind each menu item (ref_05_main_menu.png):
 * Starts left, jogs down 6px at 45deg, runs horizontally under text, bends UP at 45deg, extends to right edge.
 * Includes a left-to-right faded hexagonal honeycomb strip above the horizontal bar.
 */
export function renderCircuitRailSvg(idSuffix: string): string {
  return `<svg class="conduit-rail-svg" viewBox="0 0 540 58" preserveAspectRatio="none" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <pattern id="hex-${idSuffix}" width="24" height="20.8" patternUnits="userSpaceOnUse">
        <path d="M6 0 L18 0 L24 10.4 L18 20.8 L6 20.8 L0 10.4 Z" fill="none" stroke="currentColor" stroke-width="0.95"/>
      </pattern>
      <linearGradient id="hex-fade-${idSuffix}" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0"/>
        <stop offset="28%" stop-color="#FFFFFF" stop-opacity="0.32"/>
        <stop offset="76%" stop-color="#FFFFFF" stop-opacity="0.88"/>
        <stop offset="92%" stop-color="#FFFFFF" stop-opacity="0.45"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
      </linearGradient>
      <mask id="hex-mask-${idSuffix}">
        <polygon points="18,16 442,16 410,50 18,50" fill="url(#hex-fade-${idSuffix})"/>
      </mask>
    </defs>
    <!-- Hexagonal honeycomb strip -->
    <rect class="conduit-rail-hex" x="18" y="16" width="430" height="34" fill="url(#hex-${idSuffix})" mask="url(#hex-mask-${idSuffix})"/>
    <!-- Slanted metallic circuit polyline -->
    <polyline class="conduit-rail-line" points="0,44 14,44 20,50 408,50 444,14 540,14" vector-effect="non-scaling-stroke"/>
  </svg>`;
}

/**
 * Iconic 3-pointed Conduit selection cursor pip (ref_04 & ref_05).
 */
export const CONDUIT_CURSOR_PIP_SVG = `<svg class="conduit-rail-pip" viewBox="0 0 18 18" width="15" height="15" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M9 1 L11.2 9.4 L17 15 L9 12.2 L1 15 L6.8 9.4 Z" fill="#FFFFFF" stroke="#081224" stroke-width="0.9"/>
</svg>`;

/**
 * Metallic Bronze Illuminati Triangle Emblem (ref_02_profile_select.png).
 */
export const BRONZE_PYRAMID_SVG = `<svg class="conduit-pyramid-svg" viewBox="0 0 36 32" width="32" height="28" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bronze-tri" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#E8B884"/>
      <stop offset="50%" stop-color="#C48952"/>
      <stop offset="100%" stop-color="#764827"/>
    </linearGradient>
  </defs>
  <polygon points="18,2 34,30 2,30" stroke="url(#bronze-tri)" stroke-width="3" fill="rgba(196, 137, 82, 0.14)"/>
  <circle cx="18" cy="20" r="3.4" stroke="#E8B884" stroke-width="1.3"/>
  <circle cx="18" cy="20" r="1.2" fill="#F6D5AC"/>
</svg>`;

/**
 * Pure white side-profile weapon silhouettes matching ref_08, ref_09, ref_12.
 */
export const WEAPON_SILHOUETTES: Record<WeaponId, string> = {
  usp45: `<svg viewBox="0 0 116 36" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
    <path d="M24 7H86L90 11V16H66L60 19H48L43 32H30L35 17H24V7ZM88 10H94V13.5H88V10ZM50 18.5H58L56 22.5H49L50 18.5Z"/>
  </svg>`,
  mp5: `<svg viewBox="0 0 116 36" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 11H26V15H32V10H76L82 13H100V16.5H82V18.5H70L66 32H58L61 18.5H47L43 30H35L38 18.5H26V22.5H12V11ZM44 6H58V9H44V6Z"/>
  </svg>`,
  scar: `<svg viewBox="0 0 116 36" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
    <path d="M6 12H26L31 9H78L84 12H110V15.5H84V18.5H73L70 31H61L63 18.5H48L44 29H37L40 18.5H25L21 25H6V12ZM44 5H64V8.2H44V5Z"/>
  </svg>`,
  shotgun: `<svg viewBox="0 0 116 36" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
    <path d="M6 15L23 12H92V15H108V18.5H65V21.5H44L38 30H29L34 19.5H22L10 24.5L6 15ZM67 18.5H90V21.5H67V18.5Z"/>
  </svg>`,
  sniper: `<svg viewBox="0 0 116 36" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
    <path d="M4 15H25L29 12H75V14.2H112V17H75V19.5H59L56 28H49L51 19.5H36L31 28H24L27 19.5H13L4 23.5V15ZM38 6H67V10.2H38V6Z"/>
  </svg>`,
  deatomizer: `<svg viewBox="0 0 116 36" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
    <path d="M16 14C16 10 25 8 40 8H79C90 8 100 11 102 15.5C100 19.5 90 21.5 77 21.5H54L48 31H38L42 21.5H23L16 14Z"/>
    <circle cx="75" cy="15" r="3.4" fill="#6CB4FF"/>
  </svg>`,
  ase: `<svg viewBox="0 0 46 38" fill="none" xmlns="http://www.w3.org/2000/svg">
    <!-- Eye-in-Cogwheel icon matching ref_12_hud_ase_mode.png -->
    <circle cx="23" cy="19" r="13.5" stroke="currentColor" stroke-width="3.2" stroke-dasharray="4.2 3.2"/>
    <circle cx="23" cy="19" r="10.2" stroke="currentColor" stroke-width="1.3"/>
    <path d="M13.5 19 C16.2 14.5 19.5 13 23 13 C26.5 13 29.8 14.5 32.5 19 C29.8 23.5 26.5 25 23 25 C19.5 25 16.2 23.5 13.5 19 Z"
      stroke="currentColor" stroke-width="1.6" fill="rgba(255,255,255,0.12)"/>
    <circle cx="23" cy="19" r="3.2" fill="currentColor"/>
  </svg>`,
};

export const GRENADE_ICON_SVG = `<svg viewBox="0 0 20 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
  <path d="M7 2H13V4.5H15L16.5 7L14.5 8L13.2 6H6.8V4.5H7V2ZM5.5 8.5C5.5 7.4 7.5 6.8 10 6.8C12.5 6.8 14.5 7.4 14.5 8.5C15.8 10.5 16.2 13.5 15.2 17C14.3 20 12.2 22 10 22C7.8 22 5.7 20 4.8 17C3.8 13.5 4.2 10.5 5.5 8.5Z"/>
</svg>`;
