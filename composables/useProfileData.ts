import {
  migrateSocials,
  normalizeLinks,
  normalizeProfile,
  readLocalStorageJson,
  stripEmptySocialSlots,
  typedMockData,
  writeLocalStorageJson,
} from '../lib/dataNormalizer';
import {
  getSocialCardEntries,
  migrateLinkInlineImages,
  migrateSocialInlineImages,
  normalizeCustomLogos,
  resolveMasterLogo,
} from '../lib/logoRegistry';
import { normalizePublicFont } from '../lib/publicFonts';
import { getSupabaseClient } from '../lib/supabase';
import { validateExternalUrl, validateLinkFields } from '../lib/validation';
import type { LinkItem, MasterLogo, ProfileData } from '../types/cms';
import { useAppMode } from './useAppMode';
import { useMasterLogos } from './useMasterLogos';

interface DbLinkRow {
  id: string;
  title: string;
  description?: string | null;
  url: string;
  icon_name?: string | null;
  is_active?: boolean | null;
  featured?: boolean | null;
  sort_order?: number | null;
}

export interface LoadDataResult {
  profile: ProfileData;
  links: LinkItem[];
  customLogos: MasterLogo[];
  profileId: string | null;
  source: 'local' | 'supabase' | 'unavailable';
  error?: string;
}

export interface SaveDataResult {
  ok: boolean;
  links?: LinkItem[];
  customLogos?: MasterLogo[];
  error?: string;
}

export function useProfileData() {
  const mode = useAppMode();
  const { loadLocalCustomLogos, saveLocalCustomLogos } = useMasterLogos();
  const supabase = getSupabaseClient(
    mode.supabaseUrl,
    mode.supabasePublishableKey,
    mode.isSupabaseActive,
  );

  const normalizeLoadedBundle = (
    rawProfile: Record<string, unknown> | null,
    rawLinks: LinkItem[],
    baseCustomLogos: MasterLogo[],
  ): { profile: ProfileData; links: LinkItem[]; customLogos: MasterLogo[] } => {
    const profile = normalizeProfile(rawProfile);
    const cleanedSocials = stripEmptySocialSlots(profile.socials);
    const migratedSocials = migrateSocialInlineImages(cleanedSocials, baseCustomLogos);
    const migratedLinks = migrateLinkInlineImages(rawLinks, migratedSocials.customLogos);
    // Keep custom_logos out of profile.socials state to avoid duplicating payloads in cms-profile
    const { custom_logos: _discarded, ...restSocials } = migratedSocials.socials;
    return {
      profile: {
        ...profile,
        socials: restSocials,
      },
      links: migratedLinks.links,
      customLogos: migratedLinks.customLogos,
    };
  };

  const loadLocal = (options: { activeOnly: boolean }): LoadDataResult => {
    const storedProfile = readLocalStorageJson<Record<string, unknown>>('cms-profile');
    const storedLinks = readLocalStorageJson<unknown>('cms-links');
    const localLogos = loadLocalCustomLogos();

    // Preserve intentionally empty arrays in cms-links; only seed from mockData when absent
    const baseLinks = storedLinks.exists
      ? (storedLinks.error ? [] : normalizeLinks(storedLinks.data, options))
      : normalizeLinks(
          typedMockData.links.map((l) => ({ ...l, is_active: true })),
          options,
        );

    const bundle = normalizeLoadedBundle(
      storedProfile.exists && storedProfile.data ? storedProfile.data : null,
      baseLinks,
      localLogos.logos,
    );

    const warning = storedProfile.error || storedLinks.error || localLogos.error;
    return {
      profile: bundle.profile,
      links: bundle.links,
      customLogos: bundle.customLogos,
      profileId: mode.publicProfileId,
      source: 'local',
      error: warning,
    };
  };

  const loadPublicData = async (): Promise<LoadDataResult> => {
    if (mode.isLocalMode) {
      return loadLocal({ activeOnly: true });
    }

    if (!mode.isSupabaseActive || !supabase) {
      return {
        profile: normalizeProfile(null),
        links: [],
        customLogos: [],
        profileId: null,
        source: 'unavailable',
        error: 'Supabase configuration is missing. Public profile cannot be loaded in production.',
      };
    }

    const { data: profileRow, error: profileErr } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', mode.publicProfileId)
      .single();

    if (profileErr || !profileRow) {
      return {
        profile: normalizeProfile(null),
        links: [],
        customLogos: [],
        profileId: null,
        source: 'unavailable',
        error: profileErr?.message || 'Configured public profile was not found.',
      };
    }

    const rawRow = profileRow as Record<string, unknown>;
    const rawSocials = (rawRow.socials && typeof rawRow.socials === 'object'
      ? rawRow.socials
      : null) as Record<string, unknown> | null;

    const { data: linksRows, error: linksErr } = await supabase
      .from('links')
      .select('*')
      .eq('profile_id', profileRow.id)
      .eq('is_active', true)
      .order('sort_order', { ascending: true });

    const baseLinks = linksErr
      ? []
      : normalizeLinks((linksRows || []) as DbLinkRow[], { activeOnly: true });
    const bundle = normalizeLoadedBundle(
      rawRow,
      baseLinks,
      normalizeCustomLogos(rawSocials?.custom_logos),
    );

    if (linksErr) {
      return {
        profile: bundle.profile,
        links: [],
        customLogos: bundle.customLogos,
        profileId: String(profileRow.id),
        source: 'supabase',
        error: linksErr.message,
      };
    }

    return {
      profile: bundle.profile,
      links: bundle.links,
      customLogos: bundle.customLogos,
      profileId: String(profileRow.id),
      source: 'supabase',
    };
  };

  const loadCmsData = async (): Promise<LoadDataResult> => {
    if (mode.isLocalMode) {
      return loadLocal({ activeOnly: false });
    }

    if (!mode.isSupabaseActive || !supabase) {
      return {
        profile: normalizeProfile(null),
        links: [],
        customLogos: [],
        profileId: null,
        source: 'unavailable',
        error: 'Supabase configuration is missing. CMS is unavailable in production.',
      };
    }

    const { data: profileRow, error: profileErr } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', mode.publicProfileId)
      .maybeSingle();

    if (profileErr || !profileRow) {
      return {
        profile: normalizeProfile(null),
        links: [],
        customLogos: [],
        profileId: null,
        source: 'unavailable',
        error: profileErr?.message || 'Designated profile row not found. Provision the profile row via SQL migration first.',
      };
    }

    const rawRow = profileRow as Record<string, unknown>;
    const rawSocials = (rawRow.socials && typeof rawRow.socials === 'object'
      ? rawRow.socials
      : null) as Record<string, unknown> | null;

    const { data: linksRows, error: linksErr } = await supabase
      .from('links')
      .select('*')
      .eq('profile_id', profileRow.id)
      .order('sort_order', { ascending: true });

    const baseLinks = linksErr
      ? []
      : normalizeLinks((linksRows || []) as DbLinkRow[], { activeOnly: false });
    const bundle = normalizeLoadedBundle(
      rawRow,
      baseLinks,
      normalizeCustomLogos(rawSocials?.custom_logos),
    );

    if (linksErr) {
      return {
        profile: bundle.profile,
        links: [],
        customLogos: bundle.customLogos,
        profileId: String(profileRow.id),
        source: 'supabase',
        error: linksErr.message,
      };
    }

    return {
      profile: bundle.profile,
      links: bundle.links,
      customLogos: bundle.customLogos,
      profileId: String(profileRow.id),
      source: 'supabase',
    };
  };

  const validateBeforeSave = (
    profile: ProfileData,
    links: LinkItem[],
    customLogos: readonly MasterLogo[] = [],
  ): string | null => {
    for (const [key, card] of getSocialCardEntries(profile.socials)) {
      const iconId = (card.logoId || card.icon || '').trim();
      const logo = resolveMasterLogo(iconId, customLogos);
      if (!logo) {
        return `Please select a platform logo for social link (${key}).`;
      }
      if (!card.url || !card.url.trim()) {
        return `Destination URL is required for ${logo.name}.`;
      }
      const res = validateExternalUrl(card.url);
      if (!res.valid) {
        return `Invalid URL for ${logo.name}: ${res.reason}`;
      }
    }

    for (let i = 0; i < links.length; i++) {
      const link = links[i];
      const check = validateLinkFields(link);
      if (check.titleError) {
        return `Link #${i + 1}: ${check.titleError}`;
      }
      if (check.urlError) {
        return `Link #${i + 1} ("${link.title || 'Untitled link'}"): ${check.urlError}`;
      }
    }

    return null;
  };

  const saveCmsData = async (
    profile: ProfileData,
    links: LinkItem[],
    targetProfileId: string | null,
    customLogos: readonly MasterLogo[] = [],
  ): Promise<SaveDataResult> => {
    const sanitizedLogos = normalizeCustomLogos(customLogos);
    const validationErr = validateBeforeSave(profile, links, sanitizedLogos);
    if (validationErr) {
      return { ok: false, error: validationErr };
    }

    if (mode.isLocalMode) {
      const logosWrite = saveLocalCustomLogos(sanitizedLogos);
      if (!logosWrite.ok) {
        return { ok: false, error: logosWrite.error };
      }

      const { custom_logos: _omitted, ...cleanSocials } = migrateSocials(profile.socials);
      const profileToSave: ProfileData = {
        ...profile,
        socials: cleanSocials,
      };

      const profileWrite = writeLocalStorageJson('cms-profile', profileToSave);
      if (!profileWrite.ok) {
        return { ok: false, error: profileWrite.error };
      }

      const linksWrite = writeLocalStorageJson('cms-links', links);
      if (!linksWrite.ok) {
        return { ok: false, error: linksWrite.error };
      }

      return { ok: true, links, customLogos: sanitizedLogos };
    }

    // Production / Supabase mode never falls back to local mock writes
    if (!mode.isSupabaseActive || !supabase) {
      return { ok: false, error: 'Supabase is not configured. Changes were not saved.' };
    }

    const activeId = targetProfileId || mode.publicProfileId;
    const updatedSocials = {
      ...migrateSocials(profile.socials),
      meta_title: profile.meta_title || null,
      meta_description: profile.meta_description || null,
      favicon_url: profile.faviconUrl || null,
      font_family: normalizePublicFont(profile.fontFamily),
      custom_logos: sanitizedLogos,
    };

    const { error: profileUpdateErr } = await supabase
      .from('profiles')
      .update({
        display_name: profile.name,
        title: profile.title,
        bio: profile.bio,
        avatar_url: profile.avatar,
        active_theme: profile.active_theme || 'clean-light',
        electric_accent_color: profile.electricAccentColor || null,
        socials: updatedSocials,
      })
      .eq('id', activeId);

    if (profileUpdateErr) {
      return { ok: false, error: profileUpdateErr.message };
    }

    const { data: dbLinks, error: fetchErr } = await supabase
      .from('links')
      .select('id')
      .eq('profile_id', activeId);

    if (fetchErr) {
      return { ok: false, error: fetchErr.message };
    }

    const dbLinkIds = (dbLinks || []).map((l) => String(l.id));
    const currentLinkIds = links.map((l) => l.id).filter((id) => !id.startsWith('new-'));
    const idsToDelete = dbLinkIds.filter((id) => !currentLinkIds.includes(id));

    if (idsToDelete.length > 0) {
      const { error: deleteErr } = await supabase.from('links').delete().in('id', idsToDelete);
      if (deleteErr) {
        return { ok: false, error: deleteErr.message };
      }
    }

    for (let i = 0; i < links.length; i++) {
      const link = links[i];
      const payload = {
        profile_id: activeId,
        title: link.title,
        description: link.description || null,
        url: link.url,
        icon_name: link.icon,
        featured: link.featured,
        is_active: link.is_active !== false,
        sort_order: i,
      };

      if (link.id.startsWith('new-')) {
        const { error: insertErr } = await supabase.from('links').insert(payload);
        if (insertErr) {
          return { ok: false, error: insertErr.message };
        }
      } else {
        const { error: updateErr } = await supabase.from('links').update(payload).eq('id', link.id);
        if (updateErr) {
          return { ok: false, error: updateErr.message };
        }
      }
    }

    const { data: refreshedLinks, error: refreshErr } = await supabase
      .from('links')
      .select('*')
      .eq('profile_id', activeId)
      .order('sort_order', { ascending: true });

    if (refreshErr) {
      return { ok: true, links, customLogos: sanitizedLogos };
    }

    return {
      ok: true,
      links: normalizeLinks((refreshedLinks || []) as DbLinkRow[], { activeOnly: false }),
      customLogos: sanitizedLogos,
    };
  };

  return {
    mode,
    supabase,
    loadPublicData,
    loadCmsData,
    saveCmsData,
  };
}
