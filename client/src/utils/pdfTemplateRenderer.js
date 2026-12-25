/**
 * Client-side PDF template parser & high-DPI renderer using pdf.js loaded
 * lazily from CDN so the initial app bundle stays small and works on Render
 * with zero native dependencies.
 */
const PDFJS_VERSION = '4.4.168';
const PDFJS_CDN_URL = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}/pdf.min.mjs`;
const PDFJS_WORKER_URL = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}/pdf.worker.min.mjs`;

let pdfJsPromise = null;

async function loadPdfJs() {
  if (!pdfJsPromise) {
    pdfJsPromise = import(/* @vite-ignore */ PDFJS_CDN_URL).then((lib) => {
      if (lib?.GlobalWorkerOptions) {
        lib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
      }
      return lib;
    });
  }
  return pdfJsPromise;
}

/**
 * Validates and opens a PDF File, returning { pdfDoc, pageCount }.
 * Surfaces clear errors for password-protected, oversized, or corrupted PDFs.
 */
export async function openPdfTemplateFile(file, maxSizeMb = 10) {
  if (!file) {
    throw new Error('No PDF file selected.');
  }
  const isPdf =
    file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
  if (!isPdf) {
    throw new Error('Invalid file type. Please upload a valid .pdf file.');
  }
  if (file.size > maxSizeMb * 1024 * 1024) {
    throw new Error(`PDF file is too large. Please upload a PDF under ${maxSizeMb}MB.`);
  }

  const arrayBuffer = await file.arrayBuffer();
  const headerBytes = new Uint8Array(arrayBuffer.slice(0, 5));
  const header = String.fromCharCode(...headerBytes);
  if (!header.startsWith('%PDF-')) {
    throw new Error('Corrupted or invalid PDF file (missing PDF header).');
  }

  let pdfjsLib;
  try {
    pdfjsLib = await loadPdfJs();
  } catch {
    throw new Error(
      'Unable to load the PDF renderer. Check your internet connection and try again.'
    );
  }

  try {
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdfDoc = await loadingTask.promise;
    return { pdfDoc, pageCount: pdfDoc.numPages || 1 };
  } catch (err) {
    if (err?.name === 'PasswordException') {
      throw new Error(
        'This PDF is password-protected. Please remove the password and upload it again.'
      );
    }
    throw new Error(
      `Could not read PDF file: ${err?.message || 'corrupted or unsupported PDF'}.`
    );
  }
}

/**
 * Renders a specific page (1-indexed) of an open pdf.js document to a crisp
 * high-DPI PNG File (up to 1800px wide for 300 DPI print clarity).
 */
export async function renderPdfPageToPngFile(
  pdfDoc,
  pageNumber = 1,
  baseName = 'badge-template',
  targetWidthPx = 1800
) {
  const safePage = Math.min(pdfDoc.numPages, Math.max(1, Math.round(pageNumber)));
  const page = await pdfDoc.getPage(safePage);
  const baseViewport = page.getViewport({ scale: 1 });

  const scale = Math.min(
    4,
    Math.max(1.5, targetWidthPx / Math.max(1, baseViewport.width))
  );
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({ canvasContext: ctx, viewport }).promise;

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to render PDF page to PNG.'))),
      'image/png'
    );
  });

  const previewUrl = URL.createObjectURL(blob);
  const file = new File([blob], `${baseName}-page-${safePage}.png`, {
    type: 'image/png',
    lastModified: Date.now(),
  });

  // Release canvas memory immediately
  canvas.width = 0;
  canvas.height = 0;

  return { file, previewUrl, width: viewport.width, height: viewport.height, pageNumber: safePage };
}
