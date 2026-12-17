export const positions = ['center', 'top', 'bottom', 'left', 'right', 'top left', 'top right', 'bottom left', 'bottom right'] as const;
export const textModes = ['auto', 'light', 'dark'] as const;
export const glassRanges = [
  { key: 'backgroundBlur', label: 'Background blur', min: 0, max: 30, unit: 'px' },
  { key: 'backgroundBrightness', label: 'Background brightness', min: 30, max: 120, unit: '%' },
  { key: 'glassBlur', label: 'Glass blur', min: 0, max: 40, unit: 'px' },
  { key: 'glassTransparency', label: 'Glass transparency', min: 0, max: 95, unit: '%' },
] as const;

export interface LiquidGlassSettings {
  backgroundImage: string | null;
  backgroundPosition: typeof positions[number];
  backgroundBlur: number;
  backgroundBrightness: number;
  glassBlur: number;
  glassTransparency: number;
  textColor: typeof textModes[number];
  // Cached relative luminance across a 5 by 5 grid, quantized to bytes.
  samples: number[];
}

export function normalizeGlass(value?: unknown): LiquidGlassSettings {
  const raw = (value && typeof value === 'object' ? value : {}) as Partial<LiquidGlassSettings>;
  const image = raw.backgroundImage;
  const backgroundImage = typeof image === 'string' &&
    (/^wallpaper:[a-f0-9-]{36}$/.test(image) ||
     /^https:\/\/[\w.-]+(?::\d+)?\/storage\/v1\/object\/public\/[\w.-]+\/wallpapers\/[\w-]+\.(jpg|png|webp)$/.test(image))
    ? image : null;
  const settings: LiquidGlassSettings = {
    backgroundImage,
    backgroundPosition: positions.find(p => p === raw.backgroundPosition) ?? 'center',
    backgroundBlur: 0,
    backgroundBrightness: 100,
    glassBlur: 20,
    glassTransparency: 85,
    textColor: textModes.find(p => p === raw.textColor) ?? 'auto',
    samples: backgroundImage && Array.isArray(raw.samples) && raw.samples.length === 25 &&
      raw.samples.every(v => Number.isInteger(v) && v >= 0 && v <= 255) ? raw.samples : [],
  };
  for (const { key, min, max } of glassRanges) {
    const v = raw[key];
    if (typeof v === 'number' && Number.isFinite(v)) settings[key] = Math.min(max, Math.max(min, Math.round(v)));
  }
  return settings;
}

export const aurora = '/aurora.svg';

export function glassStyle(settings: LiquidGlassSettings, src: string) {
  const { backgroundPosition: position, backgroundBrightness: brightness, glassTransparency, samples } = settings;
  const opacity = (100 - glassTransparency) / 100;
  const x = position.includes('left') ? 1 : position.includes('right') ? 3 : 2;
  const y = position.includes('top') ? 1 : position.includes('bottom') ? 3 : 2;
  const levels = src === aurora ? [] : samples.map(l => Math.min(1, l / 255 * (brightness / 100) ** 2.2));
  let weight = 0;
  let weighted = 0;
  levels.forEach((level, i) => {
    const w = 1 / (1 + (i % 5 - x) ** 2 + (Math.floor(i / 5) - y) ** 2);
    weight += w;
    weighted += w * level;
  });
  const dark = settings.textColor === 'dark' ||
    (settings.textColor === 'auto' && weight > 0 && weighted / weight > .2 - opacity * .04);
  // Guard against bright/dark patches behind text outside the glass cards.
  const worst = levels.length
    ? (dark ? Math.min(...levels) : Math.max(...levels))
    : dark ? 0 : src === aurora ? .23 * (brightness / 100) ** 2.2 : 1;
  const veil = dark ? Math.max(.1, .57 - Math.sqrt(worst)) : Math.max(.14, 1 - .39 / Math.sqrt(worst || .01));
  return {
    '--wallpaper': 'url("' + src + '")',
    '--wall-position': position,
    '--wall-blur': settings.backgroundBlur + 'px',
    '--wall-brightness': brightness + '%',
    '--wall-veil': 'rgb(' + (dark ? '255 255 255' : '2 10 28') + ' / ' + veil + ')',
    '--glass-blur': settings.glassBlur + 'px',
    '--glass-fill': 'rgb(' + (dark ? '248 251 255' : '12 30 65') + ' / ' + opacity + ')',
    '--glass-fallback': dark ? '#f2f5fb' : '#102451',
    '--glass-ink': dark ? '#091528' : '#ffffff',
    '--glass-secondary': dark ? '#17273e' : '#eff5ff',
    '--glass-shadow': dark ? '0 1px 4px #ffffff72' : '0 1px 5px #031435ae',
  };
}
