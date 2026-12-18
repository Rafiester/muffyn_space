export const MAX_PDF_BYTES = 5 * 1024 * 1024;

export interface LinkDocumentMeta {
  type: 'pdf';
  linkId: string;
  filename: string;
  storageUrl: string;
  sizeBytes: number;
  uploadedAt: string;
}

export type LinkDocumentsMap = Record<string, LinkDocumentMeta>;

export function generateCvPdfFilename(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(date);

  const day = parts.find((p) => p.type === 'day')?.value || '01';
  const month = parts.find((p) => p.type === 'month')?.value || '01';
  const year = parts.find((p) => p.type === 'year')?.value || '2026';

  return `cv-rafi-${day}${month}${year}.pdf`;
}

export function buildPublicPdfPath(filename: string): string {
  return `/file/${encodeURIComponent(filename)}`;
}

export function isValidPdfFilename(raw?: string | null): boolean {
  const trimmed = (raw ?? '').trim();
  return /^[a-z0-9][a-z0-9._-]*\.pdf$/i.test(trimmed);
}

export function isInternalPdfPath(raw?: string | null): boolean {
  const trimmed = (raw ?? '').trim();
  return /^\/file\/[a-z0-9][a-z0-9._-]*\.pdf$/i.test(trimmed);
}

export function extractPdfFilenameFromUrl(raw?: string | null): string | null {
  const trimmed = (raw ?? '').trim();
  if (!isInternalPdfPath(trimmed)) return null;
  return trimmed.slice('/file/'.length);
}

export function isSafePdfStorageUrl(raw?: string | null): boolean {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('pdf:')) return true;
  if (trimmed.startsWith('blob:')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function buildPdfDownloadUrl(storageUrl: string, filename: string): string {
  const trimmed = (storageUrl ?? '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('blob:')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.pathname.includes('/storage/v1/object/public/') && !parsed.searchParams.has('download')) {
      parsed.searchParams.set('download', filename);
      return parsed.href;
    }
    return parsed.href;
  } catch {
    return trimmed;
  }
}

export function normalizeLinkDocuments(raw: unknown): LinkDocumentsMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }

  const out: LinkDocumentsMap = {};
  for (const [key, entry] of Object.entries(raw as Record<string, unknown>)) {
    if (!key || !entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    const filename = typeof item.filename === 'string' ? item.filename.trim() : '';
    const storageUrl = typeof item.storageUrl === 'string' ? item.storageUrl.trim() : '';
    const sizeBytes = typeof item.sizeBytes === 'number' && Number.isFinite(item.sizeBytes) && item.sizeBytes > 0
      ? Math.round(item.sizeBytes)
      : 0;
    const uploadedAt = typeof item.uploadedAt === 'string' && item.uploadedAt.trim()
      ? item.uploadedAt.trim()
      : '';

    if (
      item.type === 'pdf' &&
      isValidPdfFilename(filename) &&
      isSafePdfStorageUrl(storageUrl) &&
      !storageUrl.startsWith('data:')
    ) {
      out[key] = {
        type: 'pdf',
        linkId: typeof item.linkId === 'string' && item.linkId ? item.linkId : key,
        filename,
        storageUrl,
        sizeBytes,
        uploadedAt,
      };
    }
  }
  return out;
}

export async function validatePdfFile(file: File): Promise<{ valid: boolean; reason?: string }> {
  if (!file || file.size <= 0) {
    return { valid: false, reason: 'Selected PDF file is empty.' };
  }
  if (file.size > MAX_PDF_BYTES) {
    return { valid: false, reason: 'PDF file is too large! Maximum allowed size is 5 MB.' };
  }
  if (!file.name.toLowerCase().endsWith('.pdf')) {
    return { valid: false, reason: 'Invalid file extension. Only .pdf files are supported.' };
  }

  const mime = (file.type || '').toLowerCase();
  if (mime && mime !== 'application/pdf' && mime !== 'application/x-pdf') {
    return { valid: false, reason: 'Invalid format! Only PDF documents (application/pdf) are supported.' };
  }

  // Verify %PDF- header magic bytes
  try {
    const header = new Uint8Array(await file.slice(0, 5).arrayBuffer());
    const isPdfSignature =
      header.length >= 5 &&
      header[0] === 0x25 && // %
      header[1] === 0x50 && // P
      header[2] === 0x44 && // D
      header[3] === 0x46 && // F
      header[4] === 0x2d; // -

    if (!isPdfSignature) {
      return { valid: false, reason: 'The selected file is corrupted or not a valid PDF document.' };
    }
  } catch {
    return { valid: false, reason: 'Could not verify the selected PDF file signature.' };
  }

  return { valid: true };
}

export function formatPdfSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatPdfDate(iso: string): string {
  if (!iso) return 'Pending save';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Uploaded';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

/**
 * Local-only IndexedDB storage for PDF documents in development mode.
 * Mirrors wallpaperStore.ts with an isolated database to avoid version conflicts.
 */
export async function documentStore(
  key: string,
  action: 'read' | 'delete' | Blob,
): Promise<Blob | undefined> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('muffyn-documents', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('documents');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
  try {
    return await new Promise<Blob | undefined>((resolve, reject) => {
      const tx = db.transaction('documents', action === 'read' ? 'readonly' : 'readwrite');
      const store = tx.objectStore('documents');
      const result =
        action === 'read'
          ? store.get(key)
          : action === 'delete'
            ? store.delete(key)
            : store.put(action, key);
      tx.oncomplete = () => resolve(result.result instanceof Blob ? result.result : undefined);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
