import { computed, shallowRef } from 'vue';
import {
  deriveBundledIconCategory,
  deriveBundledIconName,
  isBundledIconId,
  resolveBundledIconPath,
  type BundledIconManifestItem,
  type IconFilterCategory,
  type IconManifestPayload,
  type IconPickerItem,
} from '../lib/iconLibrary';
import { isBuiltinLogoId } from '../lib/logoRegistry';
import type { MasterLogo } from '../types/cms';

let inFlightManifestPromise: Promise<void> | null = null;

function getBuiltinFilterCategories(id: string): Array<Exclude<IconFilterCategory, 'all'>> {
  const lower = id.toLowerCase();
  if (['github', 'twitter', 'linkedin', 'youtube', 'figma', 'email', 'newsletter'].includes(lower)) {
    return ['social'];
  }
  return ['general'];
}

export function useIconLibrary() {
  const manifestIcons = useState<BundledIconManifestItem[]>('muffyn-icon-manifest', () => []);
  const loaded = useState<boolean>('muffyn-icon-manifest-loaded', () => false);
  const loading = shallowRef(false);
  const error = shallowRef<string | null>(null);

  const ensureLoaded = async (): Promise<void> => {
    if (loaded.value || typeof window === 'undefined') return;
    if (inFlightManifestPromise) {
      loading.value = true;
      try {
        await inFlightManifestPromise;
      } finally {
        loading.value = false;
      }
      return;
    }

    loading.value = true;
    error.value = null;

    inFlightManifestPromise = (async () => {
      try {
        const res = await fetch('/icons/manifest.json', {
          method: 'GET',
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) {
          throw new Error(`Could not load icon library (${res.status}).`);
        }
        const payload = (await res.json()) as Partial<IconManifestPayload>;
        const items = Array.isArray(payload.icons)
          ? payload.icons.filter(
              (item): item is BundledIconManifestItem =>
                Boolean(item && typeof item.id === 'string' && typeof item.path === 'string'),
            )
          : [];
        manifestIcons.value = items;
        loaded.value = true;
      } catch (err) {
        error.value = err instanceof Error ? err.message : 'Failed to load icon library.';
      } finally {
        inFlightManifestPromise = null;
        loading.value = false;
      }
    })();

    await inFlightManifestPromise;
  };

  const buildMergedItems = (
    customLogos: readonly MasterLogo[] = [],
    deletedLogoIds: readonly string[] = [],
  ): IconPickerItem[] => {
    const deletedSet = new Set(deletedLogoIds);
    const overridesById = new Map<string, MasterLogo>();
    const customOnly: MasterLogo[] = [];

    for (const logo of customLogos) {
      if (deletedSet.has(logo.id)) continue;
      if (isBundledIconId(logo.id)) {
        overridesById.set(logo.id, logo);
      } else {
        customOnly.push(logo);
      }
    }

    const result: IconPickerItem[] = [];
    const seenIds = new Set<string>();

    // 1. Custom uploaded logos and existing CMS-managed built-ins
    for (const logo of customOnly) {
      seenIds.add(logo.id);
      const isBuiltin = logo.source === 'builtin' && isBuiltinLogoId(logo.id);
      const cats: Array<Exclude<IconFilterCategory, 'all'>> = isBuiltin
        ? getBuiltinFilterCategories(logo.id)
        : ['uploaded'];

      result.push({
        id: logo.id,
        name: logo.name,
        category: cats[0],
        filterCategories: cats,
        source: isBuiltin ? 'builtin' : 'custom',
        image: logo.image,
        iconKey: logo.iconKey,
        keywords: [
          logo.name.toLowerCase(),
          logo.id.toLowerCase(),
          ...(isBuiltin ? ['preset', 'vector'] : ['uploaded', 'custom']),
        ],
      });
    }

    // 2. Bundled WebP icons from manifest (applying any CMS rename/image override in place)
    for (const item of manifestIcons.value) {
      if (deletedSet.has(item.id) || seenIds.has(item.id)) continue;
      seenIds.add(item.id);

      const override = overridesById.get(item.id);
      const filterCats: Array<Exclude<IconFilterCategory, 'all'>> = override?.image
        ? [item.category, 'uploaded']
        : [item.category];

      result.push({
        id: item.id,
        name: override?.name || item.name,
        category: item.category,
        filterCategories: filterCats,
        source: override?.image ? 'custom' : 'bundled',
        image: override?.image || item.path,
        group: item.group,
        keywords: Array.from(
          new Set([
            ...item.keywords,
            ...(override?.name ? override.name.toLowerCase().split(/\s+/) : []),
          ]),
        ),
        isOverride: Boolean(override),
      });
    }

    // 3. Any bundled icon overrides saved in CMS before manifest finishes loading
    for (const [id, override] of overridesById.entries()) {
      if (seenIds.has(id) || deletedSet.has(id)) continue;
      seenIds.add(id);
      const cat = deriveBundledIconCategory(id);
      result.push({
        id,
        name: override.name || deriveBundledIconName(id),
        category: cat,
        filterCategories: override.image ? [cat, 'uploaded'] : [cat],
        source: override.image ? 'custom' : 'bundled',
        image: override.image || resolveBundledIconPath(id) || undefined,
        keywords: [override.name.toLowerCase(), cat],
        isOverride: true,
      });
    }

    return result;
  };

  return {
    manifestIcons: computed(() => manifestIcons.value),
    loaded: computed(() => loaded.value),
    loading: computed(() => loading.value),
    error: computed(() => error.value),
    ensureLoaded,
    buildMergedItems,
  };
}
