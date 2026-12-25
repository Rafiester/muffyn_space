<script setup lang="ts">
import { shallowRef, computed, defineAsyncComponent, onMounted, onBeforeUnmount } from 'vue';
import '../../../assets/css/cms/index.css';
import { useCmsAuth } from '../../../composables/useCmsAuth';
import { useCmsTheme } from '../../../composables/useCmsTheme';

const router = useRouter();
const { mode, signInLocalDev, signInWithSupabase } = useCmsAuth();
const {
  cmsTheme,
  acquireCmsAppearance,
  syncCmsAppearance,
  releaseCmsAppearance,
  toggleCmsTheme,
} = useCmsTheme();

const isDevLocalMode = Boolean(import.meta.dev && mode.isLocalMode);
const DevLoginPanel = import.meta.dev && mode.isLocalMode
  ? defineAsyncComponent(() => import('../../admin/DevLoginPanel/index.vue'))
  : null;
const isProductionMisconfigured = computed(
  () => !isDevLocalMode && (!mode.isSupabaseActive || !mode.isOwnerConfigured),
);

const username = shallowRef('');
const password = shallowRef('');
const error = shallowRef<string | null>(null);
const loading = shallowRef(false);
const mounted = shallowRef(false);

acquireCmsAppearance();

const themeColorMeta = computed(() => (cmsTheme.value === 'dark' ? '#151517' : '#F8F8F9'));

useHead({
  title: 'Sign in | Muffyn Space CMS',
  htmlAttrs: {
    class: 'cms-html',
  },
  bodyAttrs: {
    class: 'cms-body',
  },
  meta: [
    { name: 'theme-color', content: themeColorMeta },
    { name: 'robots', content: 'noindex, nofollow' },
  ],
});

onMounted(() => {
  syncCmsAppearance();
  mounted.value = true;
});

onBeforeUnmount(() => {
  releaseCmsAppearance(router.currentRoute.value.path);
});

const handleLogin = async (e: Event) => {
  e.preventDefault();
  error.value = null;
  loading.value = true;

  if (import.meta.dev && mode.isLocalMode) {
    const res = signInLocalDev(username.value, password.value);
    if (res.authenticated) {
      await router.push('/th3w3b4dm1n');
      return;
    }
    error.value = res.reason || 'Invalid username or password. Please try again.';
    loading.value = false;
    return;
  }

  if (isProductionMisconfigured.value) {
    error.value = !mode.isSupabaseActive
      ? 'CMS authentication is unavailable: Supabase configuration is missing.'
      : 'CMS authentication is unavailable: NUXT_PUBLIC_OWNER_USER_ID is not configured.';
    loading.value = false;
    return;
  }

  try {
    const res = await signInWithSupabase(username.value, password.value);
    if (res.authenticated) {
      await router.push('/th3w3b4dm1n');
      return;
    }
    error.value = res.reason || 'Invalid credentials. Please try again.';
  } catch (err: unknown) {
    error.value = err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  } finally {
    loading.value = false;
  }
};

const handleAutofill = () => {
  if (!import.meta.dev || !mode.isLocalMode) return;
  username.value = 'admin';
  password.value = 'admin';
};
</script>

<template>
  <div
    v-if="mounted"
    class="cms-root cms-login min-h-screen flex flex-col items-center justify-center px-4 py-10 relative"
    :data-cms-theme="cmsTheme"
  >
    <!-- Independent CMS Theme Toggle -->
    <div class="fixed top-4 right-4 z-20">
      <AdminUiCmsTooltip
        :text="cmsTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'"
        placement="bottom"
      >
        <template #default="{ tooltipId }">
          <button
            type="button"
            class="cms-btn cms-btn-secondary cms-btn-icon"
            :aria-label="cmsTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'"
            :aria-pressed="cmsTheme === 'dark'"
            :aria-describedby="tooltipId"
            @click="toggleCmsTheme"
          >
            <svg
              v-if="cmsTheme === 'dark'"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke-width="1.8"
              stroke="currentColor"
              class="w-[18px] h-[18px]"
              aria-hidden="true"
            >
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v2.25m6.364.386-1.591 1.591M21 12h-2.25m-.386 6.364-1.591-1.591M12 18.75V21m-4.773-4.227-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0Z" />
            </svg>
            <svg
              v-else
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke-width="1.8"
              stroke="currentColor"
              class="w-[18px] h-[18px]"
              aria-hidden="true"
            >
              <path stroke-linecap="round" stroke-linejoin="round" d="M21.752 15.002A9.72 9.72 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9.002-5.998Z" />
            </svg>
          </button>
        </template>
      </AdminUiCmsTooltip>
    </div>

    <main class="cms-auth">
      <div class="cms-auth-brand" aria-hidden="true">
        <svg viewBox="0 0 240 200" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="24">
          <path d="M35 153V78a43 43 0 0 1 86 0v45" />
          <path d="M121 123V78a42 42 0 0 1 84 0v75" opacity=".52" />
          <circle cx="121" cy="165" r="12" fill="currentColor" stroke="none" />
        </svg>
        <div>Muffyn Space</div>
      </div>
      <div class="cms-auth-form">
      <div class="cms-surface-card p-7 sm:p-8">
        <!-- Brand Header -->
        <div class="cms-auth-title flex flex-col items-center text-center mb-7">
          <div class="w-11 h-11 rounded-[var(--cms-radius-nav)] bg-[var(--cms-blue-bg)] border border-[var(--cms-blue-border)] text-[var(--cms-blue-fg)] flex items-center justify-center mb-4">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="w-5 h-5" aria-hidden="true">
              <rect x="3" y="3" width="7" height="7" rx="1.5" />
              <rect x="14" y="3" width="7" height="7" rx="1.5" />
              <rect x="3" y="14" width="7" height="7" rx="1.5" />
              <rect x="14" y="14" width="7" height="7" rx="1.5" />
            </svg>
          </div>
          <h1 class="cms-page-title">
            Sign in to Muffyn Space
          </h1>
          <p class="cms-body-text mt-1.5">
            Manage your personal profile, links, and appearance.
          </p>
        </div>

        <!-- Production Misconfiguration Notice (Fail Closed) -->
        <div
          v-if="isProductionMisconfigured"
          role="alert"
          class="mb-5 p-3.5 rounded-[var(--cms-radius-nav)] bg-[var(--cms-yellow-bg)] border border-[var(--cms-yellow-border)] text-[13px] leading-[20px] font-normal text-[var(--cms-yellow-fg)]"
        >
          {{ !mode.isSupabaseActive
            ? 'Supabase configuration is missing. Administrative sign-in is disabled.'
            : 'Single-owner configuration (NUXT_PUBLIC_OWNER_USER_ID) is missing. Administrative sign-in is disabled.' }}
        </div>

        <!-- Login Form -->
        <form class="space-y-4" @submit="handleLogin">
          <div>
            <label class="cms-label" for="username">
              {{ isDevLocalMode ? 'Username' : 'Owner email' }}
            </label>
            <input
              id="username"
              v-model="username"
              :name="isDevLocalMode ? 'username' : 'email'"
              :type="isDevLocalMode ? 'text' : 'email'"
              :autocomplete="isDevLocalMode ? 'username' : 'email'"
              spellcheck="false"
              required
              :disabled="isProductionMisconfigured"
              class="cms-input"
              :placeholder="isDevLocalMode ? 'admin' : 'owner@example.com'"
            />
          </div>

          <div>
            <label class="cms-label" for="password">
              Password
            </label>
            <input
              id="password"
              v-model="password"
              name="password"
              type="password"
              autocomplete="current-password"
              required
              :disabled="isProductionMisconfigured"
              class="cms-input"
              placeholder="Enter password"
            />
          </div>

          <!-- Error Banner -->
          <div
            v-if="error"
            role="alert"
            aria-live="polite"
            class="p-3 rounded-[var(--cms-radius-nav)] bg-[var(--cms-rose-bg)] border border-[var(--cms-rose-border)] text-[var(--cms-rose-fg)] text-[13px] leading-[20px] flex items-start gap-2.5"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z" />
            </svg>
            <span class="font-normal">{{ error }}</span>
          </div>

          <button
            type="submit"
            :disabled="loading || isProductionMisconfigured"
            class="cms-btn cms-btn-primary w-full !min-h-[40px] max-sm:!min-h-[44px] mt-1"
          >
            <template v-if="loading">
              <svg class="animate-spin h-4 w-4 text-[var(--cms-primary-fg)]" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
                <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              <span>Signing in…</span>
            </template>
            <template v-else>
              <span>Sign in</span>
            </template>
          </button>
        </form>

        <!-- Development-only Autofill Panel (tree-shaken out of production bundles) -->
        <component :is="DevLoginPanel" v-if="DevLoginPanel" @autofill="handleAutofill" />
      </div>

      <div class="mt-5 text-center">
        <a href="/" class="cms-btn cms-btn-link !text-[13px]">
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="w-4 h-4" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
          </svg>
          <span>Visit Space</span>
        </a>
      </div>
      </div>
    </main>
  </div>
</template>
