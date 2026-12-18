import {
  extractSocialCards,
  normalizeLinks,
  normalizeProfile,
  readLocalStorageJson,
  stripEmptySocialSlots,
  typedMockData,
} from './dataNormalizer';
import {
  BUILTIN_LOGOS,
  migrateLinkInlineImages,
  migrateSocialInlineImages,
  NO_LINK_ICON,
  resolveEditableLogos,
  resolveMasterLogo,
} from './logoRegistry';
import type { LinkItem, MasterLogo, ProfileData } from '../types/cms';

export interface PublicSpacePayload {
  profile: ProfileData;
  links: LinkItem[];
  customLogos: MasterLogo[];
}

const MASTER_LOGOS_KEY = 'muffyn-master-logos';

/**
 * Keeps only custom logos actually referenced by public social links or active link cards,
 * preventing unreferenced logo assets from inflating public SSR payloads.
 */
export function filterReferencedCustomLogos(
  profile: ProfileData,
  links: readonly LinkItem[],
  customLogos: readonly MasterLogo[],
): MasterLogo[] {
  if (customLogos.length === 0) return [];

  const referencedIds = new Set<string>();

  for (const [, card] of extractSocialCards(profile.socials)) {
    const logo = resolveMasterLogo(card.logoId || card.icon, customLogos, profile.deletedLogoIds || []);
    if (logo?.source === 'custom') {
      referencedIds.add(logo.id);
    }
  }

  for (const link of links) {
    if (!link.icon || link.icon === NO_LINK_ICON) continue;
    const logo = resolveMasterLogo(link.icon, customLogos, profile.deletedLogoIds || []);
    if (logo?.source === 'custom') {
      referencedIds.add(logo.id);
    }
  }

  return customLogos.filter((logo) => referencedIds.has(logo.id));
}

/**
 * Builds a clean public payload from mockData.json (used during local dev SSR)
 * without initializing Supabase or reading browser-only APIs.
 */
export function getDefaultMockPublicPayload(): PublicSpacePayload {
  const baseProfile = normalizeProfile(null);
  const cleanedSocials = stripEmptySocialSlots(baseProfile.socials);
  const baseLinks = normalizeLinks(
    typedMockData.links.map((l) => ({ ...l, is_active: true })),
    { activeOnly: true },
  );
  const { custom_logos: _omitted, ...publicSocials } = cleanedSocials;

  return {
    profile: {
      ...baseProfile,
      socials: publicSocials,
    },
    links: baseLinks,
    customLogos: [...BUILTIN_LOGOS],
  };
}

/**
 * Loads public profile, active links, and referenced custom logos from local browser storage
 * (development mode only; zero Supabase SDK import).
 */
export function loadLocalPublicPayload(): PublicSpacePayload {
  const storedProfile = readLocalStorageJson<Record<string, unknown>>('cms-profile');
  const storedLinks = readLocalStorageJson<unknown>('cms-links');
  const storedLogos = readLocalStorageJson<unknown>(MASTER_LOGOS_KEY);

  const rawProfile = storedProfile.exists && storedProfile.data ? storedProfile.data : null;
  const profile = normalizeProfile(rawProfile);
  const cleanedSocials = stripEmptySocialSlots(profile.socials);

  const baseLinks = storedLinks.exists
    ? (storedLinks.error ? [] : normalizeLinks(storedLinks.data, { activeOnly: true }))
    : normalizeLinks(
        typedMockData.links.map((l) => ({ ...l, is_active: true })),
        { activeOnly: true },
      );

  const baseLogos = resolveEditableLogos(
    storedLogos.exists && !storedLogos.error ? storedLogos.data : [],
    Boolean(profile.logosInitialized),
  );

  const migratedSocials = migrateSocialInlineImages(cleanedSocials, baseLogos);
  const migratedLinks = migrateLinkInlineImages(baseLinks, migratedSocials.customLogos);
  const { custom_logos: _omitted, deleted_logo_ids: _omittedDel, ...publicSocials } = migratedSocials.socials;

  const cleanProfile: ProfileData = {
    ...profile,
    socials: publicSocials,
  };

  return {
    profile: cleanProfile,
    links: migratedLinks.links,
    customLogos: filterReferencedCustomLogos(
      cleanProfile,
      migratedLinks.links,
      migratedLinks.customLogos,
    ),
  };
}
