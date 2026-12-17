<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import type { RealtimeChannel } from '@supabase/supabase-js';
import ThemeToggle from '../../ui/ThemeToggle/index.vue';
import LinkCard from '../../profile/LinkCard/index.vue';
import ProfileHeader from '../../profile/ProfileHeader/index.vue';
import ProfileFooter from '../../profile/ProfileFooter/index.vue';
import { useProfileData } from '../../../composables/useProfileData';
import { normalizeTheme } from '../../../lib/dataNormalizer';
import {
  ensurePublicFontLoaded,
  getPublicFontFamilyCss,
  normalizePublicFont,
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

const { mode, supabase, loadPublicData } = useProfileData();

const theme = ref<ThemeId>('clean-light');
const mounted = ref(false);
const profile = ref<ProfileData | null>(null);
const links = ref<LinkItem[]>([]);
const customLogos = ref<MasterLogo[]>([]);
const electricAccentColor = ref<string>('#6366f1');
const loading = ref(true);
const unavailable = ref(false);
const error = ref<string | null>(null);

const isRetro = computed(() => theme.value === 'retro');
const activeFontId = computed<PublicFontId>(() => normalizePublicFont(profile.value?.fontFamily));

const applyPublicFont = (fontId: PublicFontId) => {
  if (typeof document === 'undefined') return;
  const cssFamily = getPublicFontFamilyCss(fontId);
  if (fontId !== 'default' && cssFamily) {
    ensurePublicFontLoaded(fontId);
    document.documentElement.setAttribute('data-custom-font', fontId);
    document.documentElement.style.setProperty('--public-font-family', cssFamily);
  } else {
    document.documentElement.removeAttribute('data-custom-font');
    document.documentElement.style.removeProperty('--public-font-family');
  }
};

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

useHead({
  title: pageTitle,
  meta: [
    { name: 'description', content: pageDescription }
  ],
  link: [
    { rel: 'icon', type: 'image/x-icon', href: faviconUrl }
  ]
});

const handleThemeChange = (newTheme: ThemeId) => {
  theme.value = newTheme;
  localStorage.setItem('user-theme', newTheme);
  document.documentElement.setAttribute('data-theme', newTheme);
};

async function loadData() {
  loading.value = true;
  error.value = null;

  const result = await loadPublicData();

  if (result.source === 'unavailable') {
    unavailable.value = true;
    error.value = result.error || 'Public profile is currently unavailable.';
    loading.value = false;
    mounted.value = true;
    return;
  }

  unavailable.value = false;
  profile.value = result.profile;
  links.value = result.links;
  customLogos.value = result.customLogos;
  if (result.profile.electricAccentColor) {
    electricAccentColor.value = result.profile.electricAccentColor;
  }
  if (result.error) {
    error.value = result.error;
  }

  const savedTheme = localStorage.getItem('user-theme') as ThemeId | null;
  const targetTheme =
    savedTheme && ALLOWED_THEMES.includes(savedTheme)
      ? savedTheme
      : normalizeTheme(result.profile.active_theme, 'clean-light');

  theme.value = targetTheme;
  document.documentElement.setAttribute('data-theme', targetTheme);
  applyPublicFont(normalizePublicFont(result.profile.fontFamily));

  loading.value = false;
  mounted.value = true;
}

let profileChannel: RealtimeChannel | null = null;
let linksChannel: RealtimeChannel | null = null;

const handleStorageChange = (e: StorageEvent) => {
  if (
    mode.isLocalMode &&
    (e.key === 'cms-profile' || e.key === 'cms-links' || e.key === 'muffyn-master-logos')
  ) {
    loadData();
  }
};

onMounted(async () => {
  const savedTheme = localStorage.getItem('user-theme') as ThemeId | null;
  if (savedTheme && ALLOWED_THEMES.includes(savedTheme)) {
    theme.value = savedTheme;
  }

  await loadData();

  if (mode.isLocalMode) {
    window.addEventListener('storage', handleStorageChange);
  }

  if (mode.isSupabaseActive && supabase) {
    profileChannel = supabase
      .channel('public-profiles-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'profiles' },
        () => {
          loadData();
        }
      )
      .subscribe();

    linksChannel = supabase
      .channel('public-links-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'links' },
        () => {
          loadData();
        }
      )
      .subscribe();
  }
});

onBeforeUnmount(() => {
  window.removeEventListener('storage', handleStorageChange);
  if (typeof document !== 'undefined') {
    document.documentElement.removeAttribute('data-custom-font');
    document.documentElement.style.removeProperty('--public-font-family');
  }
  if (profileChannel && supabase) {
    supabase.removeChannel(profileChannel);
  }
  if (linksChannel && supabase) {
    supabase.removeChannel(linksChannel);
  }
});
</script>

<template>
  <div v-if="!mounted || loading" class="min-h-screen bg-[#f8fafc] flex flex-col items-center justify-center gap-4">
    <div class="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
    <p class="text-xs font-bold uppercase tracking-widest text-slate-400 animate-pulse">Loading Experience...</p>
  </div>

  <div v-else-if="unavailable" class="min-h-screen bg-[#f8fafc] flex flex-col items-center justify-center px-6 text-center gap-3">
    <h1 class="text-lg font-bold text-slate-900">Profile Unavailable</h1>
    <p class="text-sm text-slate-600 max-w-md">{{ error || 'This space is not configured yet.' }}</p>
  </div>

  <div
    v-else
    :data-custom-font="activeFontId !== 'default' ? activeFontId : undefined"
    :class="['public-space min-h-screen w-full relative flex flex-col items-center justify-between pb-12 pt-6 transition-all duration-300', isRetro ? 'retro-grid' : '']"
  >
    <!-- Floating Theme Switcher (bottom-right FAB) -->
    <ThemeToggle :currentTheme="theme" :electricAccentColor="electricAccentColor" @theme-change="handleThemeChange" />

    <!-- Main Link-in-Bio Container -->
    <main class="w-full max-w-4xl px-4 md:px-8 flex-1 flex flex-col items-center">
      <!-- Dynamic Profile Header -->
      <ProfileHeader
        v-if="profile"
        :profile="profile"
        :theme="theme"
        :electricAccentColor="electricAccentColor"
        :customLogos="customLogos"
      />

      <!-- Dynamic Link List -->
      <section :class="['w-full flex flex-col mb-12 mt-4', theme === 'electric' ? 'gap-0 electric-list' : 'gap-4']">
        <LinkCard
          v-for="link in links"
          :key="link.id"
          :link="link"
          :theme="theme"
          :electricAccentColor="electricAccentColor"
          :customLogos="customLogos"
        />
      </section>
    </main>

    <!-- Dynamic Profile Footer -->
    <ProfileFooter v-if="profile" :name="profile.name" :isRetro="isRetro" />
  </div>
</template>

<style scoped src="~/assets/css/pages/index.css"></style>
