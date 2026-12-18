<script setup lang="ts">
import { themeDisplayNames } from '../../../lib/themeCatalog';
import { shallowRef, ref, computed, watch, nextTick, onMounted, onBeforeUnmount, useTemplateRef } from 'vue';
import type { Subscription } from '@supabase/supabase-js';
import '../../../assets/css/cms/index.css';
import { useCmsAuth } from '../../../composables/useCmsAuth';
import { useCmsTheme } from '../../../composables/useCmsTheme';
import { useProfileData, type CmsPersistedSnapshot, type DraftPdfsMap } from '../../../composables/useProfileData';
import { buildPublicPdfPath, generateCvPdfFilename, isInternalPdfPath } from '../../../lib/pdfDocument';
import {
  DEFAULT_ACCENT_COLOR,
  parseHexColor,
  readCachedAccentColor,
} from '../../../lib/accentColor';
import { extractSocialCards, normalizeProfile } from '../../../lib/dataNormalizer';
import { inferImageMimeType, validateTwitterUsername } from '../../../lib/seo';
import {
  getSocialCardEntries,
  resolveMasterLogo,
  SOCIAL_CARD_KEYS,
} from '../../../lib/logoRegistry';
import { isSafeImageSrc, validateExternalUrl, validateLinkFields } from '../../../lib/validation';
import type AdminLinksManager from '../../admin/LinksManager/index.vue';
import type AdminSocialsEditor from '../../admin/SocialsEditor/index.vue';
import type {
  AdminTabType,
  CmsSettings,
  LinkItem,
  LoginHistoryEntry,
  MasterLogo,
  ProfileData,
  SettingsSubTab,
  SocialCard,
  SocialsMap,
} from '../../../types/cms';
import type { CmsToastMessage } from '../../admin/ui/CmsToast.vue';

const route = useRoute();
const router = useRouter();
const { mode, supabase, verifySession, signOut } = useCmsAuth();
const {
  cmsTheme,
  acquireCmsAppearance,
  syncCmsAppearance,
  releaseCmsAppearance,
  setCmsAccent,
} = useCmsTheme();
const { loadCmsData: fetchCmsData, saveCmsData, clearCmsCache } = useProfileData();

const mounted = shallowRef(false);
const loading = shallowRef(true);
const saving = shallowRef(false);
const saveSuccess = shallowRef(false);
const saveError = shallowRef(false);
const toast = shallowRef<CmsToastMessage | null>(null);
const mobileSidebarOpen = shallowRef(false);
const activeTab = shallowRef<AdminTabType>('dashboard');
const activeSettingsTab = shallowRef<SettingsSubTab>('general');
const mainScrollRef = useTemplateRef<HTMLElement>('mainScroll');

const profile = ref<ProfileData>(normalizeProfile(null));
const links = ref<LinkItem[]>([]);
const customLogos = ref<MasterLogo[]>([]);
const profileId = shallowRef<string | null>(null);
const draftWallpaper = shallowRef<Blob>();
const draftPdfs = ref<DraftPdfsMap>({});
const processingWallpaper = ref(false);
const savedSnapshot = shallowRef('');
const lastSavedBundle = shallowRef<CmsPersistedSnapshot | null>(null);
const showDiscardDialog = shallowRef(false);
const deleteTargetIndex = shallowRef<number | null>(null);
const linksManagerRef = useTemplateRef<InstanceType<typeof AdminLinksManager>>('linksManager');
const socialsEditorRef = useTemplateRef<InstanceType<typeof AdminSocialsEditor>>('socialsEditor');
const loginHistory = ref<LoginHistoryEntry[]>([]);

const isDevLocalMode = Boolean(import.meta.dev && mode.isLocalMode);

const totalLinksCount = computed(() => links.value.length);
const activeLinksCount = computed(() => links.value.filter((l) => l.is_active !== false).length);
const inactiveLinksCount = computed(() => links.value.filter((l) => l.is_active === false).length);
const featuredLinksCount = computed(() => links.value.filter((l) => l.featured).length);
const configuredSocialsCount = computed(() => extractSocialCards(profile.value.socials).length);

const dataIsDirty = shallowRef(false);
let dirtyCheckTimer: ReturnType<typeof setTimeout> | null = null;

const clearDirtyCheckTimer = () => {
  if (dirtyCheckTimer !== null) {
    clearTimeout(dirtyCheckTimer);
    dirtyCheckTimer = null;
  }
};

const syncDirtyState = (): boolean => {
  clearDirtyCheckTimer();
  if (!savedSnapshot.value) {
    dataIsDirty.value = false;
    return false;
  }
  const current = JSON.stringify({
    profile: profile.value,
    links: links.value,
    customLogos: customLogos.value,
  });
  const dirty = current !== savedSnapshot.value;
  dataIsDirty.value = dirty;
  return dirty;
};

const scheduleDirtyCheck = () => {
  clearDirtyCheckTimer();
  dirtyCheckTimer = setTimeout(() => {
    dirtyCheckTimer = null;
    syncDirtyState();
  }, 180);
};

watch(
  [profile, links, customLogos],
  () => {
    if (!savedSnapshot.value) return;
    scheduleDirtyCheck();
  },
  { deep: true },
);

const hasDraftPdfs = computed(() => Object.keys(draftPdfs.value).length > 0);
const hasUnsavedChanges = computed(
  () =>
    Boolean(savedSnapshot.value) &&
    (dataIsDirty.value || hasDraftPdfs.value || Boolean(draftWallpaper.value)),
);

const faviconUrl = computed(() => {
  const candidate = profile.value?.faviconUrl || profile.value?.avatar;
  return candidate && isSafeImageSrc(candidate, { allowSvg: true }) ? candidate : '/favicon.ico';
});

const lastValidAccent = shallowRef<string>(readCachedAccentColor());

acquireCmsAppearance(lastValidAccent.value);

watch(
  () => profile.value.accentColor,
  (val) => {
    const parsed = parseHexColor(val);
    if (parsed) {
      lastValidAccent.value = parsed;
    } else if (!val || !val.trim()) {
      lastValidAccent.value = DEFAULT_ACCENT_COLOR;
    }
  },
);

watch(
  lastValidAccent,
  (accent) => {
    setCmsAccent(accent);
  },
);

const themeColorMeta = computed(() => (cmsTheme.value === 'dark' ? '#101214' : '#F7F8FA'));

useHead({
  title: 'Admin CMS | Muffyn Space',
  htmlAttrs: {
    class: 'cms-html cms-app-html',
  },
  bodyAttrs: {
    class: 'cms-body cms-app-body',
  },
  meta: [
    { name: 'theme-color', content: themeColorMeta },
    { name: 'robots', content: 'noindex, nofollow' },
  ],
  link: [{ rel: 'icon', type: inferImageMimeType(faviconUrl.value) || 'image/x-icon', href: faviconUrl }],
});

const formatSessionTimeOnly = (isoString: string) => {
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return 'N/A';
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZoneName: 'short',
    }).format(date);
  } catch {
    return 'N/A';
  }
};

let toastTimer: ReturnType<typeof setTimeout> | null = null;
let saveSuccessTimer: ReturnType<typeof setTimeout> | null = null;

const clearSaveSuccess = () => {
  saveSuccess.value = false;
  if (saveSuccessTimer) {
    clearTimeout(saveSuccessTimer);
    saveSuccessTimer = null;
  }
};

const showToast = (message: string, type: CmsToastMessage['type']) => {
  if (toastTimer) {
    clearTimeout(toastTimer);
  }
  toast.value = { message, type };
  const duration = type === 'error' ? 5500 : 3500;
  toastTimer = setTimeout(() => {
    toast.value = null;
  }, duration);
};

const handleBeforeUnload = (e: BeforeUnloadEvent) => {
  if (syncDirtyState() || hasDraftPdfs.value || Boolean(draftWallpaper.value)) {
    e.preventDefault();
    e.returnValue = '';
  }
};

let authSubscription: Subscription | null = null;

onMounted(async () => {
  syncCmsAppearance(lastValidAccent.value);
  window.addEventListener('beforeunload', handleBeforeUnload);

  const savedHistory = localStorage.getItem('cms-login-history');
  if (savedHistory) {
    try {
      const parsed = JSON.parse(savedHistory);
      loginHistory.value = Array.isArray(parsed) ? parsed : [];
    } catch {
      loginHistory.value = [];
    }
  }

  const session = await verifySession();
  if (!session.authenticated) {
    await handleLogout();
    return;
  }

  if (!mode.isLocalMode && supabase) {
    const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'SIGNED_OUT' || !nextSession) {
        router.push('/th3w3b4dm1n/login');
      }
    });
    authSubscription = data.subscription;
  }

  const result = await fetchCmsData();
  profile.value = result.profile;
  links.value = result.links;
  customLogos.value = result.customLogos;
  profileId.value = result.profileId;
  const loadedAccent = parseHexColor(result.profile.accentColor) ?? DEFAULT_ACCENT_COLOR;
  lastValidAccent.value = loadedAccent;
  setCmsAccent(loadedAccent);
  lastSavedBundle.value = {
    profile: result.profile,
    links: result.links,
    customLogos: result.customLogos,
  };
  savedSnapshot.value = JSON.stringify(lastSavedBundle.value);
  clearDirtyCheckTimer();
  dataIsDirty.value = false;

  if (result.error) {
    showToast(result.error, 'error');
  }

  loading.value = false;
  mounted.value = true;

  const queryTab = typeof route.query.tab === 'string' ? route.query.tab : '';
  if (queryTab === 'socials' || queryTab === 'profile') {
    activeTab.value = 'profile';
    if (queryTab === 'socials') {
      router.replace({ query: { ...route.query, tab: 'profile' } });
    }
  } else if (queryTab === 'links' || queryTab === 'settings' || queryTab === 'dashboard') {
    activeTab.value = queryTab;
  }
});

onBeforeUnmount(() => {
  releaseCmsAppearance(router.currentRoute.value.path);
  if (typeof window !== 'undefined') {
    window.removeEventListener('beforeunload', handleBeforeUnload);
  }
  if (toastTimer) {
    clearTimeout(toastTimer);
  }
  if (saveSuccessTimer) {
    clearTimeout(saveSuccessTimer);
  }
  clearDirtyCheckTimer();
  authSubscription?.unsubscribe();
});

const handleProfileChange = (key: keyof ProfileData, value: ProfileData[keyof ProfileData]) => {
  saveError.value = false;
  profile.value = {
    ...profile.value,
    [key]: value,
  };
};

function updateGlass(value: ProfileData['liquidGlass'], blob?: Blob) {
  if (saving.value) return;
  if (blob || !value.backgroundImage) draftWallpaper.value = blob;
  handleProfileChange('liquidGlass', value);
}

const handleSettingsChange = (key: keyof CmsSettings, value: CmsSettings[keyof CmsSettings]) => {
  saveError.value = false;
  profile.value = {
    ...profile.value,
    [key]: value,
  };
};

const handleSocialCardsUpdate = (cards: SocialCard[]) => {
  saveError.value = false;
  const nextSocials: SocialsMap = { ...profile.value.socials };
  for (const key of SOCIAL_CARD_KEYS) {
    delete nextSocials[key];
  }
  cards.slice(0, SOCIAL_CARD_KEYS.length).forEach((card, idx) => {
    const slotKey = SOCIAL_CARD_KEYS[idx];
    if (slotKey) {
      nextSocials[slotKey] = card;
    }
  });
  profile.value = {
    ...profile.value,
    socials: nextSocials,
  };
};

let customLogoSeq = 0;

const handleAddCustomLogo = (payload: { name: string; image: string }, onCreated?: (id: string) => void): string => {
  saveError.value = false;
  clearSaveSuccess();
  profile.value = { ...profile.value, logosInitialized: true };
  const id = `custom-${Date.now()}-${++customLogoSeq}-${Math.random().toString(36).slice(2, 5)}`;
  customLogos.value = [
    ...customLogos.value,
    {
      id,
      name: payload.name,
      source: 'custom',
      image: payload.image,
    },
  ];
  onCreated?.(id);
  return id;
};

const handleUpdateCustomLogo = (payload: { id: string; name: string; image?: string }) => {
  saveError.value = false;
  clearSaveSuccess();
  profile.value = { ...profile.value, logosInitialized: true };
  const exists = customLogos.value.some((item) => item.id === payload.id);
  if (!exists) {
    // Save override for bundled icon without modifying static assets
    customLogos.value = [
      ...customLogos.value,
      {
        id: payload.id,
        name: payload.name,
        source: 'custom',
        ...(payload.image ? { image: payload.image } : {}),
      },
    ];
    return;
  }
  customLogos.value = customLogos.value.map((item) => {
    if (item.id !== payload.id) return item;
    if (payload.image) {
      return {
        id: item.id,
        name: payload.name,
        source: 'custom',
        image: payload.image,
      };
    }
    return {
      ...item,
      name: payload.name,
    };
  });
};

const handleDeleteCustomLogo = (id: string) => {
  saveError.value = false;
  clearSaveSuccess();
  const prevDeleted = profile.value.deletedLogoIds || [];
  const nextDeleted = prevDeleted.includes(id) ? prevDeleted : [...prevDeleted, id];
  profile.value = {
    ...profile.value,
    logosInitialized: true,
    deletedLogoIds: nextDeleted,
  };
  customLogos.value = customLogos.value.filter((item) => item.id !== id);
};

const handleLinkChange = (index: number, key: keyof LinkItem, value: LinkItem[keyof LinkItem]) => {
  saveError.value = false;
  const updated = [...links.value];
  updated[index] = {
    ...updated[index],
    [key]: value,
  };
  links.value = updated;
};

const addLink = (customId?: string) => {
  saveError.value = false;
  const newLink: LinkItem = {
    id: customId || `new-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: '',
    description: '',
    url: '',
    icon: 'globe',
    featured: false,
    is_active: true,
  };
  links.value = [...links.value, newLink];
};

const triggerDeleteConfirm = (index: number) => {
  deleteTargetIndex.value = index;
};

const executeDeleteLink = () => {
  if (deleteTargetIndex.value !== null) {
    saveError.value = false;
    const removed = links.value[deleteTargetIndex.value];
    if (removed) {
      if (draftPdfs.value[removed.id]) {
        const nextDrafts = { ...draftPdfs.value };
        delete nextDrafts[removed.id];
        draftPdfs.value = nextDrafts;
      }
      if (profile.value.linkDocuments?.[removed.id]) {
        const nextDocs = { ...profile.value.linkDocuments };
        delete nextDocs[removed.id];
        profile.value = { ...profile.value, linkDocuments: nextDocs };
      }
    }
    links.value = links.value.filter((_, i) => i !== deleteTargetIndex.value);
    deleteTargetIndex.value = null;
  }
};

const handlePdfSelect = (index: number, linkId: string, file: File) => {
  saveError.value = false;
  const filename = generateCvPdfFilename(new Date());
  draftPdfs.value = {
    ...draftPdfs.value,
    [linkId]: {
      file,
      meta: {
        type: 'pdf',
        linkId,
        filename,
        storageUrl: '',
        sizeBytes: file.size,
        uploadedAt: new Date().toISOString(),
      },
    },
  };
  handleLinkChange(index, 'url', buildPublicPdfPath(filename));
};

const handlePdfRemove = (index: number, linkId: string) => {
  saveError.value = false;
  if (draftPdfs.value[linkId]) {
    const nextDrafts = { ...draftPdfs.value };
    delete nextDrafts[linkId];
    draftPdfs.value = nextDrafts;
  }
  if (profile.value.linkDocuments?.[linkId]) {
    const nextDocs = { ...profile.value.linkDocuments };
    delete nextDocs[linkId];
    profile.value = { ...profile.value, linkDocuments: nextDocs };
  }
  handleLinkChange(index, 'url', '');
};

const confirmDiscardChanges = () => {
  if (!savedSnapshot.value) return;
  try {
    const parsed = JSON.parse(savedSnapshot.value) as {
      profile: ProfileData;
      links: LinkItem[];
      customLogos?: MasterLogo[];
    };
    saveError.value = false;
    draftWallpaper.value = undefined;
    draftPdfs.value = {};
    profile.value = parsed.profile;
    links.value = parsed.links;
    customLogos.value = parsed.customLogos || [];
    socialsEditorRef.value?.clearValidationState();
    linksManagerRef.value?.clearValidationState();
    showDiscardDialog.value = false;
    clearDirtyCheckTimer();
    dataIsDirty.value = false;
    void nextTick(() => {
      clearDirtyCheckTimer();
      dataIsDirty.value = false;
    });
    showToast('Unsaved changes discarded.', 'info');
  } catch {
    showDiscardDialog.value = false;
  }
};

const saveAllChanges = async () => {
  if (saving.value) return;
  clearDirtyCheckTimer();
  saveError.value = false;

  // Validate social platform selections and URLs before publishing
  const socialEntries = getSocialCardEntries(profile.value.socials);
  for (let i = 0; i < socialEntries.length; i++) {
    const [, card] = socialEntries[i];
    const logoId = (card.logoId || card.icon || '').trim();
    if (!logoId) {
      saveError.value = true;
      activeTab.value = 'profile';
      await nextTick();
      await socialsEditorRef.value?.focusInvalidSocial(i, 'platform');
      showToast(`Social link #${i + 1}: Please select a platform logo.`, 'error');
      return;
    }
    const logo = resolveMasterLogo(logoId, customLogos.value);
    const displayName = logo?.name || 'Social link';
    if (!card.url || !card.url.trim()) {
      saveError.value = true;
      activeTab.value = 'profile';
      await nextTick();
      await socialsEditorRef.value?.focusInvalidSocial(i, 'url');
      showToast(`${displayName}: Destination URL is required.`, 'error');
      return;
    }
    const res = validateExternalUrl(card.url);
    if (!res.valid) {
      saveError.value = true;
      activeTab.value = 'profile';
      await nextTick();
      await socialsEditorRef.value?.focusInvalidSocial(i, 'url');
      showToast(`${displayName}: ${res.reason || 'Invalid destination URL.'}`, 'error');
      return;
    }
  }

  // Validate optional Twitter / X username; reveal Settings -> General on failure
  const twitterCheck = validateTwitterUsername(profile.value.twitterUsername);
  if (!twitterCheck.valid) {
    saveError.value = true;
    activeTab.value = 'settings';
    activeSettingsTab.value = 'general';
    await nextTick();
    document.getElementById('social-twitter-username')?.focus();
    showToast(twitterCheck.reason || 'Enter a valid Twitter / X username.', 'error');
    return;
  }

  // Validate Global Accent Color; reveal Settings -> Appearance on failure
  const hexVal = (profile.value.accentColor || '').trim();
  if (hexVal && !parseHexColor(hexVal)) {
    saveError.value = true;
    activeTab.value = 'settings';
    activeSettingsTab.value = 'appearance';
    await nextTick();
    document.getElementById('global-accent-color')?.focus();
    showToast('Enter a valid 3- or 6-digit HEX color (for example #63B7B7).', 'error');
    return;
  }

  // Validate links before publishing; auto-expand and focus the first invalid field
  for (let i = 0; i < links.value.length; i++) {
    const link = links.value[i];
    const hasSavedPdf = Boolean(profile.value.linkDocuments?.[link.id]);
    const hasDraftPdf = Boolean(draftPdfs.value[link.id]);
    const isPdf = isInternalPdfPath(link.url) || hasDraftPdf;
    const check = validateLinkFields(link, {
      isPdf,
      hasAttachedPdf: hasSavedPdf || hasDraftPdf,
    });
    if (check.firstInvalidField) {
      saveError.value = true;
      activeTab.value = 'links';
      await nextTick();
      await linksManagerRef.value?.focusInvalidLink(link.id, check.firstInvalidField);
      showToast(
        check.titleError
          ? `Link #${i + 1}: ${check.titleError}`
          : `Link "${link.title || `#${i + 1}`}": ${check.urlError}`,
        'error'
      );
      return;
    }
  }

  socialsEditorRef.value?.clearValidationState();
  linksManagerRef.value?.clearValidationState();
  clearSaveSuccess();
  saving.value = true;

  // Yield a paint frame so the Saving… spinner renders immediately before serialization/uploads
  await nextTick();
  if (typeof window !== 'undefined') {
    await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
  }

  try {
    const previousSnapshot = lastSavedBundle.value;

    const result = await saveCmsData(
      profile.value,
      links.value,
      profileId.value,
      customLogos.value,
      previousSnapshot,
      draftWallpaper.value,
      draftPdfs.value,
    );
    if (!result.ok) {
      saveError.value = true;
      showToast(result.error || 'Failed to save changes.', 'error');
      return;
    }

    const persistedProfile = result.profile ?? profile.value;
    const persistedLinks = result.links ?? links.value;
    const persistedLogos = result.customLogos ?? customLogos.value;

    if (result.profile) {
      draftWallpaper.value = undefined;
      draftPdfs.value = {};
      profile.value = result.profile;
    }
    if (result.links) {
      links.value = result.links;
    }
    if (result.customLogos) {
      customLogos.value = result.customLogos;
    }

    lastSavedBundle.value = {
      profile: persistedProfile,
      links: persistedLinks,
      customLogos: persistedLogos,
    };
    savedSnapshot.value = JSON.stringify(lastSavedBundle.value);
    syncDirtyState();

    if (!result.skipped) {
      saveSuccess.value = true;
      saveSuccessTimer = setTimeout(() => {
        saveSuccess.value = false;
      }, 1600);
    }

    showToast(
      result.skipped
        ? 'No unsaved changes to save.'
        : mode.isLocalMode
          ? 'Changes saved to local browser storage.'
          : result.revalidated
            ? 'All CMS changes published and live cache refreshed.'
            : 'All CMS changes published (public cache refreshes within 60s).',
      result.skipped ? 'info' : 'success'
    );
  } finally {
    saving.value = false;
  }
};

const handleLogout = async () => {
  clearCmsCache();
  await signOut();
  await router.push('/th3w3b4dm1n/login');
};

const navigateToTab = (tab: AdminTabType | 'appearance' | 'socials', settingsSection?: SettingsSubTab) => {
  if (tab === 'appearance') {
    activeTab.value = 'settings';
    activeSettingsTab.value = 'appearance';
  } else if (tab === 'socials') {
    activeTab.value = 'profile';
  } else {
    activeTab.value = tab;
    if (tab === 'settings') {
      activeSettingsTab.value = settingsSection ?? 'general';
    }
  }
  mobileSidebarOpen.value = false;
  nextTick(() => {
    mainScrollRef.value?.scrollTo({ top: 0 });
  });
};
</script>

<template>
  <!-- Layout-Matched Loading Skeleton -->
  <div
    v-if="!mounted || loading"
    class="cms-root cms-shell"
    :data-cms-theme="cmsTheme"
    aria-busy="true"
    aria-live="polite"
  >
    <span class="sr-only">Loading CMS…</span>
    <div class="hidden lg:flex w-[240px] h-full bg-[var(--cms-sidebar)] border-r border-[var(--cms-border-subtle)] flex-col p-4 space-y-6">
      <div class="flex items-center gap-2.5 h-6">
        <div class="cms-skeleton w-8 h-8 rounded-[6px]" />
        <div class="cms-skeleton h-4 w-28" />
      </div>
      <div class="space-y-2.5 pt-2">
        <div class="cms-skeleton h-3 w-16" />
        <div class="cms-skeleton h-9 w-full rounded-[6px]" />
        <div class="cms-skeleton h-9 w-full rounded-[6px]" />
        <div class="cms-skeleton h-9 w-full rounded-[6px]" />
      </div>
    </div>

    <div class="cms-workspace">
      <div class="h-[60px] bg-[var(--cms-header)] border-b border-[var(--cms-border-subtle)] cms-page-px flex items-center justify-between">
        <div class="cms-skeleton h-4 w-40" />
        <div class="flex items-center gap-3">
          <div class="cms-skeleton h-8 w-24" />
          <div class="cms-skeleton h-8 w-8 rounded-full" />
        </div>
      </div>

      <div class="cms-main-content cms-scrollbar cms-page-px py-6 space-y-5">
        <div class="space-y-2 pb-5 border-b border-[var(--cms-border-subtle)]">
          <div class="cms-skeleton h-7 w-40" />
          <div class="cms-skeleton h-4 w-72 max-w-full" />
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div v-for="n in 4" :key="n" class="cms-surface-card p-5 space-y-3">
            <div class="cms-skeleton h-3.5 w-24" />
            <div class="cms-skeleton h-8 w-14" />
            <div class="cms-skeleton h-3 w-32" />
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Application Frame -->
  <div v-else class="cms-root cms-shell" :data-cms-theme="cmsTheme">
    <!-- Notification Banner (Atlassian Flag pattern) -->
    <AdminUiCmsToast :toast="toast" @dismiss="toast = null" />

    <!-- Delete Link Confirmation Dialog -->
    <AdminUiCmsDialog
      :open="deleteTargetIndex !== null"
      :title="`Delete &ldquo;${deleteTargetIndex !== null ? (links[deleteTargetIndex]?.title || 'this link') : ''}&rdquo;?`"
      description="This link card will be removed from your draft list. Save changes to update your public website."
      confirm-label="Delete link"
      cancel-label="Cancel"
      tone="danger"
      @confirm="executeDeleteLink"
      @close="deleteTargetIndex = null"
    />

    <!-- Discard Changes Confirmation Dialog -->
    <AdminUiCmsDialog
      :open="showDiscardDialog"
      title="Discard unsaved changes?"
      description="All edits made since your last save will be reverted."
      confirm-label="Discard changes"
      cancel-label="Cancel"
      tone="danger"
      @confirm="confirmDiscardChanges"
      @close="showDiscardDialog = false"
    />

    <!-- Mobile Backdrop -->
    <div
      v-if="mobileSidebarOpen"
      class="cms-mobile-only fixed inset-0 z-40 bg-[var(--cms-backdrop)] backdrop-blur-[1px] lg:hidden"
      aria-hidden="true"
      @click="mobileSidebarOpen = false"
    />

    <!-- Persistent 240px Desktop Sidebar / Mobile Drawer -->
    <AdminSidebar
      :active-tab="activeTab"
      :mobile-open="mobileSidebarOpen"
      @tab-select="navigateToTab"
      @close="mobileSidebarOpen = false"
    />

    <!-- Main Workspace Column -->
    <div class="cms-workspace" :class="{ 'grid-cols-1': activeTab === 'settings' }">
      <AdminTopbar
        :active-tab="activeTab"
        :settings-tab="activeSettingsTab"
        :mobile-open="mobileSidebarOpen"
        @toggle-mobile="mobileSidebarOpen = !mobileSidebarOpen"
        @navigate-settings="navigateToTab('settings', 'general')"
        @logout="handleLogout"
      />

      <main ref="mainScroll" class="cms-main-content cms-scrollbar cms-page-px pt-6 pb-6">
        <!-- DASHBOARD -->
        <template v-if="activeTab === 'dashboard'">
          <AdminUiCmsPageHeader
            title="Dashboard"
            description="Overview of your public profile, links, and recent CMS sessions."
          >
            <template #actions>
              <button
                type="button"
                class="cms-btn cms-btn-secondary"
                @click="navigateToTab('links')"
              >
                Manage links
              </button>
              <button
                type="button"
                class="cms-btn cms-btn-primary"
                @click="navigateToTab('profile')"
              >
                Edit profile header
              </button>
            </template>
          </AdminUiCmsPageHeader>

          <div class="space-y-5">
            <!-- Pastel Summary Metrics -->
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <!-- Total links (Pastel Blue) -->
              <div class="cms-surface-card p-5 flex items-start justify-between gap-3">
                <div>
                  <div class="text-[14px] leading-[20px] font-medium text-[var(--cms-text-secondary)]">Total links</div>
                  <div class="cms-metric-value mt-2">
                    {{ totalLinksCount }}
                  </div>
                  <div class="cms-supporting-text mt-1">All saved items</div>
                </div>
                <div class="w-10 h-10 rounded-[var(--cms-radius-nav)] bg-[var(--cms-blue-bg)] border border-[var(--cms-blue-border)] text-[var(--cms-blue-fg)] flex items-center justify-center shrink-0" aria-hidden="true">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-6 h-6">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M13.19 8.688a4.5 4.5 0 0 1 1.242 7.244l-4.5 4.5a4.5 4.5 0 0 1-6.364-6.364l1.757-1.757m13.35-.622 1.757-1.757a4.5 4.5 0 0 0-6.364-6.364l-4.5 4.5a4.5 4.5 0 0 0 1.242 7.244" />
                  </svg>
                </div>
              </div>

              <!-- Active links (Pastel Mint) -->
              <div class="cms-surface-card p-5 flex items-start justify-between gap-3">
                <div>
                  <div class="text-[14px] leading-[20px] font-medium text-[var(--cms-text-secondary)]">Active links</div>
                  <div class="cms-metric-value mt-2">
                    {{ activeLinksCount }}
                  </div>
                  <div class="cms-supporting-text mt-1">Visible on website</div>
                </div>
                <div class="w-10 h-10 rounded-[var(--cms-radius-nav)] bg-[var(--cms-mint-bg)] border border-[var(--cms-mint-border)] text-[var(--cms-mint-fg)] flex items-center justify-center shrink-0" aria-hidden="true">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-6 h-6">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                  </svg>
                </div>
              </div>

              <!-- Featured links (Pastel Peach) -->
              <div class="cms-surface-card p-5 flex items-start justify-between gap-3">
                <div>
                  <div class="text-[14px] leading-[20px] font-medium text-[var(--cms-text-secondary)]">Featured links</div>
                  <div class="cms-metric-value mt-2">
                    {{ featuredLinksCount }}
                  </div>
                  <div class="cms-supporting-text mt-1">Highlighted cards</div>
                </div>
                <div class="w-10 h-10 rounded-[var(--cms-radius-nav)] bg-[var(--cms-peach-bg)] border border-[var(--cms-peach-border)] text-[var(--cms-peach-fg)] flex items-center justify-center shrink-0" aria-hidden="true">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-6 h-6">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M11.48 3.499a.562.562 0 0 1 1.04 0l2.125 5.111a.563.563 0 0 0 .475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 0 0-.182.557l1.285 5.385a.562.562 0 0 1-.84.61l-4.725-2.885a.562.562 0 0 0-.586 0L6.982 20.54a.562.562 0 0 1-.84-.61l1.285-5.386a.562.562 0 0 0-.182-.557l-4.204-3.602a.562.562 0 0 1 .321-.988l5.518-.442a.563.563 0 0 0 .475-.345L11.48 3.5Z" />
                  </svg>
                </div>
              </div>

              <!-- Inactive links (Pastel Lavender) -->
              <div class="cms-surface-card p-5 flex items-start justify-between gap-3">
                <div>
                  <div class="text-[14px] leading-[20px] font-medium text-[var(--cms-text-secondary)]">Inactive links</div>
                  <div class="cms-metric-value mt-2">
                    {{ inactiveLinksCount }}
                  </div>
                  <div class="cms-supporting-text mt-1">Hidden drafts</div>
                </div>
                <div class="w-10 h-10 rounded-[var(--cms-radius-nav)] bg-[var(--cms-lavender-bg)] border border-[var(--cms-lavender-border)] text-[var(--cms-lavender-fg)] flex items-center justify-center shrink-0" aria-hidden="true">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-6 h-6">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M3.98 8.223A10.477 10.477 0 0 0 1.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0 1 12 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 0 1-4.293 5.774M6.228 6.228 3 3m3.228 3.228 3.65 3.65m7.894 7.894L21 21m-3.228-3.228-3.65-3.65" />
                  </svg>
                </div>
              </div>
            </div>

            <!-- Profile Snapshot + Recent Sessions (Equal 50:50 Stretch Grid) -->
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
              <!-- Profile Summary -->
              <section class="cms-surface-card p-6 flex flex-col gap-5 h-full">
                <div class="flex items-center justify-between gap-2">
                  <h2 class="cms-card-title">Public profile summary</h2>
                  <AdminUiCmsBadge tone="lavender">
                    {{ themeDisplayNames[profile.active_theme || 'clean-light'] }}
                  </AdminUiCmsBadge>
                </div>

                <div class="flex items-center gap-3.5">
                  <div class="w-14 h-14 rounded-full overflow-hidden bg-[var(--cms-surface-subtle)] border border-[var(--cms-border-subtle)] flex items-center justify-center shrink-0">
                    <img
                      v-if="profile.avatar && isSafeImageSrc(profile.avatar)"
                      :src="profile.avatar"
                      alt="Profile avatar"
                      width="56"
                      height="56"
                      class="w-full h-full object-cover"
                    />
                    <span v-else class="text-[16px] font-medium text-[var(--cms-text-secondary)]">
                      {{ (profile.name || 'M').charAt(0).toUpperCase() }}
                    </span>
                  </div>
                  <div class="min-w-0">
                    <div class="cms-card-title truncate">
                      {{ profile.name || 'Untitled profile' }}
                    </div>
                    <div class="cms-supporting-text truncate mt-0.5">
                      {{ profile.title || 'No professional title set' }}
                    </div>
                  </div>
                </div>

                <p class="cms-body-text line-clamp-3">
                  {{ profile.bio || 'No biography set yet.' }}
                </p>

                <div class="mt-auto pt-4 border-t border-[var(--cms-border-subtle)] flex flex-wrap items-center justify-between gap-3">
                  <div class="cms-supporting-text">
                    <span class="cms-tabular font-medium text-[var(--cms-text-primary)]">{{ configuredSocialsCount }}</span> of 4 social links active
                  </div>
                  <button
                    type="button"
                    class="cms-btn cms-btn-link !text-[13px]"
                    @click="navigateToTab('settings', 'appearance')"
                  >
                    Change theme
                  </button>
                </div>
              </section>

              <!-- Recent Sign-in Sessions -->
              <section class="cms-surface-card p-6 flex flex-col gap-4 h-full">
                <div>
                  <h2 class="cms-card-title">Recent sign-in sessions</h2>
                  <p class="cms-supporting-text mt-0.5">
                    Local browser log of recent CMS sign-in events.
                  </p>
                </div>

                <div
                  v-if="loginHistory.length === 0"
                  class="flex-1 py-8 px-5 rounded-[var(--cms-radius-nav)] bg-[var(--cms-canvas)] border border-[var(--cms-border-subtle)] flex flex-col items-center justify-center text-center space-y-1"
                >
                  <div class="text-[14px] leading-[20px] font-medium text-[var(--cms-text-primary)]">
                    No sign-in history recorded
                  </div>
                  <p class="cms-supporting-text">
                    Recent sign-in entries for this browser will appear here.
                  </p>
                </div>

                <div v-else class="flex-1 border border-[var(--cms-border-subtle)] rounded-[var(--cms-radius-nav)] overflow-x-auto cms-scrollbar">
                  <table class="w-full text-left border-collapse">
                    <thead>
                      <tr class="bg-[var(--cms-canvas)] border-b border-[var(--cms-border-subtle)] text-[12px] leading-[16px] text-[var(--cms-text-secondary)] font-medium">
                        <th class="py-2.5 px-3.5">Account</th>
                        <th class="py-2.5 px-3.5 whitespace-nowrap">Access</th>
                        <th class="py-2.5 px-3.5 text-right whitespace-nowrap">Signed in</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-[var(--cms-border-subtle)] text-[13px] leading-[20px]">
                      <tr
                        v-for="(session, idx) in loginHistory"
                        :key="idx"
                        class="hover:bg-[var(--cms-canvas)] transition-colors"
                      >
                        <td class="py-2.5 px-3.5 font-normal text-[var(--cms-text-primary)] break-words">
                          {{ session.email }}
                        </td>
                        <td class="py-2.5 px-3.5 whitespace-nowrap">
                          <AdminUiCmsBadge tone="blue">
                            {{ session.role }}
                          </AdminUiCmsBadge>
                        </td>
                        <td class="py-2.5 px-3.5 text-right cms-tabular font-light text-[var(--cms-text-secondary)] whitespace-nowrap">
                          {{ formatSessionTimeOnly(session.timestamp) }}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          </div>
        </template>

        <!-- PROFILE HEADER (Profile Information + Social Links) -->
        <template v-else-if="activeTab === 'profile'">
          <AdminUiCmsPageHeader
            title="Profile Header"
            description="Manage your profile information and social links displayed on your public profile."
          >
            <template v-if="hasUnsavedChanges" #badge>
              <AdminUiCmsBadge tone="yellow" dot>Unsaved changes</AdminUiCmsBadge>
            </template>
          </AdminUiCmsPageHeader>

          <section aria-labelledby="profile-info-heading">
            <div class="mb-5">
              <h2 id="profile-info-heading" class="cms-section-title">
                Profile Information
              </h2>
              <p class="cms-body-text mt-1">
                Customize your public identity and introduction.
              </p>
            </div>

            <AdminProfileEditor
              :profile="profile"
              @change="handleProfileChange"
              @notify="showToast"
            />
          </section>

          <section
            aria-labelledby="social-links-heading"
            class="mt-9 pt-9 border-t border-[var(--cms-border-subtle)]"
          >
            <div class="mb-5">
              <h2 id="social-links-heading" class="cms-section-title">
                Social Links
              </h2>
              <p class="cms-body-text mt-1">
                Manage the social links displayed alongside your profile information.
              </p>
            </div>

            <AdminSocialsEditor
              ref="socialsEditor"
              :socials="profile.socials"
              :custom-logos="customLogos"
              :deleted-logo-ids="profile.deletedLogoIds || []"
              @update-cards="handleSocialCardsUpdate"
            />
          </section>
        </template>

        <!-- LINKS -->
        <template v-else-if="activeTab === 'links'">
          <AdminUiCmsPageHeader
            title="Links"
            description="Add, organize, highlight, and publish cards on your link-in-bio page."
          >
            <template v-if="hasUnsavedChanges" #badge>
              <AdminUiCmsBadge tone="yellow" dot>Unsaved changes</AdminUiCmsBadge>
            </template>
          </AdminUiCmsPageHeader>

          <AdminLinksManager
            ref="linksManager"
            :links="links"
            :custom-logos="customLogos"
            :deleted-logo-ids="profile.deletedLogoIds || []"
            :link-documents="profile.linkDocuments || {}"
            :draft-pdfs="draftPdfs"
            :saving="saving"
            @add-link="addLink"
            @link-change="handleLinkChange"
            @delete-link="triggerDeleteConfirm"
            @reorder-all="(reordered) => { saveError = false; links = reordered; }"
            @pdf-select="handlePdfSelect"
            @pdf-remove="handlePdfRemove"
            @manage-logos="navigateToTab('settings', 'master-logo')"
            @notify="showToast"
          />
        </template>

        <!-- SETTINGS (General + Appearance Tabs) -->
        <template v-else-if="activeTab === 'settings'">
          <AdminUiCmsPageHeader
            title="Settings"
            description="Manage your website preferences, search metadata, and themes."
          >
            <template v-if="hasUnsavedChanges" #badge>
              <AdminUiCmsBadge tone="yellow" dot>Unsaved changes</AdminUiCmsBadge>
            </template>
          </AdminUiCmsPageHeader>

          <AdminSettingsEditor
            :profile="profile"
            :draft-wallpaper="draftWallpaper"
            :inert="saving"
            @glass="updateGlass"
            @processing="processingWallpaper = $event"
            :active-tab="activeSettingsTab"
            :custom-logos="customLogos"
            :socials="profile.socials"
            :links="links"
            :settings="{
              active_theme: profile.active_theme || 'clean-light',
              fontFamily: profile.fontFamily || 'default',
              cleanLightLayout: profile.cleanLightLayout || 'bento',
              fieldNotes: profile.fieldNotes,
              accentColor: profile.accentColor,
              meta_title: profile.meta_title,
              meta_description: profile.meta_description,
              socialTitle: profile.socialTitle,
              socialDescription: profile.socialDescription,
              socialImageUrl: profile.socialImageUrl,
              socialImageAlt: profile.socialImageAlt,
              socialImageWidth: profile.socialImageWidth,
              socialImageHeight: profile.socialImageHeight,
              twitterUsername: profile.twitterUsername,
              faviconUrl: profile.faviconUrl
            }"
            @tab-change="(tab) => { activeSettingsTab = tab; }"
            @change="handleSettingsChange"
            @add-logo="handleAddCustomLogo"
            @update-logo="handleUpdateCustomLogo"
            @delete-logo="handleDeleteCustomLogo"
            @notify="showToast"
          />
        </template>
      </main>

      <!-- Global Persistent Save Action Bar (Dedicated Row 3 in Workspace Grid) -->
      <footer
        v-if="activeTab !== 'dashboard'"
        class="cms-save-bar cms-page-px flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0"
        aria-label="Save changes"
      >
        <div :class="['cms-supporting-text', saveError ? '!text-[var(--cms-rose-fg)] font-normal' : '']">
          <template v-if="saving">
            Saving changes…
          </template>
          <template v-else-if="saveError">
            Changes could not be saved.
          </template>
          <template v-else-if="hasUnsavedChanges">
            You have unsaved draft changes. Save to publish them{{ isDevLocalMode ? ' locally' : '' }}.
          </template>
          <template v-else>
            All changes are saved.
          </template>
        </div>

        <div class="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
          <button
            v-if="hasUnsavedChanges"
            type="button"
            :disabled="saving || processingWallpaper"
            class="cms-btn cms-btn-secondary w-full sm:w-auto"
            @click="showDiscardDialog = true"
          >
            Discard changes
          </button>
          <button
            type="button"
            :disabled="saving || processingWallpaper"
            class="cms-btn cms-btn-primary w-full sm:w-auto min-w-[148px] sm:h-10"
            @click="saveAllChanges"
          >
            <svg
              v-if="saving"
              class="cms-save-spinner w-4 h-4 text-[var(--cms-primary-fg)] shrink-0"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <circle class="opacity-25" cx="12" cy="12" r="9.5" stroke="currentColor" stroke-width="2.5" />
              <path class="cms-save-arc" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" d="M12 2.5a9.5 9.5 0 0 1 9.5 9.5" />
            </svg>
            <svg
              v-else-if="saveSuccess"
              class="cms-save-check w-4 h-4 text-[var(--cms-primary-fg)] shrink-0"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              stroke-width="2.4"
              aria-hidden="true"
            >
              <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
            </svg>
            <span>{{ saving ? 'Saving…' : saveSuccess ? 'Saved' : 'Save changes' }}</span>
          </button>
        </div>
      </footer>
    </div>
  </div>
</template>
