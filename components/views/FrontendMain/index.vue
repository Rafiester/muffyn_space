<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue';
import profileData from '../../../data/mockData.json';
import ThemeToggle from '../../ui/ThemeToggle/index.vue';
import LinkCard from '../../profile/LinkCard/index.vue';
import ProfileHeader from '../../profile/ProfileHeader/index.vue';
import ProfileFooter from '../../profile/ProfileFooter/index.vue';
import { supabase, hasSupabaseConfig } from '../../../lib/supabase';

type Theme = 'clean-light' | 'pitch-dark' | 'retro' | 'fluent' | 'solarized' | 'electric';

interface SocialCard {
  url: string;
  icon: string;
}

interface Profile {
  name: string;
  title: string;
  bio: string;
  avatar: string;
  meta_title?: string;
  meta_description?: string;
  faviconUrl?: string;
  socials: Record<string, SocialCard | string>;
}

interface LinkItem {
  id: string;
  title: string;
  description: string;
  url: string;
  icon: string;
  featured: boolean;
}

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

const theme = ref<Theme>('clean-light');
const mounted = ref(false);
const profile = ref<Profile | null>(null);
const links = ref<LinkItem[]>([]);
const electricAccentColor = ref<string>('#6366f1');
const loading = ref(true);
const error = ref<string | null>(null);

const isRetro = computed(() => theme.value === 'retro');

const pageTitle = computed(() => {
  const customTitle = (profile.value as any)?.meta_title || profile.value?.socials?.meta_title;
  const name = profile.value?.name || 'Personal Space';
  if (customTitle) {
    return customTitle.includes('|') ? customTitle : `${customTitle} | ${name}`;
  }
  return name;
});
const pageDescription = computed(() => (profile.value as any)?.meta_description || profile.value?.socials?.meta_description || profile.value?.bio || 'Personal links and portfolio.');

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

const handleThemeChange = (newTheme: Theme) => {
  theme.value = newTheme;
  localStorage.setItem('user-theme', newTheme);
  document.documentElement.setAttribute('data-theme', newTheme);
};

const migrateSocials = (rawSocials: any) => {
  if (!rawSocials) return profileData.profile.socials;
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
    "(?:^|; )" + name.replace(/([\.$?*|{}\(\)\[\]\\\/\+^])/g, '\\$1') + "=([^;]*)"
  ));
  return matches ? decodeURIComponent(matches[1]) : null;
};

const safeBase64UrlDecode = (str: string): any => {
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) {
    base64 += '=';
  }
  if (typeof atob === 'function') {
    return JSON.parse(atob(base64));
  } else if (typeof Buffer !== 'undefined') {
    return JSON.parse(Buffer.from(base64, 'base64').toString('utf-8'));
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
  } catch (e) {
    return false;
  }
};

const allowedThemes: Theme[] = ['clean-light', 'pitch-dark', 'retro', 'fluent', 'solarized', 'electric'];

async function loadData() {
  const accessToken = getCookie('admin-access-token');
  const isLocalBypass = checkLocalBypass(accessToken);

  if (!hasSupabaseConfig || !supabase || isLocalBypass) {
    console.log("Supabase credentials not configured or local bypass session active. Loading editable local state.");
    const localProfile = localStorage.getItem('cms-profile');
    const localLinks = localStorage.getItem('cms-links');

    if (localProfile) {
      const parsed = JSON.parse(localProfile);
      profile.value = {
        name: parsed.name || '',
        title: parsed.title || '',
        bio: parsed.bio || '',
        avatar: parsed.avatar || '',
        meta_title: parsed.meta_title || parsed.socials?.meta_title || '',
        meta_description: parsed.meta_description || parsed.socials?.meta_description || '',
        electricAccentColor: parsed.electricAccentColor || parsed.electric_accent_color || '',
        faviconUrl: parsed.faviconUrl || '',
        socials: migrateSocials(parsed.socials)
      } as any;
      const pTheme = parsed.active_theme || parsed.activeTheme;
      if (pTheme && allowedThemes.includes(pTheme)) theme.value = pTheme;
      if (parsed.electricAccentColor || parsed.electric_accent_color) {
        electricAccentColor.value = parsed.electricAccentColor || parsed.electric_accent_color;
      }
    } else {
      profile.value = {
        ...profileData.profile,
        socials: profileData.profile.socials
      } as Profile;
      if (profileData.settings?.activeTheme) theme.value = profileData.settings.activeTheme as Theme;
    }

    if (localLinks) {
      links.value = JSON.parse(localLinks);
    } else {
      links.value = profileData.links;
    }

    if (!electricAccentColor.value && profileData.settings?.electricAccentColor) {
      electricAccentColor.value = profileData.settings.electricAccentColor;
    }
    
    const activeTheme = profile.value?.active_theme || profileData.settings?.activeTheme as Theme;
    const savedTheme = localStorage.getItem('user-theme') as Theme;
    const initialTheme = (savedTheme && allowedThemes.includes(savedTheme))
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
      const mappedProfile: Profile = {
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
      } else if (profileData.settings?.electricAccentColor) {
        electricAccentColor.value = profileData.settings.electricAccentColor;
      }

      // Apply active theme
      const activeTheme = profileDataDb.active_theme as Theme;
      let targetTheme: Theme = 'clean-light';
      const savedTheme = localStorage.getItem('user-theme') as Theme;
      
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
  } catch (err: any) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error("Error loading data from Supabase:", errMsg);
    error.value = errMsg;
    // Fallback
    profile.value = profileData.profile;
    links.value = profileData.links;
    
    const savedTheme = localStorage.getItem('user-theme') as Theme;
    const initialTheme = (savedTheme && allowedThemes.includes(savedTheme)) ? savedTheme : 'clean-light';
    theme.value = initialTheme;
    document.documentElement.setAttribute('data-theme', initialTheme);
  } finally {
    loading.value = false;
    mounted.value = true;
  }
}

let profileChannel: any = null;
let linksChannel: any = null;

const handleStorageChange = (e: StorageEvent) => {
  if (e.key === 'cms-profile' || e.key === 'cms-links' || e.key === 'cms-settings') {
    loadData();
  }
};

onMounted(async () => {
  // 1. Read from localStorage if running outside of CMS context but want to preview
  const savedTheme = localStorage.getItem('user-theme') as Theme;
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
