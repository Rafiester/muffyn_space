import { useCmsAuth } from '../composables/useCmsAuth';

export default defineNuxtRouteMiddleware(async (to) => {
  // Admin routes run with ssr: false; auth verification runs in browser context.
  if (import.meta.server) {
    return;
  }

  const { verifySession } = useCmsAuth();
  const session = await verifySession();
  const cleanPath = to.path.replace(/\/$/, '');

  if (cleanPath === '/th3w3b4dm1n') {
    if (!session.authenticated) {
      return navigateTo('/th3w3b4dm1n/login');
    }
  }

  if (cleanPath === '/th3w3b4dm1n/login') {
    if (session.authenticated) {
      return navigateTo('/th3w3b4dm1n');
    }
  }
});
