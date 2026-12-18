import type { SupabaseClient } from '@supabase/supabase-js';

export type ManagedMediaFolder = 'avatars' | 'favicons' | 'logos' | 'og' | 'wallpapers' | 'documents';

const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/x-icon': 'ico',
  'image/vnd.microsoft.icon': 'ico',
  'image/svg+xml': 'svg',
};

const FOLDER_PATH_PATTERNS: Record<ManagedMediaFolder, RegExp> = {
  avatars: /^avatars\/[\w.-]+\.(png|jpg|webp|ico|svg)$/i,
  favicons: /^favicons\/[\w.-]+\.(png|jpg|webp|ico|svg)$/i,
  logos: /^logos\/[\w.-]+\.(png|jpg|webp|ico|svg)$/i,
  og: /^og\/[\w.-]+\.(png|jpg|webp)$/i,
  wallpapers: /^wallpapers\/[\w-]+\.(jpg|png|webp)$/i,
  documents: /^documents\/[\w.-]+\.pdf$/i,
};

function shortHash(input: string): string {
  let hash = 5381;
  const sample = input.length > 512 ? `${input.slice(0, 256)}${input.slice(-256)}` : input;
  for (let i = 0; i < sample.length; i++) {
    hash = ((hash << 5) + hash) ^ sample.charCodeAt(i);
  }
  return Math.abs(hash >>> 0).toString(36);
}

function decodeBase64DataUri(dataUri: string): { bytes: Uint8Array; mime: string; ext: string } | null {
  const match = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i.exec(dataUri.trim());
  if (!match) return null;

  const mime = match[1].toLowerCase();
  const ext = MIME_TO_EXT[mime];
  if (!ext) return null;

  try {
    const binary = atob(match[2]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return { bytes, mime, ext };
  } catch {
    return null;
  }
}

/**
 * Extracts a validated, app-managed object path inside the configured public bucket.
 * Rejects bundled static paths (/icons/...), external URLs, other buckets, and path traversal.
 */
export function extractOwnedStoragePath(
  bucket: string,
  urlOrPath: string | null | undefined,
  allowedFolders: readonly ManagedMediaFolder[],
): string | null {
  if (!bucket || !urlOrPath) return null;
  const trimmed = urlOrPath.trim();
  if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('blob:') || trimmed.includes('..')) {
    return null;
  }

  let candidate: string | null = null;
  if (allowedFolders.some((folder) => trimmed.startsWith(`${folder}/`))) {
    candidate = trimmed.split('?')[0];
  } else {
    const marker = `/storage/v1/object/public/${bucket}/`;
    const idx = trimmed.indexOf(marker);
    if (idx !== -1) {
      candidate = trimmed.slice(idx + marker.length).split('?')[0];
    }
  }

  if (!candidate || candidate.includes('..')) return null;
  const matched = allowedFolders.some((folder) => FOLDER_PATH_PATTERNS[folder].test(candidate));
  return matched ? candidate : null;
}

export interface StorageUploadResult {
  url: string;
  path?: string;
  uploaded: boolean;
  error?: string;
}

/**
 * Uploads a newly selected Data URI image to the configured public Supabase Storage bucket
 * using versioned immutable filenames (cacheControl: 1 year).
 * Fails loudly when upload fails instead of silently persisting Base64 into PostgreSQL.
 */
export async function uploadDataUriToStorageIfConfigured(
  supabase: SupabaseClient,
  bucketName: string,
  folder: 'avatars' | 'favicons' | 'logos' | 'og',
  prefix: string,
  value: string | undefined,
): Promise<StorageUploadResult> {
  const trimmed = (value || '').trim();
  if (!bucketName || !trimmed || !trimmed.startsWith('data:image/')) {
    return { url: trimmed, uploaded: false };
  }

  const decoded = decodeBase64DataUri(trimmed);
  if (!decoded) {
    return {
      url: '',
      uploaded: false,
      error: `Invalid image data format for ${folder}. Please re-select the image file.`,
    };
  }

  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'asset';
  const filePath = `${folder}/${safePrefix}-${Date.now()}-${shortHash(trimmed)}.${decoded.ext}`;

  const { error } = await supabase.storage.from(bucketName).upload(filePath, decoded.bytes, {
    contentType: decoded.mime,
    cacheControl: '31536000',
    upsert: false,
  });

  if (error) {
    return {
      url: '',
      uploaded: false,
      error: error.message || `Failed to upload ${folder} image to Supabase Storage.`,
    };
  }

  const { data } = supabase.storage.from(bucketName).getPublicUrl(filePath);
  if (!data?.publicUrl) {
    await supabase.storage.from(bucketName).remove([filePath]).catch(() => {});
    return {
      url: '',
      uploaded: false,
      error: `Supabase Storage did not return a public URL for ${folder}.`,
    };
  }

  return { url: data.publicUrl, path: filePath, uploaded: true };
}

export async function uploadWallpaper(client: SupabaseClient, bucket: string, blob: Blob) {
  if (!bucket) throw new Error('Configure Supabase Storage before saving a custom wallpaper.');
  const ext = MIME_TO_EXT[blob.type.toLowerCase()];
  if (!ext || ext === 'ico') throw new Error('Unsupported wallpaper image format.');
  const path = 'wallpapers/' + crypto.randomUUID() + '.' + ext;
  const storage = client.storage.from(bucket);
  const { error } = await storage.upload(path, blob, {
    cacheControl: '31536000', contentType: blob.type, upsert: false,
  });
  if (error) throw new Error('Wallpaper upload failed. Check Storage permissions and file limits.');
  return { url: storage.getPublicUrl(path).data.publicUrl, path };
}

export async function uploadPdfDocument(
  client: SupabaseClient,
  bucket: string,
  file: File,
  publicFilename: string,
): Promise<{ url: string; path: string }> {
  if (!bucket) {
    throw new Error('Configure Supabase Storage (NUXT_PUBLIC_SUPABASE_STORAGE_BUCKET) before uploading PDF files.');
  }
  const uniqueSuffix =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const stem = publicFilename.replace(/\.pdf$/i, '');
  const path = `documents/${stem}-${uniqueSuffix}.pdf`;
  const pdfBlob = file.type === 'application/pdf'
    ? file
    : new Blob([file], { type: 'application/pdf' });
  const storage = client.storage.from(bucket);
  const { error } = await storage.upload(path, pdfBlob, {
    cacheControl: '31536000',
    contentType: 'application/pdf',
    upsert: false,
  });
  if (error) {
    throw new Error(error.message || 'PDF upload failed. Check Storage permissions, MIME types, and 5 MB limit.');
  }
  return { url: storage.getPublicUrl(path).data.publicUrl, path };
}

/**
 * Best-effort removal of recognized app-managed Storage object(s) within the configured bucket.
 * Never throws so cleanup failures cannot mask a successful database save.
 */
export async function removeMediaObjectsIfOwned(
  client: SupabaseClient,
  bucket: string,
  urlsOrPaths: readonly (string | null | undefined)[],
  allowedFolders: readonly ManagedMediaFolder[],
): Promise<void> {
  if (!bucket || urlsOrPaths.length === 0) return;
  const uniquePaths = new Set<string>();
  for (const item of urlsOrPaths) {
    const objectPath = extractOwnedStoragePath(bucket, item, allowedFolders);
    if (objectPath) uniquePaths.add(objectPath);
  }
  if (uniquePaths.size === 0) return;
  await client.storage.from(bucket).remove(Array.from(uniquePaths)).catch(() => {});
}

export async function removeDocumentIfOwned(
  client: SupabaseClient,
  bucket: string,
  urlOrPath: string | null | undefined,
): Promise<void> {
  await removeMediaObjectsIfOwned(client, bucket, [urlOrPath], ['documents']);
}

export async function removeWallpaperIfOwned(
  client: SupabaseClient,
  bucket: string,
  urlOrPath: string | null | undefined,
): Promise<void> {
  await removeMediaObjectsIfOwned(client, bucket, [urlOrPath], ['wallpapers']);
}
