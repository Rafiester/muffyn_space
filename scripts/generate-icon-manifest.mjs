import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = resolve(__dirname, '..');
const ICONS_ROOT = join(PROJECT_ROOT, 'public', 'icons');
const MANIFEST_PATH = join(ICONS_ROOT, 'manifest.json');
const SUPPORTED_EXTS = new Set(['.webp']);
const VALID_CATEGORIES = new Set(['social', 'general', 'variants']);

const BRAND_DISPLAY_NAMES = {
  aboutdotme: 'About.me',
  applemusic: 'Apple Music',
  artstation: 'ArtStation',
  awwwards: 'Awwwards',
  bitbucket: 'Bitbucket',
  bluesky: 'Bluesky',
  buymeacoffee: 'Buy Me a Coffee',
  codepen: 'CodePen',
  devdotto: 'DEV Community',
  facebook: 'Facebook',
  fiverr: 'Fiverr',
  github: 'GitHub',
  githubsponsors: 'GitHub Sponsors',
  gitlab: 'GitLab',
  gmail: 'Gmail',
  googlecalendar: 'Google Calendar',
  googlemeet: 'Google Meet',
  gumroad: 'Gumroad',
  hashnode: 'Hashnode',
  instagram: 'Instagram',
  kofi: 'Ko-fi',
  line: 'LINE',
  linkedin: 'LinkedIn',
  linktree: 'Linktree',
  mastodon: 'Mastodon',
  medium: 'Medium',
  messenger: 'Messenger',
  notion: 'Notion',
  patreon: 'Patreon',
  paypal: 'PayPal',
  pinterest: 'Pinterest',
  protonmail: 'Proton Mail',
  quora: 'Quora',
  reddit: 'Reddit',
  replit: 'Replit',
  saweria: 'Saweria',
  signal: 'Signal',
  sinaweibo: 'Sina Weibo',
  slack: 'Slack',
  snapchat: 'Snapchat',
  soundcloud: 'SoundCloud',
  spotify: 'Spotify',
  stackoverflow: 'Stack Overflow',
  steam: 'Steam',
  stripe: 'Stripe',
  substack: 'Substack',
  telegram: 'Telegram',
  threads: 'Threads',
  tiktok: 'TikTok',
  trello: 'Trello',
  tumblr: 'Tumblr',
  twitch: 'Twitch',
  twitter: 'Twitter',
  unsplash: 'Unsplash',
  upwork: 'Upwork',
  vimeo: 'Vimeo',
  whatsapp: 'WhatsApp',
  wordpress: 'WordPress',
  x: 'X',
  youtube: 'YouTube',
  youtubemusic: 'YouTube Music',
  zoom: 'Zoom',
};

const WORD_CASING = {
  github: 'GitHub',
  gitlab: 'GitLab',
  youtube: 'YouTube',
  linkedin: 'LinkedIn',
  tiktok: 'TikTok',
  wordpress: 'WordPress',
  pdf: 'PDF',
  cv: 'CV',
  faq: 'FAQ',
  ui: 'UI',
  ux: 'UX',
  ai: 'AI',
  api: 'API',
  rss: 'RSS',
  url: 'URL',
};

function toTitleWord(raw) {
  const lower = raw.toLowerCase();
  if (BRAND_DISPLAY_NAMES[lower]) return BRAND_DISPLAY_NAMES[lower];
  if (WORD_CASING[lower]) return WORD_CASING[lower];
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

function formatDisplayName(stem) {
  const lowerStem = stem.toLowerCase();
  if (BRAND_DISPLAY_NAMES[lowerStem]) {
    return BRAND_DISPLAY_NAMES[lowerStem];
  }
  const tokens = stem
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return tokens.map(toTitleWord).join(' ') || stem;
}

function deriveKeywords(stem, displayName, category, group) {
  const set = new Set();
  const addToken = (val) => {
    const cleaned = val.toLowerCase().trim();
    if (cleaned) set.add(cleaned);
  };

  addToken(stem);
  const compactStem = stem.toLowerCase().replace(/[\s_-]+/g, '');
  addToken(compactStem);

  for (const part of stem.split(/[\s_-]+/)) {
    addToken(part);
  }
  for (const part of displayName.split(/[\s./-]+/)) {
    addToken(part);
  }
  if (group && group !== category) {
    addToken(group);
  }
  addToken(category);

  return Array.from(set);
}

function collectFiles(dir) {
  if (!existsSync(dir)) return [];
  const results = [];
  const entries = readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full));
    } else if (entry.isFile() && SUPPORTED_EXTS.has(extname(entry.name).toLowerCase())) {
      results.push(full);
    }
  }
  return results;
}

export function generateIconManifest({ quiet = false } = {}) {
  mkdirSync(ICONS_ROOT, { recursive: true });
  const files = collectFiles(ICONS_ROOT);

  const normalized = files
    .map((absPath) => {
      const relPosix = relative(ICONS_ROOT, absPath).split('\\').join('/');
      return { absPath, relPosix };
    })
    .sort((a, b) => a.relPosix.localeCompare(b.relPosix, 'en'));

  const seenIds = new Set();
  const counts = { social: 0, general: 0, variants: 0 };

  const items = normalized.map(({ relPosix }) => {
    const ext = extname(relPosix);
    const relNoExt = relPosix.slice(0, -ext.length);
    const parts = relNoExt.split('/');
    const topFolder = (parts[0] || '').toLowerCase();
    const category = VALID_CATEGORIES.has(topFolder) ? topFolder : 'general';
    const group = parts.length > 2 ? parts[1].toLowerCase() : undefined;
    const stem = parts[parts.length - 1] || relNoExt;

    let id = `lib:${relNoExt.toLowerCase()}`;
    if (seenIds.has(id)) {
      const suffix = createHash('sha1').update(relPosix).digest('hex').slice(0, 6);
      id = `${id}-${suffix}`;
    }
    seenIds.add(id);

    counts[category] += 1;
    const name = formatDisplayName(stem);
    const keywords = deriveKeywords(stem, name, category, group);

    return {
      id,
      name,
      path: `/icons/${relPosix}`,
      category,
      ...(group ? { group } : {}),
      keywords,
    };
  });

  const payload = JSON.stringify({ version: 1, count: items.length, icons: items });
  const prev = existsSync(MANIFEST_PATH) ? readFileSync(MANIFEST_PATH, 'utf8') : null;

  if (prev !== payload) {
    writeFileSync(MANIFEST_PATH, payload, 'utf8');
  }

  if (!quiet) {
    console.log(
      `[icons] Indexed ${items.length} WebP icons (social: ${counts.social}, general: ${counts.general}, variants: ${counts.variants}) -> public/icons/manifest.json`,
    );
  }

  return { count: items.length, counts, manifestPath: MANIFEST_PATH };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  generateIconManifest();
}
