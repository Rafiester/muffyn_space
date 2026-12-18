import type { SupabaseClient } from '@supabase/supabase-js';

const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/x-icon': 'ico',
  'image/vnd.microsoft.icon': 'ico',
  'image/svg+xml': 'svg',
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
 * Uploads a newly selected raster Data URI to a configured public Supabase Storage bucket
 * using versioned immutable filenames (cacheControl: 1 year).
 * Falls back gracefully to the original value when Storage is not configured or unavailable.
 */
export async function uploadDataUriToStorageIfConfigured(
  supabase: SupabaseClient,
  bucketName: string,
  folder: 'avatars' | 'favicons' | 'logos' | 'og',
  prefix: string,
  value: string | undefined,
): Promise<{ url: string; uploaded: boolean }> {
  const trimmed = (value || '').trim();
  if (!bucketName || !trimmed || !trimmed.startsWith('data:image/')) {
    return { url: trimmed, uploaded: false };
  }

  const decoded = decodeBase64DataUri(trimmed);
  if (!decoded) {
    return { url: trimmed, uploaded: false };
  }

  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'asset';
  const filePath = `${folder}/${safePrefix}-${Date.now()}-${shortHash(trimmed)}.${decoded.ext}`;

  const { error } = await supabase.storage.from(bucketName).upload(filePath, decoded.bytes, {
    contentType: decoded.mime,
    cacheControl: '31536000',
    upsert: false,
  });

  if (error) {
    // Non-destructive fallback if owner has not provisioned the bucket yet
    return { url: trimmed, uploaded: false };
  }

  const { data } = supabase.storage.from(bucketName).getPublicUrl(filePath);
  if (!data?.publicUrl) {
    return { url: trimmed, uploaded: false };
  }

  return { url: data.publicUrl, uploaded: true };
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
 * Best-effort removal of a superseded or orphaned PDF document inside the configured bucket.
 */
export async function removeDocumentIfOwned(
  client: SupabaseClient,
  bucket: string,
  urlOrPath: string | null | undefined,
): Promise<void> {
  if (!bucket || !urlOrPath) return;
  let objectPath: string | null = null;
  if (/^documents\/[\w.-]+\.pdf$/i.test(urlOrPath)) {
    objectPath = urlOrPath;
  } else {
    const marker = `/storage/v1/object/public/${bucket}/`;
    const idx = urlOrPath.indexOf(marker);
    if (idx !== -1) {
      const candidate = urlOrPath.slice(idx + marker.length).split('?')[0];
      if (/^documents\/[\w.-]+\.pdf$/i.test(candidate)) {
        objectPath = candidate;
      }
    }
  }
  if (!objectPath) return;
  await client.storage.from(bucket).remove([objectPath]).catch(() => {});
}
export async function removeWallpaperIfOwned(
  client: SupabaseClient,
  bucket: string,
  urlOrPath: string | null | undefined,
): Promise<void> {
  if (!bucket || !urlOrPath) return;
  let objectPath: string | null = null;
  if (/^wallpapers\/[\w-]+\.(jpg|png|webp)$/.test(urlOrPath)) {
    objectPath = urlOrPath;
  } else {
    const marker = `/storage/v1/object/public/${bucket}/`;
    const idx = urlOrPath.indexOf(marker);
    if (idx !== -1) {
      const candidate = urlOrPath.slice(idx + marker.length);
      if (/^wallpapers\/[\w-]+\.(jpg|png|webp)$/.test(candidate)) {
        objectPath = candidate;
      }
    }
  }
  if (!objectPath) return;
  await client.storage.from(bucket).remove([objectPath]).catch(() => {});
}
