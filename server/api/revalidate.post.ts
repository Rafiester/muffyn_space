import {
  createError,
  defineEventHandler,
  getHeader,
  getRequestURL,
  readBody,
  setResponseHeader,
} from 'h3';
import { isInternalPdfPath } from '../../lib/pdfDocument';

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store, no-cache, must-revalidate');

  const config = useRuntimeConfig(event);
  const pub = config.public;
  const devUseSupabase = String(pub.devUseSupabase || '').toLowerCase() === 'true';

  if (import.meta.dev && !devUseSupabase) {
    return { ok: true, revalidated: false, mode: 'local-dev' };
  }

  const authHeader = getHeader(event, 'authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    throw createError({ statusCode: 401, statusMessage: 'Missing authorization token.' });
  }

  const supabaseUrl = String(pub.supabaseUrl || '').trim().replace(/\/+$/, '');
  const supabaseKey = String(pub.supabasePublishableKey || '').trim();
  const ownerUserId = String(pub.ownerUserId || '').trim();

  if (!supabaseUrl || !supabaseKey || !ownerUserId) {
    throw createError({ statusCode: 503, statusMessage: 'Supabase owner auth is not configured.' });
  }

  // Verify the caller's Supabase Auth JWT server-side against configured single-owner UUID
  const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: {
      apikey: supabaseKey,
      Authorization: `Bearer ${token}`,
    },
  });

  if (!userRes.ok) {
    throw createError({ statusCode: 401, statusMessage: 'Invalid or expired session.' });
  }

  const user = (await userRes.json()) as { id?: string };
  if (!user?.id || user.id !== ownerUserId) {
    throw createError({ statusCode: 403, statusMessage: 'Forbidden: non-owner account.' });
  }

  const bypassToken = String(config.isrBypassToken || '').trim();
  if (bypassToken.length < 32) {
    return {
      ok: true,
      revalidated: false,
      mode: 'time-based',
      ttlSeconds: 60,
    };
  }

  try {
    const body = await readBody<{ paths?: unknown }>(event).catch(() => null);
    const extraPaths = Array.isArray(body?.paths)
      ? body.paths
          .filter((p): p is string => typeof p === 'string' && isInternalPdfPath(p))
          .slice(0, 12)
      : [];
    const origin = getRequestURL(event).origin;
    const headers = { 'x-prerender-revalidate': bypassToken };
    const results = await Promise.allSettled([
      fetch(`${origin}/`, { method: 'HEAD', headers }),
      fetch(`${origin}/_payload.json`, { method: 'HEAD', headers }),
      ...extraPaths.map((path) => fetch(`${origin}${path}`, { method: 'HEAD', headers })),
    ]);
    const rootRes = results[0];
    return {
      ok: true,
      revalidated: rootRes.status === 'fulfilled' && rootRes.value.ok,
      mode: 'on-demand',
    };
  } catch {
    return {
      ok: true,
      revalidated: false,
      mode: 'time-based',
      ttlSeconds: 60,
    };
  }
});
