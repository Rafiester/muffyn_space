import { ALLOWED_THEMES, type ThemeId } from '../types/cms';

export const themeDisplayNames: Record<ThemeId, string> = {
  'clean-light': 'Clean Light',
  'pitch-dark': 'Pitch Dark',
  retro: 'Studio Poster',
  fluent: 'Liquid Glass',
  solarized: 'Field Notes',
  electric: 'Electric Border',
};

const subtitles: Record<ThemeId, string> = {
  'clean-light': 'Soft bento',
  'pitch-dark': 'High contrast',
  retro: 'Bold editorial',
  fluent: 'Translucent',
  solarized: 'Paper journal',
  electric: 'Animated glow',
};

export const themeOptions = ALLOWED_THEMES.map(id => ({
  id, name: themeDisplayNames[id], tag: subtitles[id],
}));
