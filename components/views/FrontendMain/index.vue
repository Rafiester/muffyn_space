<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { glassStyle } from '../../../lib/liquidGlass';
import { fieldNotesStyleToString } from '../../../lib/fieldNotes';
import { useSmoothScroll } from '../../../composables/useSmoothScroll';
import { useWallpaper } from '../../../composables/useWallpaper';
import ThemeToggle from '../../ui/ThemeToggle/index.vue';
import LinkCard from '../../profile/LinkCard/index.vue';
import ProfileHeader from '../../profile/ProfileHeader/index.vue';
import ProfileFooter from '../../profile/ProfileFooter/index.vue';
import { useAppMode } from '../../../composables/useAppMode';
import {
  accentTokensToStyleString,
  applyAccentTokensToDocument,
  clearAccentTokensFromDocument,
  DEFAULT_ACCENT_COLOR,
  derivePublicAccentTokens,
  normalizeAccentColor,
  writeCachedAccentColor,
} from '../../../lib/accentColor';
import { normalizeCleanLightLayout, normalizeTheme } from '../../../lib/dataNormalizer';
import {
  getDefaultMockPublicPayload,
  loadLocalPublicPayload,
  type PublicSpacePayload,
} from '../../../lib/localPublicLoader';
import {
  ensureThemeDefaultFontLoaded,
  getPublicFontFaceCss,
  getPublicFontFamilyCss,
  getThemeDefaultFontFaceCss,
  getThemeDefaultFontStylesheet,
  normalizePublicFont,
  themeFonts,
} from '../../../lib/publicFonts';
import {
  buildProfileJsonLd,
  DEFAULT_OG_LOCALE,
  DEFAULT_SITE_NAME,
  formatTwitterSiteTag,
  getCanonicalUrl,
  inferImageMimeType,
  normalizeSiteOrigin,
  resolveSeoDescription,
  resolveSeoTitle,
  resolveShareImage,
  resolveSocialDescription,
  resolveSocialTitle,
  serializeJsonLd,
} from '../../../lib/seo';
import { isSafeImageSrc } from '../../../lib/validation';
import {
  ALLOWED_THEMES,
  type LinkItem,
  type MasterLogo,
  type ProfileData,
  type PublicFontId,
  type ThemeId,
} from '../../../types/cms';

const runtimeConfig = useRuntimeConfig();
const mode = useAppMode();

const { data: asyncPayload, error: asyncError } = await useAsyncData<PublicSpacePayload>(
  'public-profile',
  async () => {
    if (mode.isLocalMode) {
      return getDefaultMockPublicPayload();
    }
    return await $fetch<PublicSpacePayload>('/api/public-profile');
  },
);

const localOverride = ref<PublicSpacePayload | null>(null);
const activePayload = computed<PublicSpacePayload | null>(() =>
  mode.isLocalMode && localOverride.value ? localOverride.value : (asyncPayload.value ?? null),
);

const profile = computed<ProfileData | null>(() => activePayload.value?.profile ?? null);
const links = computed<LinkItem[]>(() => activePayload.value?.links ?? []);
const customLogos = computed<MasterLogo[]>(() => activePayload.value?.customLogos ?? []);
const accentColor = computed<string>(() =>
  normalizeAccentColor(
    profile.value?.accentColor ?? profile.value?.electricAccentColor,
    DEFAULT_ACCENT_COLOR,
  ),
);

const unavailable = computed(() => !mode.isLocalMode && (Boolean(asyncError.value) || !profile.value));
const { resize: resizeSmoothScroll, syncState: syncSmoothScroll } = useSmoothScroll({
  enabled: () => !unavailable.value,
});
const errorMessage = computed(() => {
  if (!asyncError.value) return 'This space is not configured yet.';
  return asyncError.value.statusMessage || asyncError.value.message || 'Public profile is currently unavailable.';
});

const defaultProfileTheme = computed<ThemeId>(() =>
  normalizeTheme(profile.value?.active_theme, 'clean-light'),
);
const visitorThemeOverride = ref<ThemeId | null>(null);
const mounted = ref(false);
const theme = computed<ThemeId>(() => visitorThemeOverride.value || defaultProfileTheme.value);
const cleanLightLayout = computed(() =>
  normalizeCleanLightLayout(profile.value?.cleanLightLayout),
);

const classic = computed(() => theme.value === 'electric');
const wallpaper = useWallpaper(() => theme.value === 'fluent' ? profile.value?.liquidGlass.backgroundImage : null);
const liquidStyle = computed(() => theme.value === 'fluent' && profile.value
  ? glassStyle(profile.value.liquidGlass, wallpaper.value) : undefined);
const publicAccentTokens = computed(() =>
  derivePublicAccentTokens(accentColor.value, theme.value),
);

const activeFontId = computed<PublicFontId>(() => {
  const selected = normalizePublicFont(profile.value?.fontFamily);
  return selected === 'default' ? themeFonts[theme.value] ?? 'default' : selected;
});
const activeFontCss = computed(() => getPublicFontFamilyCss(activeFontId.value));
const activeFontFaceCss = computed(
  () => getPublicFontFaceCss(activeFontId.value) || getThemeDefaultFontFaceCss(theme.value, activeFontId.value),
);
const themeFontStylesheet = computed(() =>
  getThemeDefaultFontStylesheet(theme.value, activeFontId.value),
);

const siteOrigin = computed(() =>
  normalizeSiteOrigin(String(runtimeConfig.public.siteUrl || '')),
);
const canonicalUrl = computed(() => getCanonicalUrl(siteOrigin.value));

const pageTitle = computed(() => resolveSeoTitle(profile.value));
const pageDescription = computed(() => resolveSeoDescription(profile.value));

const socialTitle = computed(() => resolveSocialTitle(profile.value));
const socialDescription = computed(() => resolveSocialDescription(profile.value));
const shareImage = computed(() => resolveShareImage(profile.value, siteOrigin.value));
const profileJsonLd = computed(() =>
  serializeJsonLd(buildProfileJsonLd(profile.value, canonicalUrl.value, siteOrigin.value)),
);

const customFavicon = computed(() => {
  const candidate = (profile.value?.faviconUrl || '').trim();
  return candidate && isSafeImageSrc(candidate, { allowSvg: true }) ? candidate : null;
});

const THEME_ALLOWLIST_JSON = JSON.stringify(ALLOWED_THEMES);

const prePaintThemeScript = mode.isLocalMode
  ? `(function(){try{var a=${THEME_ALLOWLIST_JSON},d=document.documentElement,p=d.getAttribute('data-published-theme')||d.getAttribute('data-theme');var r=localStorage.getItem('cms-profile');if(r){var c=JSON.parse(r);var ct=c&&(c.active_theme||c.activeTheme);if(ct&&a.indexOf(ct)!==-1){p=ct;d.setAttribute('data-published-theme',p);}}var u=localStorage.getItem('user-theme'),b=localStorage.getItem('user-theme-base');if(u&&a.indexOf(u)!==-1&&b===p){d.setAttribute('data-theme',u);return;}if(u){localStorage.removeItem('user-theme');localStorage.removeItem('user-theme-base');}if(p&&a.indexOf(p)!==-1){d.setAttribute('data-theme',p);}}catch(e){}})();`
  : `(function(){try{var a=${THEME_ALLOWLIST_JSON},d=document.documentElement,p=d.getAttribute('data-published-theme')||d.getAttribute('data-theme');var u=localStorage.getItem('user-theme'),b=localStorage.getItem('user-theme-base');if(u&&a.indexOf(u)!==-1&&b===p){d.setAttribute('data-theme',u);return;}if(u){localStorage.removeItem('user-theme');localStorage.removeItem('user-theme-base');}}catch(e){}})();`;

useSeoMeta({
  title: () => pageTitle.value,
  description: () => pageDescription.value,
  themeColor: () => accentColor.value,
  ogType: 'website',
  ogTitle: () => socialTitle.value,
  ogDescription: () => socialDescription.value,
  ogUrl: () => canonicalUrl.value,
  ogSiteName: DEFAULT_SITE_NAME,
  ogLocale: DEFAULT_OG_LOCALE,
  ogImage: () => shareImage.value.url,
  ogImageSecureUrl: () => shareImage.value.secureUrl,
  ogImageType: () => shareImage.value.type as 'image/png' | 'image/jpeg' | 'image/gif' | undefined,
  ogImageWidth: () => shareImage.value.width,
  ogImageHeight: () => shareImage.value.height,
  ogImageAlt: () => shareImage.value.alt,
  twitterCard: 'summary_large_image',
  twitterSite: () => formatTwitterSiteTag(profile.value?.twitterUsername),
  twitterTitle: () => socialTitle.value,
  twitterDescription: () => socialDescription.value,
  twitterImage: () => shareImage.value.url,
  twitterImageAlt: () => shareImage.value.alt,
});

useHead(() => {
  const linksHead: Array<Record<string, string>> = [
    { rel: 'canonical', href: canonicalUrl.value },
    { rel: 'manifest', href: '/site.webmanifest' },
    { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png' },
  ];

  if (customFavicon.value) {
    const customMime = inferImageMimeType(customFavicon.value);
    linksHead.push({
      rel: 'icon',
      ...(customMime ? { type: customMime } : {}),
      href: customFavicon.value,
    });
  } else {
    linksHead.push(
      { rel: 'icon', href: '/favicon.ico', sizes: 'any' },
      { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
      { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-32x32.png' },
      { rel: 'icon', type: 'image/png', sizes: '16x16', href: '/favicon-16x16.png' },
    );
  }

  if (themeFontStylesheet.value) {
    linksHead.push({ rel: 'stylesheet', href: themeFontStylesheet.value });
  }

  const stylesHead: Array<{ key: string; innerHTML: string }> = [];
  if (activeFontFaceCss.value) {
    stylesHead.push({
      key: 'muffyn-public-font-ssr',
      innerHTML: activeFontFaceCss.value,
    });
  }

  const styleDeclarations: string[] = [
    accentTokensToStyleString(publicAccentTokens.value),
  ];
  if (theme.value === 'solarized' && profile.value?.fieldNotes) {
    styleDeclarations.push(fieldNotesStyleToString(profile.value.fieldNotes));
  }
  if (activeFontId.value !== 'default' && activeFontCss.value) {
    styleDeclarations.push(`--public-font-family: ${activeFontCss.value};`);
  }

  const headTheme =
    import.meta.server || mounted.value
      ? theme.value
      : (typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme')) ||
        theme.value;

  const htmlAttrs: Record<string, string | undefined> = {
    'data-theme': headTheme,
    'data-published-theme': defaultProfileTheme.value,
    'data-custom-font': activeFontId.value !== 'default' ? activeFontId.value : undefined,
    style: styleDeclarations.join(' '),
  };

  return {
    htmlAttrs,
    link: linksHead,
    style: stylesHead,
    script: [
      {
        key: 'muffyn-prepaint-theme',
        innerHTML: prePaintThemeScript,
        tagPosition: 'head',
      },
      {
        key: 'muffyn-profile-jsonld',
        type: 'application/ld+json',
        innerHTML: profileJsonLd.value,
      },
    ],
  };
});

const syncDocumentFontAndTheme = () => {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-published-theme', defaultProfileTheme.value);
  document.documentElement.setAttribute('data-theme', theme.value);
  applyAccentTokensToDocument(publicAccentTokens.value);

  if (activeFontId.value !== 'default' && activeFontCss.value) {
    document.documentElement.setAttribute('data-custom-font', activeFontId.value);
    document.documentElement.style.setProperty('--public-font-family', activeFontCss.value);
  } else {
    document.documentElement.removeAttribute('data-custom-font');
    document.documentElement.style.removeProperty('--public-font-family');
    ensureThemeDefaultFontLoaded(theme.value, activeFontId.value);
  }
};

const handleThemeChange = (newTheme: ThemeId) => {
  visitorThemeOverride.value = newTheme;
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem('user-theme', newTheme);
      localStorage.setItem('user-theme-base', defaultProfileTheme.value);
    } catch { /* Keep this session's selection. */ }
  }
  syncDocumentFontAndTheme();
};

const refreshLocalStorage = () => {
  if (!mode.isLocalMode) return;
  localOverride.value = loadLocalPublicPayload();
  try {
    const savedTheme = localStorage.getItem('user-theme') as ThemeId | null;
    const savedBase = localStorage.getItem('user-theme-base') as ThemeId | null;
    if (!savedTheme || !ALLOWED_THEMES.includes(savedTheme) || savedBase !== defaultProfileTheme.value) {
      visitorThemeOverride.value = null;
    }
  } catch { /* Preserve session state on storage error. */ }
  syncDocumentFontAndTheme();
};

const handleStorageChange = (e: StorageEvent) => {
  if (
    mode.isLocalMode &&
    (e.key === 'cms-profile' || e.key === 'cms-links' || e.key === 'muffyn-master-logos')
  ) {
    refreshLocalStorage();
  }
};

watch([theme, activeFontId, accentColor], () => {
  syncDocumentFontAndTheme();
});

watch(unavailable, () => {
  syncSmoothScroll();
});

watch([theme, cleanLightLayout, () => links.value.length], async () => {
  await nextTick();
  resizeSmoothScroll();
});

onMounted(() => {
  if (mode.isLocalMode) {
    refreshLocalStorage();
    window.addEventListener('storage', handleStorageChange);
  }

  writeCachedAccentColor(accentColor.value);

  try {
    const savedTheme = localStorage.getItem('user-theme') as ThemeId | null;
    const savedBase = localStorage.getItem('user-theme-base') as ThemeId | null;
    if (savedTheme && ALLOWED_THEMES.includes(savedTheme) && savedBase === defaultProfileTheme.value) {
      visitorThemeOverride.value = savedTheme;
    } else if (savedTheme || savedBase) {
      localStorage.removeItem('user-theme');
      localStorage.removeItem('user-theme-base');
    }
  } catch { /* Default to the published theme. */ }

  mounted.value = true;
  syncDocumentFontAndTheme();
  requestAnimationFrame(() => {
    document.documentElement.setAttribute('data-theme-ready', 'true');
  });
});

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('storage', handleStorageChange);
  }
  if (typeof document !== 'undefined') {
    document.documentElement.removeAttribute('data-theme-ready');
    document.documentElement.removeAttribute('data-published-theme');
    document.documentElement.removeAttribute('data-custom-font');
    document.documentElement.style.removeProperty('--public-font-family');
    clearAccentTokensFromDocument();
  }
});
</script>

<template>
  <div v-if="unavailable" class="min-h-screen bg-[#f8fafc] flex flex-col items-center justify-center px-6 text-center gap-3">
    <h1 class="text-lg font-bold text-slate-900">Profile Unavailable</h1>
    <p class="text-sm text-slate-600 max-w-md">{{ errorMessage }}</p>
  </div>

  <div
    v-else
    :data-custom-font="activeFontId !== 'default' ? activeFontId : undefined"
    class="public-space min-h-screen w-full relative flex flex-col items-center justify-between pb-12 pt-6"
    :style="liquidStyle"
    :class="{ portfolio: !classic }"
  >
    <div v-if="theme === 'fluent'" aria-hidden="true" class="glass-wall" />
    <!-- Floating Theme Switcher (bottom-right FAB) -->
    <ThemeToggle :currentTheme="theme" :accentColor="accentColor" @theme-change="handleThemeChange" />

    <!-- Main Link-in-Bio Container -->
    <main class="profile-page w-full max-w-5xl px-4 md:px-8 flex-1 flex flex-col items-center">
      <!-- Dynamic Profile Header -->
      <ProfileHeader
        v-if="profile"
        :profile="profile"
        :theme="theme"
        :accentColor="accentColor"
        :customLogos="customLogos"
      />

      <!-- Dynamic Link List -->
      <section :data-layout="(theme === 'clean-light' || theme === 'pitch-dark') ? cleanLightLayout : undefined" :class="['profile-links w-full flex flex-col mb-12 mt-4', theme === 'electric' ? 'gap-0 electric-list' : 'gap-4']">
        <LinkCard
          v-for="link in links"
          :key="link.id"
          :link="link"
          :theme="theme"
          :accentColor="accentColor"
          :customLogos="customLogos"
          :deletedLogoIds="profile?.deletedLogoIds || []"
        />
      </section>
    </main>

    <!-- Dynamic Profile Footer -->
    <ProfileFooter v-if="profile" />
  </div>
</template>

<style scoped src="~/assets/css/pages/index.css"></style>

<style src="~/assets/css/themes/profile.css"></style>
