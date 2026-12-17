import { createClient, SupabaseClient } from '@supabase/supabase-js';

interface BrowserEnvWindow extends Window {
  __ENV__?: Record<string, string | undefined>;
}

const getEnvVar = (name: string): string => {
  if (typeof window !== 'undefined') {
    // Client-side environment check
    const metaEnv = import.meta.env as Record<string, string | undefined>;
    const winEnv = (window as BrowserEnvWindow).__ENV__;
    return (
      metaEnv?.[`VITE_${name}`] ||
      metaEnv?.[`NEXT_PUBLIC_${name}`] ||
      winEnv?.[name] ||
      ''
    );
  }
  // Server-side / build-time environment check
  return (
    process.env[`VITE_${name}`] ||
    process.env[`NEXT_PUBLIC_${name}`] ||
    ''
  );
};

const supabaseUrl = getEnvVar('SUPABASE_URL');
const supabaseAnonKey = getEnvVar('SUPABASE_ANON_KEY');

export const hasSupabaseConfig = Boolean(
  supabaseUrl &&
  supabaseAnonKey &&
  supabaseUrl !== 'YOUR_SUPABASE_URL' &&
  supabaseAnonKey !== 'YOUR_SUPABASE_ANON_KEY' &&
  supabaseUrl !== 'undefined' &&
  supabaseAnonKey !== 'undefined' &&
  supabaseUrl !== 'null' &&
  supabaseAnonKey !== 'null'
);

if (typeof window !== 'undefined') {
  console.log("Supabase Config Diagnostics:", {
    urlPresent: !!supabaseUrl,
    urlValueStart: supabaseUrl ? supabaseUrl.substring(0, 12) + "..." : "none",
    keyPresent: !!supabaseAnonKey,
    keyLength: supabaseAnonKey ? supabaseAnonKey.length : 0,
    hasConfig: hasSupabaseConfig
  });
}

export const supabase: SupabaseClient | null = hasSupabaseConfig
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: false
      }
    })
  : null;
