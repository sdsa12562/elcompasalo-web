const MAX_RAW_UPLOAD_BYTES = 12 * 1024 * 1024; // 12 MB pre-compression cap
const MAX_COMPRESSED_BYTES = 2 * 1024 * 1024; // 2 MB post-compression cap (matches Supabase bucket limit)
const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

/**
 * Validates file type & size, then resizes and compresses phone camera photos in the browser
 * so uploads stay fast on cellular data and small (~90-180 KB each) for free storage.
 */
export async function compressImageFile(
  file: File,
  maxDimension = 1280,
  quality = 0.82
): Promise<{ blob: Blob; dataUrl: string }> {
  const mime = (file.type || '').toLowerCase();
  const hasAllowedMime = mime !== '' && ALLOWED_IMAGE_MIME_TYPES.has(mime);
  const hasAllowedExt = /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name || '');

  if (!hasAllowedMime && !hasAllowedExt) {
    throw new Error(
      'Formato no permitido. Sube solo imágenes JPG, PNG, WebP o HEIC desde tu cámara o galería.'
    );
  }

  if (file.size > MAX_RAW_UPLOAD_BYTES) {
    throw new Error(
      'La foto supera el límite máximo de 12 MB. Elige una imagen más ligera o tómala en resolución estándar.'
    );
  }

  const imageBitmap = await createImageBitmap(file);
  const { width, height } = imageBitmap;

  let targetW = width;
  let targetH = height;

  if (width > maxDimension || height > maxDimension) {
    if (width >= height) {
      targetW = maxDimension;
      targetH = Math.round((height / width) * maxDimension);
    } else {
      targetH = maxDimension;
      targetW = Math.round((width / height) * maxDimension);
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    imageBitmap.close();
    throw new Error('No se pudo inicializar el compresor de imágenes.');
  }

  // White backdrop in case user uploads a transparent PNG
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(imageBitmap, 0, 0, targetW, targetH);
  imageBitmap.close();

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('No se pudo comprimir la imagen.'))),
      'image/jpeg',
      quality
    );
  });

  if (blob.size > MAX_COMPRESSED_BYTES) {
    throw new Error(
      'La imagen comprimida aún supera 2 MB. Intenta con una foto más pequeña.'
    );
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('No se pudo leer la imagen comprimida.'));
    reader.readAsDataURL(blob);
  });

  return { blob, dataUrl };
}
