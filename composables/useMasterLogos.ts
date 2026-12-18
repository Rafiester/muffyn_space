import { readLocalStorageJson, writeLocalStorageJson } from '../lib/dataNormalizer';
import { normalizeCustomLogos, resolveEditableLogos } from '../lib/logoRegistry';
import type { MasterLogo } from '../types/cms';

export const MASTER_LOGOS_STORAGE_KEY = 'muffyn-master-logos';

export function useMasterLogos() {
  const loadLocalCustomLogos = (initialized = false): { logos: MasterLogo[]; error?: string } => {
    const stored = readLocalStorageJson<unknown>(MASTER_LOGOS_STORAGE_KEY);
    if (!stored.exists) {
      return { logos: resolveEditableLogos([], initialized) };
    }
    if (stored.error) {
      return { logos: resolveEditableLogos([], initialized), error: stored.error };
    }
    return { logos: resolveEditableLogos(stored.data, initialized) };
  };

  const saveLocalCustomLogos = (logos: readonly MasterLogo[]): { ok: boolean; error?: string } => {
    const sanitized = normalizeCustomLogos(logos);
    return writeLocalStorageJson(MASTER_LOGOS_STORAGE_KEY, sanitized);
  };

  return {
    loadLocalCustomLogos,
    saveLocalCustomLogos,
  };
}
