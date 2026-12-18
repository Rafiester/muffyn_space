import { validateImageFile } from './validation';

const maxBytes = 5 * 1024 * 1024;

async function checkSignature(file: File) {
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const starts = (...bytes: number[]) => bytes.every((b, index) => header[index] === b);
  if (file.type === 'image/png') return /\.png$/i.test(file.name) && starts(137,80,78,71,13,10,26,10);
  if (file.type === 'image/jpeg') return /\.jpe?g$/i.test(file.name) && starts(255,216,255);
  return file.type === 'image/webp' && /\.webp$/i.test(file.name) &&
    starts(82,73,70,70) && String.fromCharCode(...header.slice(8)) === 'WEBP';
}

function canvasContext(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Image processing is unavailable in this browser.');
  ctx.imageSmoothingQuality = 'high';
  return ctx;
}

function measure(image: ImageBitmap) {
  const ctx = canvasContext(40, 40);
  ctx.fillStyle = '#081433';
  ctx.fillRect(0, 0, 40, 40);
  ctx.drawImage(image, 0, 0, 40, 40);
  const pixels = ctx.getImageData(0, 0, 40, 40).data;
  const cells = Array<number>(25).fill(0);
  const linear = (channel: number) => {
    const v = channel / 255;
    return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  };
  for (let i = 0; i < 1600; i++) {
    const cell = Math.floor(i / 320) * 5 + Math.floor(i % 40 / 8);
    cells[cell] += .2126 * linear(pixels[i*4]) + .7152 * linear(pixels[i*4+1]) + .0722 * linear(pixels[i*4+2]);
  }
  return cells.map(sum => Math.round(sum * 255 / 64));
}

export async function validateWallpaperFile(file: File): Promise<void> {
  if (!await checkSignature(file)) {
    throw new Error('Choose a valid JPG, PNG, or WebP with a matching file extension.');
  }
  const check = await validateImageFile(file, { maxBytes, maxDimension: 8192 });
  if (!check.valid) {
    throw new Error(check.reason || 'Invalid wallpaper image.');
  }
}

export async function prepareWallpaper(file: File) {
  await validateWallpaperFile(file);
  const image = await createImageBitmap(file);
  try {
    const samples = measure(image);
    const scale = Math.min(1, 2560 / Math.max(image.width, image.height));
    let blob: Blob = file;
    if (scale < 1 || (file.type !== 'image/webp' && file.size > 1024 * 1024)) {
      const ctx = canvasContext(Math.max(1, Math.round(image.width * scale)), Math.max(1, Math.round(image.height * scale)));
      ctx.drawImage(image, 0, 0, ctx.canvas.width, ctx.canvas.height);
      const encoded = await new Promise<Blob | null>(resolve => ctx.canvas.toBlob(resolve, 'image/webp', .88));
      if (encoded && encoded.size <= maxBytes && (scale < 1 || encoded.size < file.size)) {
        blob = encoded;
      } else if (scale < 1) {
        throw new Error('Unable to optimize this wallpaper. Choose a smaller image.');
      }
    }
    return { blob, samples, backgroundImage: 'wallpaper:' + crypto.randomUUID() };
  } finally {
    image.close();
  }
}
