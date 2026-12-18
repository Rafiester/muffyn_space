import { nextTick, onBeforeUnmount, onMounted, shallowRef } from 'vue';
import type Lenis from 'lenis';
import 'lenis/dist/lenis.css';

export interface UseSmoothScrollOptions {
  enabled?: () => boolean;
}

export const LENIS_DEFAULT_OPTIONS = {
  autoRaf: true,
  lerp: 0.1,
  smoothWheel: true,
  wheelMultiplier: 1,
  syncTouch: false,
  orientation: 'vertical',
  infinite: false,
} as const;

export function useSmoothScroll(options: UseSmoothScrollOptions = {}) {
  const isActive = shallowRef(false);
  let instance: Lenis | null = null;
  let mediaQuery: MediaQueryList | null = null;
  let isDisposed = false;
  let isInitializing = false;
  let resizeRafId: number | null = null;

  const destroy = () => {
    if (resizeRafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(resizeRafId);
      resizeRafId = null;
    }
    if (instance) {
      instance.destroy();
      instance = null;
    }
    isActive.value = false;
  };

  const init = async () => {
    if (typeof window === 'undefined' || isDisposed || instance || isInitializing) return;
    if (options.enabled && !options.enabled()) return;
    if (mediaQuery?.matches) return;

    isInitializing = true;
    try {
      const { default: LenisConstructor } = await import('lenis');
      if (isDisposed || instance || mediaQuery?.matches) return;
      if (options.enabled && !options.enabled()) return;

      instance = new LenisConstructor({ ...LENIS_DEFAULT_OPTIONS });
      isActive.value = true;
    } finally {
      isInitializing = false;
    }
  };

  const resize = () => {
    if (typeof window === 'undefined' || !instance) return;
    if (resizeRafId !== null) {
      window.cancelAnimationFrame(resizeRafId);
    }
    resizeRafId = window.requestAnimationFrame(() => {
      resizeRafId = null;
      instance?.resize();
    });
  };

  const syncState = () => {
    const shouldEnable =
      (!options.enabled || options.enabled()) && !(mediaQuery?.matches ?? false);

    if (shouldEnable) {
      void init().then(() => {
        if (instance) resize();
      });
    } else {
      destroy();
    }
  };

  const handleReducedMotionChange = () => {
    syncState();
  };

  onMounted(async () => {
    if (typeof window === 'undefined') return;
    mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    mediaQuery.addEventListener('change', handleReducedMotionChange);
    await nextTick();
    syncState();
  });

  onBeforeUnmount(() => {
    isDisposed = true;
    mediaQuery?.removeEventListener('change', handleReducedMotionChange);
    mediaQuery = null;
    destroy();
  });

  return {
    isActive,
    resize,
    syncState,
    destroy,
  };
}
