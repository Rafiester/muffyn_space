import type { ThemeId } from '../types/cms';

export const DEFAULT_ACCENT_COLOR = '#63B7B7' as const;
export const ACCENT_STORAGE_KEY = 'muffyn-accent-color' as const;

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface HslColor {
  h: number;
  s: number;
  l: number;
}

export interface AccentTokenMap {
  '--accent-base': string;
  '--accent-hover': string;
  '--accent-pressed': string;
  '--accent-subtle': string;
  '--accent-subtle-hover': string;
  '--accent-text': string;
  '--accent-on-solid': string;
  '--accent-border': string;
  '--accent-solid-border': string;
  '--accent-focus': string;
  '--accent-glow': string;
}

export const ACCENT_CSS_VARS: readonly (keyof AccentTokenMap)[] = [
  '--accent-base',
  '--accent-hover',
  '--accent-pressed',
  '--accent-subtle',
  '--accent-subtle-hover',
  '--accent-text',
  '--accent-on-solid',
  '--accent-border',
  '--accent-solid-border',
  '--accent-focus',
  '--accent-glow',
] as const;

const WHITE_RGB: RgbColor = { r: 255, g: 255, b: 255 };
const BLACK_RGB: RgbColor = { r: 0, g: 0, b: 0 };
const DARK_INK_RGB: RgbColor = { r: 23, g: 43, b: 77 }; // #172B4D
const LIGHT_SURFACE_RGB: RgbColor = { r: 255, g: 255, b: 255 }; // #FFFFFF
const DARK_SURFACE_RGB: RgbColor = { r: 29, g: 33, b: 37 }; // #1D2125

const PUBLIC_THEME_SURFACES: Record<ThemeId, { mode: 'light' | 'dark'; surface: RgbColor }> = {
  'clean-light': { mode: 'light', surface: { r: 243, g: 245, b: 248 } },
  retro: { mode: 'light', surface: { r: 245, g: 245, b: 243 } },
  'pitch-dark': { mode: 'dark', surface: { r: 10, g: 10, b: 10 } },
  fluent: { mode: 'dark', surface: { r: 19, g: 44, b: 95 } },
  solarized: { mode: 'light', surface: { r: 229, g: 237, b: 223 } },
  electric: { mode: 'dark', surface: { r: 9, g: 13, b: 22 } },
};

const clamp = (val: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, val));

/**
 * Parses a 3- or 6-digit HEX color (with or without leading '#') into
 * normalized uppercase '#RRGGBB'. Returns null if invalid.
 */
export function parseHexColor(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const [r, g, b] = cleaned.split('');
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned}`.toUpperCase();
  }
  return null;
}

/**
 * Validates and normalizes any accent input, falling back safely to DEFAULT_ACCENT_COLOR (#63B7B7).
 */
export function normalizeAccentColor(
  raw: unknown,
  fallback: string = DEFAULT_ACCENT_COLOR,
): string {
  return parseHexColor(raw) ?? parseHexColor(fallback) ?? DEFAULT_ACCENT_COLOR;
}

export function hexToRgb(hex: string): RgbColor {
  const normalized = normalizeAccentColor(hex);
  const int = parseInt(normalized.slice(1), 16);
  return {
    r: (int >> 16) & 255,
    g: (int >> 8) & 255,
    b: int & 255,
  };
}

export function rgbToHex({ r, g, b }: RgbColor): string {
  const toHex = (c: number) => clamp(Math.round(c), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function hexToRgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1)})`;
}

export function rgbToHsl({ r, g, b }: RgbColor): HslColor {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }

  return {
    h: h * 360,
    s: s * 100,
    l: l * 100,
  };
}

export function hslToRgb({ h, s, l }: HslColor): RgbColor {
  const hn = (((h % 360) + 360) % 360) / 360;
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;

  if (sn === 0) {
    const v = Math.round(ln * 255);
    return { r: v, g: v, b: v };
  }

  const hue2rgb = (p: number, q: number, t: number): number => {
    let tn = t;
    if (tn < 0) tn += 1;
    if (tn > 1) tn -= 1;
    if (tn < 1 / 6) return p + (q - p) * 6 * tn;
    if (tn < 1 / 2) return q;
    if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
    return p;
  };

  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  return {
    r: Math.round(hue2rgb(p, q, hn + 1 / 3) * 255),
    g: Math.round(hue2rgb(p, q, hn) * 255),
    b: Math.round(hue2rgb(p, q, hn - 1 / 3) * 255),
  };
}

export function mixRgb(a: RgbColor, b: RgbColor, weightA: number): RgbColor {
  const w = clamp(weightA, 0, 1);
  return {
    r: Math.round(a.r * w + b.r * (1 - w)),
    g: Math.round(a.g * w + b.g * (1 - w)),
    b: Math.round(a.b * w + b.b * (1 - w)),
  };
}

export function getRelativeLuminance({ r, g, b }: RgbColor): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function getContrastRatio(a: RgbColor, b: RgbColor): number {
  const l1 = getRelativeLuminance(a);
  const l2 = getRelativeLuminance(b);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Adjusts lightness along the same hue until the candidate meets minContrast
 * against all provided background surfaces.
 */
function ensureContrastAgainstSurfaces(
  baseRgb: RgbColor,
  surfaces: readonly RgbColor[],
  mode: 'light' | 'dark',
  minContrast: number,
): RgbColor {
  const meets = (candidate: RgbColor) =>
    surfaces.every((bg) => getContrastRatio(candidate, bg) >= minContrast);

  if (meets(baseRgb)) return baseRgb;

  const hsl = rgbToHsl(baseRgb);
  const step = mode === 'light' ? -2 : 2;
  let l = hsl.l;

  for (let i = 0; i < 55; i++) {
    l = clamp(l + step, 0, 100);
    const candidate = hslToRgb({ h: hsl.h, s: hsl.s, l });
    if (meets(candidate)) return candidate;
    if (l === 0 || l === 100) break;
  }

  return mode === 'light' ? DARK_INK_RGB : { r: 230, g: 237, b: 245 };
}

function buildTokensForSurface(
  hexInput: unknown,
  mode: 'light' | 'dark',
  surfaceRgb: RgbColor,
): AccentTokenMap {
  const baseHex = normalizeAccentColor(hexInput);
  const baseRgb = hexToRgb(baseHex);
  const baseLuminance = getRelativeLuminance(baseRgb);

  // Foreground on solid accent fills: mathematically guarantees >= 4.5:1 WCAG AA for all sRGB colors
  const contrastWithWhite = getContrastRatio(baseRgb, WHITE_RGB);
  const contrastWithDarkInk = getContrastRatio(baseRgb, DARK_INK_RGB);
  const contrastWithBlack = getContrastRatio(baseRgb, BLACK_RGB);
  let onSolidHex: string;
  if (contrastWithWhite >= 4.5 && contrastWithWhite >= contrastWithDarkInk) {
    onSolidHex = '#FFFFFF';
  } else if (contrastWithDarkInk >= 4.5) {
    onSolidHex = '#172B4D';
  } else if (contrastWithWhite >= contrastWithBlack) {
    onSolidHex = '#FFFFFF';
  } else {
    onSolidHex = '#000000';
  }

  // Hover & pressed fills: keep interaction crisp even on pure #FFFFFF or #000000
  let hoverRgb: RgbColor;
  let pressedRgb: RgbColor;
  if (baseLuminance > 0.72) {
    hoverRgb = mixRgb(baseRgb, BLACK_RGB, 0.91);
    pressedRgb = mixRgb(baseRgb, BLACK_RGB, 0.82);
  } else if (baseLuminance < 0.06) {
    hoverRgb = mixRgb(baseRgb, WHITE_RGB, 0.84);
    pressedRgb = mixRgb(baseRgb, WHITE_RGB, 0.74);
  } else if (mode === 'light') {
    hoverRgb = mixRgb(baseRgb, BLACK_RGB, 0.89);
    pressedRgb = mixRgb(baseRgb, BLACK_RGB, 0.78);
  } else {
    hoverRgb = mixRgb(baseRgb, WHITE_RGB, 0.88);
    pressedRgb = mixRgb(baseRgb, BLACK_RGB, 0.88);
  }

  // Subtle tinted surfaces (nav active, Visit Space, dropdown selected, badges)
  const isNearWhiteOnLight = mode === 'light' && baseLuminance > 0.86;
  const isNearBlackOnDark = mode === 'dark' && baseLuminance < 0.04;

  const subtleRgb = isNearWhiteOnLight
    ? { r: 238, g: 241, b: 245 }
    : isNearBlackOnDark
      ? { r: 42, g: 49, b: 56 }
      : mixRgb(baseRgb, surfaceRgb, mode === 'light' ? 0.13 : 0.2);

  const subtleHoverRgb = isNearWhiteOnLight
    ? { r: 226, g: 231, b: 238 }
    : isNearBlackOnDark
      ? { r: 52, g: 61, b: 70 }
      : mixRgb(baseRgb, surfaceRgb, mode === 'light' ? 0.22 : 0.29);

  // Accent text: >= 4.5:1 WCAG AA against both primary surface and subtle tinted surface
  const textRgb = ensureContrastAgainstSurfaces(baseRgb, [surfaceRgb, subtleRgb], mode, 4.5);

  // Interactive focus ring & active control boundary: >= 3.0:1 against surface
  const focusRgb = ensureContrastAgainstSurfaces(baseRgb, [surfaceRgb], mode, 3.0);

  // Solid button boundary: preserve base hex if already >= 3:1 against surface, else use focusRgb
  const solidBorderRgb =
    getContrastRatio(baseRgb, surfaceRgb) >= 3.0 ? baseRgb : focusRgb;

  // Subtle container border: visible separation even for white-on-light or black-on-dark
  const borderRgb = isNearWhiteOnLight
    ? { r: 179, g: 185, b: 196 }
    : isNearBlackOnDark
      ? { r: 89, g: 103, b: 115 }
      : mixRgb(baseRgb, surfaceRgb, mode === 'light' ? 0.36 : 0.44);

  // Glow tint (uses focusRgb when base is invisible against surface)
  const glowSourceRgb = isNearWhiteOnLight || isNearBlackOnDark ? focusRgb : baseRgb;
  const glowAlpha = mode === 'light' ? 0.24 : 0.3;

  return {
    '--accent-base': baseHex,
    '--accent-hover': rgbToHex(hoverRgb),
    '--accent-pressed': rgbToHex(pressedRgb),
    '--accent-subtle': rgbToHex(subtleRgb),
    '--accent-subtle-hover': rgbToHex(subtleHoverRgb),
    '--accent-text': rgbToHex(textRgb),
    '--accent-on-solid': onSolidHex,
    '--accent-border': rgbToHex(borderRgb),
    '--accent-solid-border': rgbToHex(solidBorderRgb),
    '--accent-focus': rgbToHex(focusRgb),
    '--accent-glow': `rgba(${glowSourceRgb.r}, ${glowSourceRgb.g}, ${glowSourceRgb.b}, ${glowAlpha})`,
  };
}

/**
 * Derives WCAG-aware CMS accent tokens for light or dark CMS mode.
 */
export function deriveCmsAccentTokens(
  hexInput: unknown,
  cmsMode: 'light' | 'dark',
): AccentTokenMap {
  return buildTokensForSurface(
    hexInput,
    cmsMode,
    cmsMode === 'dark' ? DARK_SURFACE_RGB : LIGHT_SURFACE_RGB,
  );
}

/**
 * Derives WCAG-aware public website accent tokens tailored to each of the 6 public themes.
 */
export function derivePublicAccentTokens(
  hexInput: unknown,
  theme: ThemeId,
): AccentTokenMap {
  const cfg = PUBLIC_THEME_SURFACES[theme] ?? PUBLIC_THEME_SURFACES['clean-light'];
  return buildTokensForSurface(hexInput, cfg.mode, cfg.surface);
}

/**
 * Serializes an AccentTokenMap into an inline CSS style string for SSR head injection.
 */
export function accentTokensToStyleString(tokens: AccentTokenMap): string {
  return ACCENT_CSS_VARS.map((key) => `${key}: ${tokens[key]};`).join(' ');
}

/**
 * Applies AccentTokenMap custom properties onto document.documentElement (client only).
 */
export function applyAccentTokensToDocument(tokens: AccentTokenMap): void {
  if (typeof document === 'undefined') return;
  const rootStyle = document.documentElement.style;
  for (const key of ACCENT_CSS_VARS) {
    rootStyle.setProperty(key, tokens[key]);
  }
}

/**
 * Removes AccentTokenMap custom properties from document.documentElement.
 */
export function clearAccentTokensFromDocument(): void {
  if (typeof document === 'undefined') return;
  const rootStyle = document.documentElement.style;
  for (const key of ACCENT_CSS_VARS) {
    rootStyle.removeProperty(key);
  }
}

/**
 * Reads the last safely cached accent color from localStorage (used by Login before auth).
 */
export function readCachedAccentColor(): string {
  if (typeof window === 'undefined') return DEFAULT_ACCENT_COLOR;
  try {
    const cached = localStorage.getItem(ACCENT_STORAGE_KEY);
    if (cached) {
      const parsed = parseHexColor(cached);
      if (parsed) return parsed;
    }
    const rawProfile = localStorage.getItem('cms-profile');
    if (rawProfile) {
      const parsedProfile = JSON.parse(rawProfile) as Record<string, unknown>;
      const fromProfile = parseHexColor(
        parsedProfile?.accentColor ?? parsedProfile?.electricAccentColor,
      );
      if (fromProfile) return fromProfile;
    }
  } catch {
    // Ignore storage access or malformed JSON errors
  }
  return DEFAULT_ACCENT_COLOR;
}

/**
 * Caches the valid saved accent color in localStorage so Login and local reloads match immediately.
 */
export function writeCachedAccentColor(hexInput: unknown): void {
  if (typeof window === 'undefined') return;
  const parsed = parseHexColor(hexInput);
  if (!parsed) return;
  try {
    localStorage.setItem(ACCENT_STORAGE_KEY, parsed);
  } catch {
    // Ignore quota or privacy mode errors
  }
}
