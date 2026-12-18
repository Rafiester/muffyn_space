import {
  DEFAULT_ACCENT_COLOR,
  normalizeAccentColor,
  parseHexColor,
  writeCachedAccentColor,
} from '../lib/accentColor';
import {
  migrateSocials,
  normalizeCleanLightLayout,
  normalizeLinks,
  normalizeProfile,
  readLocalStorageJson,
  stripEmptySocialSlots,
  typedMockData,
  writeLocalStorageJson,
} from '../lib/dataNormalizer';
import {
  ensureManagedBundledLogos,
  getSocialCardEntries,
  migrateLinkInlineImages,
  migrateSocialInlineImages,
  normalizeCustomLogos,
  resolveEditableLogos,
  resolveMasterLogo,
} from '../lib/logoRegistry';
import { normalizePublicFont } from '../lib/publicFonts';
import { formatTwitterSiteTag, validateTwitterUsername } from '../lib/seo';
import { getSupabaseClient } from '../lib/supabase';
import { normalizeGlass } from '../lib/liquidGlass';
import { normalizeDeletedLogoIds } from '../lib/iconLibrary';
import { normalizeFieldNotes } from '../lib/fieldNotes';
import { wallpaperStore } from '../lib/wallpaperStore';
import {
  buildPublicPdfPath,
  documentStore,
  isInternalPdfPath,
  normalizeLinkDocuments,
  type LinkDocumentMeta,
  type LinkDocumentsMap,
} from '../lib/pdfDocument';
import {
  extractOwnedStoragePath,
  removeMediaObjectsIfOwned,
  uploadDataUriToStorageIfConfigured,
  uploadPdfDocument,
  uploadWallpaper,
  type ManagedMediaFolder,
} from '../lib/supabaseMedia';

const ALL_MANAGED_FOLDERS: readonly ManagedMediaFolder[] = [
  'avatars',
  'favicons',
  'logos',
  'og',
  'wallpapers',
  'documents',
];

function collectManagedStoragePaths(
  bucket: string,
  profile: ProfileData,
  logos: readonly MasterLogo[],
): Set<string> {
  const paths = new Set<string>();
  if (!bucket) return paths;

  const add = (value: string | null | undefined) => {
    const owned = extractOwnedStoragePath(bucket, value, ALL_MANAGED_FOLDERS);
    if (owned) paths.add(owned);
  };

  add(profile.avatar);
  add(profile.faviconUrl);
  add(profile.socialImageUrl);
  add(profile.liquidGlass?.backgroundImage);
  for (const logo of logos) {
    add(logo.image);
  }
  for (const doc of Object.values(profile.linkDocuments || {})) {
    add(doc.storageUrl);
  }

  return paths;
}

function isUncertainDbOutcome(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return true;
  if (error.code && /^[0-9A-Z]{5}|^PGRST/.test(error.code)) {
    // Definite Postgres / PostgREST rejection — row was NOT committed
    return false;
  }
  const msg = (error.message || '').toLowerCase();
  return (
    msg.includes('fetch') ||
    msg.includes('network') ||
    msg.includes('timeout') ||
    msg.includes('timed out') ||
    msg.includes('abort') ||
    msg.includes('502') ||
    msg.includes('503') ||
    msg.includes('504') ||
    !error.code
  );
}

function hasBlobUrlInProfileOrLogos(
  profile: ProfileData,
  logos: readonly MasterLogo[],
): boolean {
  const isBlob = (v: string | null | undefined) =>
    typeof v === 'string' && v.trim().toLowerCase().startsWith('blob:');
  if (
    isBlob(profile.avatar) ||
    isBlob(profile.faviconUrl) ||
    isBlob(profile.socialImageUrl) ||
    isBlob(profile.liquidGlass?.backgroundImage)
  ) {
    return true;
  }
  return logos.some((logo) => isBlob(logo.image));
}
import { validateExternalUrl, validateLinkFields } from '../lib/validation';
import type { LinkItem, MasterLogo, ProfileData } from '../types/cms';
import { useAppMode } from './useAppMode';
import { useMasterLogos } from './useMasterLogos';

const CMS_PROFILE_COLUMNS =
  'id,display_name,title,bio,avatar_url,active_theme,electric_accent_color,socials';
const CMS_LINK_COLUMNS =
  'id,title,description,url,icon_name,featured,is_active,sort_order';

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

export interface CmsPersistedSnapshot {
  profile: ProfileData;
  links: LinkItem[];
  customLogos: MasterLogo[];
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
  profile?: ProfileData;
  links?: LinkItem[];
  customLogos?: MasterLogo[];
  skipped?: boolean;
  revalidated?: boolean;
  error?: string;
}

let inFlightCmsLoad: Promise<LoadDataResult> | null = null;

export interface DraftPdfEntry {
  file: File;
  meta: LinkDocumentMeta;
}

export type DraftPdfsMap = Record<string, DraftPdfEntry>;

function pruneLinkDocuments(
  docs: LinkDocumentsMap,
  activeOrDraftLinks: readonly LinkItem[],
): LinkDocumentsMap {
  const linkById = new Map(activeOrDraftLinks.map((l) => [l.id, l]));
  const out: LinkDocumentsMap = {};
  for (const [key, doc] of Object.entries(docs)) {
    const link = linkById.get(doc.linkId || key);
    if (!link) continue;
    if (!isInternalPdfPath(link.url) && link.url !== buildPublicPdfPath(doc.filename)) continue;
    out[link.id] = { ...doc, linkId: link.id };
  }
  return out;
}

function buildDbSocialsPayload(
  profile: ProfileData,
  sanitizedLogos: MasterLogo[],
) {
  return {
    ...migrateSocials(profile.socials),
    meta_title: profile.meta_title || null,
    meta_description: profile.meta_description || null,
    social_title: profile.socialTitle || null,
    social_description: profile.socialDescription || null,
    social_image_url: profile.socialImageUrl || null,
    social_image_alt: profile.socialImageAlt || null,
    social_image_width: profile.socialImageWidth || null,
    social_image_height: profile.socialImageHeight || null,
    twitter_username: formatTwitterSiteTag(profile.twitterUsername) || null,
    favicon_url: profile.faviconUrl || null,
    font_family: normalizePublicFont(profile.fontFamily),
    clean_light_layout: normalizeCleanLightLayout(profile.cleanLightLayout),
    liquid_glass: profile.liquidGlass,
    field_notes: normalizeFieldNotes(profile.fieldNotes),
    link_documents: normalizeLinkDocuments(profile.linkDocuments),
    logos_initialized: Boolean(profile.logosInitialized),
    deleted_logo_ids: normalizeDeletedLogoIds(profile.deletedLogoIds),
    custom_logos: sanitizedLogos,
  };
}

export function useProfileData() {
  const mode = useAppMode();
  const { loadLocalCustomLogos, saveLocalCustomLogos } = useMasterLogos();
  const supabase = getSupabaseClient(
    mode.supabaseUrl,
    mode.supabasePublishableKey,
    mode.isSupabaseActive,
  );

  const cmsCache = useState<LoadDataResult | null>('muffyn-cms-data-cache', () => null);

  const clearCmsCache = () => {
    cmsCache.value = null;
    inFlightCmsLoad = null;
  };

  const normalizeLoadedBundle = (
    rawProfile: Record<string, unknown> | null,
    rawLinks: LinkItem[],
    baseCustomLogos: MasterLogo[],
  ): { profile: ProfileData; links: LinkItem[]; customLogos: MasterLogo[] } => {
    const profile = normalizeProfile(rawProfile);
    const cleanedSocials = stripEmptySocialSlots(profile.socials);
    const migratedSocials = migrateSocialInlineImages(cleanedSocials, baseCustomLogos);
    const migratedLinks = migrateLinkInlineImages(rawLinks, migratedSocials.customLogos);
    const managedLogos = ensureManagedBundledLogos(
      migratedSocials.socials,
      migratedLinks.links,
      migratedLinks.customLogos,
      profile.deletedLogoIds || [],
    );
    // Keep custom_logos out of profile.socials state to avoid duplicating payloads in cms-profile
    const { custom_logos: _discarded, ...restSocials } = migratedSocials.socials;
    return {
      profile: {
        ...profile,
        socials: restSocials,
      },
      links: migratedLinks.links,
      customLogos: managedLogos,
    };
  };

  const loadLocal = (options: { activeOnly: boolean }): LoadDataResult => {
    const storedProfile = readLocalStorageJson<Record<string, unknown>>('cms-profile');
    const storedLinks = readLocalStorageJson<unknown>('cms-links');
    const localLogos = loadLocalCustomLogos(Boolean(storedProfile.data?.logosInitialized));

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

  const loadCmsData = async (options: { force?: boolean } = {}): Promise<LoadDataResult> => {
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

    if (!options.force && cmsCache.value && cmsCache.value.source === 'supabase' && !cmsCache.value.error) {
      return cmsCache.value;
    }

    if (!options.force && inFlightCmsLoad) {
      return inFlightCmsLoad;
    }

    const run = (async (): Promise<LoadDataResult> => {
      // Execute profile and links queries concurrently with explicit column allowlists (no select('*'))
      const [profileRes, linksRes] = await Promise.all([
        supabase
          .from('profiles')
          .select(CMS_PROFILE_COLUMNS)
          .eq('id', mode.publicProfileId)
          .maybeSingle(),
        supabase
          .from('links')
          .select(CMS_LINK_COLUMNS)
          .eq('profile_id', mode.publicProfileId)
          .order('sort_order', { ascending: true }),
      ]);

      if (profileRes.error || !profileRes.data) {
        return {
          profile: normalizeProfile(null),
          links: [],
          customLogos: [],
          profileId: null,
          source: 'unavailable',
          error:
            profileRes.error?.message ||
            'Designated profile row not found. Provision the profile row via SQL migration first.',
        };
      }

      const rawRow = profileRes.data as unknown as Record<string, unknown>;
      const rawSocials = (
        rawRow.socials && typeof rawRow.socials === 'object' ? rawRow.socials : null
      ) as Record<string, unknown> | null;

      const baseLinks = linksRes.error
        ? []
        : normalizeLinks((linksRes.data || []) as DbLinkRow[], { activeOnly: false });

      const bundle = normalizeLoadedBundle(
        rawRow,
        baseLinks,
        resolveEditableLogos(rawSocials?.custom_logos, Boolean(rawSocials?.logos_initialized)),
      );

      const loaded: LoadDataResult = {
        profile: bundle.profile,
        links: linksRes.error ? [] : bundle.links,
        customLogos: bundle.customLogos,
        profileId: String(profileRes.data.id),
        source: 'supabase',
        error: linksRes.error?.message,
      };

      if (!loaded.error) {
        cmsCache.value = loaded;
        writeCachedAccentColor(loaded.profile.accentColor);
      }

      return loaded;
    })();

    inFlightCmsLoad = run;
    try {
      return await run;
    } finally {
      if (inFlightCmsLoad === run) {
        inFlightCmsLoad = null;
      }
    }
  };

  const validateBeforeSave = (
    profile: ProfileData,
    links: LinkItem[],
    customLogos: readonly MasterLogo[] = [],
    draftPdfs: DraftPdfsMap = {},
  ): string | null => {
    for (const [key, card] of getSocialCardEntries(profile.socials)) {
      const iconId = (card.logoId || card.icon || '').trim();
      if (!iconId) {
        return `Please select a platform logo for social link (${key}).`;
      }
      const logo = resolveMasterLogo(iconId, customLogos);
      const displayName = logo?.name || 'Social link';
      if (!card.url || !card.url.trim()) {
        return `Destination URL is required for ${displayName}.`;
      }
      const res = validateExternalUrl(card.url);
      if (!res.valid) {
        return `Invalid URL for ${displayName}: ${res.reason}`;
      }
    }

    const rawAccent = (profile.accentColor ?? profile.electricAccentColor ?? '').trim();
    if (rawAccent && !parseHexColor(rawAccent)) {
      return 'Accent color must be a valid 3- or 6-digit HEX value (for example #63B7B7).';
    }

    const twitterCheck = validateTwitterUsername(profile.twitterUsername);
    if (!twitterCheck.valid) {
      return twitterCheck.reason || 'Invalid Twitter / X username.';
    }

    for (let i = 0; i < links.length; i++) {
      const link = links[i];
      const hasSavedPdf = Boolean(profile.linkDocuments?.[link.id]);
      const hasDraftPdf = Boolean(draftPdfs[link.id]);
      const isPdf = isInternalPdfPath(link.url) || hasDraftPdf;
      const check = validateLinkFields(link, {
        isPdf,
        hasAttachedPdf: hasSavedPdf || hasDraftPdf,
      });
      if (check.titleError) {
        return `Link #${i + 1}: ${check.titleError}`;
      }
      if (check.urlError) {
        return `Link #${i + 1} ("${link.title || 'Untitled link'}"): ${check.urlError}`;
      }
    }

    return null;
  };

  const triggerPublicRevalidation = async (extraPaths: string[] = []): Promise<boolean> => {
    if (!supabase || typeof window === 'undefined') return false;
    try {
      const { data } = await supabase.auth.getSession();
      const accessToken = data.session?.access_token;
      if (!accessToken) return false;

      const res = await $fetch<{ revalidated?: boolean }>('/api/revalidate', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        body: extraPaths.length > 0 ? { paths: extraPaths } : undefined,
      });
      return Boolean(res?.revalidated);
    } catch {
      return false;
    }
  };

  const saveCmsData = async (
    profile: ProfileData,
    links: LinkItem[],
    targetProfileId: string | null,
    customLogos: readonly MasterLogo[] = [],
    previousSnapshot?: CmsPersistedSnapshot | null,
    wallpaper?: Blob,
    draftPdfs: DraftPdfsMap = {},
  ): Promise<SaveDataResult> => {
    let sanitizedLogos = normalizeCustomLogos(customLogos);
    const validationErr = validateBeforeSave(profile, links, sanitizedLogos, draftPdfs);
    if (validationErr) {
      return { ok: false, error: validationErr };
    }

    const normalizedAccent = normalizeAccentColor(
      profile.accentColor ?? profile.electricAccentColor,
      DEFAULT_ACCENT_COLOR,
    );
    const { electricAccentColor: _legacyAccent, ...profileWithoutLegacy } = profile;
    const prunedDocs = pruneLinkDocuments(
      normalizeLinkDocuments(profile.linkDocuments),
      links,
    );
    const canonicalProfile: ProfileData = {
      ...profileWithoutLegacy,
      cleanLightLayout: normalizeCleanLightLayout(profile.cleanLightLayout),
      liquidGlass: normalizeGlass(profile.liquidGlass),
      fieldNotes: normalizeFieldNotes(profile.fieldNotes),
      linkDocuments: prunedDocs,
      deletedLogoIds: normalizeDeletedLogoIds(profile.deletedLogoIds),
      accentColor: normalizedAccent,
    };

    const hasDraftPdfs = Object.keys(draftPdfs).length > 0;

    // No-op fast path: skip all writes when nothing changed since last persisted state
    if (previousSnapshot && !hasDraftPdfs && !wallpaper) {
      const prevSerialized = JSON.stringify(previousSnapshot);
      const currSerialized = JSON.stringify({
        profile: canonicalProfile,
        links,
        customLogos: sanitizedLogos,
      });
      if (prevSerialized === currSerialized) {
        return {
          ok: true,
          profile: canonicalProfile,
          links,
          customLogos: sanitizedLogos,
          skipped: true,
        };
      }
    }

    if (mode.isLocalMode) {
      const logosWrite = saveLocalCustomLogos(sanitizedLogos);
      if (!logosWrite.ok) {
        return { ok: false, error: logosWrite.error };
      }

      const nextDocs: LinkDocumentsMap = { ...prunedDocs };
      const savedLocalPdfKeys: string[] = [];
      const nextLinksLocal = [...links];

      for (let i = 0; i < nextLinksLocal.length; i++) {
        const link = nextLinksLocal[i];
        const draft = draftPdfs[link.id];
        if (!draft) continue;
        const pdfKey = `pdf:${crypto.randomUUID()}`;
        try {
          await documentStore(pdfKey, draft.file);
          savedLocalPdfKeys.push(pdfKey);
          nextDocs[link.id] = {
            ...draft.meta,
            linkId: link.id,
            storageUrl: pdfKey,
          };
          nextLinksLocal[i] = {
            ...link,
            url: buildPublicPdfPath(draft.meta.filename),
          };
        } catch {
          for (const createdKey of savedLocalPdfKeys) {
            await documentStore(createdKey, 'delete').catch(() => {});
          }
          return { ok: false, error: 'Cannot store PDF locally. Check browser storage space and permissions.' };
        }
      }

      const { custom_logos: _omitted, ...cleanSocials } = migrateSocials(canonicalProfile.socials);
      const profileToSave: ProfileData = {
        ...canonicalProfile,
        linkDocuments: pruneLinkDocuments(nextDocs, nextLinksLocal),
        socials: cleanSocials,
      };

      const linksWrite = writeLocalStorageJson('cms-links', nextLinksLocal);
      if (!linksWrite.ok) {
        for (const createdKey of savedLocalPdfKeys) {
          await documentStore(createdKey, 'delete').catch(() => {});
        }
        return { ok: false, error: linksWrite.error };
      }

      const key = profileToSave.liquidGlass.backgroundImage;
      const previous = previousSnapshot?.profile.liquidGlass.backgroundImage;
      if (wallpaper && key) {
        try {
          await wallpaperStore(key, wallpaper);
        } catch {
          for (const createdKey of savedLocalPdfKeys) {
            await documentStore(createdKey, 'delete').catch(() => {});
          }
          return { ok: false, error: 'Cannot save wallpaper. Check browser storage space and permissions.' };
        }
      }
      const profileWrite = writeLocalStorageJson('cms-profile', profileToSave);
      if (!profileWrite.ok) {
        if (wallpaper && key) await wallpaperStore(key, 'delete').catch(() => {});
        for (const createdKey of savedLocalPdfKeys) {
          await documentStore(createdKey, 'delete').catch(() => {});
        }
        return { ok: false, error: profileWrite.error };
      }
      if (previous?.startsWith('wallpaper:') && previous !== key) {
        await wallpaperStore(previous, 'delete').catch(() => {});
      }

      // Clean up superseded local PDF blobs after successful save
      const prevDocs = previousSnapshot?.profile.linkDocuments || {};
      const activePdfKeys = new Set(Object.values(profileToSave.linkDocuments || {}).map((d) => d.storageUrl));
      for (const prevDoc of Object.values(prevDocs)) {
        if (prevDoc.storageUrl.startsWith('pdf:') && !activePdfKeys.has(prevDoc.storageUrl)) {
          await documentStore(prevDoc.storageUrl, 'delete').catch(() => {});
        }
      }

      writeCachedAccentColor(normalizedAccent);
      if (
        typeof window !== 'undefined' &&
        previousSnapshot &&
        (previousSnapshot.profile.active_theme || 'clean-light') !==
          (profileToSave.active_theme || 'clean-light')
      ) {
        try {
          localStorage.removeItem('user-theme');
          localStorage.removeItem('user-theme-base');
        } catch {
          // Non-blocking visitor override cleanup
        }
      }
      clearNuxtData('public-profile');
      return { ok: true, profile: profileToSave, links: nextLinksLocal, customLogos: sanitizedLogos };
    }

    // Production / Supabase mode never falls back to local mock writes
    if (!mode.isSupabaseActive || !supabase) {
      return { ok: false, error: 'Supabase is not configured. Changes were not saved.' };
    }

    const activeId = targetProfileId || mode.publicProfileId;
    let nextProfile: ProfileData = { ...canonicalProfile };

    // STOR-02: Never persist temporary blob: URLs into production database records
    if (hasBlobUrlInProfileOrLogos(nextProfile, sanitizedLogos)) {
      return {
        ok: false,
        error: 'Temporary preview image URLs cannot be saved. Please re-select the image file.',
      };
    }

    // Track all newly uploaded Storage paths so any downstream error rolls them back cleanly (STOR-03)
    const uploadedPdfUrls: Record<string, { url: string; path: string; meta: LinkDocumentMeta }> = {};
    const uploadedPdfPaths: string[] = [];
    const uploadedMediaPaths: string[] = [];
    let uploadedWallpaperPath: string | null = null;
    const rollbackUploadedMedia = async () => {
      if (!mode.supabaseStorageBucket) return;
      const allPending: string[] = [
        ...uploadedPdfPaths,
        ...uploadedMediaPaths,
        ...(uploadedWallpaperPath ? [uploadedWallpaperPath] : []),
      ];
      if (allPending.length > 0) {
        await removeMediaObjectsIfOwned(
          supabase,
          mode.supabaseStorageBucket,
          allPending,
          ALL_MANAGED_FOLDERS,
        );
      }
    };

    const nextLinksInput = [...links];

    for (let i = 0; i < nextLinksInput.length; i++) {
      const link = nextLinksInput[i];
      const draft = draftPdfs[link.id];
      if (!draft) continue;
      try {
        const uploaded = await uploadPdfDocument(
          supabase,
          mode.supabaseStorageBucket,
          draft.file,
          draft.meta.filename,
        );
        uploadedPdfPaths.push(uploaded.path);
        uploadedPdfUrls[link.id] = {
          url: uploaded.url,
          path: uploaded.path,
          meta: {
            ...draft.meta,
            storageUrl: uploaded.url,
          },
        };
        nextLinksInput[i] = {
          ...link,
          url: buildPublicPdfPath(draft.meta.filename),
        };
      } catch (error) {
        await rollbackUploadedMedia();
        return { ok: false, error: error instanceof Error ? error.message : 'PDF upload failed.' };
      }
    }

    if (wallpaper) {
      try {
        const uploaded = await uploadWallpaper(supabase, mode.supabaseStorageBucket, wallpaper);
        uploadedWallpaperPath = uploaded.path;
        const settings = normalizeGlass({ ...nextProfile.liquidGlass, backgroundImage: uploaded.url });
        if (!settings.backgroundImage) {
          throw new Error('Storage returned an unsupported wallpaper URL.');
        }
        nextProfile.liquidGlass = settings;
      } catch (error) {
        await rollbackUploadedMedia();
        return { ok: false, error: error instanceof Error ? error.message : 'Wallpaper upload failed.' };
      }
    } else if (nextProfile.liquidGlass.backgroundImage?.startsWith('wallpaper:')) {
      // Never persist local-only IndexedDB wallpaper keys into Supabase
      nextProfile.liquidGlass = normalizeGlass({ ...nextProfile.liquidGlass, backgroundImage: null });
    }

    // Supabase Storage media offload — fails loudly instead of persisting Base64 into Postgres (STOR-02)
    if (mode.supabaseStorageBucket) {
      const [avatarUpload, faviconUpload, socialImageUpload, uploadedLogos] = await Promise.all([
        uploadDataUriToStorageIfConfigured(
          supabase,
          mode.supabaseStorageBucket,
          'avatars',
          'avatar',
          nextProfile.avatar,
        ),
        uploadDataUriToStorageIfConfigured(
          supabase,
          mode.supabaseStorageBucket,
          'favicons',
          'favicon',
          nextProfile.faviconUrl,
        ),
        uploadDataUriToStorageIfConfigured(
          supabase,
          mode.supabaseStorageBucket,
          'og',
          'og-share',
          nextProfile.socialImageUrl,
        ),
        Promise.all(
          sanitizedLogos.map(async (logo) => {
            if (!logo.image || !logo.image.startsWith('data:image/')) {
              return { logo, upload: null as null | Awaited<ReturnType<typeof uploadDataUriToStorageIfConfigured>> };
            }
            const res = await uploadDataUriToStorageIfConfigured(
              supabase,
              mode.supabaseStorageBucket,
              'logos',
              logo.id,
              logo.image,
            );
            return { logo, upload: res };
          }),
        ),
      ]);

      for (const item of [avatarUpload, faviconUpload, socialImageUpload]) {
        if (item.path) uploadedMediaPaths.push(item.path);
      }
      for (const entry of uploadedLogos) {
        if (entry.upload?.path) uploadedMediaPaths.push(entry.upload.path);
      }

      const firstUploadError =
        avatarUpload.error ||
        faviconUpload.error ||
        socialImageUpload.error ||
        uploadedLogos.find((entry) => entry.upload?.error)?.upload?.error;

      if (firstUploadError) {
        await rollbackUploadedMedia();
        return {
          ok: false,
          error: `${firstUploadError} Previous published media and unsaved drafts were preserved.`,
        };
      }

      nextProfile = {
        ...nextProfile,
        avatar: avatarUpload.url,
        faviconUrl: faviconUpload.url,
        socialImageUrl: socialImageUpload.url,
      };
      sanitizedLogos = uploadedLogos.map((entry) =>
        entry.upload?.uploaded ? { ...entry.logo, image: entry.upload.url } : entry.logo,
      );
    }

    // 1. Diffed & batched links persistence first (maps new-* IDs to real UUIDs before saving linkDocuments)
    const prevLinks = previousSnapshot?.links ?? null;
    let idsToDelete: string[] = [];

    if (prevLinks) {
      const currentExistingIds = new Set(
        nextLinksInput.map((l) => l.id).filter((id) => !id.startsWith('new-')),
      );
      idsToDelete = prevLinks
        .map((l) => l.id)
        .filter((id) => !id.startsWith('new-') && !currentExistingIds.has(id));
    } else {
      const { data: dbLinks, error: fetchErr } = await supabase
        .from('links')
        .select('id')
        .eq('profile_id', activeId);

      if (fetchErr) {
        await rollbackUploadedMedia();
        return { ok: false, error: fetchErr.message };
      }

      const currentExistingIds = new Set(
        nextLinksInput.map((l) => l.id).filter((id) => !id.startsWith('new-')),
      );
      idsToDelete = (dbLinks || [])
        .map((l) => String(l.id))
        .filter((id) => !currentExistingIds.has(id));
    }

    if (idsToDelete.length > 0) {
      const { error: deleteErr } = await supabase
        .from('links')
        .delete()
        .in('id', idsToDelete)
        .eq('profile_id', activeId);
      if (deleteErr) {
        await rollbackUploadedMedia();
        return { ok: false, error: deleteErr.message };
      }
    }

    const prevLinkMap = new Map<string, { link: LinkItem; order: number }>();
    if (prevLinks) {
      prevLinks.forEach((item, index) => {
        prevLinkMap.set(item.id, { link: item, order: index });
      });
    }

    const toInsert: Array<{
      tempIndex: number;
      tempId: string;
      payload: {
        profile_id: string;
        title: string;
        description: string | null;
        url: string;
        icon_name: string;
        featured: boolean;
        is_active: boolean;
        sort_order: number;
      };
    }> = [];

    const toUpdate: Array<{
      id: string;
      payload: {
        title: string;
        description: string | null;
        url: string;
        icon_name: string;
        featured: boolean;
        is_active: boolean;
        sort_order: number;
      };
    }> = [];

    for (let i = 0; i < nextLinksInput.length; i++) {
      const link = nextLinksInput[i];
      if (link.id.startsWith('new-')) {
        toInsert.push({
          tempIndex: i,
          tempId: link.id,
          payload: {
            profile_id: activeId,
            title: link.title,
            description: link.description || null,
            url: link.url,
            icon_name: link.icon,
            featured: link.featured,
            is_active: link.is_active !== false,
            sort_order: i,
          },
        });
      } else {
        const prevEntry = prevLinkMap.get(link.id);
        const hasChanged =
          !prevEntry ||
          prevEntry.order !== i ||
          prevEntry.link.title !== link.title ||
          (prevEntry.link.description || '') !== (link.description || '') ||
          prevEntry.link.url !== link.url ||
          prevEntry.link.icon !== link.icon ||
          Boolean(prevEntry.link.featured) !== Boolean(link.featured) ||
          (prevEntry.link.is_active !== false) !== (link.is_active !== false);

        if (hasChanged) {
          toUpdate.push({
            id: link.id,
            payload: {
              title: link.title,
              description: link.description || null,
              url: link.url,
              icon_name: link.icon,
              featured: link.featured,
              is_active: link.is_active !== false,
              sort_order: i,
            },
          });
        }
      }
    }

    const finalLinks = [...nextLinksInput];
    const idRemap = new Map<string, string>();

    if (toInsert.length > 0) {
      const { data: insertedRows, error: insertErr } = await supabase
        .from('links')
        .insert(toInsert.map((entry) => entry.payload))
        .select(CMS_LINK_COLUMNS);

      if (insertErr) {
        await rollbackUploadedMedia();
        return { ok: false, error: insertErr.message };
      }

      const normalizedInserted = normalizeLinks((insertedRows || []) as DbLinkRow[], {
        activeOnly: false,
      });

      toInsert.forEach((entry, idx) => {
        const matched = normalizedInserted[idx];
        if (matched) {
          idRemap.set(entry.tempId, matched.id);
          finalLinks[entry.tempIndex] = matched;
        }
      });
    }

    if (toUpdate.length > 0) {
      const updateResults = await Promise.all(
        toUpdate.map((entry) =>
          supabase
            .from('links')
            .update(entry.payload)
            .eq('id', entry.id)
            .eq('profile_id', activeId),
        ),
      );

      const failedUpdate = updateResults.find((r) => r.error);
      if (failedUpdate?.error) {
        await rollbackUploadedMedia();
        return { ok: false, error: failedUpdate.error.message };
      }
    }

    // Reconcile linkDocuments against real link IDs and newly uploaded PDF Storage URLs
    const nextDocs: LinkDocumentsMap = {};
    for (const [oldId, doc] of Object.entries(prunedDocs)) {
      const resolvedId = idRemap.get(oldId) || oldId;
      nextDocs[resolvedId] = { ...doc, linkId: resolvedId };
    }
    for (const [oldId, uploaded] of Object.entries(uploadedPdfUrls)) {
      const resolvedId = idRemap.get(oldId) || oldId;
      nextDocs[resolvedId] = { ...uploaded.meta, linkId: resolvedId };
    }
    nextProfile = {
      ...nextProfile,
      linkDocuments: pruneLinkDocuments(nextDocs, finalLinks),
    };

    // 2. Minimal diffed profile update (skip completely when only links changed)
    const nextDbSocials = buildDbSocialsPayload(nextProfile, sanitizedLogos);
    const profilePatch: Record<string, unknown> = {};

    // Legacy DB column mapping: canonical accentColor -> physical column electric_accent_color
    const nextAccentForDb = normalizeAccentColor(nextProfile.accentColor, DEFAULT_ACCENT_COLOR);

    if (!previousSnapshot) {
      profilePatch.display_name = nextProfile.name;
      profilePatch.title = nextProfile.title;
      profilePatch.bio = nextProfile.bio;
      profilePatch.avatar_url = nextProfile.avatar;
      profilePatch.active_theme = nextProfile.active_theme || 'clean-light';
      profilePatch.electric_accent_color = nextAccentForDb;
      profilePatch.socials = nextDbSocials;
    } else {
      const prevP = previousSnapshot.profile;
      const prevDbSocials = buildDbSocialsPayload(prevP, previousSnapshot.customLogos);
      const prevAccentForDb = normalizeAccentColor(
        prevP.accentColor ?? prevP.electricAccentColor,
        DEFAULT_ACCENT_COLOR,
      );

      if (nextProfile.name !== prevP.name) profilePatch.display_name = nextProfile.name;
      if (nextProfile.title !== prevP.title) profilePatch.title = nextProfile.title;
      if (nextProfile.bio !== prevP.bio) profilePatch.bio = nextProfile.bio;
      if (nextProfile.avatar !== prevP.avatar) profilePatch.avatar_url = nextProfile.avatar;
      if ((nextProfile.active_theme || 'clean-light') !== (prevP.active_theme || 'clean-light')) {
        profilePatch.active_theme = nextProfile.active_theme || 'clean-light';
      }
      if (nextAccentForDb !== prevAccentForDb) {
        profilePatch.electric_accent_color = nextAccentForDb;
      }
      if (JSON.stringify(nextDbSocials) !== JSON.stringify(prevDbSocials)) {
        profilePatch.socials = nextDbSocials;
      }
    }

    if (Object.keys(profilePatch).length > 0) {
      const { error: profileUpdateErr } = await supabase
        .from('profiles')
        .update(profilePatch)
        .eq('id', activeId);

      if (profileUpdateErr) {
        // Avoid deleting newly uploaded media if a network timeout leaves commit outcome uncertain
        if (!isUncertainDbOutcome(profileUpdateErr)) {
          await rollbackUploadedMedia();
        }
        return { ok: false, error: profileUpdateErr.message };
      }

      // STOR-01: Best-effort cleanup of superseded managed Storage objects only after DB commit succeeds
      // and only when no longer referenced by any active profile field, logo, or document.
      if (mode.supabaseStorageBucket && previousSnapshot) {
        const previousPaths = collectManagedStoragePaths(
          mode.supabaseStorageBucket,
          previousSnapshot.profile,
          previousSnapshot.customLogos,
        );
        const activePaths = collectManagedStoragePaths(
          mode.supabaseStorageBucket,
          nextProfile,
          sanitizedLogos,
        );
        const orphanedPaths = Array.from(previousPaths).filter((p) => !activePaths.has(p));
        if (orphanedPaths.length > 0) {
          await removeMediaObjectsIfOwned(
            supabase,
            mode.supabaseStorageBucket,
            orphanedPaths,
            ALL_MANAGED_FOLDERS,
          );
        }
      }
    }

    // Update scoped CMS cache directly without an extra refetch round trip
    cmsCache.value = {
      profile: nextProfile,
      links: finalLinks,
      customLogos: sanitizedLogos,
      profileId: activeId,
      source: 'supabase',
    };
    writeCachedAccentColor(nextAccentForDb);
    if (
      typeof window !== 'undefined' &&
      previousSnapshot &&
      (previousSnapshot.profile.active_theme || 'clean-light') !==
        (nextProfile.active_theme || 'clean-light')
    ) {
      try {
        localStorage.removeItem('user-theme');
        localStorage.removeItem('user-theme-base');
      } catch {
        // Non-blocking visitor override cleanup
      }
    }
    clearNuxtData('public-profile');

    const activePdfPaths = finalLinks
      .filter((l) => l.is_active !== false && isInternalPdfPath(l.url))
      .map((l) => l.url);
    const revalidated = await triggerPublicRevalidation(activePdfPaths);

    return {
      ok: true,
      profile: nextProfile,
      links: finalLinks,
      customLogos: sanitizedLogos,
      revalidated,
    };
  };

  return {
    mode,
    supabase,
    loadCmsData,
    saveCmsData,
    clearCmsCache,
  };
}
