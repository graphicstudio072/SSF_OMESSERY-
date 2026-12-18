import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import { DEFAULT_BADGE_CONFIG, getCandidateBadgeFields } from '../components/BadgeCard';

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
    const timer = setTimeout(() => resolve(null), 6000);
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

/**
 * Renders a candidate badge onto an offscreen high-res Canvas and returns
 * { dataUrl, width, height, aspectRatio }.
 */
export const renderBadgeCanvasData = async (candidate, settings, resolveImageUrl) => {
  const cfg = {
    photo: { ...DEFAULT_BADGE_CONFIG.photo, ...(settings.badgeTemplateConfig?.photo || {}) },
    name: { ...DEFAULT_BADGE_CONFIG.name, ...(settings.badgeTemplateConfig?.name || {}) },
    unit: { ...DEFAULT_BADGE_CONFIG.unit, ...(settings.badgeTemplateConfig?.unit || {}) },
    sector: { ...DEFAULT_BADGE_CONFIG.sector, ...(settings.badgeTemplateConfig?.sector || {}) },
    role: { ...DEFAULT_BADGE_CONFIG.role, ...(settings.badgeTemplateConfig?.role || {}) },
  };

  const fields = getCandidateBadgeFields(candidate, settings);
  const templateImg = settings.badgeTemplateUrl
    ? await loadImageSafe(resolveImageUrl(settings.badgeTemplateUrl))
    : null;
  const photoImg =
    cfg.photo.enabled !== false && candidate.photoUrl
      ? await loadImageSafe(resolveImageUrl(candidate.photoUrl))
      : null;

  const canvasW = 800;
  const canvasH = templateImg
    ? Math.round((templateImg.naturalHeight / templateImg.naturalWidth) * canvasW)
    : 1066; // 3:4 fallback

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');

  // 1. Background
  if (templateImg) {
    ctx.drawImage(templateImg, 0, 0, canvasW, canvasH);
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, canvasH);
    grad.addColorStop(0, '#064E3B');
    grad.addColorStop(0.55, '#065F46');
    grad.addColorStop(1, '#FFFFFF');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);

    ctx.fillStyle = '#A7F3D0';
    ctx.font = '700 20px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText((settings.sectorName || 'SSF OMESSERY DIVISION').toUpperCase(), canvasW / 2, 68);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 26px Inter, sans-serif';
    ctx.fillText('DELEGATE BADGE', canvasW / 2, 108);
  }

  // 2. Personal Photo (with object-fit: cover + shape + border + fallback avatar)
  if (cfg.photo.enabled !== false) {
    const pw = (cfg.photo.width / 100) * canvasW;
    const ph = (cfg.photo.height / 100) * canvasH;
    const px = (cfg.photo.x / 100) * canvasW - pw / 2;
    const py = (cfg.photo.y / 100) * canvasH - ph / 2;

    ctx.save();
    if (cfg.photo.shape === 'circle') {
      ctx.beginPath();
      ctx.ellipse(px + pw / 2, py + ph / 2, pw / 2, ph / 2, 0, 0, Math.PI * 2);
      ctx.closePath();
    } else if (cfg.photo.shape === 'square') {
      ctx.beginPath();
      ctx.rect(px, py, pw, ph);
    } else {
      drawRoundedRectPath(ctx, px, py, pw, ph, 28);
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
      ctx.lineWidth = (cfg.photo.borderWidth || 2) * 2;
      if (cfg.photo.shape === 'circle') {
        ctx.beginPath();
        ctx.ellipse(px + pw / 2, py + ph / 2, pw / 2, ph / 2, 0, 0, Math.PI * 2);
      } else if (cfg.photo.shape === 'square') {
        ctx.beginPath();
        ctx.rect(px, py, pw, ph);
      } else {
        drawRoundedRectPath(ctx, px, py, pw, ph, 28);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  // 3. Name, Unit, Sector, Role
  ['name', 'unit', 'sector', 'role'].forEach((key) => {
    const fCfg = cfg[key];
    if (key === 'role' && fCfg?.enabled === false) return;
    const text = fields[key];
    if (!text) return;
    ctx.save();
    ctx.fillStyle = fCfg.color || '#111827';
    ctx.font = `${fCfg.fontWeight || '700'} ${fCfg.fontSize || 24}px Inter, sans-serif`;
    ctx.textAlign = fCfg.align || 'center';
    ctx.textBaseline = 'middle';
    const tx = (fCfg.x / 100) * canvasW;
    const ty = (fCfg.y / 100) * canvasH;
    ctx.fillText(text, tx, ty);
    ctx.restore();
  });

  return {
    dataUrl: canvas.toDataURL('image/png', 0.96),
    width: canvasW,
    height: canvasH,
    aspectRatio: canvasW / canvasH,
  };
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
  const { dataUrl, width, height } = await renderBadgeCanvasData(candidate, settings, resolveImageUrl);
  const orientation = width >= height ? 'landscape' : 'portrait';
  const doc = new jsPDF({
    orientation,
    unit: 'mm',
    format: [90, Math.round((90 * height) / width)],
  });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  doc.addImage(dataUrl, 'PNG', 0, 0, pageW, pageH);
  doc.save(`BADGE_${safeFileSlug(candidate)}.pdf`);
};

export const exportBulkBadgesZip = async (candidates, settings, resolveImageUrl, onProgress) => {
  const zip = new JSZip();
  for (let i = 0; i < candidates.length; i += 1) {
    const c = candidates[i];
    onProgress?.({ current: i + 1, total: candidates.length, label: `Rendering ${c.name}...` });
    const { dataUrl } = await renderBadgeCanvasData(c, settings, resolveImageUrl);
    const base64 = dataUrl.split(',')[1];
    zip.file(`BADGE_${safeFileSlug(c)}.png`, base64, { base64: true });
  }
  onProgress?.({ current: candidates.length, total: candidates.length, label: 'Compressing ZIP...' });
  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `SSF-BADGES-${Date.now()}.zip`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};

export const exportBulkBadgesPdf = async (candidates, settings, resolveImageUrl, onProgress) => {
  let doc = null;
  for (let i = 0; i < candidates.length; i += 1) {
    const c = candidates[i];
    onProgress?.({ current: i + 1, total: candidates.length, label: `Adding ${c.name} to PDF...` });
    const { dataUrl, width, height } = await renderBadgeCanvasData(c, settings, resolveImageUrl);
    const badgeW = 90;
    const badgeH = Math.round((badgeW * height) / width);
    if (!doc) {
      doc = new jsPDF({
        orientation: badgeW >= badgeH ? 'landscape' : 'portrait',
        unit: 'mm',
        format: [badgeW, badgeH],
      });
    } else {
      doc.addPage([badgeW, badgeH], badgeW >= badgeH ? 'landscape' : 'portrait');
    }
    doc.addImage(dataUrl, 'PNG', 0, 0, badgeW, badgeH);
  }
  if (doc) {
    doc.save(`SSF-BADGES-${Date.now()}.pdf`);
  }
};

/**
 * Exports an A3 Print Sheet PDF with 9 badges per A3 page (3x3 grid).
 * Portrait A3 = 297mm x 420mm | Landscape A3 = 420mm x 297mm.
 */
export const exportA3PrintSheetPdf = async (
  candidates,
  settings,
  resolveImageUrl,
  options = {},
  onProgress
) => {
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
      label: `Placing ${c.name} on A3 sheet ${Math.floor(i / 9) + 1}...`,
    });

    if (i > 0 && i % 9 === 0) {
      doc.addPage('a3', orientation);
    }

    const slot = i % 9;
    const col = slot % cols;
    const row = Math.floor(slot / cols);

    const cellX = marginMm + col * (cellW + gapMm);
    const cellY = marginMm + row * (cellH + gapMm);

    const { dataUrl, aspectRatio } = await renderBadgeCanvasData(c, settings, resolveImageUrl);

    // Fit badge inside 3x3 cell preserving aspect ratio
    let drawW = cellW;
    let drawH = drawW / aspectRatio;
    if (drawH > cellH) {
      drawH = cellH;
      drawW = drawH * aspectRatio;
    }
    const drawX = cellX + (cellW - drawW) / 2;
    const drawY = cellY + (cellH - drawH) / 2;

    doc.addImage(dataUrl, 'PNG', drawX, drawY, drawW, drawH);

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
  }

  const totalSheets = Math.ceil(candidates.length / 9);
  doc.save(`SSF-A3-PRINT-SHEET-${totalSheets}pages-${Date.now()}.pdf`);
};
