import { watch } from 'vue';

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
 * Independent CMS light/dark preference persisted under `muffyn-cms-theme`.
 * Completely isolated from public website themes (`user-theme`, `data-theme`, `active_theme`).
 */
export function useCmsTheme() {
  const cmsTheme = useState<CmsThemeMode>('muffyn-cms-theme-state', () => 'light');
  const initialized = useState<boolean>('muffyn-cms-theme-init', () => false);

  const applyToDocument = (theme: CmsThemeMode) => {
    if (typeof document === 'undefined') return;
    document.documentElement.setAttribute('data-cms-theme', theme);
  };

  const initCmsTheme = () => {
    if (typeof window === 'undefined') return;
    if (!initialized.value) {
      cmsTheme.value = readStoredCmsTheme();
      initialized.value = true;
    }
    applyToDocument(cmsTheme.value);
  };

  const setCmsTheme = (next: CmsThemeMode) => {
    cmsTheme.value = next;
    initialized.value = true;
    writeStoredCmsTheme(next);
    applyToDocument(next);
  };

  const toggleCmsTheme = () => {
    setCmsTheme(cmsTheme.value === 'dark' ? 'light' : 'dark');
  };

  const cleanupDocumentCmsTheme = () => {
    if (typeof document === 'undefined') return;
    document.documentElement.removeAttribute('data-cms-theme');
  };

  if (import.meta.client) {
    watch(cmsTheme, (val) => {
      if (initialized.value) {
        applyToDocument(val);
      }
    });
  }

  return {
    cmsTheme,
    initCmsTheme,
    setCmsTheme,
    toggleCmsTheme,
    cleanupDocumentCmsTheme,
  };
}
