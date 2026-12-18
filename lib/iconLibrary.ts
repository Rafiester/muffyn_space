export type BundledIconCategory = 'social' | 'general' | 'variants';
export type IconFilterCategory = 'all' | BundledIconCategory | 'uploaded';

export interface BundledIconManifestItem {
  id: string;
  name: string;
  path: string;
  category: BundledIconCategory;
  group?: string;
  keywords: string[];
}

export interface IconManifestPayload {
  version: number;
  count: number;
  icons: BundledIconManifestItem[];
}

export interface IconPickerItem {
  id: string;
  name: string;
  category: BundledIconCategory | 'uploaded';
  filterCategories: ReadonlyArray<Exclude<IconFilterCategory, 'all'>>;
  source: 'bundled' | 'custom' | 'builtin';
  image?: string;
  iconKey?: string;
  group?: string;
  keywords: readonly string[];
  isOverride?: boolean;
}

export const BUNDLED_ICON_PREFIX = 'lib:' as const;
const SAFE_BUNDLED_REL_RE = /^[a-z0-9][a-z0-9/_-]*$/i;

const WORD_CASING: Record<string, string> = {
  github: 'GitHub',
  gitlab: 'GitLab',
  youtube: 'YouTube',
  linkedin: 'LinkedIn',
  tiktok: 'TikTok',
  wordpress: 'WordPress',
  buymeacoffee: 'Buy Me a Coffee',
  kofi: 'Ko-fi',
  youtubemusic: 'YouTube Music',
  applemusic: 'Apple Music',
  googlecalendar: 'Google Calendar',
  googlemeet: 'Google Meet',
  githubsponsors: 'GitHub Sponsors',
  stackoverflow: 'Stack Overflow',
  devdotto: 'DEV Community',
  aboutdotme: 'About.me',
  whatsapp: 'WhatsApp',
  soundcloud: 'SoundCloud',
  protonmail: 'Proton Mail',
  sinaweibo: 'Sina Weibo',
  artstation: 'ArtStation',
};

export function isBundledIconId(id: string | undefined | null): boolean {
  const trimmed = (id ?? '').trim();
  if (!trimmed.startsWith(BUNDLED_ICON_PREFIX)) return false;
  const rel = trimmed.slice(BUNDLED_ICON_PREFIX.length);
  if (!rel || rel.includes('..') || rel.includes('//') || rel.endsWith('/')) return false;
  return SAFE_BUNDLED_REL_RE.test(rel);
}

/**
 * Deterministically maps a bundled icon ID (e.g. "lib:social/developer/github")
 * to its public static WebP path ("/icons/social/developer/github.webp").
 * Allows public pages to load only referenced icons without fetching manifest.json.
 */
export function resolveBundledIconPath(id: string | undefined | null): string | null {
  if (!isBundledIconId(id)) return null;
  const rel = (id ?? '').trim().slice(BUNDLED_ICON_PREFIX.length);
  return `/icons/${rel}.webp`;
}

export function deriveBundledIconName(id: string): string {
  if (!isBundledIconId(id)) return id;
  const rel = id.trim().slice(BUNDLED_ICON_PREFIX.length);
  const parts = rel.split('/');
  const stem = parts[parts.length - 1] || rel;
  const lower = stem.toLowerCase();
  if (WORD_CASING[lower]) return WORD_CASING[lower];
  return stem
    .replace(/[_-]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      const w = word.toLowerCase();
      return WORD_CASING[w] || (w.charAt(0).toUpperCase() + w.slice(1));
    })
    .join(' ');
}

export function deriveBundledIconCategory(id: string): BundledIconCategory {
  if (!isBundledIconId(id)) return 'general';
  const top = id.trim().slice(BUNDLED_ICON_PREFIX.length).split('/')[0]?.toLowerCase();
  if (top === 'social' || top === 'variants' || top === 'general') {
    return top;
  }
  return 'general';
}

export function deriveUploadDisplayName(filename: string): string {
  const withoutExt = filename.replace(/\.[^.]+$/, '');
  const cleaned = withoutExt
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'Custom icon';
  return cleaned
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function normalizeDeletedLogoIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const entry of raw) {
    if (typeof entry !== 'string') continue;
    const trimmed = entry.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }
  return result;
}
