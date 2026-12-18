import { extractSocialCards } from './dataNormalizer';
import { validateExternalUrl } from './validation';
import type { ProfileData, SocialsMap } from '../types/cms';

export const DEFAULT_PUBLIC_SITE_URL = 'https://docs.muffyn.web.id' as const;
export const DEFAULT_SITE_NAME = 'Muffyn Space' as const;
export const DEFAULT_OG_IMAGE_PATH = '/og-default.png' as const;
export const DEFAULT_OG_LOCALE = 'en_US' as const;

const PLACEHOLDER_HOSTS = new Set([
  'example.com',
  'www.example.com',
  'example.org',
  'example.net',
  'localhost',
  '127.0.0.1',
]);

/**
 * Normalizes a configured site URL to an authoritative HTTPS/HTTP origin without trailing slash.
 * Falls back safely to https://docs.muffyn.web.id.
 */
export function normalizeSiteOrigin(raw?: string | null): string {
  const candidate = (raw || '').trim();
  if (!candidate) return DEFAULT_PUBLIC_SITE_URL;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return DEFAULT_PUBLIC_SITE_URL;
    }
    return parsed.origin;
  } catch {
    return DEFAULT_PUBLIC_SITE_URL;
  }
}

export function getCanonicalUrl(siteOrigin: string): string {
  return `${normalizeSiteOrigin(siteOrigin)}/`;
}

export function resolveSeoTitle(profile: ProfileData | null | undefined): string {
  const customTitle = (profile?.meta_title || profile?.socials?.meta_title || '').toString().trim();
  const name = (profile?.name || '').trim() || DEFAULT_SITE_NAME;
  if (customTitle) {
    return customTitle.includes('|') ? customTitle : `${customTitle} | ${name}`;
  }
  const role = (profile?.title || '').trim();
  return role && profile?.name ? `${name} | ${role}` : name;
}

export function resolveSeoDescription(profile: ProfileData | null | undefined): string {
  const customDesc = (profile?.meta_description || profile?.socials?.meta_description || '').toString().trim();
  if (customDesc) return customDesc;
  const bio = (profile?.bio || '').trim();
  return bio || 'Personal link-in-bio hub featuring curated links, portfolio highlights, featured projects, and verified social profiles.';
}

export function resolveSocialTitle(profile: ProfileData | null | undefined): string {
  const socialTitle = (profile?.socialTitle || '').trim();
  if (socialTitle) return socialTitle;
  const metaTitle = (profile?.meta_title || '').trim();
  if (metaTitle) return metaTitle;
  const name = (profile?.name || '').trim();
  const role = (profile?.title || '').trim();
  if (name && role) return `${name} | ${role}`;
  return name || DEFAULT_SITE_NAME;
}

export function resolveSocialDescription(profile: ProfileData | null | undefined): string {
  const socialDesc = (profile?.socialDescription || '').trim();
  if (socialDesc) return socialDesc;
  return resolveSeoDescription(profile);
}

export function inferImageMimeType(urlOrDataUri: string): string | undefined {
  const trimmed = urlOrDataUri.trim().toLowerCase();
  const dataMatch = /^data:(image\/[a-z0-9.+-]+);base64,/i.exec(trimmed);
  if (dataMatch) return dataMatch[1];

  const pathOnly = trimmed.split('?')[0].split('#')[0];
  if (pathOnly.endsWith('.png')) return 'image/png';
  if (pathOnly.endsWith('.jpg') || pathOnly.endsWith('.jpeg')) return 'image/jpeg';
  if (pathOnly.endsWith('.webp')) return 'image/webp';
  if (pathOnly.endsWith('.ico')) return 'image/x-icon';
  if (pathOnly.endsWith('.svg')) return 'image/svg+xml';
  return undefined;
}

function toPublicAbsoluteHttpUrl(raw: string | undefined | null, siteOrigin: string): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
    return null;
  }
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return `${normalizeSiteOrigin(siteOrigin)}${trimmed}`;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    // Reject invalid URLs
  }
  return null;
}

export interface ResolvedShareImage {
  url: string;
  secureUrl?: string;
  type?: string;
  width?: number;
  height?: number;
  alt: string;
  isBundledFallback: boolean;
}

/**
 * Resolves the Open Graph / Twitter share image with fallback hierarchy:
 * 1. Dedicated social sharing image (public HTTPS/HTTP URL)
 * 2. Public profile avatar (public HTTPS/HTTP URL)
 * 3. Bundled 1200x630 fallback `/og-default.png`
 * Never emits Base64 data URIs or browser-local blob URLs into social meta tags.
 */
function isSmallExplicitAvatarUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    const w = Number(parsed.searchParams.get('w') || '0');
    const h = Number(parsed.searchParams.get('h') || '0');
    return (w > 0 && w < 600) || (h > 0 && h < 315);
  } catch {
    return false;
  }
}

export function normalizeTwitterUsername(raw?: string | null): string {
  return (raw || '').trim().replace(/^@+/, '');
}

export function validateTwitterUsername(raw?: string | null): {
  valid: boolean;
  normalized: string;
  reason?: string;
} {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    return { valid: true, normalized: '' };
  }
  const handle = normalizeTwitterUsername(trimmed);
  if (!/^[A-Za-z0-9_]{1,15}$/.test(handle)) {
    return {
      valid: false,
      normalized: handle,
      reason: 'Twitter / X username must be 1–15 characters (letters, numbers, or underscores).',
    };
  }
  return { valid: true, normalized: `@${handle}` };
}

export function formatTwitterSiteTag(raw?: string | null): string | undefined {
  const check = validateTwitterUsername(raw);
  return check.valid && check.normalized ? check.normalized : undefined;
}

export function resolveShareImage(
  profile: ProfileData | null | undefined,
  siteOrigin: string,
): ResolvedShareImage {
  const origin = normalizeSiteOrigin(siteOrigin);
  const fallbackTitle = resolveSocialTitle(profile);
  const alt = (profile?.socialImageAlt || '').trim() || fallbackTitle;

  const dedicatedUrl = toPublicAbsoluteHttpUrl(profile?.socialImageUrl, origin);
  if (dedicatedUrl) {
    const isFallback = dedicatedUrl === `${origin}${DEFAULT_OG_IMAGE_PATH}`;
    const customW =
      typeof profile?.socialImageWidth === 'number' && Number.isFinite(profile.socialImageWidth) && profile.socialImageWidth > 0
        ? Math.round(profile.socialImageWidth)
        : undefined;
    const customH =
      typeof profile?.socialImageHeight === 'number' && Number.isFinite(profile.socialImageHeight) && profile.socialImageHeight > 0
        ? Math.round(profile.socialImageHeight)
        : undefined;
    return {
      url: dedicatedUrl,
      secureUrl: dedicatedUrl.startsWith('https://') ? dedicatedUrl : undefined,
      type: inferImageMimeType(dedicatedUrl),
      width: isFallback ? 1200 : customW,
      height: isFallback ? 630 : customH,
      alt,
      isBundledFallback: isFallback,
    };
  }

  const avatarUrl = toPublicAbsoluteHttpUrl(profile?.avatar, origin);
  if (avatarUrl && !isSmallExplicitAvatarUrl(avatarUrl)) {
    return {
      url: avatarUrl,
      secureUrl: avatarUrl.startsWith('https://') ? avatarUrl : undefined,
      type: inferImageMimeType(avatarUrl),
      alt,
      isBundledFallback: false,
    };
  }

  const fallbackUrl = `${origin}${DEFAULT_OG_IMAGE_PATH}`;
  return {
    url: fallbackUrl,
    secureUrl: fallbackUrl.startsWith('https://') ? fallbackUrl : undefined,
    type: 'image/png',
    width: 1200,
    height: 630,
    alt,
    isBundledFallback: true,
  };
}

/**
 * Extracts verified profile social URLs for Schema.org Person `sameAs`.
 * Excludes mailto:/tel:, placeholder domains, and bare generic platform homepages.
 */
export function buildSameAsUrls(socials: SocialsMap | undefined, siteOrigin: string): string[] {
  const originHost = new URL(normalizeSiteOrigin(siteOrigin)).hostname.toLowerCase();
  const seen = new Set<string>();

  for (const [, card] of extractSocialCards(socials)) {
    const check = validateExternalUrl(card.url);
    if (!check.valid || !check.url) continue;
    try {
      const parsed = new URL(check.url);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') continue;
      const host = parsed.hostname.toLowerCase();
      if (host === originHost || PLACEHOLDER_HOSTS.has(host)) continue;
      // Exclude generic bare domain homepages (e.g. https://github.com without handle)
      const cleanPath = parsed.pathname.replace(/\/+$/, '');
      if (!cleanPath && !parsed.search) continue;
      seen.add(parsed.href);
    } catch {
      // Ignore malformed URLs
    }
  }

  return Array.from(seen);
}

export function buildProfileJsonLd(
  profile: ProfileData | null | undefined,
  canonicalUrl: string,
  siteOrigin: string,
): Record<string, unknown> {
  const name = (profile?.name || '').trim() || DEFAULT_SITE_NAME;
  const jobTitle = (profile?.title || '').trim();
  const bio = (profile?.bio || '').trim();
  const publicAvatar = toPublicAbsoluteHttpUrl(profile?.avatar, siteOrigin);
  const shareImage = resolveShareImage(profile, siteOrigin);
  const sameAs = buildSameAsUrls(profile?.socials, siteOrigin);

  const person: Record<string, unknown> = {
    '@type': 'Person',
    name,
    url: canonicalUrl,
  };
  if (jobTitle) person.jobTitle = jobTitle;
  if (bio) person.description = bio;
  if (publicAvatar || shareImage.url) {
    person.image = publicAvatar || shareImage.url;
  }
  if (sameAs.length > 0) {
    person.sameAs = sameAs;
  }

  return {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    url: canonicalUrl,
    name: resolveSeoTitle(profile),
    description: resolveSeoDescription(profile),
    mainEntity: person,
  };
}

export function serializeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
