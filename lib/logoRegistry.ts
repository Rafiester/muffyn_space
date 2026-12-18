import { deriveBundledIconName, isBundledIconId, resolveBundledIconPath } from './iconLibrary';
import { isSafeImageSrc } from './validation';
import type { LinkItem, MasterLogo, SocialCard, SocialsMap } from '../types/cms';

export interface BuiltinSvgShape {
  paths: readonly string[];
  rects?: readonly { width: number; height: number; x: number; y: number; rx?: number }[];
  circles?: readonly { cx: number; cy: number; r: number }[];
  polygons?: readonly { points: string; fill?: string }[];
}

export interface LogoUsageStats {
  socialCount: number;
  linkCount: number;
  total: number;
}

export const NO_LINK_ICON = 'none' as const;

export const BUILTIN_LOGOS: readonly MasterLogo[] = [
  { id: 'github', name: 'GitHub', source: 'builtin', iconKey: 'github' },
  { id: 'twitter', name: 'Twitter / X', source: 'builtin', iconKey: 'twitter' },
  { id: 'linkedin', name: 'LinkedIn', source: 'builtin', iconKey: 'linkedin' },
  { id: 'email', name: 'Email', source: 'builtin', iconKey: 'email' },
  { id: 'globe', name: 'Website', source: 'builtin', iconKey: 'globe' },
  { id: 'youtube', name: 'YouTube', source: 'builtin', iconKey: 'youtube' },
  { id: 'figma', name: 'Figma', source: 'builtin', iconKey: 'figma' },
  { id: 'newsletter', name: 'Newsletter', source: 'builtin', iconKey: 'newsletter' },
] as const;

const MAIL_SHAPE: BuiltinSvgShape = {
  rects: [{ width: 20, height: 16, x: 2, y: 4, rx: 2 }],
  paths: ['m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7'],
};

export const BUILTIN_LOGO_SHAPES: Record<string, BuiltinSvgShape> = {
  github: {
    paths: [
      'M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4',
      'M9 18c-4.51 2-5-2-7-2',
    ],
  },
  twitter: {
    paths: [
      'M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z',
    ],
  },
  linkedin: {
    paths: ['M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z'],
    rects: [{ width: 4, height: 12, x: 2, y: 9 }],
    circles: [{ cx: 4, cy: 4, r: 2 }],
  },
  email: MAIL_SHAPE,
  newsletter: MAIL_SHAPE,
  globe: {
    circles: [{ cx: 12, cy: 12, r: 10 }],
    paths: [
      'M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z',
      'M2 12h20',
    ],
  },
  youtube: {
    paths: [
      'M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17',
    ],
    polygons: [{ points: '10 15 15 12 10 9', fill: 'currentColor' }],
  },
  figma: {
    paths: [
      'M5 5.5A3.5 3.5 0 0 1 8.5 2H12v7H8.5A3.5 3.5 0 0 1 5 5.5z',
      'M12 2h3.5a3.5 3.5 0 1 1 0 7H12V2z',
      'M12 9h3.5a3.5 3.5 0 1 1-3.5 3.5V9z',
      'M5 12.5A3.5 3.5 0 0 1 8.5 9H12v3.5a3.5 3.5 0 1 1-7 0z',
      'M5 18.5A3.5 3.5 0 0 1 8.5 15H12v3.5A3.5 3.5 0 0 1 8.5 22h-.03a3.47 3.47 0 0 1-3.47-3.5z',
    ],
  },
};

export const NEUTRAL_FALLBACK_SHAPE: BuiltinSvgShape = {
  paths: [
    'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71',
    'M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71',
  ],
};

export const SOCIAL_CARD_KEYS = ['card1', 'card2', 'card3', 'card4'] as const;

export function isBuiltinLogoId(id: string | undefined | null): boolean {
  if (!id) return false;
  const lowered = id.trim().toLowerCase();
  return BUILTIN_LOGOS.some((item) => item.id === lowered);
}

/**
 * Validates and normalizes persisted logo entries (both built-in and custom).
 */
export function normalizeCustomLogos(raw: unknown): MasterLogo[] {
  if (!Array.isArray(raw)) return [];

  const seenIds = new Set<string>();
  const result: MasterLogo[] = [];

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const id = typeof obj.id === 'string' ? obj.id.trim() : '';
    const name = typeof obj.name === 'string' ? obj.name.trim() : '';
    const image = typeof obj.image === 'string' ? obj.image.trim() : '';
    const iconKey = typeof obj.iconKey === 'string' ? obj.iconKey.trim().toLowerCase() : '';
    const source = obj.source === 'builtin' ? 'builtin' : 'custom';

    if (!id || !name || id === NO_LINK_ICON || seenIds.has(id)) continue;

    if (image && isSafeImageSrc(image)) {
      seenIds.add(id);
      result.push({
        id,
        name,
        source: 'custom',
        image,
      });
      continue;
    }

    if (isBundledIconId(id)) {
      seenIds.add(id);
      result.push({
        id,
        name,
        source: 'custom',
        image: resolveBundledIconPath(id) || undefined,
      });
      continue;
    }

    const resolvedIconKey = iconKey && BUILTIN_LOGO_SHAPES[iconKey]
      ? iconKey
      : BUILTIN_LOGO_SHAPES[id.toLowerCase()]
        ? id.toLowerCase()
        : '';

    if (source === 'builtin' && resolvedIconKey) {
      seenIds.add(id);
      result.push({
        id,
        name,
        source: 'builtin',
        iconKey: resolvedIconKey,
      });
    }
  }

  return result;
}

/**
 * Resolves the editable logo registry, seeding built-in presets only on legacy
 * profiles where `logos_initialized` has not yet been recorded.
 */
export function resolveEditableLogos(raw: unknown, initialized: boolean): MasterLogo[] {
  const normalized = normalizeCustomLogos(raw);
  if (initialized) {
    return normalized;
  }

  const byId = new Map<string, MasterLogo>();
  for (const builtin of BUILTIN_LOGOS) {
    byId.set(builtin.id, { ...builtin });
  }
  for (const entry of normalized) {
    byId.set(entry.id, entry);
  }
  return Array.from(byId.values());
}

export function getAllMasterLogos(logos: readonly MasterLogo[]): MasterLogo[] {
  return [...logos];
}

export function resolveMasterLogo(
  iconOrId: string | undefined | null,
  logos: readonly MasterLogo[] = [],
  deletedLogoIds: readonly string[] = [],
): MasterLogo | null {
  const key = (iconOrId ?? '').trim();
  if (!key || key === NO_LINK_ICON) return null;

  if (deletedLogoIds.length > 0 && deletedLogoIds.includes(key)) {
    return null;
  }

  const lowerKey = key.toLowerCase();
  const matched = logos.find(
    (item) => item.id === key || item.id.toLowerCase() === lowerKey,
  );
  if (matched) return matched;

  if (isBundledIconId(key)) {
    const path = resolveBundledIconPath(key);
    if (path) {
      return {
        id: key,
        name: deriveBundledIconName(key),
        source: 'custom',
        image: path,
      };
    }
  }

  if (isSafeImageSrc(key)) {
    const byImage = logos.find((item) => item.image === key);
    if (byImage) return byImage;
    return {
      id: key,
      name: 'Custom logo',
      source: 'custom',
      image: key,
    };
  }

  return null;
}

function stableHash(input: string): string {
  let hash = 5381;
  for (let i = 0; i < input.length; i++) {
    hash = ((hash << 5) + hash) ^ input.charCodeAt(i);
  }
  return Math.abs(hash >>> 0).toString(36);
}

function ensureCustomLogoForImage(
  image: string,
  customLogos: MasterLogo[],
): MasterLogo {
  const existing = customLogos.find((l) => l.image === image);
  if (existing) return existing;

  const deterministicId = `custom-migrated-${stableHash(image)}`;
  const uniqueId = customLogos.some((l) => l.id === deterministicId)
    ? `${deterministicId}-${customLogos.length + 1}`
    : deterministicId;

  const created: MasterLogo = {
    id: uniqueId,
    name: `Custom platform ${customLogos.length + 1}`,
    source: 'custom',
    image,
  };
  customLogos.push(created);
  return created;
}

/**
 * Extracts active/draft social card entries in deterministic card1..card4 order.
 */
export function getSocialCardEntries(socials: SocialsMap | undefined): Array<[string, SocialCard]> {
  if (!socials) return [];
  const entries: Array<[string, SocialCard]> = [];

  for (const key of SOCIAL_CARD_KEYS) {
    const val = socials[key];
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      entries.push([key, val]);
    }
  }

  return entries;
}

/**
 * Normalizes legacy inline base64 social icons into reusable custom MasterLogo references
 * deterministically without creating duplicate records across repeated loads.
 */
export function migrateSocialInlineImages(
  socials: SocialsMap,
  existingCustomLogos: readonly MasterLogo[],
): { socials: SocialsMap; customLogos: MasterLogo[] } {
  const customLogos = [...existingCustomLogos];
  const nextSocials: SocialsMap = { ...socials };

  for (const key of SOCIAL_CARD_KEYS) {
    const card = nextSocials[key];
    if (!card || typeof card !== 'object' || Array.isArray(card)) continue;

    const rawIcon = (card.logoId || card.icon || '').trim();
    if (!rawIcon) continue;

    if (isSafeImageSrc(rawIcon)) {
      const match = ensureCustomLogoForImage(rawIcon, customLogos);
      nextSocials[key] = {
        ...card,
        icon: match.id,
        logoId: match.id,
      };
    }
  }

  return { socials: nextSocials, customLogos };
}

/**
 * Normalizes legacy inline custom images on link cards into shared MasterLogo references
 * using the same deduplicated custom logo collection.
 */
export function migrateLinkInlineImages(
  links: readonly LinkItem[],
  existingCustomLogos: readonly MasterLogo[],
): { links: LinkItem[]; customLogos: MasterLogo[] } {
  const customLogos = [...existingCustomLogos];
  const nextLinks = links.map((link) => {
    const rawIcon = (link.icon || '').trim();
    if (!rawIcon || rawIcon === NO_LINK_ICON) return link;

    if (isSafeImageSrc(rawIcon)) {
      const match = ensureCustomLogoForImage(rawIcon, customLogos);
      return {
        ...link,
        icon: match.id,
      };
    }

    if (isBuiltinLogoId(rawIcon)) {
      const canonical = rawIcon.toLowerCase();
      return canonical !== link.icon ? { ...link, icon: canonical } : link;
    }

    return link;
  });

  return { links: nextLinks, customLogos };
}

/**
 * Promotes any direct bundled icon library references (`lib:...`) used by
 * existing social cards or links into managed MasterLogo records so they
 * appear in Settings -> Logo and LogoSelect dropdowns without duplicates.
 */
export function ensureManagedBundledLogos(
  socials: SocialsMap | undefined,
  links: readonly LinkItem[],
  existingLogos: readonly MasterLogo[],
  deletedLogoIds: readonly string[] = [],
): MasterLogo[] {
  const deletedSet = new Set(deletedLogoIds);
  const byId = new Set(existingLogos.map((logo) => logo.id));
  const next = [...existingLogos];

  const promote = (rawId: string | undefined | null) => {
    const id = (rawId ?? '').trim();
    if (!id || !isBundledIconId(id) || deletedSet.has(id) || byId.has(id)) return;
    const path = resolveBundledIconPath(id);
    if (!path) return;
    byId.add(id);
    next.push({
      id,
      name: deriveBundledIconName(id),
      source: 'custom',
      image: path,
    });
  };

  for (const [, card] of getSocialCardEntries(socials)) {
    promote(card.logoId || card.icon);
  }
  for (const link of links) {
    promote(link.icon);
  }

  return next;
}

/**
 * Dynamically calculates combined usage counts across Social links and Links Manager
 * (including active, inactive, and draft items without double-counting).
 */
export function getLogoUsageStats(
  logoId: string,
  socials: SocialsMap | undefined,
  links: readonly LinkItem[] = [],
  customLogos: readonly MasterLogo[] = [],
): LogoUsageStats {
  if (!logoId || logoId === NO_LINK_ICON) {
    return { socialCount: 0, linkCount: 0, total: 0 };
  }

  let socialCount = 0;
  for (const [, card] of getSocialCardEntries(socials)) {
    const resolved = resolveMasterLogo(card.logoId || card.icon, customLogos);
    if (resolved?.id === logoId) {
      socialCount += 1;
    }
  }

  let linkCount = 0;
  for (const link of links) {
    if (!link.icon || link.icon === NO_LINK_ICON) continue;
    const resolved = resolveMasterLogo(link.icon, customLogos);
    if (resolved?.id === logoId || link.icon === logoId) {
      linkCount += 1;
    }
  }

  return {
    socialCount,
    linkCount,
    total: socialCount + linkCount,
  };
}

export function formatLogoUsageParts(usage: LogoUsageStats): string[] {
  const parts: string[] = [];
  if (usage.socialCount > 0) {
    parts.push(`${usage.socialCount} ${usage.socialCount === 1 ? 'social link' : 'social links'}`);
  }
  if (usage.linkCount > 0) {
    parts.push(`${usage.linkCount} ${usage.linkCount === 1 ? 'link card' : 'link cards'}`);
  }
  return parts;
}

export function formatLogoUsageTooltip(usage: LogoUsageStats): string {
  const parts = formatLogoUsageParts(usage);
  return parts.length > 0 ? parts.join(' · ') : 'Not used by any social link or link card';
}

export function formatLogoDeleteConfirmMessage(logoName: string, usage: LogoUsageStats): string {
  const parts = formatLogoUsageParts(usage);
  if (parts.length === 0) {
    return `“${logoName}” will be removed from your Logo list. Save changes to persist.`;
  }
  return `“${logoName}” is currently used by ${parts.join(' and ')}. Deleting it will switch those items to a neutral fallback icon without removing their links. Save changes to persist.`;
}

/**
 * Checks whether a MasterLogo ID is currently referenced by any social link or link card.
 */
export function isLogoReferenced(
  logoId: string,
  socials: SocialsMap | undefined,
  links: readonly LinkItem[] = [],
  customLogos: readonly MasterLogo[] = [],
): boolean {
  return getLogoUsageStats(logoId, socials, links, customLogos).total > 0;
}
