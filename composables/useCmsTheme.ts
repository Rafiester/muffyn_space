import { watch } from 'vue';
import {
  applyAccentTokensToDocument,
  clearAccentTokensFromDocument,
  DEFAULT_ACCENT_COLOR,
  deriveCmsAccentTokens,
  normalizeAccentColor,
  parseHexColor,
  readCachedAccentColor,
} from '../lib/accentColor';

export type CmsThemeMode = 'light' | 'dark';

const CMS_THEME_STORAGE_KEY = 'muffyn-cms-theme';

function readStoredCmsTheme(): CmsThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const raw = localStorage.getItem(CMS_THEME_STORAGE_KEY);
    return raw === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function writeStoredCmsTheme(theme: CmsThemeMode): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CMS_THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage quota or restricted-mode errors
  }
}

/**
 * Independent CMS light/dark preference persisted under `muffyn-cms-theme`
 * and synchronized CMS accent tokens (`--accent-*`).
 * Completely isolated from public website themes (`user-theme`, `data-theme`, `active_theme`).
 */
export function useCmsTheme() {
  const cmsTheme = useState<CmsThemeMode>('muffyn-cms-theme-state', () => 'light');
  const cmsAccent = useState<string>('muffyn-cms-accent-state', () => DEFAULT_ACCENT_COLOR);
  const initialized = useState<boolean>('muffyn-cms-theme-init', () => false);
  const activeCmsViews = useState<number>('muffyn-cms-active-views', () => 0);

  const applyToDocument = (
    theme: CmsThemeMode = cmsTheme.value,
    accent: string = cmsAccent.value,
  ) => {
    if (typeof document === 'undefined') return;
    document.documentElement.setAttribute('data-cms-theme', theme);
    applyAccentTokensToDocument(deriveCmsAccentTokens(accent, theme));
  };

  const initCmsTheme = (accentOverride?: string) => {
    if (typeof window === 'undefined') return;
    if (!initialized.value) {
      cmsTheme.value = readStoredCmsTheme();
      const parsedOverride = parseHexColor(accentOverride);
      cmsAccent.value = parsedOverride ?? readCachedAccentColor();
      initialized.value = true;
    } else if (accentOverride !== undefined) {
      const parsedOverride = parseHexColor(accentOverride);
      if (parsedOverride) {
        cmsAccent.value = parsedOverride;
      }
    }
    applyToDocument(cmsTheme.value, cmsAccent.value);
  };

  const acquireCmsAppearance = (accentOverride?: string) => {
    activeCmsViews.value += 1;
    initCmsTheme(accentOverride);
  };

  const syncCmsAppearance = (accentOverride?: string) => {
    if (typeof window === 'undefined') return;
    if (!initialized.value) {
      initCmsTheme(accentOverride);
      return;
    }
    if (accentOverride !== undefined) {
      const parsedOverride = parseHexColor(accentOverride);
      if (parsedOverride) {
        cmsAccent.value = parsedOverride;
      }
    }
    applyToDocument(cmsTheme.value, cmsAccent.value);
  };

  const setCmsTheme = (next: CmsThemeMode) => {
    cmsTheme.value = next;
    initialized.value = true;
    writeStoredCmsTheme(next);
    applyToDocument(next, cmsAccent.value);
  };

  const setCmsAccent = (nextAccent: string) => {
    const normalized = normalizeAccentColor(nextAccent, DEFAULT_ACCENT_COLOR);
    cmsAccent.value = normalized;
    if (initialized.value) {
      applyToDocument(cmsTheme.value, normalized);
    }
  };

  const toggleCmsTheme = () => {
    setCmsTheme(cmsTheme.value === 'dark' ? 'light' : 'dark');
  };

  const cleanupDocumentCmsTheme = () => {
    if (typeof document === 'undefined') return;
    document.documentElement.removeAttribute('data-cms-theme');
    clearAccentTokensFromDocument();
  };

  const releaseCmsAppearance = (currentPath?: string) => {
    activeCmsViews.value = Math.max(0, activeCmsViews.value - 1);
    const stayingInCms = Boolean(currentPath && currentPath.startsWith('/th3w3b4dm1n'));
    if (activeCmsViews.value === 0 && !stayingInCms) {
      cleanupDocumentCmsTheme();
    }
  };

  if (import.meta.client) {
    watch([cmsTheme, cmsAccent], ([theme, accent]) => {
      if (initialized.value) {
        applyToDocument(theme, accent);
      }
    });
  }

  return {
    cmsTheme,
    cmsAccent,
    initCmsTheme,
    acquireCmsAppearance,
    syncCmsAppearance,
    releaseCmsAppearance,
    setCmsTheme,
    setCmsAccent,
    toggleCmsTheme,
    cleanupDocumentCmsTheme,
  };
}
