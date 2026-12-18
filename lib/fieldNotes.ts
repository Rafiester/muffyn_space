import { parseHexColor } from './accentColor';

export interface FieldNotesColors {
  backgroundColor: string;
  titleColor: string;
  descriptionColor: string;
}

export const FIELD_NOTES_DEFAULTS: Readonly<FieldNotesColors> = {
  backgroundColor: '#E5EDDF',
  titleColor: '#183426',
  descriptionColor: '#42584A',
} as const;

export function normalizeFieldNotes(raw?: unknown): FieldNotesColors {
  if (!raw || typeof raw !== 'object') {
    return { ...FIELD_NOTES_DEFAULTS };
  }
  const source = raw as Record<string, unknown>;
  const bg = typeof source.backgroundColor === 'string' ? parseHexColor(source.backgroundColor) : null;
  const title = typeof source.titleColor === 'string' ? parseHexColor(source.titleColor) : null;
  const desc = typeof source.descriptionColor === 'string' ? parseHexColor(source.descriptionColor) : null;

  return {
    backgroundColor: bg ?? FIELD_NOTES_DEFAULTS.backgroundColor,
    titleColor: title ?? FIELD_NOTES_DEFAULTS.titleColor,
    descriptionColor: desc ?? FIELD_NOTES_DEFAULTS.descriptionColor,
  };
}

export function fieldNotesStyle(colors?: Partial<FieldNotesColors> | null): Record<string, string> {
  const normalized = normalizeFieldNotes(colors);
  return {
    '--bg-app': normalized.backgroundColor,
    '--text-title': normalized.titleColor,
    '--text-body': normalized.descriptionColor,
  };
}

export function fieldNotesStyleToString(colors?: Partial<FieldNotesColors> | null): string {
  const tokens = fieldNotesStyle(colors);
  return Object.entries(tokens)
    .map(([key, val]) => `${key}: ${val};`)
    .join(' ');
}
