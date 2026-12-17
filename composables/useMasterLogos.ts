import { readLocalStorageJson, writeLocalStorageJson } from '../lib/dataNormalizer';
import { normalizeCustomLogos } from '../lib/logoRegistry';
import type { MasterLogo } from '../types/cms';

export const MASTER_LOGOS_STORAGE_KEY = 'muffyn-master-logos';

export function useMasterLogos() {
  const loadLocalCustomLogos = (): { logos: MasterLogo[]; error?: string } => {
    const stored = readLocalStorageJson<unknown>(MASTER_LOGOS_STORAGE_KEY);
    if (!stored.exists) {
      return { logos: [] };
    }
    if (stored.error) {
      return { logos: [], error: stored.error };
    }
    return { logos: normalizeCustomLogos(stored.data) };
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
