import { getSupabaseClient } from '../lib/supabase';
import type { LoginHistoryEntry } from '../types/cms';
import { useAppMode } from './useAppMode';

const DEV_SESSION_STORAGE_KEY = 'muffyn-dev-cms-session';

export interface AuthSessionResult {
  authenticated: boolean;
  email: string | null;
  reason?: string;
}

export function recordLoginHistory(role: string, email: string): void {
  if (typeof window === 'undefined') return;
  try {
    const currentLast = localStorage.getItem('cms-last-login');
    localStorage.setItem('cms-prev-login', currentLast || new Date().toISOString());
    localStorage.setItem('cms-last-login', new Date().toISOString());

    const rawHistory = localStorage.getItem('cms-login-history');
    const history: LoginHistoryEntry[] = rawHistory ? JSON.parse(rawHistory) : [];
    const nextHistory = Array.isArray(history) ? history : [];
    nextHistory.unshift({
      role,
      email,
      timestamp: new Date().toISOString(),
    });
    localStorage.setItem('cms-login-history', JSON.stringify(nextHistory.slice(0, 5)));
  } catch {
    // Non-blocking audit log write
  }
}

let inFlightVerify: Promise<AuthSessionResult> | null = null;
const VERIFY_HANDOFF_TTL_MS = 5000;

export function useCmsAuth() {
  const mode = useAppMode();
  const supabase = getSupabaseClient(
    mode.supabaseUrl,
    mode.supabasePublishableKey,
    mode.isSupabaseActive,
  );

  const cachedAuth = useState<{
    result: AuthSessionResult;
    verifiedAt: number;
  } | null>('muffyn-cms-auth-cache', () => null);

  const invalidateSessionCache = () => {
    cachedAuth.value = null;
    inFlightVerify = null;
  };

  const verifySession = async (options: { force?: boolean } = {}): Promise<AuthSessionResult> => {
    if (typeof window === 'undefined') {
      return { authenticated: false, email: null };
    }

    // Strictly development-only local session (never active in production builds)
    if (import.meta.dev && mode.isLocalMode) {
      const hasDevSession = localStorage.getItem(DEV_SESSION_STORAGE_KEY) === 'active';
      return {
        authenticated: hasDevSession,
        email: hasDevSession ? 'local-dev@muffyn.space' : null,
      };
    }

    // Production / Supabase mode: fail closed when config or owner UUID is missing
    if (!mode.isSupabaseActive || !supabase) {
      return {
        authenticated: false,
        email: null,
        reason: 'Supabase configuration is missing or unavailable.',
      };
    }

    if (!mode.isOwnerConfigured) {
      return {
        authenticated: false,
        email: null,
        reason: 'Single-owner authorization (NUXT_PUBLIC_OWNER_USER_ID) is not configured.',
      };
    }

    // Reuse short-lived verified session across middleware -> component mount handoff
    if (
      !options.force &&
      cachedAuth.value &&
      Date.now() - cachedAuth.value.verifiedAt < VERIFY_HANDOFF_TTL_MS
    ) {
      return cachedAuth.value.result;
    }

    if (!options.force && inFlightVerify) {
      return inFlightVerify;
    }

    const run = (async (): Promise<AuthSessionResult> => {
      const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
      if (sessionErr || !sessionData.session) {
        return { authenticated: false, email: null };
      }

      const { data: userData, error: userErr } = await supabase.auth.getUser();
      if (userErr || !userData.user) {
        return { authenticated: false, email: null };
      }

      if (userData.user.id !== mode.ownerUserId) {
        await supabase.auth.signOut();
        return {
          authenticated: false,
          email: null,
          reason: 'Unauthorized: signed-in account is not the configured site owner.',
        };
      }

      const verified: AuthSessionResult = {
        authenticated: true,
        email: userData.user.email || 'Owner',
      };
      cachedAuth.value = { result: verified, verifiedAt: Date.now() };
      return verified;
    })();

    inFlightVerify = run;
    try {
      return await run;
    } finally {
      if (inFlightVerify === run) {
        inFlightVerify = null;
      }
    }
  };

  const signInLocalDev = (username: string, password: string): AuthSessionResult => {
    if (!import.meta.dev || !mode.isLocalMode) {
      return {
        authenticated: false,
        email: null,
        reason: 'Local development login is disabled outside development mode.',
      };
    }

    if (username.trim() === 'admin' && password === 'admin') {
      localStorage.setItem(DEV_SESSION_STORAGE_KEY, 'active');
      recordLoginHistory('Owner (Local Dev)', 'local-dev@muffyn.space');
      return {
        authenticated: true,
        email: 'local-dev@muffyn.space',
      };
    }

    return {
      authenticated: false,
      email: null,
      reason: 'Invalid development credentials.',
    };
  };

  const signInWithSupabase = async (email: string, password: string): Promise<AuthSessionResult> => {
    if (!mode.isSupabaseActive || !supabase) {
      return {
        authenticated: false,
        email: null,
        reason: 'Supabase authentication is not configured for this deployment.',
      };
    }

    if (!mode.isOwnerConfigured) {
      return {
        authenticated: false,
        email: null,
        reason: 'CMS access is disabled: owner identity (NUXT_PUBLIC_OWNER_USER_ID) is not configured.',
      };
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error || !data.user || !data.session) {
      return {
        authenticated: false,
        email: null,
        reason: error?.message || 'Invalid email or password.',
      };
    }

    if (data.user.id !== mode.ownerUserId) {
      await supabase.auth.signOut();
      return {
        authenticated: false,
        email: null,
        reason: 'Unauthorized: this account is not authorized as the site owner.',
      };
    }

    recordLoginHistory('Owner', data.user.email || 'owner@muffyn.space');
    const verified: AuthSessionResult = {
      authenticated: true,
      email: data.user.email || 'Owner',
    };
    cachedAuth.value = { result: verified, verifiedAt: Date.now() };
    return verified;
  };

  const signOut = async (): Promise<void> => {
    invalidateSessionCache();
    if (import.meta.dev && typeof window !== 'undefined') {
      // Clear only authentication state; preserve cms-profile, cms-links, and user-theme
      localStorage.removeItem(DEV_SESSION_STORAGE_KEY);
      localStorage.removeItem('admin-session');
    }

    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch {
        // Ignore network errors during local cleanup
      }
    }
  };

  return {
    mode,
    supabase,
    verifySession,
    invalidateSessionCache,
    signInLocalDev,
    signInWithSupabase,
    signOut,
  };
}
