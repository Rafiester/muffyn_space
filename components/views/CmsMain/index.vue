<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, computed } from 'vue';
import profileData from '../../../data/mockData.json';
import { supabase, hasSupabaseConfig } from '../../../lib/supabase';
import type { CmsSettings, LinkItem, ProfileData, SocialsMap, ThemeId, UserRole } from '../../../types/cms';

type TabType = 'dashboard' | 'home' | 'about' | 'settings' | 'users';

interface DbLinkItem {
  id: string;
  title: string;
  description?: string;
  url: string;
  icon_name?: string;
  featured?: boolean;
  is_active?: boolean;
}

const router = useRouter();
const mounted = ref(false);
const loading = ref(true);
const saving = ref(false);
const toast = ref<{ message: string; type: 'success' | 'error' } | null>(null);
const mobileSidebarOpen = ref(false);

// Tab State
const activeTab = ref<TabType>('dashboard');

interface LegacySocialsShape {
  github?: string;
  twitter?: string;
  linkedin?: string;
  email?: string;
  meta_title?: string | null;
  meta_description?: string | null;
  favicon_url?: string | null;
  card1?: unknown;
  card2?: unknown;
}

const migrateSocials = (rawSocials: (SocialsMap & LegacySocialsShape) | null | undefined): SocialsMap => {
  if (!rawSocials) return profileData.profile.socials;
  if (rawSocials.card1 || rawSocials.card2 || typeof rawSocials.github === 'undefined') {
    return rawSocials;
  }
  return {
    card1: { url: rawSocials.github || '', icon: 'github' },
    card2: { url: rawSocials.twitter || '', icon: 'twitter' },
    card3: { url: rawSocials.linkedin || '', icon: 'linkedin' },
    card4: { url: rawSocials.email || '', icon: 'email' },
    meta_title: rawSocials.meta_title,
    meta_description: rawSocials.meta_description
  };
};

// Profile State
const profile = ref<ProfileData>({
  name: '',
  title: '',
  bio: '',
  avatar: '',
  active_theme: 'clean-light',
  meta_title: '',
  meta_description: '',
  electricAccentColor: '',
  socials: migrateSocials(null)
});

const faviconUrl = computed(() => {
  return profile.value?.faviconUrl || profile.value?.avatar || '/favicon.ico';
});

useHead({
  title: 'CMS Space',
  htmlAttrs: {
    style: 'background-color: #1e1d23 !important;'
  },
  bodyAttrs: {
    style: 'background-color: #1e1d23 !important;'
  },
  meta: [
    {
      name: 'theme-color',
      content: '#1e1d23'
    }
  ],
  link: [
    { rel: 'icon', type: 'image/x-icon', href: faviconUrl }
  ]
});

// Links State
const links = ref<LinkItem[]>([]);
const profileId = ref<string | null>(null);

const totalLinksCount = computed(() => links.value.length);
const activeLinksCount = computed(() => links.value.filter(l => l.is_active !== false).length);

const currentUserEmail = ref<string | null>(null);
const currentUserRole = ref<UserRole>('Admin');
const lastLoginTime = ref<string | null>(null);
const loginHistory = ref<{ role: string; email: string; timestamp: string }[]>([]);

const formatSessionTimeOnly = (isoString: string) => {
  try {
    const date = new Date(isoString);
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    
    let tz = 'WIB';
    try {
      const parts = new Intl.DateTimeFormat('en-US', { timeZoneName: 'short' }).formatToParts(date);
      const tzPart = parts.find(p => p.type === 'timeZoneName');
      if (tzPart) {
        tz = tzPart.value;
      }
    } catch (_e) {
      // Fallback to default timezone label
    }

    const todayStr = new Date().toDateString();
    if (date.toDateString() === todayStr) {
      return `Today at ${hours}.${minutes} ${tz}`;
    } else {
      const day = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      return `${day}, ${hours}.${minutes} ${tz}`;
    }
  } catch (_e) {
    return 'N/A';
  }
};

// Universal Delete Modal State
const deleteTargetIndex = ref<number | null>(null);

// Utility to show toasts
const showToast = (message: string, type: 'success' | 'error') => {
  toast.value = { message, type };
  setTimeout(() => {
    toast.value = null;
  }, 3000);
};

const getCookie = (name: string): string | null => {
  if (typeof window === 'undefined') return null;
  const matches = document.cookie.match(new RegExp(
    "(?:^|; )" + name.replace(/([.$?*|{}()[\]\\/+^])/g, '\\$1') + "=([^;]*)"
  ));
  return matches ? decodeURIComponent(matches[1]) : null;
};

const deleteCookie = (name: string) => {
  if (typeof window !== 'undefined') {
    document.cookie = `${name}=; path=/; max-age=0; SameSite=Lax; Secure`;
  }
};

const safeBase64UrlDecode = (str: string): { exp?: number; sub?: string } => {
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) {
    base64 += '=';
  }
  if (typeof atob === 'function') {
    return JSON.parse(atob(base64)) as { exp?: number; sub?: string };
  } else if (typeof Buffer !== 'undefined') {
    return JSON.parse(Buffer.from(base64, 'base64').toString('utf-8')) as { exp?: number; sub?: string };
  }
  throw new Error("Base64 decoding not supported in this environment");
};

const isTokenExpired = (token: string | null): boolean => {
  if (!token) return true;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    const decoded = safeBase64UrlDecode(parts[1]);
    if (decoded.exp) {
      const now = Math.floor(Date.now() / 1000);
      return decoded.exp < now;
    }
    return false;
  } catch (_e) {
    return true;
  }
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

let expiryCheckInterval: ReturnType<typeof setInterval> | null = null;

// Authentication & Initial Load
onMounted(async () => {
  if (typeof window !== 'undefined') {
    lastLoginTime.value = localStorage.getItem('cms-prev-login');
    const savedHistory = localStorage.getItem('cms-login-history');
    if (savedHistory) {
      loginHistory.value = JSON.parse(savedHistory);
    } else {
      loginHistory.value = [
        { role: 'Super Admin', email: 'superadmin@example.com', timestamp: new Date().toISOString() }
      ];
    }
  }

  const accessToken = getCookie('admin-access-token');
  const isAuthed = !!accessToken && !isTokenExpired(accessToken);
  if (!isAuthed) {
    handleLogout();
    return;
  }

  // Set up periodic interval check to detect token removal or expiration in real-time
  expiryCheckInterval = setInterval(() => {
    const currentToken = getCookie('admin-access-token');
    if (isTokenExpired(currentToken)) {
      showToast('Session expired. Redirecting to login...', 'error');
      setTimeout(() => {
        handleLogout();
      }, 1500);
    }
  }, 5000);

  if (hasSupabaseConfig && supabase) {
    const accessToken = getCookie('admin-access-token');
    const refreshToken = getCookie('admin-refresh-token');
    const isLocalBypass = checkLocalBypass(accessToken);
    if (accessToken && refreshToken && !isLocalBypass) {
      try {
        const { error: sessionErr } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken
        });
        if (sessionErr) {
          console.warn("Supabase session restore failed:", sessionErr.message);
          // If the JWT token signature is invalid, clear cookies and redirect to login
          if (sessionErr.message.includes("JWT") || sessionErr.message.includes("signature") || sessionErr.message.includes("invalid")) {
            deleteCookie('admin-access-token');
            deleteCookie('admin-refresh-token');
            router.push('/th3w3b4dm1n/login');
            return;
          }
        }
      } catch (e: unknown) {
        console.error("Error setting Supabase session on mount:", e);
      }
    }
  }

  async function loadCMSData() {
    const accessToken = getCookie('admin-access-token');
    const isLocalBypass = checkLocalBypass(accessToken);

    if (!hasSupabaseConfig || !supabase || isLocalBypass) {
      currentUserEmail.value = 'superadmin@example.com';
      currentUserRole.value = 'Super Admin';
      console.log("Supabase not active or local bypass session. Loading editable local state.");
      const localProfile = localStorage.getItem('cms-profile');
      const localLinks = localStorage.getItem('cms-links');

      if (localProfile) {
        const parsed = JSON.parse(localProfile);
        profile.value = {
          name: parsed.name || '',
          title: parsed.title || '',
          bio: parsed.bio || '',
          avatar: parsed.avatar || '',
          active_theme: parsed.active_theme || parsed.activeTheme || 'clean-light',
          meta_title: parsed.meta_title || '',
          meta_description: parsed.meta_description || '',
          electricAccentColor: parsed.electricAccentColor || undefined,
          faviconUrl: parsed.faviconUrl || '',
          socials: migrateSocials(parsed.socials)
        };
      } else {
        profile.value = {
          ...profileData.profile,
          active_theme: 'clean-light',
          meta_title: '',
          meta_description: '',
          electricAccentColor: profileData.settings?.electricAccentColor || undefined,
          faviconUrl: '',
          socials: migrateSocials(profileData.profile.socials)
        } as ProfileData;
      }

      if (localLinks) {
        links.value = JSON.parse(localLinks);
      } else {
        links.value = profileData.links.map(l => ({ ...l, is_active: true }));
      }
      loading.value = false;
      mounted.value = true;
      return;
    }

    try {
      // 1. Fetch authenticated user details and their CMS Role
      const { data: { user } } = await supabase.auth.getUser();
      if (user && user.email) {
        currentUserEmail.value = user.email;
        const { data: userData } = await supabase
          .from('cms_users')
          .select('role')
          .eq('email', user.email.toLowerCase().trim())
          .maybeSingle();

        if (userData) {
          currentUserRole.value = userData.role as 'Super Admin' | 'Admin';
        } else {
          // If no users exist, promote the first logged-in user to Super Admin
          const { count } = await supabase
            .from('cms_users')
            .select('*', { count: 'exact', head: true });

          if (count === 0) {
            currentUserRole.value = 'Super Admin';
            await supabase.from('cms_users').insert({
              email: user.email.toLowerCase().trim(),
              role: 'Super Admin'
            });
          } else {
            currentUserRole.value = 'Admin';
          }
        }
      }

      interface DbProfileRow {
        id: string;
        display_name?: string;
        title?: string;
        bio?: string;
        avatar_url?: string;
        active_theme?: ThemeId;
        electric_accent_color?: string;
        socials?: SocialsMap & LegacySocialsShape;
      }
      let dbProfile: DbProfileRow | null = null;
      const { data, error: profileErr } = await supabase
        .from('profiles')
        .select('*')
        .maybeSingle();

      if (profileErr) {
        throw profileErr;
      }

      if (!data) {
        // Query returned no rows. Auto-create a profile row for the authenticated user.
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          console.log("No profile row found on load. Creating default profile row for:", user.id);
          const { error: insertErr } = await supabase
            .from('profiles')
            .insert({
              id: user.id,
              display_name: 'New User',
              title: 'Creative Technologist',
              bio: '',
              avatar_url: ''
            });
          if (insertErr) throw insertErr;

          // Re-fetch the newly created profile
          const { data: reFetchedProfile, error: fetchErr } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', user.id)
            .single();

          if (fetchErr) throw fetchErr;
          dbProfile = reFetchedProfile;
        } else {
          throw new Error("No active user session found to create profile.");
        }
      } else {
        dbProfile = data;
      }

      if (dbProfile) {
        profileId.value = dbProfile.id;
        const rawSocials = dbProfile.socials || {};
        profile.value = {
          name: dbProfile.display_name || '',
          title: dbProfile.title || '',
          bio: dbProfile.bio || '',
          avatar: dbProfile.avatar_url || '',
          active_theme: dbProfile.active_theme || 'clean-light',
          meta_title: rawSocials.meta_title || '',
          meta_description: rawSocials.meta_description || '',
          electricAccentColor: dbProfile.electric_accent_color || profileData.settings?.electricAccentColor || undefined,
          faviconUrl: rawSocials.favicon_url || '',
          socials: migrateSocials(rawSocials)
        };

        const { data: dbLinks, error: linksErr } = await supabase
          .from('links')
          .select('*')
          .eq('profile_id', dbProfile.id)
          .order('sort_order', { ascending: true });

        if (linksErr) throw linksErr;

        if (dbLinks) {
          links.value = (dbLinks as DbLinkItem[]).map(link => ({
            id: link.id,
            title: link.title || '',
            description: link.description || '',
            url: link.url || '',
            icon: link.icon_name || 'globe',
            featured: link.featured || false,
            is_active: link.is_active !== false
          }));
        }
      }
    } catch (err: unknown) {
      console.error("Supabase load error detail:", err);
      const errObj = (typeof err === 'object' && err !== null ? err : {}) as Record<string, unknown>;
      let errMsg = 'Unknown error';
      if (err) {
        if (typeof err === 'string') {
          errMsg = err;
        } else if (typeof errObj.message === 'string') {
          errMsg = errObj.message;
          if (errObj.details) errMsg += ` (${String(errObj.details)})`;
        } else if (typeof errObj.error_description === 'string') {
          errMsg = errObj.error_description;
        } else {
          try {
            const keys = Object.keys(errObj);
            if (keys.length > 0) {
              errMsg = keys.map(k => `${k}: ${typeof errObj[k] === 'object' ? JSON.stringify(errObj[k]) : String(errObj[k])}`).join(', ');
            } else {
              errMsg = String(err);
            }
          } catch (_e) {
            errMsg = String(err);
          }
        }
      }
      showToast(`Failed loading Supabase data: ${errMsg}`, 'error');
      
      const localProfile = localStorage.getItem('cms-profile');
      const localLinks = localStorage.getItem('cms-links');

      if (localProfile) {
        const parsed = JSON.parse(localProfile);
        profile.value = {
          name: parsed.name || '',
          title: parsed.title || '',
          bio: parsed.bio || '',
          avatar: parsed.avatar || '',
          active_theme: parsed.active_theme || parsed.activeTheme || 'clean-light',
          meta_title: parsed.meta_title || '',
          meta_description: parsed.meta_description || '',
          electricAccentColor: parsed.electricAccentColor || undefined,
          faviconUrl: parsed.faviconUrl || '',
          socials: migrateSocials(parsed.socials)
        };
      } else {
        profile.value = {
          ...profileData.profile,
          active_theme: 'clean-light',
          meta_title: '',
          meta_description: '',
          electricAccentColor: profileData.settings?.electricAccentColor || undefined,
          faviconUrl: '',
          socials: migrateSocials(profileData.profile.socials)
        } as ProfileData;
      }

      if (localLinks) {
        links.value = JSON.parse(localLinks);
      } else {
        links.value = profileData.links.map(l => ({ ...l, is_active: true }));
      }
    } finally {
      loading.value = false;
      mounted.value = true;
    }
  }

  loadCMSData();
});

// Handle updates to profile fields
const handleProfileChange = (key: keyof ProfileData, value: ProfileData[keyof ProfileData]) => {
  profile.value = {
    ...profile.value,
    [key]: value
  };
};

// Handle updates to settings fields (theme & meta & favicon)
const handleSettingsChange = (
  key: keyof CmsSettings,
  value: string
) => {
  profile.value = {
    ...profile.value,
    [key]: value
  };
};

// Handle updates to socials
const handleSocialChange = (key: string, value: SocialsMap[string]) => {
  profile.value = {
    ...profile.value,
    socials: {
      ...profile.value.socials,
      [key]: value
    }
  };
};

// Handle changes to a specific link
const handleLinkChange = (index: number, key: keyof LinkItem, value: LinkItem[keyof LinkItem]) => {
  const updated = [...links.value];
  updated[index] = {
    ...updated[index],
    [key]: value
  };
  links.value = updated;
};

// Add a new link
const addLink = () => {
  const newLink: LinkItem = {
    id: `new-${Date.now()}`,
    title: 'New Link Title',
    description: '',
    url: 'https://',
    icon: 'globe',
    featured: false,
    is_active: true
  };
  links.value = [...links.value, newLink];
};

// Trigger Confirmation Delete
const triggerDeleteConfirm = (index: number) => {
  deleteTargetIndex.value = index;
};

// Confirm delete handler
const executeDeleteLink = () => {
  if (deleteTargetIndex.value !== null) {
    links.value = links.value.filter((_, i) => i !== deleteTargetIndex.value);
    deleteTargetIndex.value = null;
  }
};

// Save changes to database or local state
const saveAllChanges = async () => {
  saving.value = true;
  
  const accessToken = getCookie('admin-access-token');
  const isLocalBypass = checkLocalBypass(accessToken);

  // If Supabase is active but no profile ID is loaded, attempt to resolve or create it dynamically using the authenticated user session
  if (hasSupabaseConfig && supabase && !isLocalBypass && !profileId.value) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        profileId.value = user.id;
        
        // Ensure profile row exists in the database
        const { data: existingProfile, error: checkErr } = await supabase
          .from('profiles')
          .select('id')
          .eq('id', user.id)
          .maybeSingle();
          
        if (!checkErr && !existingProfile) {
          console.log("No profile row found in DB for user. Creating default profile row.");
          const { error: insertErr } = await supabase
            .from('profiles')
            .insert({
              id: user.id,
              display_name: profile.value.name || 'New User',
              title: profile.value.title || 'Creative Technologist',
              bio: profile.value.bio || '',
              avatar_url: profile.value.avatar || ''
            });
          if (insertErr) throw insertErr;
        }
      }
    } catch (e: unknown) {
      console.error("Failed to dynamically load or create profile ID:", e instanceof Error ? e.message : String(e));
    }
  }

  if (!hasSupabaseConfig || !supabase || isLocalBypass || !profileId.value) {
    console.log("Supabase not active or local bypass session. Saving to localStorage.");
    localStorage.setItem('cms-profile', JSON.stringify(profile.value));
    localStorage.setItem('cms-links', JSON.stringify(links.value));
    showToast('Offline Changes Saved Successfully!', 'success');
    saving.value = false;
    return;
  }

  try {
    if (!profileId.value) throw new Error("No active profile ID loaded.");

    const updatedSocials = {
      ...profile.value.socials,
      meta_title: profile.value.meta_title || null,
      meta_description: profile.value.meta_description || null,
      favicon_url: profile.value.faviconUrl || null
    };

    const { error: profileUpdateErr } = await supabase
      .from('profiles')
      .update({
        display_name: profile.value.name,
        title: profile.value.title,
        bio: profile.value.bio,
        avatar_url: profile.value.avatar,
        active_theme: profile.value.active_theme,
        electric_accent_color: profile.value.electricAccentColor || null,
        socials: updatedSocials
      })
      .eq('id', profileId.value);

    if (profileUpdateErr) throw profileUpdateErr;

    const { data: dbLinks, error: fetchErr } = await supabase
      .from('links')
      .select('id')
      .eq('profile_id', profileId.value);

    if (fetchErr) throw fetchErr;

    const dbLinkIds = dbLinks?.map(l => l.id) || [];
    const currentLinkIds = links.value.map(l => l.id).filter(id => !id.startsWith('new-'));
    const idsToDelete = dbLinkIds.filter(id => !currentLinkIds.includes(id));

    if (idsToDelete.length > 0) {
      const { error: deleteErr } = await supabase
        .from('links')
        .delete()
        .in('id', idsToDelete);

      if (deleteErr) throw deleteErr;
    }

    for (let i = 0; i < links.value.length; i++) {
      const link = links.value[i];
      const payload = {
        profile_id: profileId.value,
        title: link.title,
        description: link.description || null,
        url: link.url,
        icon_name: link.icon,
        featured: link.featured,
        is_active: link.is_active !== false,
        sort_order: i
      };

      if (link.id.startsWith('new-')) {
        const { error: insertErr } = await supabase
          .from('links')
          .insert(payload);
        if (insertErr) throw insertErr;
      } else {
        const { error: updateErr } = await supabase
          .from('links')
          .update(payload)
          .eq('id', link.id);
        if (updateErr) throw updateErr;
      }
    }

    showToast('All CMS Changes Published Successfully!', 'success');

    const { data: refreshedLinks, error: refreshErr } = await supabase
      .from('links')
      .select('*')
      .eq('profile_id', profileId.value)
      .order('sort_order', { ascending: true });

    if (!refreshErr && refreshedLinks) {
      links.value = (refreshedLinks as DbLinkItem[]).map(link => ({
        id: link.id,
        title: link.title || '',
        description: link.description || '',
        url: link.url || '',
        icon: link.icon_name || 'globe',
        featured: link.featured || false,
        is_active: link.is_active !== false
      }));
    }
  } catch (err: unknown) {
    console.error("Supabase save error detail:", err);
    const errObj = (typeof err === 'object' && err !== null ? err : {}) as Record<string, unknown>;
    let errMsg = 'Unknown error';
    if (err) {
      if (typeof err === 'string') {
        errMsg = err;
      } else if (typeof errObj.message === 'string') {
        errMsg = errObj.message;
        if (errObj.details) errMsg += ` (${String(errObj.details)})`;
      } else if (typeof errObj.error_description === 'string') {
        errMsg = errObj.error_description;
      } else {
        try {
          const keys = Object.keys(errObj);
          if (keys.length > 0) {
            errMsg = keys.map(k => `${k}: ${typeof errObj[k] === 'object' ? JSON.stringify(errObj[k]) : String(errObj[k])}`).join(', ');
          } else {
            errMsg = String(err);
          }
        } catch (_e) {
          errMsg = String(err);
        }
      }
    }
    showToast(`Failed to publish changes: ${errMsg}`, 'error');
  } finally {
    saving.value = false;
  }
};

const handleLogout = () => {
  if (expiryCheckInterval) {
    clearInterval(expiryCheckInterval);
  }
  localStorage.removeItem('admin-session');
  deleteCookie('admin-access-token');
  deleteCookie('admin-refresh-token');
  router.push('/th3w3b4dm1n/login');
};

onBeforeUnmount(() => {
  if (expiryCheckInterval) {
    clearInterval(expiryCheckInterval);
  }
});
</script>

<template>
  <div v-if="!mounted || loading" class="min-h-screen bg-[#1e1d23] flex flex-col items-center justify-center gap-4">
    <div class="w-10 h-10 border-4 border-[#af413c] border-t-transparent rounded-full animate-spin"></div>
    <p class="text-xs font-bold uppercase tracking-widest text-white/30 animate-pulse">Loading CMS Panel...</p>
  </div>

  <div v-else class="min-h-screen bg-[#1e1d23] text-slate-100 flex font-sans">
    <!-- Toast Alert -->
    <div v-if="toast" class="fixed top-6 left-1/2 -translate-x-1/2 z-50 animate-bounce">
      <div :class="['px-5 py-3 rounded-xl border text-xs font-bold shadow-2xl flex items-center gap-2', toast.type === 'success' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-rose-500/10 border-rose-500/20 text-rose-400']">
        <span>{{ toast.message }}</span>
      </div>
    </div>

    <!-- Screen-Level Delete Confirmation Modal -->
    <Teleport to="body">
      <div v-if="deleteTargetIndex !== null" class="fixed inset-0 z-50 flex items-center justify-center p-4">
        <!-- Fluent backdrop -->
        <div 
          class="fixed inset-0 bg-[#090a0f]/80 backdrop-blur-sm transition-opacity duration-300"
          @click="deleteTargetIndex = null"
        />

        <!-- Modal Dialog Card -->
        <div class="bg-[#1e1d23] border border-white/[0.04] rounded-2xl w-full max-w-sm p-6 shadow-2xl relative z-10 animate-fadeIn text-center">
          <div class="w-12 h-12 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center mx-auto mb-4">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="w-6 h-6">
              <path stroke-linecap="round" stroke-linejoin="round" d="m14.74 9-.34 9m-4.72 0-.34-9m9.96-3.243a3.003 3.003 0 0 0-3-2.731H12h-1.682a3.003 3.003 0 0 0-3 2.731M19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H8.25A2.25 2.25 0 0 1 6 18.75V14m12-6.875h-12" />
            </svg>
          </div>
          <h3 class="text-base font-bold text-white mb-2">Delete "{{ deleteTargetIndex !== null ? (links[deleteTargetIndex]?.title || 'this item') : '' }}"?</h3>
          <p class="text-xs text-white/40 mb-6 px-2 leading-relaxed">
            This item will be permanently removed from your experience portfolio. This action cannot be undone.
          </p>
          <div class="flex items-center justify-center gap-3">
            <button
              @click="deleteTargetIndex = null"
              class="px-4 py-2 bg-white/[0.03] border border-white/[0.06] hover:bg-white/[0.06] text-white/70 hover:text-white text-xs font-semibold rounded-xl transition-all min-w-[80px]"
            >
              Cancel
            </button>
            <button
              @click="executeDeleteLink"
              class="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold rounded-xl shadow-lg shadow-rose-600/20 transition-all min-w-[80px]"
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Mobile Sidebar Backdrop Overlay -->
    <div 
      v-if="mobileSidebarOpen" 
      @click="mobileSidebarOpen = false" 
      class="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden transition-opacity duration-300"
    />

    <AdminSidebar
      :activeTab="activeTab"
      :mobileOpen="mobileSidebarOpen"
      :currentUserRole="currentUserRole"
      @tabSelect="(tab) => { activeTab = tab; mobileSidebarOpen = false; }"
      @logout="handleLogout"
      @close="mobileSidebarOpen = false"
    />

    <!-- Main Workspace Frame — responsive layout frame -->
    <div class="flex-1 flex flex-col min-h-screen lg:pl-[260px] pl-0">
      <!-- Mobile Header Bar -->
      <header class="lg:hidden h-[60px] bg-[#1e1d23] border-b border-white/[0.04] px-4 flex items-center justify-between sticky top-0 z-30">
        <button 
          @click="mobileSidebarOpen = true"
          class="p-2 -ml-2 text-white/70 hover:text-white rounded-lg hover:bg-white/[0.04] transition-all"
          aria-label="Open menu"
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="w-6 h-6">
            <path stroke-linecap="round" stroke-linejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
          </svg>
        </button>
        <span class="text-xs font-bold text-white/90 tracking-widest uppercase">
          <span v-if="activeTab === 'dashboard'">Dashboard</span>
          <span v-else-if="activeTab === 'about'">About me</span>
          <span v-else-if="activeTab === 'home'">Items</span>
          <span v-else-if="activeTab === 'settings'">Settings</span>
          <span v-else-if="activeTab === 'users'">Users</span>
        </span>
        <div class="w-8 h-8 rounded-lg bg-gradient-to-br from-[#c94a44] to-[#8b2e2a] flex items-center justify-center font-bold text-white text-xs select-none">
          A
        </div>
      </header>


      <!-- Content Container -->
      <main class="max-w-full w-full mx-auto px-6 py-10 flex-1 flex flex-col justify-start">
        <!-- Active Title Block -->
        <div class="mb-2">
          <div>
            <h2 class="text-2xl font-black !text-white tracking-tight">
              <span v-if="activeTab === 'dashboard'">Dashboard</span>
              <span v-else-if="activeTab === 'about'">About me</span>
              <span v-else-if="activeTab === 'home'">Items</span>
              <span v-else-if="activeTab === 'settings'">Settings</span>
              <span v-else-if="activeTab === 'users'">Users</span>
            </h2>
            <p class="text-sm !text-slate-400 mt-1">
              <span v-if="activeTab === 'dashboard'">Welcome to the administration panel.</span>
              <span v-else-if="activeTab === 'about'">Configure your About me content.</span>
              <span v-else-if="activeTab === 'home'">Configure your Items content.</span>
              <span v-else-if="activeTab === 'settings'">Configure your Settings content.</span>
              <span v-else-if="activeTab === 'users'">Manage administrative access and roles.</span>
            </p>
          </div>
          <div class="border-b border-slate-900/60 my-3" />
        </div>

        <!-- Tab Panels -->
        <!-- Dashboard -->
        <div v-if="activeTab === 'dashboard'" class="space-y-8 animate-fadeIn w-full py-4">
          <!-- Welcome SaaS Banner -->
          <div class="bg-gradient-to-r from-white/[0.02] to-white/[0.01] border border-white/[0.04] p-6 rounded-3xl backdrop-blur-md relative overflow-hidden group">
            <div class="absolute -right-16 -top-16 w-48 h-48 bg-[#af413c]/10 rounded-full blur-[80px] group-hover:bg-[#af413c]/15 transition-all duration-700" />
            <div class="relative z-10 space-y-2">
              <h2 class="text-lg font-bold text-white tracking-wide">
                Welcome back, {{ profile.name || 'Admin' }}!
              </h2>
              <p class="text-xs text-white/40 max-w-lg leading-relaxed">
                Here is a quick snapshot of your personal link-in-bio dashboard content. Manage cards, customize your experience settings, and check public analytics.
              </p>
            </div>
          </div>

          <!-- Fluent KPI Grid -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
            <!-- Total Cards Indicator Card -->
            <div class="bg-white/[0.02] border border-white/[0.04] p-6 rounded-3xl backdrop-blur-md relative overflow-hidden group hover:border-white/10 transition-all duration-300 shadow-xl">
              <div class="absolute -right-8 -bottom-8 w-32 h-32 bg-indigo-500/5 rounded-full blur-3xl group-hover:bg-indigo-500/10 transition-all duration-500" />
              <div class="flex items-center justify-between">
                <div class="space-y-4">
                  <span class="text-[10px] font-bold uppercase tracking-widest text-white/30">Total Cards</span>
                  <div class="text-4xl font-extrabold text-white tracking-tight leading-none">
                    {{ totalLinksCount }}
                  </div>
                  <p class="text-[10px] text-white/40">
                    Total links in your profile.
                  </p>
                </div>
                <div class="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0 shadow-inner group-hover:scale-110 transition-transform duration-300">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="w-6 h-6">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M13.19 8.688a4.5 4.5 0 0 1 1.242 7.244l-4.5 4.5a4.5 4.5 0 0 1-6.364-6.364l1.757-1.757m13.35-.622 1.757-1.757a4.5 4.5 0 0 0-6.364-6.364l-4.5 4.5a4.5 4.5 0 0 0 1.242 7.244" />
                  </svg>
                </div>
              </div>
            </div>

            <!-- Active Cards Indicator Card -->
            <div class="bg-white/[0.02] border border-white/[0.04] p-6 rounded-3xl backdrop-blur-md relative overflow-hidden group hover:border-white/10 transition-all duration-300 shadow-xl">
              <div class="absolute -right-8 -bottom-8 w-32 h-32 bg-emerald-500/5 rounded-full blur-3xl group-hover:bg-emerald-500/10 transition-all duration-500" />
              <div class="flex items-center justify-between">
                <div class="space-y-4">
                  <span class="text-[10px] font-bold uppercase tracking-widest text-white/30">Active Cards</span>
                  <div class="text-4xl font-extrabold text-white tracking-tight leading-none flex items-center gap-2">
                    {{ activeLinksCount }}
                    <span class="inline-flex w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                  </div>
                  <p class="text-[10px] text-white/40">
                    Visible links on your public landing page.
                  </p>
                </div>
                <div class="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 shadow-inner group-hover:scale-110 transition-transform duration-300">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="w-6 h-6">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                  </svg>
                </div>
              </div>
            </div>
          </div>

          <!-- Recent Login Sessions Table Card (Scrollable) -->
          <div class="bg-white/[0.02] border border-white/[0.04] p-6 rounded-3xl backdrop-blur-md relative overflow-hidden shadow-xl space-y-4">
            <div class="absolute -right-16 -bottom-16 w-48 h-48 bg-amber-500/5 rounded-full blur-[80px] pointer-events-none" />
            <div class="flex items-center justify-between relative z-10">
              <div>
                <h3 class="text-xs font-bold uppercase tracking-[0.12em] text-white/30">Recent Login History</h3>
                <p class="text-[10px] text-white/20 mt-0.5">Scrollable audit log of dashboard sessions.</p>
              </div>
              <div class="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="w-4.5 h-4.5">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                </svg>
              </div>
            </div>

            <!-- Scrollable Table View Container -->
            <div class="max-h-[220px] overflow-y-auto pr-1 border border-white/[0.04] rounded-2xl bg-black/10 relative z-10 custom-scrollbar">
              <table class="w-full text-left text-xs border-collapse">
                <thead>
                  <tr class="sticky top-0 bg-[#16151a] border-b border-white/[0.04] text-white/40 font-bold uppercase tracking-wider text-[9px]">
                    <th class="py-2.5 px-4">User Email</th>
                    <th class="py-2.5 px-4">Role</th>
                    <th class="py-2.5 px-4 text-right">Logged On</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-white/[0.02]">
                  <tr 
                    v-for="(session, idx) in loginHistory" 
                    :key="idx" 
                    class="hover:bg-white/[0.01] transition-all"
                  >
                    <td class="py-3 px-4 text-white/70 font-medium">
                      <span class="truncate max-w-[150px] sm:max-w-xs block">{{ session.email }}</span>
                    </td>
                    <td class="py-3 px-4">
                      <span 
                        :class="[
                          'px-2 py-0.5 rounded-md font-bold text-[9px] uppercase tracking-wider',
                          session.role === 'Super Admin' ? 'bg-[#af413c]/10 text-[#e8736e] border border-[#af413c]/20' : 'bg-slate-500/10 text-slate-400 border border-slate-500/20'
                        ]"
                      >
                        {{ session.role }}
                      </span>
                    </td>
                    <td class="py-3 px-4 text-right text-white/40 font-mono text-[10px]">
                      {{ formatSessionTimeOnly(session.timestamp) }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- About -->
        <div v-else-if="activeTab === 'about'" class="space-y-6 animate-fadeIn">
          <AdminProfileEditor 
            :profile="profile" 
            @change="handleProfileChange" 
          />
          <AdminSocialsEditor 
            :socials="profile.socials" 
            @change="handleSocialChange" 
          />
        </div>

        <!-- Items -->
        <div v-else-if="activeTab === 'home'" class="animate-fadeIn">
          <AdminLinksManager
            :links="links"
            :saving="saving"
            @addLink="addLink"
            @linkChange="handleLinkChange"
            @deleteLink="triggerDeleteConfirm"
            @reorderAll="(reordered) => links = reordered"
            @saveAll="saveAllChanges"
          />
        </div>

        <!-- Settings -->
        <div v-else-if="activeTab === 'settings'" class="animate-fadeIn">
          <AdminSettingsEditor 
            :settings="{
              active_theme: profile.active_theme || 'clean-light',
              meta_title: profile.meta_title,
              meta_description: profile.meta_description,
              electricAccentColor: profile.electricAccentColor,
              faviconUrl: profile.faviconUrl
            }" 
            @change="handleSettingsChange" 
          />
        </div>

        <!-- Management Users -->
        <div v-else-if="activeTab === 'users'" class="animate-fadeIn">
          <div v-if="currentUserRole !== 'Super Admin'" class="bg-rose-500/10 border border-rose-500/20 p-6 rounded-2xl text-center max-w-md mx-auto my-12">
            <h3 class="text-sm font-bold text-rose-400">Access Denied</h3>
            <p class="text-xs text-rose-300/40 mt-1">You must be a Super Admin to access this section.</p>
          </div>
          <AdminUserManager 
            v-else
            :currentUserEmail="currentUserEmail"
            @showToast="showToast"
          />
        </div>

        <!-- Unified Bottom Save Changes Button -->
        <div v-if="activeTab !== 'dashboard' && activeTab !== 'users'" class="mt-4 pt-4 border-t border-white/[0.04] flex justify-end pr-6">
          <button
            @click="saveAllChanges"
            :disabled="saving"
            class="px-6 py-2.5 bg-[#af413c] hover:bg-[#c94a44] disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-all shadow-md shadow-[#af413c]/10 min-w-[140px]"
          >
            {{ saving ? 'Saving Changes...' : 'Save Changes' }}
          </button>
        </div>
      </main>
    </div>
  </div>
</template>
