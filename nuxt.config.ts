// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  devtools: { enabled: false },
  css: ['~/assets/css/globals.css'],
  postcss: {
    plugins: {
      tailwindcss: {},
      autoprefixer: {},
    },
  },
  runtimeConfig: {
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
    },
  },
  routeRules: {
    '/th3w3b4dm1n/**': { ssr: false },
  },
  experimental: {
    appManifest: false,
  },
  compatibilityDate: '2024-04-03',
});
