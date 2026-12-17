export type ThemeId =
  | 'clean-light'
  | 'pitch-dark'
  | 'retro'
  | 'fluent'
  | 'solarized'
  | 'electric';

export const ALLOWED_THEMES: readonly ThemeId[] = [
  'clean-light',
  'pitch-dark',
  'retro',
  'fluent',
  'solarized',
  'electric',
] as const;

export interface SocialCard {
  url: string;
  icon: string;
}

export interface SocialsMap {
  card1?: SocialCard;
  card2?: SocialCard;
  card3?: SocialCard;
  card4?: SocialCard;
  meta_title?: string | null;
  meta_description?: string | null;
  favicon_url?: string | null;
  [key: string]: SocialCard | string | null | undefined;
}

export interface ProfileData {
  name: string;
  title: string;
  bio: string;
  avatar: string;
  active_theme?: ThemeId;
  meta_title?: string;
  meta_description?: string;
  electricAccentColor?: string;
  faviconUrl?: string;
  socials: SocialsMap;
}

export interface CmsSettings {
  active_theme: ThemeId;
  meta_title?: string;
  meta_description?: string;
  electricAccentColor?: string;
  faviconUrl?: string;
}

export interface LinkItem {
  id: string;
  title: string;
  description: string;
  url: string;
  icon: string;
  featured: boolean;
  is_active?: boolean;
}

export interface LoginHistoryEntry {
  role: string;
  email: string;
  timestamp: string;
}

export type AdminTabType = 'dashboard' | 'home' | 'about' | 'settings';
