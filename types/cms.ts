import type { LiquidGlassSettings } from '../lib/liquidGlass';
import type { FieldNotesColors } from '../lib/fieldNotes';
import type { LinkDocumentsMap } from '../lib/pdfDocument';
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

export type PublicFontId =
  | 'default'
  | 'poppins'
  | 'plus-jakarta-sans'
  | 'dm-sans'
  | 'space-grotesk'
  | 'lora';

export const ALLOWED_PUBLIC_FONTS: readonly PublicFontId[] = [
  'default',
  'poppins',
  'plus-jakarta-sans',
  'dm-sans',
  'space-grotesk',
  'lora',
] as const;

export type CleanLightLayout = 'bento' | 'list';

export type LogoSource = 'builtin' | 'custom';

export interface MasterLogo {
  id: string;
  name: string;
  source: LogoSource;
  image?: string;
  iconKey?: string;
}

export interface SocialCard {
  url: string;
  icon: string;
  logoId?: string;
}

export interface SocialsMap {
  card1?: SocialCard;
  card2?: SocialCard;
  card3?: SocialCard;
  card4?: SocialCard;
  meta_title?: string | null;
  meta_description?: string | null;
  social_title?: string | null;
  social_description?: string | null;
  social_image_url?: string | null;
  social_image_alt?: string | null;
  social_image_width?: number | null;
  social_image_height?: number | null;
  twitter_username?: string | null;
  favicon_url?: string | null;
  font_family?: string | null;
  clean_light_layout?: string | null;
  field_notes?: Partial<FieldNotesColors> | null;
  link_documents?: LinkDocumentsMap | null;
  logos_initialized?: boolean | null;
  deleted_logo_ids?: string[] | null;
  custom_logos?: MasterLogo[] | null;
  [key: string]: SocialCard | MasterLogo[] | Partial<FieldNotesColors> | LinkDocumentsMap | string[] | string | number | boolean | null | undefined;
}

export interface ProfileData {
  liquidGlass: LiquidGlassSettings;
  name: string;
  title: string;
  bio: string;
  avatar: string;
  active_theme?: ThemeId;
  fontFamily?: PublicFontId;
  cleanLightLayout?: CleanLightLayout;
  fieldNotes?: FieldNotesColors;
  linkDocuments?: LinkDocumentsMap;
  logosInitialized?: boolean;
  deletedLogoIds?: string[];
  accentColor?: string;
  /** @deprecated Legacy alias preserved for backward compatibility with existing data */
  electricAccentColor?: string;
  meta_title?: string;
  meta_description?: string;
  socialTitle?: string;
  socialDescription?: string;
  socialImageUrl?: string;
  socialImageAlt?: string;
  socialImageWidth?: number;
  socialImageHeight?: number;
  twitterUsername?: string;
  faviconUrl?: string;
  socials: SocialsMap;
}

export interface CmsSettings {
  active_theme: ThemeId;
  fontFamily?: PublicFontId;
  cleanLightLayout?: CleanLightLayout;
  fieldNotes?: FieldNotesColors;
  linkDocuments?: LinkDocumentsMap;
  accentColor?: string;
  /** @deprecated Legacy alias preserved for backward compatibility */
  electricAccentColor?: string;
  meta_title?: string;
  meta_description?: string;
  socialTitle?: string;
  socialDescription?: string;
  socialImageUrl?: string;
  socialImageAlt?: string;
  socialImageWidth?: number;
  socialImageHeight?: number;
  twitterUsername?: string;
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

export type AdminTabType =
  | 'dashboard'
  | 'profile'
  | 'links'
  | 'settings';

export type SettingsSubTab = 'general' | 'appearance' | 'master-logo';
