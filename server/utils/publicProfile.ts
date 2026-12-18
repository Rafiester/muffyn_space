import {
  normalizeLinks,
  normalizeProfile,
  stripEmptySocialSlots,
} from '../../lib/dataNormalizer';
import {
  filterReferencedCustomLogos,
  getDefaultMockPublicPayload,
  type PublicSpacePayload,
} from '../../lib/localPublicLoader';
import {
  migrateLinkInlineImages,
  migrateSocialInlineImages,
  resolveEditableLogos,
} from '../../lib/logoRegistry';
import type { ProfileData } from '../../types/cms';

const PUBLIC_PROFILE_COLUMNS =
  'id,display_name,title,bio,avatar_url,active_theme,electric_accent_color,socials';
const PUBLIC_LINK_COLUMNS =
  'id,title,description,url,icon_name,featured,is_active,sort_order';

const isConfigured = (val: string): boolean => {
  const trimmed = val.trim();
  return (
    trimmed.length > 0 &&
    trimmed !== 'YOUR_SUPABASE_URL' &&
    trimmed !== 'YOUR_SUPABASE_ANON_KEY' &&
    trimmed !== 'undefined' &&
    trimmed !== 'null'
  );
};

interface PublicFetchResult {
  ok: boolean;
  statusCode: number;
  payload?: PublicSpacePayload;
  error?: string;
}

function buildPublicPayload(
  rawRow: Record<string, unknown>,
  rawLinks: unknown[],
): PublicSpacePayload {
  const rawSocials = (
    rawRow.socials && typeof rawRow.socials === 'object' ? rawRow.socials : null
  ) as Record<string, unknown> | null;

  const profile = normalizeProfile(rawRow);
  const cleanedSocials = stripEmptySocialSlots(profile.socials);
  const baseLogos = resolveEditableLogos(
    rawSocials?.custom_logos,
    Boolean(profile.logosInitialized),
  );
  const baseLinks = normalizeLinks(rawLinks, { activeOnly: true });

  const migratedSocials = migrateSocialInlineImages(cleanedSocials, baseLogos);
  const migratedLinks = migrateLinkInlineImages(baseLinks, migratedSocials.customLogos);

  // Strip redundant metadata already promoted to top-level ProfileData fields and private keys
  const {
    custom_logos: _omittedLogos,
    meta_title: _mt,
    meta_description: _md,
    social_title: _st,
    social_description: _sd,
    social_image_url: _siu,
    social_image_alt: _sia,
    social_image_width: _siw,
    social_image_height: _sih,
    twitter_username: _tu,
    favicon_url: _fu,
    font_family: _ff,
    liquid_glass: _lg,
    clean_light_layout: _cll,
    field_notes: _fn,
    link_documents: _ld,
    logos_initialized: _li,
    deleted_logo_ids: _dli,
    ...publicSocials
  } = migratedSocials.socials;
  const trimmedGlass =
    profile.active_theme !== 'fluent' && !profile.liquidGlass.backgroundImage
      ? { ...profile.liquidGlass, samples: [] }
      : profile.liquidGlass;
  // Only expose document metadata for active links
  const activeLinkIds = new Set(migratedLinks.links.map((l) => l.id));
  const publicDocuments: ProfileData['linkDocuments'] = {};
  if (profile.linkDocuments) {
    for (const [docKey, doc] of Object.entries(profile.linkDocuments)) {
      if (activeLinkIds.has(doc.linkId || docKey)) {
        publicDocuments[docKey] = doc;
      }
    }
  }
  const cleanProfile: ProfileData = {
    ...profile,
    liquidGlass: trimmedGlass,
    linkDocuments: publicDocuments,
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

/**
 * Anonymous, cookie-free server-side public profile loader.
 * Uses a single PostgREST embedded relational query (profile + active ordered links)
 * with explicit column allowlisting and concurrent fallback if FK embedding is unavailable.
 */
export async function fetchPublicSpaceOnServer(config: {
  supabaseUrl: string;
  supabasePublishableKey: string;
  publicProfileId: string;
  devUseSupabase: string;
}): Promise<PublicFetchResult> {
  const devUseSupabase = config.devUseSupabase.toLowerCase() === 'true';
  if (import.meta.dev && !devUseSupabase) {
    return {
      ok: true,
      statusCode: 200,
      payload: getDefaultMockPublicPayload(),
    };
  }

  const supabaseUrl = config.supabaseUrl.trim().replace(/\/+$/, '');
  const supabaseKey = config.supabasePublishableKey.trim();
  const profileId = config.publicProfileId.trim() || 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';

  if (!isConfigured(supabaseUrl) || !isConfigured(supabaseKey)) {
    return {
      ok: false,
      statusCode: 503,
      error: 'Supabase configuration is missing. Public profile cannot be loaded in production.',
    };
  }

  // Strictly anonymous request headers — never forward user cookies or owner auth tokens
  const headers: Record<string, string> = {
    apikey: supabaseKey,
    Authorization: `Bearer ${supabaseKey}`,
    Accept: 'application/json',
  };

  const encodedId = encodeURIComponent(profileId);
  const embeddedSelect = encodeURIComponent(
    `${PUBLIC_PROFILE_COLUMNS},links(${PUBLIC_LINK_COLUMNS})`,
  );
  const embeddedUrl =
    `${supabaseUrl}/rest/v1/profiles?id=eq.${encodedId}&select=${embeddedSelect}` +
    `&links.is_active=eq.true&links.order=sort_order.asc&limit=1`;

  try {
    const res = await fetch(embeddedUrl, { headers, signal: AbortSignal.timeout(8000) });

    if (res.ok) {
      const rows = (await res.json()) as Record<string, unknown>[];
      const row = Array.isArray(rows) ? rows[0] : null;
      if (!row) {
        return {
          ok: false,
          statusCode: 404,
          error: 'Configured public profile was not found.',
        };
      }

      const rawLinks = Array.isArray(row.links) ? row.links : [];
      const { links: _embeddedLinks, ...profileRow } = row;

      return {
        ok: true,
        statusCode: 200,
        payload: buildPublicPayload(profileRow, rawLinks),
      };
    }

    // Fallback to 2 concurrent explicit-column queries only if PostgREST cannot resolve the FK relation
    if (res.status === 400) {
      const profileUrl =
        `${supabaseUrl}/rest/v1/profiles?id=eq.${encodedId}` +
        `&select=${encodeURIComponent(PUBLIC_PROFILE_COLUMNS)}&limit=1`;
      const linksUrl =
        `${supabaseUrl}/rest/v1/links?profile_id=eq.${encodedId}` +
        `&is_active=eq.true&select=${encodeURIComponent(PUBLIC_LINK_COLUMNS)}&order=sort_order.asc`;

      const [profileRes, linksRes] = await Promise.all([
        fetch(profileUrl, { headers, signal: AbortSignal.timeout(8000) }),
        fetch(linksUrl, { headers, signal: AbortSignal.timeout(8000) }),
      ]);

      if (!profileRes.ok) {
        return {
          ok: false,
          statusCode: 503,
          error: `Public profile query failed (${profileRes.status}).`,
        };
      }

      const profileRows = (await profileRes.json()) as Record<string, unknown>[];
      const profileRow = Array.isArray(profileRows) ? profileRows[0] : null;
      if (!profileRow) {
        return {
          ok: false,
          statusCode: 404,
          error: 'Configured public profile was not found.',
        };
      }

      const linksRows = linksRes.ok ? ((await linksRes.json()) as unknown[]) : [];
      return {
        ok: true,
        statusCode: 200,
        payload: buildPublicPayload(profileRow, Array.isArray(linksRows) ? linksRows : []),
      };
    }

    return {
      ok: false,
      statusCode: 503,
      error: `Public profile query failed (${res.status}).`,
    };
  } catch {
    return {
      ok: false,
      statusCode: 503,
      error: 'Unable to reach Supabase while loading public profile.',
    };
  }
}
