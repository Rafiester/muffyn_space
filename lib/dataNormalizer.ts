import { normalizeGlass } from './liquidGlass';
import { normalizeFieldNotes } from './fieldNotes';
import { normalizeDeletedLogoIds } from './iconLibrary';
import { normalizeLinkDocuments } from './pdfDocument';
import profileData from '../data/mockData.json';
import { DEFAULT_ACCENT_COLOR, normalizeAccentColor } from './accentColor';
import { getSocialCardEntries, SOCIAL_CARD_KEYS } from './logoRegistry';
import { normalizePublicFont } from './publicFonts';
import { validateTwitterUsername } from './seo';
import {
  ALLOWED_THEMES,
  type CleanLightLayout,
  type LinkItem,
  type ProfileData,
  type SocialCard,
  type SocialsMap,
  type ThemeId,
} from '../types/cms';

export interface MockDataShape {
  profile: ProfileData;
  settings?: {
    accentColor?: string;
    electricAccentColor?: string;
    activeTheme?: ThemeId;
  };
  links: LinkItem[];
}

export const typedMockData = profileData as MockDataShape;

interface LegacySocialsShape {
  github?: string;
  twitter?: string;
  linkedin?: string;
  email?: string;
  meta_title?: string | null;
  meta_description?: string | null;
  favicon_url?: string | null;
  font_family?: string | null;
  card1?: unknown;
  card2?: unknown;
}

export function normalizeCleanLightLayout(raw: unknown): CleanLightLayout {
  return raw === 'list' ? 'list' : 'bento';
}

export function normalizeTheme(raw: unknown, fallback: ThemeId = 'clean-light'): ThemeId {
  if (typeof raw === 'string' && (ALLOWED_THEMES as readonly string[]).includes(raw)) {
    return raw as ThemeId;
  }
  return fallback;
}

export function migrateSocials(
  rawSocials: (SocialsMap & LegacySocialsShape) | null | undefined,
): SocialsMap {
  if (!rawSocials || typeof rawSocials !== 'object') {
    return { ...typedMockData.profile.socials };
  }

  if (
    rawSocials.card1 ||
    rawSocials.card2 ||
    rawSocials.card3 ||
    rawSocials.card4 ||
    typeof rawSocials.github === 'undefined'
  ) {
    return { ...rawSocials };
  }

  return {
    card1: { url: rawSocials.github || '', icon: 'github' },
    card2: { url: rawSocials.twitter || '', icon: 'twitter' },
    card3: { url: rawSocials.linkedin || '', icon: 'linkedin' },
    card4: { url: rawSocials.email || '', icon: 'email' },
    meta_title: rawSocials.meta_title ?? null,
    meta_description: rawSocials.meta_description ?? null,
    favicon_url: rawSocials.favicon_url ?? null,
    font_family: rawSocials.font_family ?? null,
  };
}

export function normalizeProfile(raw: Record<string, unknown> | null | undefined): ProfileData {
  const defaultAccent = normalizeAccentColor(
    typedMockData.settings?.accentColor ?? typedMockData.settings?.electricAccentColor,
    DEFAULT_ACCENT_COLOR,
  );

  if (!raw || typeof raw !== 'object') {
    return {
      ...typedMockData.profile,
      liquidGlass: normalizeGlass(),
      fieldNotes: normalizeFieldNotes(),
      linkDocuments: {},
      active_theme: normalizeTheme(typedMockData.settings?.activeTheme, 'clean-light'),
      fontFamily: normalizePublicFont(typedMockData.profile?.fontFamily),
      cleanLightLayout: 'bento',
      accentColor: defaultAccent,
      meta_title: '',
      meta_description: '',
      socialTitle: '',
      socialDescription: '',
      socialImageUrl: '',
      socialImageAlt: '',
      socialImageWidth: undefined,
      socialImageHeight: undefined,
      twitterUsername: '',
      faviconUrl: '',
      socials: migrateSocials(typedMockData.profile.socials),
    };
  }

  const rawSocials = (raw.socials && typeof raw.socials === 'object'
    ? raw.socials
    : null) as (SocialsMap & LegacySocialsShape) | null;

  const socials = migrateSocials(rawSocials);
  delete socials.liquid_glass;
  delete socials.clean_light_layout;
  delete socials.field_notes;
  delete socials.link_documents;
  delete socials.logos_initialized;
  delete socials.deleted_logo_ids;

  const metaTitle =
    typeof raw.meta_title === 'string'
      ? raw.meta_title
      : typeof rawSocials?.meta_title === 'string'
        ? rawSocials.meta_title
        : '';

  const metaDescription =
    typeof raw.meta_description === 'string'
      ? raw.meta_description
      : typeof rawSocials?.meta_description === 'string'
        ? rawSocials.meta_description
        : '';

  const socialTitle =
    typeof raw.socialTitle === 'string'
      ? raw.socialTitle
      : typeof rawSocials?.social_title === 'string'
        ? rawSocials.social_title
        : '';

  const socialDescription =
    typeof raw.socialDescription === 'string'
      ? raw.socialDescription
      : typeof rawSocials?.social_description === 'string'
        ? rawSocials.social_description
        : '';

  const socialImageUrl =
    typeof raw.socialImageUrl === 'string'
      ? raw.socialImageUrl
      : typeof rawSocials?.social_image_url === 'string'
        ? rawSocials.social_image_url
        : '';

  const socialImageAlt =
    typeof raw.socialImageAlt === 'string'
      ? raw.socialImageAlt
      : typeof rawSocials?.social_image_alt === 'string'
        ? rawSocials.social_image_alt
        : '';

  const rawSocialWidth = raw.socialImageWidth ?? rawSocials?.social_image_width;
  const socialImageWidth =
    typeof rawSocialWidth === 'number' && Number.isFinite(rawSocialWidth) && rawSocialWidth > 0
      ? Math.round(rawSocialWidth)
      : undefined;

  const rawSocialHeight = raw.socialImageHeight ?? rawSocials?.social_image_height;
  const socialImageHeight =
    typeof rawSocialHeight === 'number' && Number.isFinite(rawSocialHeight) && rawSocialHeight > 0
      ? Math.round(rawSocialHeight)
      : undefined;

  const rawTwitter =
    typeof raw.twitterUsername === 'string'
      ? raw.twitterUsername
      : typeof rawSocials?.twitter_username === 'string'
        ? rawSocials.twitter_username
        : '';
  const twitterCheck = validateTwitterUsername(rawTwitter);
  const twitterUsername = twitterCheck.valid ? twitterCheck.normalized : rawTwitter.trim();

  const faviconUrl =
    typeof raw.faviconUrl === 'string'
      ? raw.faviconUrl
      : typeof rawSocials?.favicon_url === 'string'
        ? rawSocials.favicon_url
        : '';

  const rawAccent =
    typeof raw.accentColor === 'string' && raw.accentColor.trim()
      ? raw.accentColor
      : typeof raw.accent_color === 'string' && raw.accent_color.trim()
        ? raw.accent_color
        : typeof raw.electricAccentColor === 'string' && raw.electricAccentColor.trim()
          ? raw.electricAccentColor
          : typeof raw.electric_accent_color === 'string' && raw.electric_accent_color.trim()
            ? raw.electric_accent_color
            : null;
  const accentColor = rawAccent
    ? normalizeAccentColor(rawAccent, defaultAccent)
    : defaultAccent;

  const fontFamily = normalizePublicFont(
    raw.fontFamily ?? raw.font_family ?? rawSocials?.font_family
  );
  const cleanLightLayout = normalizeCleanLightLayout(
    raw.cleanLightLayout ?? raw.clean_light_layout ?? rawSocials?.clean_light_layout
  );

  return {
    name: typeof raw.name === 'string' ? raw.name : typeof raw.display_name === 'string' ? raw.display_name : '',
    title: typeof raw.title === 'string' ? raw.title : '',
    bio: typeof raw.bio === 'string' ? raw.bio : '',
    avatar: typeof raw.avatar === 'string' ? raw.avatar : typeof raw.avatar_url === 'string' ? raw.avatar_url : '',
    active_theme: normalizeTheme(raw.active_theme ?? raw.activeTheme, 'clean-light'),
    fontFamily,
    cleanLightLayout,
    liquidGlass: normalizeGlass(raw.liquidGlass ?? rawSocials?.liquid_glass),
    fieldNotes: normalizeFieldNotes(raw.fieldNotes ?? rawSocials?.field_notes),
    linkDocuments: normalizeLinkDocuments(raw.linkDocuments ?? rawSocials?.link_documents),
    logosInitialized: Boolean(raw.logosInitialized ?? rawSocials?.logos_initialized),
    deletedLogoIds: normalizeDeletedLogoIds(raw.deletedLogoIds ?? rawSocials?.deleted_logo_ids),
    accentColor,
    meta_title: metaTitle,
    meta_description: metaDescription,
    socialTitle,
    socialDescription,
    socialImageUrl,
    socialImageAlt,
    socialImageWidth,
    socialImageHeight,
    twitterUsername,
    faviconUrl,
    socials,
  };
}

export function normalizeLinks(
  raw: unknown,
  options: { activeOnly?: boolean } = {},
): LinkItem[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  const normalized = raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      id: typeof item.id === 'string' && item.id ? item.id : `link-${idx + 1}`,
      title: typeof item.title === 'string' ? item.title : '',
      description: typeof item.description === 'string' ? item.description : '',
      url: typeof item.url === 'string' ? item.url : '',
      icon:
        typeof item.icon === 'string' && item.icon
          ? item.icon
          : typeof item.icon_name === 'string' && item.icon_name
            ? item.icon_name
            : 'globe',
      featured: Boolean(item.featured),
      is_active: item.is_active !== false,
    }));

  return options.activeOnly ? normalized.filter((l) => l.is_active !== false) : normalized;
}

export function extractSocialCards(socials: SocialsMap | undefined): Array<[string, SocialCard]> {
  return getSocialCardEntries(socials).filter(([, val]) => Boolean(val.url && val.url.trim()));
}

/**
 * Strips legacy blank-URL slots loaded from older Clear-slot storage states
 * without altering intentionally added draft rows during active editing.
 */
export function stripEmptySocialSlots(socials: SocialsMap): SocialsMap {
  const next: SocialsMap = { ...socials };
  const activeEntries = getSocialCardEntries(next).filter(([, val]) => Boolean(val.url?.trim()));

  for (const key of SOCIAL_CARD_KEYS) {
    delete next[key];
  }

  activeEntries.forEach(([, val], idx) => {
    const targetKey = SOCIAL_CARD_KEYS[idx];
    if (targetKey) {
      next[targetKey] = val;
    }
  });

  return next;
}

export function readLocalStorageJson<T>(key: string): { exists: boolean; data: T | null; error?: string } {
  if (typeof window === 'undefined') {
    return { exists: false, data: null };
  }
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) {
      return { exists: false, data: null };
    }
    return { exists: true, data: JSON.parse(raw) as T };
  } catch {
    return { exists: true, data: null, error: `Invalid stored JSON in "${key}".` };
  }
}

export function writeLocalStorageJson(key: string, value: unknown): { ok: boolean; error?: string } {
  if (typeof window === 'undefined') {
    return { ok: false, error: 'Browser storage is unavailable on the server.' };
  }
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return { ok: true };
  } catch (err: unknown) {
    const isQuota =
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED');
    return {
      ok: false,
      error: isQuota
        ? 'Browser storage quota exceeded! Try removing or compressing large uploaded images.'
        : 'Failed to save changes to browser storage.',
    };
  }
}
