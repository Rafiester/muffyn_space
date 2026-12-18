// https://nuxt.com/docs/api/configuration/nuxt-config
import { generateIconManifest } from './scripts/generate-icon-manifest.mjs';

const isrBypassToken = (process.env.NUXT_ISR_BYPASS_TOKEN || '').trim();

export default defineNuxtConfig({
  devtools: { enabled: false },
  hooks: {
    'build:before': () => {
      generateIconManifest({ quiet: true });
    },
    'builder:watch': (_event, filePath) => {
      const normalized = filePath.replace(/\\/g, '/').toLowerCase();
      if (normalized.includes('public/icons/') && normalized.endsWith('.webp')) {
        generateIconManifest({ quiet: true });
      }
    },
  },
  css: ['~/assets/css/globals.css'],
  postcss: {
    plugins: {
      tailwindcss: {},
      autoprefixer: {},
    },
  },
  runtimeConfig: {
    // Server-only secret for authenticated on-demand Vercel ISR revalidation (optional; >=32 chars)
    isrBypassToken,
    public: {
      supabaseUrl:
        process.env.NUXT_PUBLIC_SUPABASE_URL ||
        process.env.VITE_SUPABASE_URL ||
        process.env.NEXT_PUBLIC_SUPABASE_URL ||
        '',
      supabasePublishableKey:
        process.env.NUXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
        process.env.NUXT_PUBLIC_SUPABASE_ANON_KEY ||
        process.env.VITE_SUPABASE_ANON_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
        '',
      publicProfileId:
        process.env.NUXT_PUBLIC_PUBLIC_PROFILE_ID ||
        'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      ownerUserId: process.env.NUXT_PUBLIC_OWNER_USER_ID || '',
      devUseSupabase: process.env.NUXT_PUBLIC_DEV_USE_SUPABASE || '',
      supabaseStorageBucket: process.env.NUXT_PUBLIC_SUPABASE_STORAGE_BUCKET || '',
      siteUrl: process.env.NUXT_PUBLIC_SITE_URL || 'https://docs.muffyn.web.id',
    },
  },
  nitro: isrBypassToken.length >= 32
    ? {
        vercel: {
          config: {
            bypassToken: isrBypassToken,
          },
        },
      }
    : undefined,
  routeRules: {
    '/': {
      isr: {
        expiration: 60,
        allowQuery: [],
      },
    },
    '/file/**': {
      isr: {
        expiration: 60,
        allowQuery: [],
      },
    },
    '/fonts/**': {
      headers: {
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    },
    '/icons/manifest.json': {
      headers: {
        'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
      },
    },
    '/icons/**': {
      headers: {
        'Cache-Control': 'public, max-age=604800, stale-while-revalidate=2592000',
      },
    },
    '/th3w3b4dm1n': {
      ssr: false,
      headers: {
        'Cache-Control': 'private, no-store, no-cache, must-revalidate',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    },
    '/th3w3b4dm1n/**': {
      ssr: false,
      headers: {
        'Cache-Control': 'private, no-store, no-cache, must-revalidate',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    },
  },
  features: {
    inlineStyles: false,
  },
  experimental: {
    appManifest: false,
  },
  compatibilityDate: '2024-04-03',
});
