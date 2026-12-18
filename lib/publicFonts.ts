import { ALLOWED_PUBLIC_FONTS, type PublicFontId, type ThemeId } from '../types/cms';

export interface PublicFontDefinition {
  id: PublicFontId;
  label: string;
  family: string | null;
}

export const PUBLIC_FONT_OPTIONS: readonly PublicFontDefinition[] = [
  {
    id: 'default',
    label: 'Theme default',
    family: null,
  },
  {
    id: 'poppins',
    label: 'Poppins',
    family: '"Poppins", sans-serif',
  },
  {
    id: 'plus-jakarta-sans',
    label: 'Plus Jakarta Sans',
    family: '"Plus Jakarta Sans", sans-serif',
  },
  {
    id: 'dm-sans',
    label: 'DM Sans',
    family: '"DM Sans", sans-serif',
  },
  {
    id: 'space-grotesk',
    label: 'Space Grotesk',
    family: '"Space Grotesk", sans-serif',
  },
  {
    id: 'lora',
    label: 'Lora',
    family: '"Lora", Georgia, serif',
  },
] as const;

export const PUBLIC_FONT_MAP: Record<PublicFontId, PublicFontDefinition> = {
  default: PUBLIC_FONT_OPTIONS[0],
  poppins: PUBLIC_FONT_OPTIONS[1],
  'plus-jakarta-sans': PUBLIC_FONT_OPTIONS[2],
  'dm-sans': PUBLIC_FONT_OPTIONS[3],
  'space-grotesk': PUBLIC_FONT_OPTIONS[4],
  lora: PUBLIC_FONT_OPTIONS[5],
};

const LATIN_UNICODE_RANGE =
  'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD';

const FONT_FACE_CSS: Record<Exclude<PublicFontId, 'default'>, string> = {
  poppins: `
@font-face {
  font-family: 'Poppins';
  font-style: normal;
  font-weight: 300;
  font-display: swap;
  src: url('/fonts/poppins/poppins-latin-300.woff2') format('woff2');
  unicode-range: ${LATIN_UNICODE_RANGE};
}
@font-face {
  font-family: 'Poppins';
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url('/fonts/poppins/poppins-latin-400.woff2') format('woff2');
  unicode-range: ${LATIN_UNICODE_RANGE};
}
@font-face {
  font-family: 'Poppins';
  font-style: normal;
  font-weight: 500;
  font-display: swap;
  src: url('/fonts/poppins/poppins-latin-500.woff2') format('woff2');
  unicode-range: ${LATIN_UNICODE_RANGE};
}
@font-face {
  font-family: 'Poppins';
  font-style: normal;
  font-weight: 600;
  font-display: swap;
  src: url('/fonts/poppins/poppins-latin-600.woff2') format('woff2');
  unicode-range: ${LATIN_UNICODE_RANGE};
}`.trim(),
  'plus-jakarta-sans': `
@font-face {
  font-family: 'Plus Jakarta Sans';
  font-style: normal;
  font-weight: 200 800;
  font-display: swap;
  src: url('/fonts/plus-jakarta-sans/plus-jakarta-sans-latin.woff2') format('woff2-variations');
  unicode-range: ${LATIN_UNICODE_RANGE};
}`.trim(),
  'dm-sans': `
@font-face {
  font-family: 'DM Sans';
  font-style: normal;
  font-weight: 100 1000;
  font-display: swap;
  src: url('/fonts/dm-sans/dm-sans-latin.woff2') format('woff2-variations');
  unicode-range: ${LATIN_UNICODE_RANGE};
}`.trim(),
  'space-grotesk': `
@font-face {
  font-family: 'Space Grotesk';
  font-style: normal;
  font-weight: 300 700;
  font-display: swap;
  src: url('/fonts/space-grotesk/space-grotesk-latin.woff2') format('woff2-variations');
  unicode-range: ${LATIN_UNICODE_RANGE};
}`.trim(),
  lora: `
@font-face {
  font-family: 'Lora';
  font-style: normal;
  font-weight: 400 700;
  font-display: swap;
  src: url('/fonts/lora/lora-latin.woff2') format('woff2-variations');
  unicode-range: ${LATIN_UNICODE_RANGE};
}`.trim(),
};

const OUTFIT_FONT_FACE_CSS = `
@font-face {
  font-family: 'Outfit';
  font-style: normal;
  font-weight: 300 700;
  font-display: swap;
  src: url('/fonts/outfit/outfit-latin.woff2') format('woff2-variations');
  unicode-range: ${LATIN_UNICODE_RANGE};
}`.trim();

const injectedFonts = new Set<string>();

/**
 * Validates and normalizes any stored font identifier to an approved PublicFontId.
 * Falls back safely to 'default' for missing, unknown, or unsafe values.
 */
export function normalizePublicFont(raw: unknown): PublicFontId {
  if (typeof raw === 'string' && (ALLOWED_PUBLIC_FONTS as readonly string[]).includes(raw)) {
    return raw as PublicFontId;
  }
  return 'default';
}

export function getPublicFontFamilyCss(fontId: PublicFontId): string | null {
  return PUBLIC_FONT_MAP[fontId]?.family ?? null;
}

export function getPublicFontFaceCss(fontId: PublicFontId): string {
  if (fontId === 'default') return '';
  return FONT_FACE_CSS[fontId] || '';
}

export const themeFonts: Partial<Record<ThemeId, PublicFontId>> = {
  'clean-light': 'plus-jakarta-sans',
  'pitch-dark': 'plus-jakarta-sans',
  retro: 'space-grotesk',
  fluent: 'dm-sans',
  solarized: 'poppins',
};

export function getThemeDefaultFontStylesheet(
  _theme: string,
  _activeCustomFont: PublicFontId,
): string | null {
  // All theme default fonts (including Outfit for Electric Border) are now self-hosted.
  return null;
}

export function getThemeDefaultFontFaceCss(
  theme: string,
  activeCustomFont: PublicFontId,
): string {
  if (activeCustomFont !== 'default') return '';
  if (theme === 'electric') return OUTFIT_FONT_FACE_CSS;
  return '';
}

export function ensureThemeDefaultFontLoaded(
  theme: string,
  activeCustomFont: PublicFontId,
): void {
  if (typeof document === 'undefined' || activeCustomFont !== 'default' || theme !== 'electric') {
    return;
  }
  const key = 'theme:electric:outfit';
  if (injectedFonts.has(key)) return;
  const styleId = 'muffyn-public-fonts';
  let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = styleId;
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = `${styleEl.textContent ? `${styleEl.textContent}\n` : ''}${OUTFIT_FONT_FACE_CSS}`;
  injectedFonts.add(key);
}

/**
 * Lazily registers only the requested @font-face rule(s) in <head> without duplicating declarations.
 */
export function ensurePublicFontLoaded(fontId: PublicFontId): void {
  if (typeof document === 'undefined' || fontId === 'default') return;
  if (injectedFonts.has(fontId)) return;

  const styleId = 'muffyn-public-fonts';
  let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = styleId;
    document.head.appendChild(styleEl);
  }

  styleEl.textContent = `${styleEl.textContent ? `${styleEl.textContent}\n` : ''}${FONT_FACE_CSS[fontId]}`;
  injectedFonts.add(fontId);

  const familyCss = PUBLIC_FONT_MAP[fontId].family;
  if (familyCss && 'fonts' in document) {
    void document.fonts.load(`400 14px ${familyCss}`).catch(() => {});
  }
}

/**
 * Loads all custom font previews on demand (e.g. when opening the CMS font selector).
 */
export function ensureAllPreviewFontsLoaded(): void {
  for (const font of PUBLIC_FONT_OPTIONS) {
    if (font.id !== 'default') {
      ensurePublicFontLoaded(font.id);
    }
  }
}
