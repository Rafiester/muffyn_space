<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue';
import type { RealtimeChannel } from '@supabase/supabase-js';
import profileData from '../../../data/mockData.json';
import ThemeToggle from '../../ui/ThemeToggle/index.vue';
import LinkCard from '../../profile/LinkCard/index.vue';
import ProfileHeader from '../../profile/ProfileHeader/index.vue';
import ProfileFooter from '../../profile/ProfileFooter/index.vue';
import { supabase, hasSupabaseConfig } from '../../../lib/supabase';
import type { LinkItem, ProfileData, SocialsMap, ThemeId } from '../../../types/cms';

interface MockDataShape {
  profile: ProfileData;
  settings?: {
    electricAccentColor?: string;
    activeTheme?: ThemeId;
  };
  links: LinkItem[];
}

const typedMockData = profileData as MockDataShape;

interface DbLink {
  id: string;
  title: string;
  description?: string;
  url: string;
  icon_name: string;
  is_active: boolean;
  sort_order: number;
  featured?: boolean;
}

const theme = ref<ThemeId>('clean-light');
const mounted = ref(false);
const profile = ref<ProfileData | null>(null);
const links = ref<LinkItem[]>([]);
const electricAccentColor = ref<string>('#6366f1');
const loading = ref(true);
const error = ref<string | null>(null);

const isRetro = computed(() => theme.value === 'retro');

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
  return profile.value?.faviconUrl || profile.value?.avatar || '/favicon.ico';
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

interface LegacySocialsShape {
  github?: string;
  twitter?: string;
  linkedin?: string;
  email?: string;
  meta_title?: string | null;
  meta_description?: string | null;
  card1?: unknown;
  card2?: unknown;
}

const migrateSocials = (rawSocials: (SocialsMap & LegacySocialsShape) | null | undefined): SocialsMap => {
  if (!rawSocials) return typedMockData.profile.socials;
  if (rawSocials.card1 || rawSocials.card2 || typeof rawSocials.github === 'undefined') {
    return rawSocials;
  }
  // Migrate old flat structure
  return {
    card1: { url: rawSocials.github || '', icon: 'github' },
    card2: { url: rawSocials.twitter || '', icon: 'twitter' },
    card3: { url: rawSocials.linkedin || '', icon: 'linkedin' },
    card4: { url: rawSocials.email || '', icon: 'email' },
    meta_title: rawSocials.meta_title,
    meta_description: rawSocials.meta_description
  };
};

const getCookie = (name: string): string | null => {
  if (typeof window === 'undefined') return null;
  const matches = document.cookie.match(new RegExp(
    "(?:^|; )" + name.replace(/([.$?*|{}()[\]\\/+^])/g, '\\$1') + "=([^;]*)"
  ));
  return matches ? decodeURIComponent(matches[1]) : null;
};

const safeBase64UrlDecode = (str: string): { sub?: string } => {
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) {
    base64 += '=';
  }
  if (typeof atob === 'function') {
    return JSON.parse(atob(base64)) as { sub?: string };
  } else if (typeof Buffer !== 'undefined') {
    return JSON.parse(Buffer.from(base64, 'base64').toString('utf-8')) as { sub?: string };
  }
  throw new Error("Base64 decoding not supported in this environment");
};

const checkLocalBypass = (token: string | null): boolean => {
  if (!token) return false;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const decoded = safeBase64UrlDecode(parts[1]);
    return decoded.sub === 'local-admin-uid-12345';
  } catch (_e) {
    return false;
  }
};

const allowedThemes: ThemeId[] = ['clean-light', 'pitch-dark', 'retro', 'fluent', 'solarized', 'electric'];

async function loadData() {
  const accessToken = getCookie('admin-access-token');
  const isLocalBypass = checkLocalBypass(accessToken);

  if (!hasSupabaseConfig || !supabase || isLocalBypass) {
    console.log("Supabase credentials not configured or local bypass session active. Loading editable local state.");
    const localProfile = localStorage.getItem('cms-profile');
    const localLinks = localStorage.getItem('cms-links');

    if (localProfile) {
      const parsed = JSON.parse(localProfile);
      const pTheme = (parsed.active_theme || parsed.activeTheme) as ThemeId | undefined;
      profile.value = {
        name: parsed.name || '',
        title: parsed.title || '',
        bio: parsed.bio || '',
        avatar: parsed.avatar || '',
        active_theme: pTheme && allowedThemes.includes(pTheme) ? pTheme : undefined,
        meta_title: parsed.meta_title || parsed.socials?.meta_title || '',
        meta_description: parsed.meta_description || parsed.socials?.meta_description || '',
        electricAccentColor: parsed.electricAccentColor || parsed.electric_accent_color || '',
        faviconUrl: parsed.faviconUrl || '',
        socials: migrateSocials(parsed.socials)
      };
      if (pTheme && allowedThemes.includes(pTheme)) theme.value = pTheme;
      if (parsed.electricAccentColor || parsed.electric_accent_color) {
        electricAccentColor.value = parsed.electricAccentColor || parsed.electric_accent_color;
      }
    } else {
      profile.value = {
        ...typedMockData.profile,
        socials: typedMockData.profile.socials
      };
      if (typedMockData.settings?.activeTheme) theme.value = typedMockData.settings.activeTheme;
    }

    if (localLinks) {
      links.value = JSON.parse(localLinks) as LinkItem[];
    } else {
      links.value = typedMockData.links;
    }

    if (!electricAccentColor.value && typedMockData.settings?.electricAccentColor) {
      electricAccentColor.value = typedMockData.settings.electricAccentColor;
    }
    
    const activeTheme = profile.value?.active_theme || typedMockData.settings?.activeTheme;
    const savedTheme = localStorage.getItem('user-theme') as ThemeId | null;
    const initialTheme: ThemeId = (savedTheme && allowedThemes.includes(savedTheme))
      ? savedTheme
      : (activeTheme && allowedThemes.includes(activeTheme))
        ? activeTheme
        : 'clean-light';
    theme.value = initialTheme;
    document.documentElement.setAttribute('data-theme', initialTheme);
    
    loading.value = false;
    mounted.value = true;
    return;
  }

  try {
    loading.value = true;
    // Fetch the active profile
    const { data: profileDataDb, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .limit(1)
      .single();

    if (profileError) throw profileError;

    if (profileDataDb) {
      const mappedProfile: ProfileData = {
        name: profileDataDb.display_name,
        title: profileDataDb.title || 'Creative Technologist',
        bio: profileDataDb.bio,
        avatar: profileDataDb.avatar_url,
        meta_title: profileDataDb.socials?.meta_title || '',
        meta_description: profileDataDb.socials?.meta_description || '',
        faviconUrl: profileDataDb.socials?.favicon_url || '',
        socials: migrateSocials(profileDataDb.socials),
      };
      profile.value = mappedProfile;

      if (profileDataDb.electric_accent_color) {
        electricAccentColor.value = profileDataDb.electric_accent_color;
      } else if (typedMockData.settings?.electricAccentColor) {
        electricAccentColor.value = typedMockData.settings.electricAccentColor;
      }

      // Apply active theme
      const activeTheme = profileDataDb.active_theme as ThemeId;
      let targetTheme: ThemeId = 'clean-light';
      const savedTheme = localStorage.getItem('user-theme') as ThemeId | null;
      
      if (savedTheme && allowedThemes.includes(savedTheme)) {
        targetTheme = savedTheme;
      } else if (activeTheme && allowedThemes.includes(activeTheme)) {
        targetTheme = activeTheme;
      }
      
      theme.value = targetTheme;
      document.documentElement.setAttribute('data-theme', targetTheme);

      // Fetch active links
      const { data: linksDataDb, error: linksError } = await supabase
        .from('links')
        .select('*')
        .eq('profile_id', profileDataDb.id)
        .eq('is_active', true)
        .order('sort_order', { ascending: true });

      if (linksError) throw linksError;

      if (linksDataDb) {
        const mappedLinks = (linksDataDb as DbLink[]).map((link: DbLink) => ({
          id: link.id,
          title: link.title,
          description: link.description || '',
          url: link.url,
          icon: link.icon_name,
          featured: link.featured || false
        }));
        links.value = mappedLinks;
      }
    }
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error("Error loading data from Supabase:", errMsg);
    error.value = errMsg;
    // Fallback
    profile.value = typedMockData.profile;
    links.value = typedMockData.links;
    
    const savedTheme = localStorage.getItem('user-theme') as ThemeId | null;
    const initialTheme: ThemeId = (savedTheme && allowedThemes.includes(savedTheme)) ? savedTheme : 'clean-light';
    theme.value = initialTheme;
    document.documentElement.setAttribute('data-theme', initialTheme);
  } finally {
    loading.value = false;
    mounted.value = true;
  }
}

let profileChannel: RealtimeChannel | null = null;
let linksChannel: RealtimeChannel | null = null;

const handleStorageChange = (e: StorageEvent) => {
  if (e.key === 'cms-profile' || e.key === 'cms-links' || e.key === 'cms-settings') {
    loadData();
  }
};

onMounted(async () => {
  // 1. Read from localStorage if running outside of CMS context but want to preview
  const savedTheme = localStorage.getItem('user-theme') as ThemeId | null;
  if (savedTheme && allowedThemes.includes(savedTheme)) {
    theme.value = savedTheme;
  }

  // Load initial data
  await loadData();

  // Listen to storage events (offline/local mode synchronization across tabs)
  window.addEventListener('storage', handleStorageChange);

  // Subscribe to Supabase Realtime changes if configured
  if (hasSupabaseConfig && supabase) {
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
  if (profileChannel) {
    supabase?.removeChannel(profileChannel);
  }
  if (linksChannel) {
    supabase?.removeChannel(linksChannel);
  }
});
</script>

<template>
  <div v-if="!mounted || loading" class="min-h-screen bg-[#f8fafc] flex flex-col items-center justify-center gap-4">
    <div class="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
    <p class="text-xs font-bold uppercase tracking-widest text-slate-400 animate-pulse">Loading Experience...</p>
  </div>
  
  <div v-else :class="['min-h-screen w-full relative flex flex-col items-center justify-between pb-12 pt-6 transition-all duration-300', isRetro ? 'retro-grid' : '']">
    <!-- Floating Theme Switcher (bottom-right FAB) -->
    <ThemeToggle :currentTheme="theme" :electricAccentColor="electricAccentColor" @theme-change="handleThemeChange" />

    <!-- Main Link-in-Bio Container -->
    <main class="w-full max-w-4xl px-4 md:px-8 flex-1 flex flex-col items-center">
      <!-- Dynamic Profile Header -->
      <ProfileHeader v-if="profile" :profile="profile" :theme="theme" :electricAccentColor="electricAccentColor" />

      <!-- Dynamic Link List -->
      <section :class="['w-full flex flex-col mb-12 mt-4', theme === 'electric' ? 'gap-0 electric-list' : 'gap-4']">
        <LinkCard v-for="link in links" :key="link.id" :link="link" :theme="theme" :electricAccentColor="electricAccentColor" />
      </section>
    </main>

    <!-- Dynamic Profile Footer -->
    <ProfileFooter v-if="profile" :name="profile.name" :isRetro="isRetro" />
  </div>
</template>

<style scoped src="~/assets/css/pages/index.css"></style>
