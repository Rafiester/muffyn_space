import type { IconPickerItem } from './iconLibrary';

const PLATFORM_ALIASES: Record<string, readonly string[]> = {
  yt: ['youtube', 'youtubemusic'],
  ig: ['instagram'],
  insta: ['instagram'],
  fb: ['facebook'],
  li: ['linkedin'],
  gh: ['github'],
  git: ['github', 'gitlab', 'bitbucket', 'repository'],
  tw: ['twitter', 'x'],
  x: ['twitter', 'x'],
  wa: ['whatsapp'],
  tg: ['telegram'],
  dc: ['discord'],
  sc: ['snapchat', 'soundcloud'],
  tt: ['tiktok'],
  bsky: ['bluesky'],
  pin: ['pinterest'],
  mail: ['email', 'gmail', 'protonmail', 'newsletter'],
  email: ['mail', 'gmail', 'protonmail', 'newsletter'],
  doc: ['document', 'documents', 'google docs', 'notes', 'resume'],
  docs: ['document', 'documents', 'google docs', 'notes'],
  cv: ['resume', 'document', 'documents'],
  coffee: ['buymeacoffee', 'buy me a coffee', 'kofi', 'ko-fi', 'support'],
  buyme: ['buymeacoffee', 'buy me a coffee'],
  bmc: ['buymeacoffee', 'buy me a coffee'],
  kofi: ['kofi', 'ko-fi', 'coffee', 'support'],
  tip: ['buymeacoffee', 'kofi', 'saweria', 'patreon', 'paypal', 'support'],
  donate: ['buymeacoffee', 'kofi', 'saweria', 'patreon', 'paypal', 'githubsponsors', 'support'],
  pay: ['paypal', 'stripe', 'gumroad', 'saweria', 'support'],
  cal: ['calendar', 'calendly', 'googlecalendar'],
  meet: ['googlemeet', 'zoom', 'video'],
  music: ['spotify', 'applemusic', 'soundcloud', 'youtubemusic'],
  video: ['youtube', 'vimeo', 'twitch', 'video'],
  code: ['code', 'codepen', 'github', 'gitlab', 'bitbucket', 'replit', 'stackoverflow', 'repository'],
  dev: ['devdotto', 'github', 'gitlab', 'code', 'hashnode', 'stackoverflow'],
  design: ['figma', 'dribbble', 'behance', 'canva', 'framer', 'artstation', 'awwwards', 'design'],
  blog: ['medium', 'substack', 'hashnode', 'wordpress', 'ghost', 'blogger', 'devdotto'],
  web: ['website', 'globe', 'link', 'carrd', 'linktree'],
  site: ['website', 'globe', 'link'],
  url: ['link', 'website', 'globe'],
  pic: ['photo', 'unsplash', 'instagram', 'pinterest'],
  img: ['photo', 'unsplash', 'instagram', 'pinterest'],
  sheet: ['spreadsheet'],
  deck: ['slides'],
  star: ['favorites'],
  heart: ['support', 'favorites'],
  lock: ['security'],
  chart: ['analytics'],
  stat: ['analytics'],
  stats: ['analytics'],
  user: ['profile'],
  person: ['profile'],
  // Pastel color synonyms for variant search (e.g. "github pink")
  pink: ['rose', 'bubblegum', 'petal', 'orchid', 'coral'],
  red: ['coral', 'rose'],
  orange: ['peach', 'coral', 'honey'],
  yellow: ['lemon', 'butter', 'honey'],
  green: ['mint', 'sage', 'fern', 'lime'],
  teal: ['aqua', 'lagoon', 'mint'],
  blue: ['sky', 'ice', 'denim', 'lagoon', 'aqua', 'periwinkle'],
  purple: ['lilac', 'orchid', 'periwinkle'],
  violet: ['lilac', 'orchid', 'periwinkle'],
  brown: ['mocha', 'oat', 'clay'],
  gray: ['fog', 'slate'],
  grey: ['fog', 'slate'],
};

function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/[^a-z0-9\s.]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function compactText(raw: string): string {
  return raw.toLowerCase().replace(/[\s_.-]+/g, '');
}

/**
 * Bounded edit distance (Damerau-Levenshtein) for lightweight typo tolerance.
 * Returns maxDist + 1 early when exceeding threshold.
 */
function editDistanceWithin(a: string, b: string, maxDist: number): number {
  if (a === b) return 0;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > maxDist) return maxDist + 1;

  const dp: number[][] = Array.from({ length: la + 1 }, () => new Array<number>(lb + 1).fill(0));
  for (let i = 0; i <= la; i++) dp[i][0] = i;
  for (let j = 0; j <= lb; j++) dp[0][j] = j;

  for (let i = 1; i <= la; i++) {
    let rowMin = maxDist + 1;
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
  }

  return dp[la][lb];
}

function scoreSingleToken(
  token: string,
  normName: string,
  compactName: string,
  words: string[],
  compactKeywords: string[],
): number {
  const tokenCompact = compactText(token);
  if (!tokenCompact) return 0;

  if (compactName === tokenCompact || normName === token) return 100;
  if (compactName.startsWith(tokenCompact) || normName.startsWith(token)) return 85;
  if (words.some((w) => w === tokenCompact)) return 80;
  if (words.some((w) => w.startsWith(tokenCompact))) return 70;
  if (compactKeywords.some((k) => k === tokenCompact)) return 66;
  if (compactKeywords.some((k) => k.startsWith(tokenCompact))) return 58;
  if (compactName.includes(tokenCompact)) return 52;
  if (compactKeywords.some((k) => k.includes(tokenCompact))) return 44;

  // Platform & color alias expansion
  const aliases = PLATFORM_ALIASES[tokenCompact];
  if (aliases) {
    let bestAlias = 0;
    for (const alias of aliases) {
      const ac = compactText(alias);
      if (compactName === ac) bestAlias = Math.max(bestAlias, 92);
      else if (compactName.startsWith(ac)) bestAlias = Math.max(bestAlias, 80);
      else if (words.some((w) => w === ac)) bestAlias = Math.max(bestAlias, 74);
      else if (compactName.includes(ac) || compactKeywords.some((k) => k === ac || k.includes(ac))) {
        bestAlias = Math.max(bestAlias, 54);
      }
    }
    if (bestAlias > 0) return bestAlias;
  }

  // Typo tolerance for longer queries (>= 4 chars)
  const maxDist = tokenCompact.length >= 7 ? 2 : tokenCompact.length >= 4 ? 1 : 0;
  if (maxDist > 0) {
    const candidates = new Set<string>([...words, ...compactKeywords, compactName]);
    for (const candidate of candidates) {
      if (candidate.length < 3) continue;
      const dist = editDistanceWithin(tokenCompact, candidate, maxDist);
      if (dist <= maxDist) {
        return dist === 1 ? 30 : 20;
      }
    }
  }

  return 0;
}

export function searchIconItems(
  items: readonly IconPickerItem[],
  query: string,
): IconPickerItem[] {
  const normQuery = normalizeText(query);
  if (!normQuery) return [...items];

  const compactQuery = compactText(query);
  const tokens = normQuery.split(/\s+/).filter(Boolean);

  const scored: Array<{ item: IconPickerItem; score: number }> = [];

  for (const item of items) {
    const normName = normalizeText(item.name);
    const compactName = compactText(item.name);
    const words = Array.from(
      new Set(
        normName
          .split(/[\s.]+/)
          .map(compactText)
          .filter(Boolean),
      ),
    );
    const compactKeywords = item.keywords.map(compactText).filter(Boolean);

    // Full-phrase bonus when query matches name directly (avoid boosting 2-char mid-word substrings over aliases)
    let phraseBonus = 0;
    if (compactName === compactQuery || normName === normQuery) {
      phraseBonus = 120;
    } else if (compactName.startsWith(compactQuery) || normName.startsWith(normQuery)) {
      phraseBonus = 60;
    } else if (compactQuery.length >= 4 && compactName.includes(compactQuery)) {
      phraseBonus = 30;
    }

    let totalScore = phraseBonus;
    let allTokensMatched = true;

    for (const token of tokens) {
      const tokenScore = scoreSingleToken(token, normName, compactName, words, compactKeywords);
      if (tokenScore <= 0) {
        allTokensMatched = false;
        break;
      }
      totalScore += tokenScore;
    }

    if (!allTokensMatched && phraseBonus === 0) continue;

    // Slight preference for primary/social icons over variants on exact ties, and shorter names
    if (item.category === 'social') totalScore += 2;
    else if (item.category === 'general') totalScore += 1;

    scored.push({ item, score: totalScore });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const lenDiff = a.item.name.length - b.item.name.length;
    if (lenDiff !== 0) return lenDiff;
    return a.item.name.localeCompare(b.item.name, 'en');
  });

  return scored.map((entry) => entry.item);
}
