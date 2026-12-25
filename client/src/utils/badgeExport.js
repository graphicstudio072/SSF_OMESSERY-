import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import { DEFAULT_BADGE_CONFIG, getCandidateBadgeFields } from '../components/BadgeCard';

// Physical print constants
const LOGICAL_WIDTH = 800; // Matches BadgeTemplateTab fontSize reference width (@ 800w)
const PRINT_DPI = 300;
const MM_PER_INCH = 25.4;
const DEFAULT_BADGE_WIDTH_MM = 90;
// 3x scale of 800w = 2400px wide (exceeds 300 DPI for a 90mm badge ~1063px while staying memory-safe via shared alias)
const PNG_RENDER_SCALE = 3;
const MAX_TEMPLATE_PX = 2400;
const MAX_PHOTO_PX = 960;

const mmToPx = (mm, dpi = PRINT_DPI) => Math.round((mm / MM_PER_INCH) * dpi);
const hasNonLatin1 = (text) => /[^\x00-\xFF]/.test(String(text || ''));
const yieldToUi = () => new Promise((resolve) => setTimeout(resolve, 0));

const ensureFontsReady = async () => {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore font loading API errors
    }
  }
};

const loadImageSafe = (src) =>
  new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = 'anonymous';
    }
    const timer = setTimeout(() => resolve(null), 8000);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });

const releaseCanvas = (canvas) => {
  if (!canvas) return;
  canvas.width = 0;
  canvas.height = 0;
};

const canvasToBlobSafe = (canvas, type = 'image/png', quality) =>
  new Promise((resolve, reject) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Failed to encode canvas image Blob.'));
        },
        type,
        quality
      );
      return;
    }
    try {
      const dataUrl = canvas.toDataURL(type, quality);
      const [header, base64] = dataUrl.split(',');
      const mime = header.match(/:(.*?);/)?.[1] || type;
      const bin = atob(base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
      resolve(new Blob([bytes], { type: mime }));
    } catch (err) {
      reject(err);
    }
  });

const triggerBlobDownload = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};

const savePdfAsBlob = (doc, filename) => {
  const blob = doc.output('blob');
  triggerBlobDownload(blob, filename);
};

const getNormalizedConfig = (settings) => ({
  photo: { ...DEFAULT_BADGE_CONFIG.photo, ...(settings.badgeTemplateConfig?.photo || {}) },
  name: { ...DEFAULT_BADGE_CONFIG.name, ...(settings.badgeTemplateConfig?.name || {}) },
  unit: { ...DEFAULT_BADGE_CONFIG.unit, ...(settings.badgeTemplateConfig?.unit || {}) },
  sector: { ...DEFAULT_BADGE_CONFIG.sector, ...(settings.badgeTemplateConfig?.sector || {}) },
  role: { ...DEFAULT_BADGE_CONFIG.role, ...(settings.badgeTemplateConfig?.role || {}) },
});

const drawRoundedRectPath = (ctx, x, y, w, h, r) => {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
};

const drawFallbackAvatar = (ctx, x, y, w, h) => {
  ctx.fillStyle = '#E5E7EB';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#9CA3AF';
  const cx = x + w / 2;
  const cy = y + h * 0.38;
  ctx.beginPath();
  ctx.arc(cx, cy, Math.min(w, h) * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx, y + h * 0.85, Math.min(w, h) * 0.3, Math.min(w, h) * 0.22, 0, Math.PI, 0);
  ctx.fill();
};

const drawCoverImage = (ctx, img, dx, dy, dw, dh) => {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const scale = Math.max(dw / iw, dh / ih);
  const sw = dw / scale;
  const sh = dh / scale;
  const sx = (iw - sw) / 2;
  const sy = (ih - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
};

const drawBadgeBackground = (ctx, templateImg, settings, canvasW, canvasH, scaleFactor) => {
  if (templateImg) {
    ctx.drawImage(templateImg, 0, 0, canvasW, canvasH);
    return;
  }

  const grad = ctx.createLinearGradient(0, 0, 0, canvasH);
  grad.addColorStop(0, '#064E3B');
  grad.addColorStop(0.55, '#065F46');
  grad.addColorStop(1, '#FFFFFF');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvasW, canvasH);

  ctx.fillStyle = '#A7F3D0';
  ctx.font = `700 ${20 * scaleFactor}px Inter, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    (settings.sectorName || 'SSF OMESSERY DIVISION').toUpperCase(),
    canvasW / 2,
    68 * scaleFactor
  );
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 ${26 * scaleFactor}px Inter, system-ui, sans-serif`;
  ctx.fillText('DELEGATE BADGE', canvasW / 2, 108 * scaleFactor);
};

const drawBadgePhoto = (ctx, photoImg, cfg, canvasW, canvasH, scaleFactor) => {
  if (cfg.photo.enabled === false) return;

  const pw = (cfg.photo.width / 100) * canvasW;
  const ph = (cfg.photo.height / 100) * canvasH;
  const px = (cfg.photo.x / 100) * canvasW - pw / 2;
  const py = (cfg.photo.y / 100) * canvasH - ph / 2;
  const cornerRadius = 14 * scaleFactor;

  ctx.save();
  if (cfg.photo.shape === 'circle') {
    ctx.beginPath();
    ctx.ellipse(px + pw / 2, py + ph / 2, pw / 2, ph / 2, 0, 0, Math.PI * 2);
    ctx.closePath();
  } else if (cfg.photo.shape === 'square') {
    ctx.beginPath();
    ctx.rect(px, py, pw, ph);
  } else {
    drawRoundedRectPath(ctx, px, py, pw, ph, cornerRadius);
  }
  ctx.clip();

  if (photoImg) {
    drawCoverImage(ctx, photoImg, px, py, pw, ph);
  } else {
    drawFallbackAvatar(ctx, px, py, pw, ph);
  }
  ctx.restore();

  if ((cfg.photo.borderWidth || 0) > 0) {
    ctx.save();
    ctx.strokeStyle = cfg.photo.borderColor || '#FFFFFF';
    ctx.lineWidth = cfg.photo.borderWidth * scaleFactor;
    if (cfg.photo.shape === 'circle') {
      ctx.beginPath();
      ctx.ellipse(px + pw / 2, py + ph / 2, pw / 2, ph / 2, 0, 0, Math.PI * 2);
    } else if (cfg.photo.shape === 'square') {
      ctx.beginPath();
      ctx.rect(px, py, pw, ph);
    } else {
      drawRoundedRectPath(ctx, px, py, pw, ph, cornerRadius);
    }
    ctx.stroke();
    ctx.restore();
  }
};

const drawBadgeTextFieldsOnCanvas = (ctx, fields, cfg, canvasW, canvasH, scaleFactor, keys) => {
  keys.forEach((key) => {
    const fCfg = cfg[key];
    if (fCfg?.enabled === false) return;
    const text = fields[key];
    if (!text) return;

    ctx.save();
    ctx.fillStyle = fCfg.color || '#111827';
    ctx.font = `${fCfg.fontWeight || '700'} ${(fCfg.fontSize || 24) * scaleFactor}px Inter, system-ui, sans-serif`;
    ctx.textAlign = fCfg.align || 'center';
    ctx.textBaseline = 'middle';
    const tx = (fCfg.x / 100) * canvasW;
    const ty = (fCfg.y / 100) * canvasH;
    ctx.fillText(text, tx, ty);
    ctx.restore();
  });
};

const hexToRgb = (hex) => {
  const clean = String(hex || '#111827').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [17, 24, 39];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
};

/**
 * Prepares the shared background template ONCE per PDF export as a LOSSLESS PNG
 * data URL so jsPDF stores it ONCE via alias ('SSF_BADGE_BG', FlateDecode 'FAST')
 * with ZERO JPEG compression artifacts and ZERO Invalid string length risk.
 */
const prepareSharedBackgroundAsset = (templateImg, settings, targetWidthMm) => {
  const aspectRatio = templateImg
    ? templateImg.naturalWidth / templateImg.naturalHeight
    : 3 / 4;
  const w = Math.min(
    MAX_TEMPLATE_PX,
    Math.max(mmToPx(targetWidthMm, PRINT_DPI), LOGICAL_WIDTH * 2, templateImg?.naturalWidth || 0)
  );
  const h = Math.round(w / aspectRatio);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  drawBadgeBackground(ctx, templateImg, settings, w, h, w / LOGICAL_WIDTH);
  const dataUrl = canvas.toDataURL('image/png');
  releaseCanvas(canvas);

  const effectiveDpi = Math.round((w / targetWidthMm) * MM_PER_INCH);
  console.info('[BadgeQuality] Export shared background prepared:', {
    sourcePx: templateImg ? `${templateImg.naturalWidth}×${templateImg.naturalHeight}` : 'fallback',
    exportPx: `${w}×${h}`,
    targetWidthMm: Number(targetWidthMm.toFixed(1)),
    effectiveDpi,
    format: 'PNG (lossless FlateDecode via shared alias)',
    approxKB: Math.round((dataUrl.length * 0.75) / 1024),
  });

  return { dataUrl, format: 'PNG', aspectRatio, width: w, height: h, effectiveDpi };
};

/**
 * Renders ONLY the candidate's clipped photo (with shape + border) at high DPI
 * so PDFs never re-embed the full badge background per delegate.
 */
const renderPhotoOverlayPng = async (photoUrl, cfg, resolveImageUrl, badgeAspectRatio) => {
  const photoImg = photoUrl ? await loadImageSafe(resolveImageUrl(photoUrl)) : null;

  // Compute pixel dimensions matching the photo slot aspect ratio cleanly
  const pw = Math.min(
    MAX_PHOTO_PX,
    Math.max(240, Math.round((cfg.photo.width / 100) * 1200))
  );
  const slotAspect =
    (cfg.photo.width / 100) / ((cfg.photo.height / 100) / badgeAspectRatio);
  const ph = Math.min(MAX_PHOTO_PX, Math.max(200, Math.round(pw / slotAspect)));

  const canvas = document.createElement('canvas');
  canvas.width = pw;
  canvas.height = ph;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const borderPx = (cfg.photo.borderWidth || 0) * (pw / 280);
  const cornerRadius = Math.min(pw, ph) * 0.08;

  ctx.save();
  if (cfg.photo.shape === 'circle') {
    ctx.beginPath();
    ctx.ellipse(pw / 2, ph / 2, (pw - borderPx) / 2, (ph - borderPx) / 2, 0, 0, Math.PI * 2);
    ctx.closePath();
  } else if (cfg.photo.shape === 'square') {
    ctx.beginPath();
    ctx.rect(borderPx / 2, borderPx / 2, pw - borderPx, ph - borderPx);
  } else {
    drawRoundedRectPath(ctx, borderPx / 2, borderPx / 2, pw - borderPx, ph - borderPx, cornerRadius);
  }
  ctx.clip();

  if (photoImg) {
    drawCoverImage(ctx, photoImg, 0, 0, pw, ph);
  } else {
    drawFallbackAvatar(ctx, 0, 0, pw, ph);
  }
  ctx.restore();

  if (borderPx > 0) {
    ctx.save();
    ctx.strokeStyle = cfg.photo.borderColor || '#FFFFFF';
    ctx.lineWidth = borderPx;
    if (cfg.photo.shape === 'circle') {
      ctx.beginPath();
      ctx.ellipse(pw / 2, ph / 2, (pw - borderPx) / 2, (ph - borderPx) / 2, 0, 0, Math.PI * 2);
    } else if (cfg.photo.shape === 'square') {
      ctx.beginPath();
      ctx.rect(borderPx / 2, borderPx / 2, pw - borderPx, ph - borderPx);
    } else {
      drawRoundedRectPath(ctx, borderPx / 2, borderPx / 2, pw - borderPx, ph - borderPx, cornerRadius);
    }
    ctx.stroke();
    ctx.restore();
  }

  const dataUrl = canvas.toDataURL('image/png');
  releaseCanvas(canvas);
  return dataUrl;
};

/**
 * Renders a single non-Latin-1 text label (e.g. Malayalam "കലാലയം") to a tiny
 * transparent PNG so jsPDF renders Unicode scripts cleanly without rasterizing
 * the entire badge.
 */
const renderUnicodeTextLine = (text, fCfg) => {
  const fontPx = Math.max(24, Math.round((fCfg.fontSize || 24) * 2.5));
  const fontStr = `${fCfg.fontWeight || '700'} ${fontPx}px Inter, "Noto Sans Malayalam", system-ui, sans-serif`;

  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  mCtx.font = fontStr;
  const textW = Math.ceil(mCtx.measureText(text).width);
  const w = Math.max(10, textW + 24);
  const h = Math.ceil(fontPx * 1.6);
  releaseCanvas(measureCanvas);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.font = fontStr;
  ctx.fillStyle = fCfg.color || '#111827';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2);

  const dataUrl = canvas.toDataURL('image/png');
  releaseCanvas(canvas);
  return { dataUrl, aspect: w / h, hPx: h };
};

/**
 * Draws a single badge directly into jsPDF using:
 *  - Shared cached background image (alias = 'SSF_BADGE_BG', stored ONCE)
 *  - Compact high-DPI photo overlay
 *  - True infinite-resolution PDF vector text (and tiny PNG only for Malayalam)
 */
const drawBadgeIntoPdf = async (
  doc,
  candidate,
  settings,
  resolveImageUrl,
  sharedBg,
  drawX,
  drawY,
  drawW,
  drawH
) => {
  const cfg = getNormalizedConfig(settings);
  const fields = getCandidateBadgeFields(candidate, settings);

  // Shared alias guarantees jsPDF embeds the LOSSLESS PNG background bytes ONCE total
  doc.addImage(
    sharedBg.dataUrl,
    sharedBg.format || 'PNG',
    drawX,
    drawY,
    drawW,
    drawH,
    'SSF_BADGE_BG',
    'FAST'
  );

  // Photo overlay
  if (cfg.photo.enabled !== false) {
    const photoOverlay = await renderPhotoOverlayPng(
      candidate.photoUrl,
      cfg,
      resolveImageUrl,
      sharedBg.aspectRatio
    );
    const pwMm = (cfg.photo.width / 100) * drawW;
    const phMm = (cfg.photo.height / 100) * drawH;
    const pxMm = drawX + (cfg.photo.x / 100) * drawW - pwMm / 2;
    const pyMm = drawY + (cfg.photo.y / 100) * drawH - phMm / 2;
    doc.addImage(photoOverlay, 'PNG', pxMm, pyMm, pwMm, phMm, undefined, 'FAST');
  }

  // Vector text (ASCII/Latin-1) + tiny transparent PNG only for Malayalam/Unicode
  const logicalToMm = drawW / LOGICAL_WIDTH;
  const mmToPt = 72 / MM_PER_INCH;

  ['name', 'unit', 'sector', 'role'].forEach((key) => {
    const fCfg = cfg[key];
    if (fCfg?.enabled === false) return;
    const text = fields[key];
    if (!text) return;

    const tx = drawX + (fCfg.x / 100) * drawW;
    const ty = drawY + (fCfg.y / 100) * drawH;
    const align = fCfg.align === 'left' || fCfg.align === 'right' ? fCfg.align : 'center';

    if (hasNonLatin1(text)) {
      const unicodeImg = renderUnicodeTextLine(String(text), fCfg);
      const drawLineH = (fCfg.fontSize || 24) * logicalToMm * 1.6;
      const drawLineW = drawLineH * unicodeImg.aspect;
      let ux = tx - drawLineW / 2;
      if (align === 'left') ux = tx;
      if (align === 'right') ux = tx - drawLineW;
      doc.addImage(unicodeImg.dataUrl, 'PNG', ux, ty - drawLineH / 2, drawLineW, drawLineH, undefined, 'FAST');
    } else {
      const fontWeightNum = Number(fCfg.fontWeight) || 700;
      const fontStyle = fontWeightNum >= 600 ? 'bold' : 'normal';
      const fontSizePt = Math.max(4, (fCfg.fontSize || 24) * logicalToMm * mmToPt);
      const [r, g, b] = hexToRgb(fCfg.color || '#111827');
      doc.setFont('helvetica', fontStyle);
      doc.setFontSize(fontSizePt);
      doc.setTextColor(r, g, b);
      doc.text(String(text), tx, ty, { align, baseline: 'middle' });
    }
  });
};

/**
 * Full canvas renderer used for single PNG & bulk PNG ZIP downloads (Blob-based).
 */
export const renderBadgeCanvasBlob = async (candidate, settings, resolveImageUrl, options = {}) => {
  const { cachedTemplateImg = undefined } = options;
  await ensureFontsReady();

  const cfg = getNormalizedConfig(settings);
  const fields = getCandidateBadgeFields(candidate, settings);

  const templateImg =
    cachedTemplateImg !== undefined
      ? cachedTemplateImg
      : settings.badgeTemplateUrl
      ? await loadImageSafe(resolveImageUrl(settings.badgeTemplateUrl))
      : null;

  const photoImg =
    cfg.photo.enabled !== false && candidate.photoUrl
      ? await loadImageSafe(resolveImageUrl(candidate.photoUrl))
      : null;

  const aspectRatio = templateImg
    ? templateImg.naturalWidth / templateImg.naturalHeight
    : 3 / 4;
  const canvasW = Math.min(
    MAX_TEMPLATE_PX,
    Math.max(LOGICAL_WIDTH * PNG_RENDER_SCALE, templateImg?.naturalWidth || 0)
  );
  const canvasH = Math.round(canvasW / aspectRatio);
  const scaleFactor = canvasW / LOGICAL_WIDTH;

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  drawBadgeBackground(ctx, templateImg, settings, canvasW, canvasH, scaleFactor);
  drawBadgePhoto(ctx, photoImg, cfg, canvasW, canvasH, scaleFactor);
  drawBadgeTextFieldsOnCanvas(ctx, fields, cfg, canvasW, canvasH, scaleFactor, [
    'name',
    'unit',
    'sector',
    'role',
  ]);

  const blob = await canvasToBlobSafe(canvas, 'image/png');
  releaseCanvas(canvas);
  return { blob, width: canvasW, height: canvasH, aspectRatio };
};

export const renderBadgeCanvasData = async (candidate, settings, resolveImageUrl, options = {}) => {
  const { blob, width, height, aspectRatio } = await renderBadgeCanvasBlob(
    candidate,
    settings,
    resolveImageUrl,
    options
  );
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to encode badge image.'));
    reader.readAsDataURL(blob);
  });
  return { dataUrl, width, height, aspectRatio };
};

const safeFileSlug = (c) =>
  `${(c.name || 'badge').replace(/[^a-zA-Z0-9]+/g, '_')}_${c.ticketId || 'ID'}`;

export const exportSingleBadgePng = async (candidate, settings, resolveImageUrl) => {
  const { blob } = await renderBadgeCanvasBlob(candidate, settings, resolveImageUrl);
  triggerBlobDownload(blob, `BADGE_${safeFileSlug(candidate)}.png`);
};

export const exportSingleBadgePdf = async (candidate, settings, resolveImageUrl) => {
  await ensureFontsReady();
  const templateImg = settings.badgeTemplateUrl
    ? await loadImageSafe(resolveImageUrl(settings.badgeTemplateUrl))
    : null;
  const badgeW = DEFAULT_BADGE_WIDTH_MM;
  const sharedBg = prepareSharedBackgroundAsset(templateImg, settings, badgeW);
  const badgeH = Number((badgeW / sharedBg.aspectRatio).toFixed(2));
  const orientation = badgeW >= badgeH ? 'landscape' : 'portrait';

  const doc = new jsPDF({
    orientation,
    unit: 'mm',
    format: [badgeW, badgeH],
    compress: true,
  });
  await drawBadgeIntoPdf(doc, candidate, settings, resolveImageUrl, sharedBg, 0, 0, badgeW, badgeH);
  savePdfAsBlob(doc, `BADGE_${safeFileSlug(candidate)}.pdf`);
};

export const exportBulkBadgesZip = async (candidates, settings, resolveImageUrl, onProgress) => {
  await ensureFontsReady();
  const templateImg = settings.badgeTemplateUrl
    ? await loadImageSafe(resolveImageUrl(settings.badgeTemplateUrl))
    : null;

  const zip = new JSZip();
  for (let i = 0; i < candidates.length; i += 1) {
    const c = candidates[i];
    onProgress?.({
      current: i + 1,
      total: candidates.length,
      label: `Rendering ${c.name}...`,
    });
    const { blob } = await renderBadgeCanvasBlob(c, settings, resolveImageUrl, {
      cachedTemplateImg: templateImg,
    });
    zip.file(`BADGE_${safeFileSlug(c)}.png`, blob);
    await yieldToUi();
  }
  onProgress?.({ current: candidates.length, total: candidates.length, label: 'Packaging ZIP...' });
  const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
  triggerBlobDownload(zipBlob, `SSF-BADGES-300DPI-${Date.now()}.zip`);
};

export const exportBulkBadgesPdf = async (candidates, settings, resolveImageUrl, onProgress) => {
  await ensureFontsReady();
  const templateImg = settings.badgeTemplateUrl
    ? await loadImageSafe(resolveImageUrl(settings.badgeTemplateUrl))
    : null;
  const badgeW = DEFAULT_BADGE_WIDTH_MM;
  const sharedBg = prepareSharedBackgroundAsset(templateImg, settings, badgeW);
  const badgeH = Number((badgeW / sharedBg.aspectRatio).toFixed(2));
  const orientation = badgeW >= badgeH ? 'landscape' : 'portrait';

  const doc = new jsPDF({
    orientation,
    unit: 'mm',
    format: [badgeW, badgeH],
    compress: true,
  });

  for (let i = 0; i < candidates.length; i += 1) {
    const c = candidates[i];
    onProgress?.({
      current: i + 1,
      total: candidates.length,
      label: `Adding ${c.name} (300 DPI Vector PDF)...`,
    });
    if (i > 0) doc.addPage([badgeW, badgeH], orientation);
    await drawBadgeIntoPdf(doc, c, settings, resolveImageUrl, sharedBg, 0, 0, badgeW, badgeH);
    await yieldToUi();
  }
  savePdfAsBlob(doc, `SSF-BADGES-300DPI-${Date.now()}.pdf`);
};

/**
 * Exports a print-ready A3 Print Sheet PDF with 9 badges per A3 page (3x3 grid).
 * Portrait A3 = 297mm x 420mm | Landscape A3 = 420mm x 297mm.
 * Background template is stored ONCE via jsPDF alias + vector text prevents
 * RangeError: Invalid string length even on large 50-100+ badge batches.
 */
export const exportA3PrintSheetPdf = async (
  candidates,
  settings,
  resolveImageUrl,
  options = {},
  onProgress
) => {
  await ensureFontsReady();
  const templateImg = settings.badgeTemplateUrl
    ? await loadImageSafe(resolveImageUrl(settings.badgeTemplateUrl))
    : null;

  const {
    orientation = 'portrait', // 'portrait' (297x420) | 'landscape' (420x297)
    cols: rawCols = 3,
    rows: rawRows = 3,
    marginMm = 10,
    gapMm = 6,
    showCropMarks = true,
  } = options;

  const cols = Math.min(8, Math.max(1, Math.round(Number(rawCols) || 3)));
  const rows = Math.min(8, Math.max(1, Math.round(Number(rawRows) || 3)));
  const perPage = cols * rows;

  const doc = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a3',
    compress: true,
  });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const cellW = (pageW - marginMm * 2 - gapMm * (cols - 1)) / cols;
  const cellH = (pageH - marginMm * 2 - gapMm * (rows - 1)) / rows;

  const sharedBg = prepareSharedBackgroundAsset(templateImg, settings, cellW);

  // Fit badge inside cell preserving exact aspect ratio
  let drawW = cellW;
  let drawH = drawW / sharedBg.aspectRatio;
  if (drawH > cellH) {
    drawH = cellH;
    drawW = drawH * sharedBg.aspectRatio;
  }

  for (let i = 0; i < candidates.length; i += 1) {
    const c = candidates[i];
    const sheetNumber = Math.floor(i / perPage) + 1;
    onProgress?.({
      current: i + 1,
      total: candidates.length,
      label: `Placing ${c.name} on A3 sheet ${sheetNumber} (${cols}×${rows})...`,
    });

    if (i > 0 && i % perPage === 0) {
      doc.addPage('a3', orientation);
    }

    const slot = i % perPage;
    const col = slot % cols;
    const row = Math.floor(slot / cols);
    const cellX = marginMm + col * (cellW + gapMm);
    const cellY = marginMm + row * (cellH + gapMm);
    const drawX = cellX + (cellW - drawW) / 2;
    const drawY = cellY + (cellH - drawH) / 2;

    await drawBadgeIntoPdf(doc, c, settings, resolveImageUrl, sharedBg, drawX, drawY, drawW, drawH);

    // Subtle cut/crop marks at the 4 corners of each badge
    if (showCropMarks) {
      doc.setDrawColor(140, 140, 140);
      doc.setLineWidth(0.2);
      const m = Math.min(2.5, Math.max(1, marginMm / 3));
      doc.line(drawX - m, drawY, drawX - 0.5, drawY);
      doc.line(drawX, drawY - m, drawX, drawY - 0.5);
      doc.line(drawX + drawW + 0.5, drawY, drawX + drawW + m, drawY);
      doc.line(drawX + drawW, drawY - m, drawX + drawW, drawY - 0.5);
      doc.line(drawX - m, drawY + drawH, drawX - 0.5, drawY + drawH);
      doc.line(drawX, drawY + drawH + 0.5, drawX, drawY + drawH + m);
      doc.line(drawX + drawW + 0.5, drawY + drawH, drawX + drawW + m, drawY + drawH);
      doc.line(drawX + drawW, drawY + drawH + 0.5, drawX + drawW, drawY + drawH + m);
    }

    await yieldToUi();
  }

  const totalSheets = Math.ceil(candidates.length / perPage);
  savePdfAsBlob(
    doc,
    `SSF-A3-${cols}x${rows}-${perPage}up-${totalSheets}pages-${Date.now()}.pdf`
  );
};
