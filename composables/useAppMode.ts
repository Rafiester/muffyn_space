export interface AppModeState {
  isLocalMode: boolean;
  isSupabaseConfigured: boolean;
  isSupabaseActive: boolean;
  isOwnerConfigured: boolean;
  supabaseUrl: string;
  supabasePublishableKey: string;
  publicProfileId: string;
  ownerUserId: string;
  supabaseStorageBucket: string;
}

const isNonEmptyConfigValue = (val: string | undefined): val is string => {
  if (!val) return false;
  const trimmed = val.trim();
  return (
    trimmed.length > 0 &&
    trimmed !== 'YOUR_SUPABASE_URL' &&
    trimmed !== 'YOUR_SUPABASE_ANON_KEY' &&
    trimmed !== 'undefined' &&
    trimmed !== 'null'
  );
};

export function useAppMode(): AppModeState {
  const pub = useRuntimeConfig().public;
  const supabaseUrl = String(pub.supabaseUrl || '').trim();
  const supabasePublishableKey = String(pub.supabasePublishableKey || '').trim();
  const publicProfileId =
    String(pub.publicProfileId || '').trim() || 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';
  const ownerUserId = String(pub.ownerUserId || '').trim();
  const supabaseStorageBucket = String(pub.supabaseStorageBucket || '').trim();

  // Production builds never enable local demo mode regardless of config or storage state.
  const devUseSupabase = String(pub.devUseSupabase || '').toLowerCase() === 'true';
  const isLocalMode = Boolean(import.meta.dev && !devUseSupabase);

  const isSupabaseConfigured =
    isNonEmptyConfigValue(supabaseUrl) && isNonEmptyConfigValue(supabasePublishableKey);

  const isSupabaseActive = !isLocalMode && isSupabaseConfigured;
  const isOwnerConfigured = ownerUserId.length > 0;

  return {
    isLocalMode,
    isSupabaseConfigured,
    isSupabaseActive,
    isOwnerConfigured,
    supabaseUrl,
    supabasePublishableKey,
    publicProfileId,
    ownerUserId,
    supabaseStorageBucket,
  };
}
