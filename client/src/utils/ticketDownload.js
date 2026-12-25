import { toBlob } from 'html-to-image';

/**
 * Compresses & resizes a user-selected image file on the client using HTML5 Canvas
 * so it loads fast and fits comfortably inside MongoDB documents.
 */
export const compressImageToDataUrl = (file, maxDimension = 480, quality = 0.82) => {
  return new Promise((resolve, reject) => {
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!file || !allowedTypes.includes(file.type.toLowerCase())) {
      reject(new Error('Only JPG, JPEG, PNG, and WebP images are allowed.'));
      return;
    }

    // Reject extremely huge raw files (> 10MB) before reading into memory
    if (file.size > 10 * 1024 * 1024) {
      reject(new Error('Image file is too large. Please select a photo under 10MB.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read selected photo.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid or corrupted image file.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas compression unavailable in this browser.'));
          return;
        }

        // Fill white background in case PNG has transparency
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
};

/**
 * Ensures all <img> tags inside the ticket element have finished loading
 * before capturing to PNG so no photo or template appears blank.
 */
const waitForImagesLoaded = async (container) => {
  const imgs = Array.from(container.querySelectorAll('img'));
  await Promise.all(
    imgs.map((img) => {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      return new Promise((resolve) => {
        const timer = setTimeout(resolve, 4000);
        const done = () => {
          clearTimeout(timer);
          resolve();
        };
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
      });
    })
  );
};

export const downloadTicketAsPng = async (elementId, filename = 'SSF-OMY-TICKET.png') => {
  const node = document.getElementById(elementId);
  if (!node) {
    throw new Error(`Element #${elementId} not found`);
  }

  try {
    await waitForImagesLoaded(node);

    const blob = await toBlob(node, {
      quality: 0.96,
      pixelRatio: 2,
      cacheBust: false,
      skipAutoScale: true,
      backgroundColor: '#ffffff',
    });
    if (!blob) {
      throw new Error('Failed to generate ticket image Blob.');
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = filename;
    link.href = url;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return true;
  } catch (error) {
    console.warn('html-to-image failed, falling back to window.print', error);
    window.print();
    return false;
  }
};

export const printTicket = () => {
  window.print();
};
