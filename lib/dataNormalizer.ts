import profileData from '../data/mockData.json';
import {
  ALLOWED_THEMES,
  type LinkItem,
  type ProfileData,
  type SocialCard,
  type SocialsMap,
  type ThemeId,
} from '../types/cms';

export interface MockDataShape {
  profile: ProfileData;
  settings?: {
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
  card1?: unknown;
  card2?: unknown;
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
  };
}

export function normalizeProfile(raw: Record<string, unknown> | null | undefined): ProfileData {
  if (!raw || typeof raw !== 'object') {
    return {
      ...typedMockData.profile,
      active_theme: normalizeTheme(typedMockData.settings?.activeTheme, 'clean-light'),
      meta_title: '',
      meta_description: '',
      electricAccentColor: typedMockData.settings?.electricAccentColor || '#6366f1',
      faviconUrl: '',
      socials: migrateSocials(typedMockData.profile.socials),
    };
  }

  const rawSocials = (raw.socials && typeof raw.socials === 'object'
    ? raw.socials
    : null) as (SocialsMap & LegacySocialsShape) | null;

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

  const faviconUrl =
    typeof raw.faviconUrl === 'string'
      ? raw.faviconUrl
      : typeof rawSocials?.favicon_url === 'string'
        ? rawSocials.favicon_url
        : '';

  const electricAccent =
    typeof raw.electricAccentColor === 'string' && raw.electricAccentColor
      ? raw.electricAccentColor
      : typeof raw.electric_accent_color === 'string' && raw.electric_accent_color
        ? raw.electric_accent_color
        : typedMockData.settings?.electricAccentColor || '#6366f1';

  return {
    name: typeof raw.name === 'string' ? raw.name : typeof raw.display_name === 'string' ? raw.display_name : '',
    title: typeof raw.title === 'string' ? raw.title : '',
    bio: typeof raw.bio === 'string' ? raw.bio : '',
    avatar: typeof raw.avatar === 'string' ? raw.avatar : typeof raw.avatar_url === 'string' ? raw.avatar_url : '',
    active_theme: normalizeTheme(raw.active_theme ?? raw.activeTheme, 'clean-light'),
    meta_title: metaTitle,
    meta_description: metaDescription,
    electricAccentColor: electricAccent,
    faviconUrl,
    socials: migrateSocials(rawSocials),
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
  if (!socials) return [];
  return Object.entries(socials).filter(
    (entry): entry is [string, SocialCard] => {
      const [key, val] = entry;
      return key.startsWith('card') && typeof val === 'object' && val !== null && Boolean(val.url);
    },
  );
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
