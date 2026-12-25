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

/** The CMS uses a fixed palette. Public accent tokens belong to theme previews. */
export function useCmsTheme() {
  const cmsTheme = useState<CmsThemeMode>('muffyn-cms-theme-state', () => 'light');
  const initialized = useState<boolean>('muffyn-cms-theme-init', () => false);
  const activeCmsViews = useState<number>('muffyn-cms-active-views', () => 0);

  const syncCmsAppearance = () => {
    if (typeof document === 'undefined') return;
    if (!initialized.value) {
      cmsTheme.value = readStoredCmsTheme();
      initialized.value = true;
    }
    document.documentElement.setAttribute('data-cms-theme', cmsTheme.value);
  };

  const acquireCmsAppearance = () => {
    activeCmsViews.value += 1;
    syncCmsAppearance();
  };

  const setCmsTheme = (next: CmsThemeMode) => {
    cmsTheme.value = next;
    initialized.value = true;
    writeStoredCmsTheme(next);
    syncCmsAppearance();
  };

  const toggleCmsTheme = () => {
    setCmsTheme(cmsTheme.value === 'dark' ? 'light' : 'dark');
  };

  const cleanupDocumentCmsTheme = () => {
    if (typeof document === 'undefined') return;
    document.documentElement.removeAttribute('data-cms-theme');
  };

  const releaseCmsAppearance = (currentPath?: string) => {
    activeCmsViews.value = Math.max(0, activeCmsViews.value - 1);
    const stayingInCms = Boolean(currentPath && currentPath.startsWith('/th3w3b4dm1n'));
    if (activeCmsViews.value === 0 && !stayingInCms) {
      cleanupDocumentCmsTheme();
    }
  };

  return {
    cmsTheme,
    acquireCmsAppearance,
    syncCmsAppearance,
    releaseCmsAppearance,
    setCmsTheme,
    toggleCmsTheme,
    cleanupDocumentCmsTheme,
  };
}
