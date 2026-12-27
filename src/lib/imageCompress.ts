export interface CompressOptions {
  maxWidth?: number;
  maxHeight?: number;
  maxBytes?: number;
  initialQuality?: number;
}

/**
 * Compresses an image file client-side via canvas into a compact WebP/JPEG data URL
 * so uploaded profile photos, project thumbnails, and screenshots persist reliably in Firestore.
 */
export async function compressImageToDataUrl(
  file: File,
  options: CompressOptions = {}
): Promise<string> {
  const {
    maxWidth = 1000,
    maxHeight = 1000,
    maxBytes = 150 * 1024,
    initialQuality = 0.82,
  } = options;

  if (!file.type.startsWith('image/')) {
    throw new Error('Please select a valid image file (PNG, JPG, WEBP, GIF).');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Could not read image file from device.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Failed to decode image file.'));
    image.src = dataUrl;
  });

  let targetWidth = img.naturalWidth || img.width;
  let targetHeight = img.naturalHeight || img.height;

  const ratio = Math.min(1, maxWidth / targetWidth, maxHeight / targetHeight);
  targetWidth = Math.max(1, Math.round(targetWidth * ratio));
  targetHeight = Math.max(1, Math.round(targetHeight * ratio));

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is not available in this browser.');
  }

  let mimeType = 'image/webp';
  let quality = initialQuality;

  for (let attempt = 0; attempt < 7; attempt++) {
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    ctx.clearRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    let output = canvas.toDataURL(mimeType, quality);
    // Fallback if browser doesn't encode WebP
    if (!output.startsWith('data:image/webp')) {
      mimeType = 'image/jpeg';
      output = canvas.toDataURL(mimeType, quality);
    }

    if (output.length <= maxBytes) {
      return output;
    }

    if (quality > 0.45) {
      quality = Math.max(0.4, quality - 0.14);
    } else {
      targetWidth = Math.max(240, Math.round(targetWidth * 0.78));
      targetHeight = Math.max(180, Math.round(targetHeight * 0.78));
      quality = 0.7;
    }
  }

  canvas.width = Math.min(targetWidth, 640);
  canvas.height = Math.min(targetHeight, 640);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const fallback = canvas.toDataURL('image/jpeg', 0.45);
  if (fallback.length > 240_000) {
    throw new Error('Image is still too large after compression. Please pick a smaller image.');
  }
  return fallback;
}
