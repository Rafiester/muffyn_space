export type CropAspectPresetId = '1:1' | '1200:630' | 'free' | '16:9' | '9:16';

export interface CropFrameRect {
  srcX: number;
  srcY: number;
  cropWidth: number;
  cropHeight: number;
  outWidth: number;
  outHeight: number;
}

export interface ComputeCropFrameInput {
  imageWidth: number;
  imageHeight: number;
  aspectRatio: number | null;
  zoom: number;
  offsetXPercent: number;
  offsetYPercent: number;
  maxOutWidth: number;
  maxOutHeight: number;
}

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

/**
 * Resolves a numeric aspect ratio for a preset given the source image dimensions.
 */
export function resolvePresetAspectRatio(
  preset: CropAspectPresetId,
  imageWidth: number,
  imageHeight: number,
): number {
  switch (preset) {
    case '1:1':
      return 1;
    case '1200:630':
      return 1200 / 630;
    case '16:9':
      return 16 / 9;
    case '9:16':
      return 9 / 16;
    case 'free':
    default:
      return imageWidth > 0 && imageHeight > 0 ? imageWidth / imageHeight : 16 / 9;
  }
}

/**
 * Computes source crop coordinates and non-upscaled output dimensions
 * for a given image size, target aspect ratio, zoom [1..3], and offsets [-100..100].
 */
export function computeCropFrame(input: ComputeCropFrameInput): CropFrameRect {
  const imgW = Math.max(1, input.imageWidth);
  const imgH = Math.max(1, input.imageHeight);
  const ratio =
    input.aspectRatio && Number.isFinite(input.aspectRatio) && input.aspectRatio > 0
      ? input.aspectRatio
      : imgW / imgH;
  const zoom = clamp(input.zoom, 1, 5);
  const offsetX = clamp(input.offsetXPercent, -100, 100);
  const offsetY = clamp(input.offsetYPercent, -100, 100);

  let baseW: number;
  let baseH: number;
  if (imgW / imgH > ratio) {
    baseH = imgH;
    baseW = imgH * ratio;
  } else {
    baseW = imgW;
    baseH = imgW / ratio;
  }

  const cropWidth = Math.max(1, Math.min(imgW, baseW / zoom));
  const cropHeight = Math.max(1, Math.min(imgH, baseH / zoom));

  const slackX = Math.max(0, imgW - cropWidth);
  const slackY = Math.max(0, imgH - cropHeight);
  const srcX = clamp(((offsetX + 100) / 200) * slackX, 0, slackX);
  const srcY = clamp(((offsetY + 100) / 200) * slackY, 0, slackY);

  // Never upscale beyond cropped pixel dimensions
  const maxW = Math.max(1, input.maxOutWidth);
  const maxH = Math.max(1, input.maxOutHeight);
  const scale = Math.min(1, maxW / cropWidth, maxH / cropHeight);

  const outWidth = Math.max(1, Math.round(cropWidth * scale));
  const outHeight =
    ratio === 1
      ? outWidth
      : Math.max(1, Math.round(cropHeight * scale));

  return {
    srcX,
    srcY,
    cropWidth,
    cropHeight,
    outWidth,
    outHeight,
  };
}

/**
 * Chooses the output MIME type while preserving transparency for PNG/WebP sources.
 */
export function resolveCropOutputMime(
  sourceMime: string,
  options: { preferWebp?: boolean; preservePng?: boolean } = {},
): 'image/png' | 'image/jpeg' | 'image/webp' {
  const mime = (sourceMime || '').toLowerCase();
  if (options.preferWebp) {
    return 'image/webp';
  }
  if (options.preservePng) {
    return mime === 'image/png' ? 'image/png' : 'image/jpeg';
  }
  if (mime === 'image/png' || mime === 'image/webp') {
    return 'image/webp';
  }
  return 'image/jpeg';
}
