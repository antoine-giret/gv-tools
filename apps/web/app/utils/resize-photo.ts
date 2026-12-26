const MAX_SIDE = 1600;

// Never cropped nor enlarged. Drawing it again also drops the EXIF data, the GPS position included
export async function resizePhoto(file: File, maxBytes: number) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const encode = (type: string, quality: number) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

  for (const quality of [0.85, 0.7, 0.5]) {
    let blob = await encode('image/webp', quality);
    // Browsers that cannot encode WebP, such as Safari, return a PNG: too large for a photo
    if (blob?.type !== 'image/webp') blob = await encode('image/jpeg', quality);
    if (blob && blob.size <= maxBytes) return blob;
  }

  throw new Error('Image encoding failed');
}
