<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { glassStyle } from '../../../lib/liquidGlass';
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
  getPublicFontFaceCss,
  getPublicFontFamilyCss,
  getThemeDefaultFontStylesheet,
  normalizePublicFont,
  themeFonts,
} from '../../../lib/publicFonts';
import { isSafeImageSrc } from '../../../lib/validation';
import {
  ALLOWED_THEMES,
  type LinkItem,
  type MasterLogo,
  type ProfileData,
  type PublicFontId,
  type ThemeId,
} from '../../../types/cms';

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
const errorMessage = computed(() => {
  if (!asyncError.value) return 'This space is not configured yet.';
  return asyncError.value.statusMessage || asyncError.value.message || 'Public profile is currently unavailable.';
});

const defaultProfileTheme = computed<ThemeId>(() =>
  normalizeTheme(profile.value?.active_theme, 'clean-light'),
);
const visitorThemeOverride = ref<ThemeId | null>(null);
const theme = computed<ThemeId>(() => visitorThemeOverride.value || defaultProfileTheme.value);
const cleanLightLayout = computed(() =>
  normalizeCleanLightLayout(profile.value?.cleanLightLayout),
);

const classic = computed(() => theme.value === 'electric' || theme.value === 'pitch-dark');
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
const activeFontFaceCss = computed(() => getPublicFontFaceCss(activeFontId.value));
const themeFontStylesheet = computed(() =>
  getThemeDefaultFontStylesheet(theme.value, activeFontId.value),
);

const pageTitle = computed(() => {
  const customTitle = profile.value?.meta_title || profile.value?.socials?.meta_title;
  const name = profile.value?.name || 'Personal Space';
  if (typeof customTitle === 'string' && customTitle) {
    return customTitle.includes('|') ? customTitle : `${customTitle} | ${name}`;
  }
  return name;
});

const pageDescription = computed(() => {
  const customDesc = profile.value?.meta_description || profile.value?.socials?.meta_description;
  return (typeof customDesc === 'string' && customDesc) || profile.value?.bio || 'Personal links and portfolio.';
});

const faviconUrl = computed(() => {
  const candidate = profile.value?.faviconUrl || profile.value?.avatar;
  return candidate && isSafeImageSrc(candidate) ? candidate : '/favicon.ico';
});

useHead(() => {
  const linksHead: Array<Record<string, string>> = [
    { rel: 'icon', type: 'image/x-icon', href: faviconUrl.value },
  ];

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
  if (activeFontId.value !== 'default' && activeFontCss.value) {
    styleDeclarations.push(`--public-font-family: ${activeFontCss.value};`);
  }

  const htmlAttrs: Record<string, string | undefined> = {
    'data-theme': theme.value,
    'data-custom-font': activeFontId.value !== 'default' ? activeFontId.value : undefined,
    style: styleDeclarations.join(' '),
  };

  return {
    title: pageTitle.value,
    htmlAttrs,
    meta: [{ name: 'description', content: pageDescription.value }],
    link: linksHead,
    style: stylesHead,
  };
});

const syncDocumentFontAndTheme = () => {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-theme', theme.value);
  applyAccentTokensToDocument(publicAccentTokens.value);

  if (activeFontId.value !== 'default' && activeFontCss.value) {
    document.documentElement.setAttribute('data-custom-font', activeFontId.value);
    document.documentElement.style.setProperty('--public-font-family', activeFontCss.value);
  } else {
    document.documentElement.removeAttribute('data-custom-font');
    document.documentElement.style.removeProperty('--public-font-family');
  }
};

const handleThemeChange = (newTheme: ThemeId) => {
  visitorThemeOverride.value = newTheme;
  if (typeof window !== 'undefined') {
    try { localStorage.setItem('user-theme', newTheme); } catch { /* Keep this session's selection. */ }
  }
  syncDocumentFontAndTheme();
};

const refreshLocalStorage = () => {
  if (!mode.isLocalMode) return;
  localOverride.value = loadLocalPublicPayload();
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

onMounted(() => {
  if (mode.isLocalMode) {
    refreshLocalStorage();
    window.addEventListener('storage', handleStorageChange);
  }

  writeCachedAccentColor(accentColor.value);

  try {
    const savedTheme = localStorage.getItem('user-theme') as ThemeId | null;
    if (savedTheme && ALLOWED_THEMES.includes(savedTheme)) visitorThemeOverride.value = savedTheme;
  } catch { /* Default to the published theme. */ }

  syncDocumentFontAndTheme();
});

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('storage', handleStorageChange);
  }
  if (typeof document !== 'undefined') {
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
    class="public-space min-h-screen w-full relative flex flex-col items-center justify-between pb-12 pt-6 transition-all duration-300"
    :style="liquidStyle"
    :class="{ portfolio: !classic }"
  >
    <div v-if="theme === 'fluent'" aria-hidden="true" class="glass-wall" />
    <!-- Floating Theme Switcher (bottom-right FAB) -->
    <ThemeToggle :currentTheme="theme" :accentColor="accentColor" @theme-change="handleThemeChange" />

    <!-- Main Link-in-Bio Container -->
    <main class="profile-page w-full max-w-4xl px-4 md:px-8 flex-1 flex flex-col items-center">
      <!-- Dynamic Profile Header -->
      <ProfileHeader
        v-if="profile"
        :profile="profile"
        :theme="theme"
        :accentColor="accentColor"
        :customLogos="customLogos"
      />

      <!-- Dynamic Link List -->
      <section :data-layout="theme === 'clean-light' ? cleanLightLayout : undefined" :class="['profile-links w-full flex flex-col mb-12 mt-4', theme === 'electric' ? 'gap-0 electric-list' : 'gap-4']">
        <LinkCard
          v-for="link in links"
          :key="link.id"
          :link="link"
          :theme="theme"
          :accentColor="accentColor"
          :customLogos="customLogos"
        />
      </section>
    </main>

    <!-- Dynamic Profile Footer -->
    <ProfileFooter v-if="profile" />
  </div>
</template>

<style scoped src="~/assets/css/pages/index.css"></style>

<style src="~/assets/css/themes/profile.css"></style>
