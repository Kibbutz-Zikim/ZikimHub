/**
 * Turns a photo into a small picture, as text that fits in one record (the store allows about 16 KB).
 * To be replaced by the SDK's picture upload when there is one (GitHub issue 11).
 */
export const MAX_PHOTO_LENGTH = 15_500;

const SIDES = [800, 640, 480, 360, 240];
const QUALITIES = [0.6, 0.45, 0.3];

export async function smallPhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas is not available');
    for (const side of SIDES) {
      const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      context.fillStyle = 'white'; // behind transparent pictures, which JPEG would turn black
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const quality of QUALITIES) {
        const picture = encode(canvas, quality);
        if (picture.length <= MAX_PHOTO_LENGTH) return picture;
      }
    }
    throw new Error('The photo is still too big');
  } finally {
    bitmap.close();
  }
}

/** WebP is smallest. Browsers that can't write it give a PNG instead, so use JPEG there. */
function encode(canvas: HTMLCanvasElement, quality: number): string {
  const webp = canvas.toDataURL('image/webp', quality);
  return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', quality);
}
