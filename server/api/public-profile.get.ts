import { createError, defineEventHandler, setResponseHeader } from 'h3';
import { fetchPublicSpaceOnServer } from '../utils/publicProfile';

export default defineEventHandler(async (event) => {
  const pub = useRuntimeConfig(event).public;
  const result = await fetchPublicSpaceOnServer({
    supabaseUrl: String(pub.supabaseUrl || ''),
    supabasePublishableKey: String(pub.supabasePublishableKey || ''),
    publicProfileId: String(pub.publicProfileId || ''),
    devUseSupabase: String(pub.devUseSupabase || ''),
  });

  if (!result.ok || !result.payload) {
    // Never cache error or missing-configuration responses
    setResponseHeader(event, 'Cache-Control', 'no-store');
    throw createError({
      statusCode: result.statusCode || 503,
      statusMessage: result.error || 'Public profile unavailable.',
    });
  }

  if (import.meta.dev) {
    setResponseHeader(event, 'Cache-Control', 'no-store');
  } else {
    setResponseHeader(event, 'Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
  }

  return result.payload;
});
