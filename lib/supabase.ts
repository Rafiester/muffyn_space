import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;
let cachedKey = '';

/**
 * Returns a Supabase client only when Supabase mode is explicitly active
 * (production, or development with NUXT_PUBLIC_DEV_USE_SUPABASE=true).
 * Never initializes a client in default local development mode.
 * On the server, always returns a fresh request-safe non-persistent instance
 * so authenticated state can never leak across visitors.
 */
export function getSupabaseClient(
  supabaseUrl: string,
  supabasePublishableKey: string,
  isSupabaseActive: boolean,
): SupabaseClient | null {
  if (!isSupabaseActive || !supabaseUrl || !supabasePublishableKey) {
    return null;
  }

  if (import.meta.server) {
    return createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }

  const cacheKey = `${supabaseUrl}::${supabasePublishableKey}`;
  if (cachedClient && cachedKey === cacheKey) {
    return cachedClient;
  }

  cachedClient = createClient(supabaseUrl, supabasePublishableKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  });
  cachedKey = cacheKey;
  return cachedClient;
}
