import {
  migrateSocials,
  normalizeLinks,
  normalizeProfile,
  readLocalStorageJson,
  typedMockData,
  writeLocalStorageJson,
} from '../lib/dataNormalizer';
import { getSupabaseClient } from '../lib/supabase';
import { validateExternalUrl } from '../lib/validation';
import type { LinkItem, ProfileData, SocialCard } from '../types/cms';
import { useAppMode } from './useAppMode';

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
  profileId: string | null;
  source: 'local' | 'supabase' | 'unavailable';
  error?: string;
}

export interface SaveDataResult {
  ok: boolean;
  links?: LinkItem[];
  error?: string;
}

export function useProfileData() {
  const mode = useAppMode();
  const supabase = getSupabaseClient(
    mode.supabaseUrl,
    mode.supabasePublishableKey,
    mode.isSupabaseActive,
  );

  const loadLocal = (options: { activeOnly: boolean }): LoadDataResult => {
    const storedProfile = readLocalStorageJson<Record<string, unknown>>('cms-profile');
    const storedLinks = readLocalStorageJson<unknown>('cms-links');

    const profile = storedProfile.exists && storedProfile.data
      ? normalizeProfile(storedProfile.data)
      : normalizeProfile(null);

    // Preserve intentionally empty arrays in cms-links; only seed from mockData when absent
    const links = storedLinks.exists
      ? (storedLinks.error ? [] : normalizeLinks(storedLinks.data, options))
      : normalizeLinks(
          typedMockData.links.map((l) => ({ ...l, is_active: true })),
          options,
        );

    const warning = storedProfile.error || storedLinks.error;
    return {
      profile,
      links,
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
        profileId: null,
        source: 'unavailable',
        error: profileErr?.message || 'Configured public profile was not found.',
      };
    }

    const { data: linksRows, error: linksErr } = await supabase
      .from('links')
      .select('*')
      .eq('profile_id', profileRow.id)
      .eq('is_active', true)
      .order('sort_order', { ascending: true });

    if (linksErr) {
      return {
        profile: normalizeProfile(profileRow as Record<string, unknown>),
        links: [],
        profileId: String(profileRow.id),
        source: 'supabase',
        error: linksErr.message,
      };
    }

    return {
      profile: normalizeProfile(profileRow as Record<string, unknown>),
      links: normalizeLinks((linksRows || []) as DbLinkRow[], { activeOnly: true }),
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
        profileId: null,
        source: 'unavailable',
        error: profileErr?.message || 'Designated profile row not found. Provision the profile row via SQL migration first.',
      };
    }

    const { data: linksRows, error: linksErr } = await supabase
      .from('links')
      .select('*')
      .eq('profile_id', profileRow.id)
      .order('sort_order', { ascending: true });

    if (linksErr) {
      return {
        profile: normalizeProfile(profileRow as Record<string, unknown>),
        links: [],
        profileId: String(profileRow.id),
        source: 'supabase',
        error: linksErr.message,
      };
    }

    return {
      profile: normalizeProfile(profileRow as Record<string, unknown>),
      links: normalizeLinks((linksRows || []) as DbLinkRow[], { activeOnly: false }),
      profileId: String(profileRow.id),
      source: 'supabase',
    };
  };

  const validateBeforeSave = (profile: ProfileData, links: LinkItem[]): string | null => {
    if (profile.socials) {
      for (const [key, val] of Object.entries(profile.socials)) {
        if (key.startsWith('card') && typeof val === 'object' && val !== null) {
          const card = val as SocialCard;
          const res = validateExternalUrl(card.url);
          if (!res.valid) {
            return `Invalid social URL in ${key}: ${res.reason}`;
          }
        }
      }
    }

    for (let i = 0; i < links.length; i++) {
      const link = links[i];
      const res = validateExternalUrl(link.url);
      if (!res.valid) {
        return `Invalid URL on link #${i + 1} ("${link.title || 'Untitled'}"): ${res.reason}`;
      }
    }

    return null;
  };

  const saveCmsData = async (
    profile: ProfileData,
    links: LinkItem[],
    targetProfileId: string | null,
  ): Promise<SaveDataResult> => {
    const validationErr = validateBeforeSave(profile, links);
    if (validationErr) {
      return { ok: false, error: validationErr };
    }

    if (mode.isLocalMode) {
      const profileWrite = writeLocalStorageJson('cms-profile', profile);
      if (!profileWrite.ok) {
        return { ok: false, error: profileWrite.error };
      }

      const linksWrite = writeLocalStorageJson('cms-links', links);
      if (!linksWrite.ok) {
        return { ok: false, error: linksWrite.error };
      }

      return { ok: true, links };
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
      return { ok: true, links };
    }

    return {
      ok: true,
      links: normalizeLinks((refreshedLinks || []) as DbLinkRow[], { activeOnly: false }),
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
