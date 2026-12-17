import { computed, shallowRef, watch } from 'vue';
import { aurora } from '../lib/liquidGlass';

export function useWallpaper(reference: () => string | null | undefined) {
  const local = shallowRef('');
  if (import.meta.client) {
    watch(reference, async (key, _, cleanup) => {
      local.value = '';
      if (!key?.startsWith('wallpaper:')) return;
      let disposed = false;
      cleanup(() => {
        disposed = true;
        if (local.value) URL.revokeObjectURL(local.value);
      });
      try {
        const { wallpaperStore } = await import('../lib/wallpaperStore');
        const blob = await wallpaperStore(key, 'read');
        if (blob && !disposed) local.value = URL.createObjectURL(blob);
      } catch { /* Unavailable local media falls back to Aurora. */ }
    }, { immediate: true });
  }
  return computed(() => {
    const key = reference();
    return key?.startsWith('wallpaper:') ? local.value || aurora : key || aurora;
  });
}
