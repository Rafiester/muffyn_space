import { DEFAULT_ACCENT_COLOR, normalizeAccentColor } from './accentColor';
import { isInternalPdfPath, normalizeLinkDocuments } from './pdfDocument';

export const DEFAULT_PUBLIC_ACCENT = DEFAULT_ACCENT_COLOR;

/**
 * Validates a 3- or 6-digit HEX color and normalizes it to uppercase '#RRGGBB'.
 * Delegates to lib/accentColor.ts to avoid duplicated color logic.
 */
export function normalizeHexColor(
  raw: unknown,
  fallback: string = DEFAULT_ACCENT_COLOR,
): string {
  return normalizeAccentColor(raw, fallback);
}

const ALLOWED_URL_PROTOCOLS = new Set(['https:', 'http:', 'mailto:', 'tel:']);
const SAFE_IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
]);

export interface UrlValidationResult {
  valid: boolean;
  url: string | null;
  reason?: string;
}

export interface LinkFieldsValidation {
  titleError: string | null;
  urlError: string | null;
  firstInvalidField: 'title' | 'url' | null;
}

export function validateLinkFields(
  link: {
    id?: string | null;
    title?: string | null;
    url?: string | null;
  },
  options: {
    isPdf?: boolean;
    hasAttachedPdf?: boolean;
  } = {},
): LinkFieldsValidation {
  const titleTrimmed = (link.title ?? '').trim();
  const urlTrimmed = (link.url ?? '').trim();

  const titleError = titleTrimmed ? null : 'Link title is required.';

  let urlError: string | null = null;
  if (options.isPdf) {
    if (!options.hasAttachedPdf && !isInternalPdfPath(urlTrimmed)) {
      urlError = 'Please upload a PDF document (up to 5 MB).';
    }
  } else if (!urlTrimmed) {
    urlError = 'Destination URL is required.';
  } else if (!isInternalPdfPath(urlTrimmed)) {
    const urlCheck = validateExternalUrl(urlTrimmed);
    if (!urlCheck.valid) {
      urlError = urlCheck.reason || 'Please enter a valid URL starting with https://, http://, mailto:, or tel:.';
    }
  }

  return {
    titleError,
    urlError,
    firstInvalidField: titleError ? 'title' : urlError ? 'url' : null,
  };
}

export function getSafeLinkHref(raw: string | undefined | null): string {
  const trimmed = (raw ?? '').trim();
  if (isInternalPdfPath(trimmed)) {
    return trimmed;
  }
  return getSafeHref(trimmed);
}

export { normalizeLinkDocuments };

function hasControlChars(str: string): boolean {
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

/**
 * Validates and normalizes an external destination URL.
 * Allows https:, http:, mailto:, and tel: only; rejects javascript:, data:, vbscript:, etc.
 */
export function validateExternalUrl(raw: string | undefined | null): UrlValidationResult {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) {
    return { valid: true, url: '' };
  }

  // Reject control chars or protocol-relative confusion
  if (hasControlChars(trimmed)) {
    return { valid: false, url: null, reason: 'URL contains invalid control characters.' };
  }

  try {
    const parsed = new URL(trimmed);
    if (!ALLOWED_URL_PROTOCOLS.has(parsed.protocol)) {
      return {
        valid: false,
        url: null,
        reason: `Unsupported URL protocol "${parsed.protocol}". Use https:, http:, mailto:, or tel:.`,
      };
    }
    return { valid: true, url: trimmed };
  } catch {
    return {
      valid: false,
      url: null,
      reason: 'Please enter a valid URL starting with https://, http://, mailto:, or tel:.',
    };
  }
}

/**
 * Defensive href sanitizer for public template rendering.
 * Falls back to '#' when a stored URL is invalid or unsafe.
 */
export function getSafeHref(raw: string | undefined | null): string {
  const res = validateExternalUrl(raw);
  return res.valid && res.url ? res.url : '#';
}

/**
 * Checks whether an image src string is safe to render (https/http, relative path, or raster data URI).
 * Blocks data:image/svg+xml and javascript: URIs.
 */
export function isSafeImageSrc(
  raw: string | undefined | null,
  options: { allowSvg?: boolean } = {},
): boolean {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) return true;
  if (options.allowSvg && /^data:image\/svg\+xml;base64,[a-z0-9+/=]+$/i.test(trimmed)) {
    return true;
  }
  return /^data:image\/(png|jpeg|jpg|webp|x-icon|vnd\.microsoft\.icon);base64,/i.test(trimmed);
}

export interface SvgSanitizeResult {
  valid: boolean;
  sanitized?: string;
  dataUri?: string;
  reason?: string;
}

/**
 * Validates and sanitizes an SVG string for favicon use.
 * Rejects scripts, foreignObject, inline event handlers, and unsafe external references.
 */
export function sanitizeSvgContent(rawSvg: string): SvgSanitizeResult {
  const trimmed = (rawSvg || '').trim();
  if (!trimmed) {
    return { valid: false, reason: 'Selected SVG file is empty.' };
  }
  if (/<!(?:DOCTYPE|ENTITY)\b/i.test(trimmed)) {
    return { valid: false, reason: 'SVG DOCTYPE and ENTITY declarations are not permitted.' };
  }
  if (!/<svg[\s>]/i.test(trimmed) || !/<\/svg>\s*$/i.test(trimmed)) {
    return { valid: false, reason: 'Invalid SVG file structure.' };
  }
  if (/<script\b/i.test(trimmed) || /<foreignObject\b/i.test(trimmed)) {
    return { valid: false, reason: 'SVG files containing scripts or foreignObject are not permitted.' };
  }
  if (/\son[a-z]+\s*=/i.test(trimmed)) {
    return { valid: false, reason: 'SVG files containing inline event handlers are not permitted.' };
  }
  if (/(?:javascript|vbscript):/i.test(trimmed) || /data:text\/html/i.test(trimmed)) {
    return { valid: false, reason: 'SVG files containing executable URIs are not permitted.' };
  }
  if (
    /(?:xlink:)?href\s*=\s*["']\s*(?:https?:|\/\/)/i.test(trimmed) ||
    /\bsrc\s*=\s*["']\s*(?:https?:|\/\/)/i.test(trimmed) ||
    /url\(\s*["']?\s*(?:https?:|\/\/)/i.test(trimmed) ||
    /@import\b/i.test(trimmed)
  ) {
    return { valid: false, reason: 'SVG files with external network references are not permitted.' };
  }

  const sanitized = trimmed
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim();

  let base64 = '';
  try {
    const bytes = new TextEncoder().encode(sanitized);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    base64 = btoa(binary);
  } catch {
    return { valid: false, reason: 'Could not encode SVG favicon.' };
  }

  return {
    valid: true,
    sanitized,
    dataUri: `data:image/svg+xml;base64,${base64}`,
  };
}

export interface ImageValidationOptions {
  maxBytes: number;
  allowIco?: boolean;
  allowWebp?: boolean;
  allowSvg?: boolean;
  minDimension?: number;
  maxDimension?: number;
}

export interface ImageValidationResult {
  valid: boolean;
  reason?: string;
}

/**
 * Validates uploaded image MIME type, extension, byte size, and browser image decoding.
 * Rejects SVG uploads to prevent active script payloads inside stored Data URIs.
 */
export async function validateImageFile(
  file: File,
  options: ImageValidationOptions,
): Promise<ImageValidationResult> {
  const maxKb = Math.round(options.maxBytes / 1024);
  if (file.size <= 0) {
    return { valid: false, reason: 'Selected file is empty.' };
  }
  if (file.size > options.maxBytes) {
    return { valid: false, reason: `File is too large! Maximum allowed size is ${maxKb >= 1024 ? `${(maxKb / 1024).toFixed(0)}MB` : `${maxKb}KB`}.` };
  }

  const allowWebp = options.allowWebp !== false;
  const baseTypes = allowWebp
    ? SAFE_IMAGE_MIME_TYPES
    : new Set(['image/png', 'image/jpeg', 'image/jpg']);
  const allowedTypes = options.allowIco
    ? new Set([...baseTypes, 'image/x-icon', 'image/vnd.microsoft.icon'])
    : baseTypes;
  const isIcoExtension = options.allowIco && file.name.toLowerCase().endsWith('.ico');
  const isSvgFile =
    options.allowSvg &&
    ((file.type || '').toLowerCase() === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg'));
  const mimeLower = (file.type || '').toLowerCase();

  if ((mimeLower === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')) && !options.allowSvg) {
    return { valid: false, reason: 'SVG files are not permitted for security reasons. Use PNG or JPG.' };
  }

  if (isSvgFile) {
    const svgText = await file.text();
    const check = sanitizeSvgContent(svgText);
    return check.valid ? { valid: true } : { valid: false, reason: check.reason };
  }

  if (!allowedTypes.has(mimeLower) && !isIcoExtension) {
    return {
      valid: false,
      reason: options.allowIco
        ? 'Invalid format! Only PNG, JPG/JPEG, WebP, and ICO files are supported.'
        : allowWebp
          ? 'Invalid format! Only PNG, JPG/JPEG, and WebP files are supported.'
          : 'Invalid format! Only PNG and JPG/JPEG files are supported.',
    };
  }

  // Verify the image decodes cleanly and satisfies dimension bounds in the browser
  if (typeof window !== 'undefined' && !isIcoExtension) {
    const dims = await getDecodedImageDimensions(file);
    if (!dims) {
      return { valid: false, reason: 'The selected file is corrupted or not a valid image.' };
    }
    const minDim = options.minDimension ?? 1;
    const maxDim = options.maxDimension ?? 4096;
    if (dims.width < minDim || dims.height < minDim) {
      return {
        valid: false,
        reason: `Image dimensions are too small (minimum ${minDim}×${minDim}px).`,
      };
    }
    if (dims.width > maxDim || dims.height > maxDim) {
      return {
        valid: false,
        reason: `Image dimensions are too large (maximum ${maxDim}×${maxDim}px).`,
      };
    }
  }

  return { valid: true };
}

function getDecodedImageDimensions(file: File): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      if (img.width > 0 && img.height > 0) {
        resolve({ width: img.width, height: img.height });
      } else {
        resolve(null);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    };
    img.src = objectUrl;
  });
}
