import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import { DEFAULT_BADGE_CONFIG, getCandidateBadgeFields } from '../components/BadgeCard';

// Physical print constants
const LOGICAL_WIDTH = 800; // Matches BadgeTemplateTab fontSize reference width (@ 800w)
const PRINT_DPI = 300;
const MM_PER_INCH = 25.4;
const DEFAULT_BADGE_WIDTH_MM = 90;
// 3x scale of 800w = 2400px wide (exceeds 300 DPI for a 90mm badge ~1063px, crisp even on A3)
const PNG_RENDER_SCALE = 3;
const MAX_CANVAS_WIDTH = 2400;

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
 * Draws pure Latin-1 text fields as true infinite-resolution vector text in jsPDF.
 * Non-Latin-1 text (e.g. Malayalam "കലാലയം") is skipped here and rendered crisply
 * on the 300 DPI canvas instead so glyphs never corrupt.
 */
const drawBadgeVectorTextInPdf = (doc, fields, cfg, drawX, drawY, drawW, drawH, vectorKeys) => {
  const logicalToMm = drawW / LOGICAL_WIDTH;
  const mmToPt = 72 / MM_PER_INCH;

  vectorKeys.forEach((key) => {
    const fCfg = cfg[key];
    if (fCfg?.enabled === false) return;
    const text = fields[key];
    if (!text) return;

    const fontWeightNum = Number(fCfg.fontWeight) || 700;
    const fontStyle = fontWeightNum >= 600 ? 'bold' : 'normal';
    const fontSizePt = Math.max(4, (fCfg.fontSize || 24) * logicalToMm * mmToPt);

    const [r, g, b] = hexToRgb(fCfg.color || '#111827');
    doc.setFont('helvetica', fontStyle);
    doc.setFontSize(fontSizePt);
    doc.setTextColor(r, g, b);

    const tx = drawX + (fCfg.x / 100) * drawW;
    const ty = drawY + (fCfg.y / 100) * drawH;
    const align = fCfg.align === 'left' || fCfg.align === 'right' ? fCfg.align : 'center';

    doc.text(String(text), tx, ty, { align, baseline: 'middle' });
  });
};

const getHighResCanvasDimensions = (templateImg, targetWidthMm = null) => {
  const aspectRatio = templateImg
    ? templateImg.naturalWidth / templateImg.naturalHeight
    : 3 / 4;

  let canvasW;
  if (targetWidthMm) {
    // Print target at 300 DPI, floored at 2x logical width for sharp edges
    canvasW = Math.max(
      mmToPx(targetWidthMm, PRINT_DPI),
      LOGICAL_WIDTH * 2,
      templateImg?.naturalWidth || 0
    );
  } else {
    canvasW = Math.max(LOGICAL_WIDTH * PNG_RENDER_SCALE, templateImg?.naturalWidth || 0);
  }

  canvasW = Math.min(canvasW, MAX_CANVAS_WIDTH);
  const canvasH = Math.round(canvasW / aspectRatio);
  return { canvasW, canvasH, aspectRatio, scaleFactor: canvasW / LOGICAL_WIDTH };
};

/**
 * Renders a candidate badge onto a high-res 300-DPI-equivalent lossless PNG Canvas.
 * Supports optional `vectorTextKeys` to omit ASCII text from raster when drawn as
 * vector text inside jsPDF.
 */
export const renderBadgeCanvasData = async (
  candidate,
  settings,
  resolveImageUrl,
  options = {}
) => {
  const {
    cachedTemplateImg = undefined,
    targetWidthMm = null,
    rasterTextKeys = ['name', 'unit', 'sector', 'role'],
  } = options;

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

  const { canvasW, canvasH, aspectRatio, scaleFactor } = getHighResCanvasDimensions(
    templateImg,
    targetWidthMm
  );

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  drawBadgeBackground(ctx, templateImg, settings, canvasW, canvasH, scaleFactor);
  drawBadgePhoto(ctx, photoImg, cfg, canvasW, canvasH, scaleFactor);
  drawBadgeTextFieldsOnCanvas(ctx, fields, cfg, canvasW, canvasH, scaleFactor, rasterTextKeys);

  const dataUrl = canvas.toDataURL('image/png');
  releaseCanvas(canvas);

  return {
    dataUrl,
    width: canvasW,
    height: canvasH,
    aspectRatio,
  };
};

// Partition badge text keys so pure Latin-1 renders as crisp PDF vector text
// and Unicode/Malayalam renders cleanly on the 300 DPI canvas.
const partitionTextKeysForPdf = (fields, cfg) => {
  const vectorKeys = [];
  const rasterKeys = [];
  ['name', 'unit', 'sector', 'role'].forEach((key) => {
    if (cfg[key]?.enabled === false) return;
    const text = fields[key];
    if (!text) return;
    if (hasNonLatin1(text)) {
      rasterKeys.push(key);
    } else {
      vectorKeys.push(key);
    }
  });
  return { vectorKeys, rasterKeys };
};

const safeFileSlug = (c) =>
  `${(c.name || 'badge').replace(/[^a-zA-Z0-9]+/g, '_')}_${c.ticketId || 'ID'}`;

export const exportSingleBadgePng = async (candidate, settings, resolveImageUrl) => {
  const { dataUrl } = await renderBadgeCanvasData(candidate, settings, resolveImageUrl);
  const link = document.createElement('a');
  link.download = `BADGE_${safeFileSlug(candidate)}.png`;
  link.href = dataUrl;
  link.click();
};

export const exportSingleBadgePdf = async (candidate, settings, resolveImageUrl) => {
  await ensureFontsReady();
  const cfg = getNormalizedConfig(settings);
  const fields = getCandidateBadgeFields(candidate, settings);
  const templateImg = settings.badgeTemplateUrl
    ? await loadImageSafe(resolveImageUrl(settings.badgeTemplateUrl))
    : null;
  const { vectorKeys, rasterKeys } = partitionTextKeysForPdf(fields, cfg);

  const badgeW = DEFAULT_BADGE_WIDTH_MM;
  const { dataUrl, aspectRatio } = await renderBadgeCanvasData(
    candidate,
    settings,
    resolveImageUrl,
    { cachedTemplateImg: templateImg, targetWidthMm: badgeW, rasterTextKeys: rasterKeys }
  );
  const badgeH = Number((badgeW / aspectRatio).toFixed(2));
  const orientation = badgeW >= badgeH ? 'landscape' : 'portrait';

  const doc = new jsPDF({
    orientation,
    unit: 'mm',
    format: [badgeW, badgeH],
    compress: false,
  });
  doc.addImage(dataUrl, 'PNG', 0, 0, badgeW, badgeH, undefined, 'NONE');
  drawBadgeVectorTextInPdf(doc, fields, cfg, 0, 0, badgeW, badgeH, vectorKeys);
  doc.save(`BADGE_${safeFileSlug(candidate)}.pdf`);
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
      label: `Rendering ${c.name} (300 DPI)...`,
    });
    const { dataUrl } = await renderBadgeCanvasData(c, settings, resolveImageUrl, {
      cachedTemplateImg: templateImg,
    });
    const base64 = dataUrl.split(',')[1];
    zip.file(`BADGE_${safeFileSlug(c)}.png`, base64, { base64: true });
    await yieldToUi();
  }
  onProgress?.({ current: candidates.length, total: candidates.length, label: 'Compressing ZIP...' });
  const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `SSF-BADGES-300DPI-${Date.now()}.zip`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};

export const exportBulkBadgesPdf = async (candidates, settings, resolveImageUrl, onProgress) => {
  await ensureFontsReady();
  const cfg = getNormalizedConfig(settings);
  const templateImg = settings.badgeTemplateUrl
    ? await loadImageSafe(resolveImageUrl(settings.badgeTemplateUrl))
    : null;

  let doc = null;
  for (let i = 0; i < candidates.length; i += 1) {
    const c = candidates[i];
    onProgress?.({
      current: i + 1,
      total: candidates.length,
      label: `Adding ${c.name} (300 DPI Vector PDF)...`,
    });
    const fields = getCandidateBadgeFields(c, settings);
    const { vectorKeys, rasterKeys } = partitionTextKeysForPdf(fields, cfg);

    const badgeW = DEFAULT_BADGE_WIDTH_MM;
    const { dataUrl, aspectRatio } = await renderBadgeCanvasData(c, settings, resolveImageUrl, {
      cachedTemplateImg: templateImg,
      targetWidthMm: badgeW,
      rasterTextKeys: rasterKeys,
    });
    const badgeH = Number((badgeW / aspectRatio).toFixed(2));
    const orientation = badgeW >= badgeH ? 'landscape' : 'portrait';

    if (!doc) {
      doc = new jsPDF({
        orientation,
        unit: 'mm',
        format: [badgeW, badgeH],
        compress: false,
      });
    } else {
      doc.addPage([badgeW, badgeH], orientation);
    }
    doc.addImage(dataUrl, 'PNG', 0, 0, badgeW, badgeH, undefined, 'NONE');
    drawBadgeVectorTextInPdf(doc, fields, cfg, 0, 0, badgeW, badgeH, vectorKeys);
    await yieldToUi();
  }
  if (doc) {
    doc.save(`SSF-BADGES-300DPI-${Date.now()}.pdf`);
  }
};

/**
 * Exports a print-ready A3 Print Sheet PDF with 9 badges per A3 page (3x3 grid).
 * Portrait A3 = 297mm x 420mm | Landscape A3 = 420mm x 297mm.
 * Uses lossless PNG images (NONE compression) + vector text in jsPDF.
 */
export const exportA3PrintSheetPdf = async (
  candidates,
  settings,
  resolveImageUrl,
  options = {},
  onProgress
) => {
  await ensureFontsReady();
  const cfg = getNormalizedConfig(settings);
  const templateImg = settings.badgeTemplateUrl
    ? await loadImageSafe(resolveImageUrl(settings.badgeTemplateUrl))
    : null;

  const {
    orientation = 'portrait', // 'portrait' (297x420) | 'landscape' (420x297)
    marginMm = 10,
    gapMm = 6,
    showCropMarks = true,
  } = options;

  const doc = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a3',
    compress: false,
  });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  const cols = 3;
  const rows = 3;
  const cellW = (pageW - marginMm * 2 - gapMm * (cols - 1)) / cols;
  const cellH = (pageH - marginMm * 2 - gapMm * (rows - 1)) / rows;

  for (let i = 0; i < candidates.length; i += 1) {
    const c = candidates[i];
    onProgress?.({
      current: i + 1,
      total: candidates.length,
      label: `Placing ${c.name} on A3 sheet ${Math.floor(i / 9) + 1} (300 DPI)...`,
    });

    if (i > 0 && i % 9 === 0) {
      doc.addPage('a3', orientation);
    }

    const slot = i % 9;
    const col = slot % cols;
    const row = Math.floor(slot / cols);

    const cellX = marginMm + col * (cellW + gapMm);
    const cellY = marginMm + row * (cellH + gapMm);

    const fields = getCandidateBadgeFields(c, settings);
    const { vectorKeys, rasterKeys } = partitionTextKeysForPdf(fields, cfg);

    const { dataUrl, aspectRatio } = await renderBadgeCanvasData(c, settings, resolveImageUrl, {
      cachedTemplateImg: templateImg,
      targetWidthMm: cellW,
      rasterTextKeys: rasterKeys,
    });

    // Fit badge inside 3x3 cell preserving exact aspect ratio
    let drawW = cellW;
    let drawH = drawW / aspectRatio;
    if (drawH > cellH) {
      drawH = cellH;
      drawW = drawH * aspectRatio;
    }
    const drawX = cellX + (cellW - drawW) / 2;
    const drawY = cellY + (cellH - drawH) / 2;

    doc.addImage(dataUrl, 'PNG', drawX, drawY, drawW, drawH, undefined, 'NONE');
    drawBadgeVectorTextInPdf(doc, fields, cfg, drawX, drawY, drawW, drawH, vectorKeys);

    // Subtle cut/crop marks at the 4 corners of each badge
    if (showCropMarks) {
      doc.setDrawColor(140, 140, 140);
      doc.setLineWidth(0.2);
      const m = 2.5;
      // Top-left
      doc.line(drawX - m, drawY, drawX - 0.5, drawY);
      doc.line(drawX, drawY - m, drawX, drawY - 0.5);
      // Top-right
      doc.line(drawX + drawW + 0.5, drawY, drawX + drawW + m, drawY);
      doc.line(drawX + drawW, drawY - m, drawX + drawW, drawY - 0.5);
      // Bottom-left
      doc.line(drawX - m, drawY + drawH, drawX - 0.5, drawY + drawH);
      doc.line(drawX, drawY + drawH + 0.5, drawX, drawY + drawH + m);
      // Bottom-right
      doc.line(drawX + drawW + 0.5, drawY + drawH, drawX + drawW + m, drawY + drawH);
      doc.line(drawX + drawW, drawY + drawH + 0.5, drawX + drawW, drawY + drawH + m);
    }

    await yieldToUi();
  }

  const totalSheets = Math.ceil(candidates.length / 9);
  doc.save(`SSF-A3-PRINT-SHEET-300DPI-${totalSheets}pages-${Date.now()}.pdf`);
};
