/**
 * Client-side image compression/resizing utility.
 * Converts large uploaded images to WebP (with JPEG/PNG fallback) so uploads
 * persist quickly and pages load much faster on mobile connections.
 */
export async function compressImageFile(
  file,
  { maxWidth = 1400, maxHeight = 1400, quality = 0.82, preferWebP = true } = {}
) {
  if (!file || !file.type?.startsWith('image/')) return file;
  // Skip SVGs & GIFs so vector crispness / animation is preserved
  if (file.type === 'image/svg+xml' || file.type === 'image/gif') return file;
  // Skip tiny images (< 120 KB)
  if (file.size < 120 * 1024) return file;

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { naturalWidth: w, naturalHeight: h } = img;
      if (!w || !h) {
        resolve(file);
        return;
      }

      const ratio = Math.min(1, maxWidth / w, maxHeight / h);
      const targetW = Math.max(1, Math.round(w * ratio));
      const targetH = Math.max(1, Math.round(h * ratio));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, targetW, targetH);

      const isPngWithAlpha = file.type === 'image/png' && !preferWebP;
      const mimeType = isPngWithAlpha ? 'image/png' : preferWebP ? 'image/webp' : 'image/jpeg';
      const ext = mimeType === 'image/webp' ? 'webp' : mimeType === 'image/png' ? 'png' : 'jpg';

      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
          const baseName = file.name.replace(/\.[^.]+$/, '') || 'image';
          const compressed = new File([blob], `${baseName}.${ext}`, {
            type: mimeType,
            lastModified: Date.now(),
          });
          resolve(compressed);
        },
        mimeType,
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}
