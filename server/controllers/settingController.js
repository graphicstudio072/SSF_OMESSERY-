const Setting = require('../models/Setting');

const DEFAULT_TICKET_TEMPLATE_CONFIG = {
  qr: { enabled: true, x: 74, y: 58, size: 22 },
  name: { enabled: true, x: 8, y: 42, fontSize: 28, color: '#111827', align: 'left', fontWeight: '700' },
  ticketId: { enabled: true, x: 8, y: 54, fontSize: 20, color: '#0F5132', align: 'left', fontWeight: '700' },
  unit: { enabled: true, x: 8, y: 65, fontSize: 20, color: '#374151', align: 'left', fontWeight: '600' },
  photo: {
    enabled: true,
    x: 74,
    y: 26,
    width: 20,
    height: 24,
    shape: 'rounded',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
};

const DEFAULT_BADGE_TEMPLATE_CONFIG = {
  photo: {
    enabled: true,
    x: 50,
    y: 32,
    width: 34,
    height: 28,
    shape: 'circle',
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  name: { enabled: true, x: 50, y: 62, fontSize: 30, color: '#111827', align: 'center', fontWeight: '800' },
  unit: { enabled: true, x: 50, y: 73, fontSize: 20, color: '#0F5132', align: 'center', fontWeight: '700' },
  sector: { enabled: true, x: 50, y: 82, fontSize: 18, color: '#374151', align: 'center', fontWeight: '600' },
  role: { enabled: true, x: 50, y: 90, fontSize: 16, color: '#0F5132', align: 'center', fontWeight: '700' },
};

const DEFAULT_HERO_HEADING_CONFIG = {
  maxWidth: 85,
  verticalPadding: 8,
  align: 'center',
  blendMode: 'light-glow',
};

const crypto = require('crypto');

const normalizePostersList = (setting) => {
  const raw = Array.isArray(setting.posters) ? setting.posters : [];
  if (raw.length > 0) {
    return raw
      .map((p, idx) => ({
        id: p.id || `poster-${idx}`,
        url: p.url || '',
        caption: p.caption || '',
        active: p.active !== false,
        order: Number.isFinite(Number(p.order)) ? Number(p.order) : idx,
      }))
      .filter((p) => Boolean(p.url))
      .sort((a, b) => a.order - b.order);
  }
  if (setting.posterUrl) {
    return [
      {
        id: 'legacy-poster-0',
        url: setting.posterUrl,
        caption: '',
        active: true,
        order: 0,
      },
    ];
  }
  return [];
};

const syncPosterUrlFromList = (setting) => {
  const sorted = (setting.posters || []).sort((a, b) => (a.order || 0) - (b.order || 0));
  const firstActive = sorted.find((p) => p.active !== false && p.url);
  setting.posterUrl = firstActive ? firstActive.url : '';
};

// Get public website & event settings (strips adminPin)
exports.getSettings = async (req, res) => {
  try {
    let setting = await Setting.findOne();

    if (!setting) {
      setting = new Setting();
      await setting.save();
    }

    // Return sanitized object without PIN
    const safeSettings = {
      eventName: setting.eventName,
      eventSubtitle: setting.eventSubtitle,
      eventTheme: setting.eventTheme,
      eventDate: setting.eventDate,
      eventTime: setting.eventTime,
      countdownTarget: setting.countdownTarget || '',
      closeOnCountdownExpire: Boolean(setting.closeOnCountdownExpire),
      posterShuffleInterval: Number(setting.posterShuffleInterval) || 4,
      venue: setting.venue,
      sectorName: setting.sectorName,
      logoUrl: setting.logoUrl,
      logoScale: setting.logoScale !== undefined ? setting.logoScale : 1,
      posterUrl: setting.posterUrl,
      posters: normalizePostersList(setting),
      theme: setting.theme || 'white-green',
      headingColor: setting.headingColor || '#111827',
      heroHeadingImageUrl: setting.heroHeadingImageUrl || '',
      heroHeadingConfig: setting.heroHeadingConfig || DEFAULT_HERO_HEADING_CONFIG,
      divisionTitleImageUrl: setting.divisionTitleImageUrl || '',
      divisionTitleScale: setting.divisionTitleScale || 100,
      ticketTemplateUrl: setting.ticketTemplateUrl || '',
      ticketTemplateConfig: setting.ticketTemplateConfig || DEFAULT_TICKET_TEMPLATE_CONFIG,
      badgeTemplateUrl: setting.badgeTemplateUrl || '',
      badgeTemplatePdfUrl: setting.badgeTemplatePdfUrl || '',
      badgeTemplateType: setting.badgeTemplateType || 'image',
      badgeTemplatePdfPage: setting.badgeTemplatePdfPage || 1,
      badgeTemplatePdfPageCount: setting.badgeTemplatePdfPageCount || 1,
      badgeTemplateMeta: setting.badgeTemplateMeta || {},
      badgeTemplateConfig: setting.badgeTemplateConfig || DEFAULT_BADGE_TEMPLATE_CONFIG,
      contactPhone: setting.contactPhone,
      contactEmail: setting.contactEmail,
      updatedAt: setting.updatedAt,
    };

    return res.status(200).json({
      success: true,
      settings: safeSettings,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to load settings',
      error: error.message,
    });
  }
};

// Update text & theme settings (Admin protected)
exports.updateSettings = async (req, res) => {
  try {
    let setting = await Setting.findOne();
    if (!setting) {
      setting = new Setting();
    }

    const {
      eventName,
      eventSubtitle,
      eventTheme,
      eventDate,
      eventTime,
      countdownTarget,
      closeOnCountdownExpire,
      posterShuffleInterval,
      venue,
      sectorName,
      theme,
      headingColor,
      heroHeadingImageUrl,
      heroHeadingConfig,
      divisionTitleImageUrl,
      divisionTitleScale,
      ticketTemplateUrl,
      ticketTemplateConfig,
      badgeTemplateUrl,
      badgeTemplatePdfUrl,
      badgeTemplateType,
      badgeTemplatePdfPage,
      badgeTemplatePdfPageCount,
      badgeTemplateConfig,
      contactPhone,
      contactEmail,
      logoUrl,
      logoScale,
      posterUrl,
      posters,
    } = req.body;

    if (eventName !== undefined) setting.eventName = eventName.trim();
    if (eventSubtitle !== undefined) setting.eventSubtitle = eventSubtitle.trim();
    if (eventTheme !== undefined) setting.eventTheme = eventTheme.trim();
    if (eventDate !== undefined) setting.eventDate = eventDate.trim();
    if (eventTime !== undefined) setting.eventTime = eventTime.trim();
    if (countdownTarget !== undefined) setting.countdownTarget = String(countdownTarget || '').trim();
    if (closeOnCountdownExpire !== undefined) {
      setting.closeOnCountdownExpire = Boolean(closeOnCountdownExpire);
    }
    if (posterShuffleInterval !== undefined) {
      const parsedInterval = Number(posterShuffleInterval);
      if (Number.isFinite(parsedInterval)) {
        setting.posterShuffleInterval = Math.min(30, Math.max(2, Math.round(parsedInterval)));
      }
    }
    if (venue !== undefined) setting.venue = venue.trim();
    if (sectorName !== undefined) setting.sectorName = sectorName.trim();
    if (theme !== undefined) setting.theme = theme;
    if (headingColor !== undefined) setting.headingColor = headingColor.trim() || '#111827';
    if (heroHeadingImageUrl !== undefined) setting.heroHeadingImageUrl = heroHeadingImageUrl.trim();
    if (heroHeadingConfig !== undefined && typeof heroHeadingConfig === 'object') {
      setting.heroHeadingConfig = {
        ...DEFAULT_HERO_HEADING_CONFIG,
        ...heroHeadingConfig,
      };
    }
    if (divisionTitleImageUrl !== undefined) {
      setting.divisionTitleImageUrl = divisionTitleImageUrl.trim();
    }
    if (divisionTitleScale !== undefined) {
      setting.divisionTitleScale = Math.min(160, Math.max(50, Number(divisionTitleScale) || 100));
    }
    if (ticketTemplateUrl !== undefined) setting.ticketTemplateUrl = ticketTemplateUrl.trim();
    if (ticketTemplateConfig !== undefined) {
      setting.ticketTemplateConfig = {
        qr: { ...DEFAULT_TICKET_TEMPLATE_CONFIG.qr, ...(ticketTemplateConfig.qr || {}) },
        name: { ...DEFAULT_TICKET_TEMPLATE_CONFIG.name, ...(ticketTemplateConfig.name || {}) },
        ticketId: { ...DEFAULT_TICKET_TEMPLATE_CONFIG.ticketId, ...(ticketTemplateConfig.ticketId || {}) },
        unit: { ...DEFAULT_TICKET_TEMPLATE_CONFIG.unit, ...(ticketTemplateConfig.unit || {}) },
        photo: { ...DEFAULT_TICKET_TEMPLATE_CONFIG.photo, ...(ticketTemplateConfig.photo || {}) },
      };
    }
    if (badgeTemplateUrl !== undefined) setting.badgeTemplateUrl = badgeTemplateUrl.trim();
    if (badgeTemplatePdfUrl !== undefined) setting.badgeTemplatePdfUrl = badgeTemplatePdfUrl.trim();
    if (badgeTemplateType === 'image' || badgeTemplateType === 'pdf') {
      setting.badgeTemplateType = badgeTemplateType;
    }
    if (badgeTemplatePdfPage !== undefined) {
      setting.badgeTemplatePdfPage = Math.max(1, Math.round(Number(badgeTemplatePdfPage) || 1));
    }
    if (badgeTemplatePdfPageCount !== undefined) {
      setting.badgeTemplatePdfPageCount = Math.max(1, Math.round(Number(badgeTemplatePdfPageCount) || 1));
    }
    if (badgeTemplateConfig !== undefined) {
      setting.badgeTemplateConfig = {
        photo: { ...DEFAULT_BADGE_TEMPLATE_CONFIG.photo, ...(badgeTemplateConfig.photo || {}) },
        name: { ...DEFAULT_BADGE_TEMPLATE_CONFIG.name, ...(badgeTemplateConfig.name || {}) },
        unit: { ...DEFAULT_BADGE_TEMPLATE_CONFIG.unit, ...(badgeTemplateConfig.unit || {}) },
        sector: { ...DEFAULT_BADGE_TEMPLATE_CONFIG.sector, ...(badgeTemplateConfig.sector || {}) },
        role: { ...DEFAULT_BADGE_TEMPLATE_CONFIG.role, ...(badgeTemplateConfig.role || {}) },
      };
    }
    if (contactPhone !== undefined) setting.contactPhone = contactPhone.trim();
    if (contactEmail !== undefined) setting.contactEmail = contactEmail.trim();
    if (logoUrl !== undefined) setting.logoUrl = logoUrl.trim();
    if (logoScale !== undefined) {
      const parsedScale = Number(logoScale);
      if (Number.isFinite(parsedScale)) {
        setting.logoScale = Math.min(1.8, Math.max(1, parsedScale));
      }
    }
    if (posterUrl !== undefined) {
      setting.posterUrl = posterUrl.trim();
      if (!posterUrl.trim() && posters === undefined) {
        setting.posters = [];
      }
    }
    if (Array.isArray(posters)) {
      setting.posters = posters
        .filter((p) => p && typeof p.url === 'string' && p.url.trim())
        .map((p, idx) => ({
          id:
            typeof p.id === 'string' && p.id.trim()
              ? p.id.trim()
              : `poster-${Date.now()}-${idx}`,
          url: p.url.trim(),
          caption: typeof p.caption === 'string' ? p.caption.trim() : '',
          active: p.active !== false,
          order: idx,
        }));
      syncPosterUrlFromList(setting);
    }

    await setting.save();

    return res.status(200).json({
      success: true,
      message: 'Settings updated successfully.',
      settings: setting,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to update settings',
      error: error.message,
    });
  }
};

// Upload Website Logo (Admin protected - stored persistently in MongoDB as Base64 Data URI)
exports.uploadLogo = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No logo image file uploaded.' });
    }

    const base64 = req.file.buffer.toString('base64');
    const fileUrl = `data:${req.file.mimetype};base64,${base64}`;

    let setting = await Setting.findOne();
    if (!setting) setting = new Setting();
    setting.logoUrl = fileUrl;
    await setting.save();

    return res.status(200).json({
      success: true,
      message: 'Logo uploaded and saved persistently!',
      logoUrl: fileUrl,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to upload logo image',
      error: error.message,
    });
  }
};

// Upload Event Poster (Admin protected - stored persistently in MongoDB as Base64 Data URI)
exports.uploadPoster = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No poster image file uploaded.' });
    }

    const base64 = req.file.buffer.toString('base64');
    const fileUrl = `data:${req.file.mimetype};base64,${base64}`;

    let setting = await Setting.findOne();
    if (!setting) setting = new Setting();
    const existing = normalizePostersList(setting);
    const newItem = {
      id: `poster-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      url: fileUrl,
      caption: '',
      active: true,
      order: existing.length,
    };
    setting.posters = [...existing, newItem];
    syncPosterUrlFromList(setting);
    await setting.save();

    return res.status(200).json({
      success: true,
      message: 'Event Poster uploaded and saved persistently!',
      posterUrl: setting.posterUrl,
      posters: normalizePostersList(setting),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to upload poster image',
      error: error.message,
    });
  }
};

// Upload Multiple Event Posters at once (Admin protected - stored persistently in MongoDB)
exports.uploadPosters = async (req, res) => {
  try {
    const files = Array.isArray(req.files) ? req.files : [];
    if (files.length === 0) {
      return res.status(400).json({ success: false, message: 'No poster images uploaded.' });
    }

    let setting = await Setting.findOne();
    if (!setting) setting = new Setting();

    const existing = normalizePostersList(setting);
    const additions = files.map((file, idx) => {
      const base64 = file.buffer.toString('base64');
      return {
        id: `poster-${Date.now()}-${idx}-${crypto.randomBytes(3).toString('hex')}`,
        url: `data:${file.mimetype};base64,${base64}`,
        caption: '',
        active: true,
        order: existing.length + idx,
      };
    });

    setting.posters = [...existing, ...additions];
    syncPosterUrlFromList(setting);
    await setting.save();

    return res.status(200).json({
      success: true,
      message: `${additions.length} poster(s) uploaded and saved!`,
      posterUrl: setting.posterUrl,
      posters: normalizePostersList(setting),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to upload poster images',
      error: error.message,
    });
  }
};

// Upload Custom Ticket Template Background (Admin protected - stored persistently in MongoDB)
exports.uploadTicketTemplate = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No ticket template image uploaded.' });
    }

    const base64 = req.file.buffer.toString('base64');
    const fileUrl = `data:${req.file.mimetype};base64,${base64}`;

    let setting = await Setting.findOne();
    if (!setting) setting = new Setting();
    setting.ticketTemplateUrl = fileUrl;
    await setting.save();

    return res.status(200).json({
      success: true,
      message: 'Ticket template uploaded and saved persistently!',
      ticketTemplateUrl: fileUrl,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to upload ticket template',
      error: error.message,
    });
  }
};

// Upload Custom Badge Template Background (Admin protected - stored persistently in MongoDB)
exports.uploadBadgeTemplate = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No badge template image uploaded.' });
    }

    const base64 = req.file.buffer.toString('base64');
    const fileUrl = `data:${req.file.mimetype};base64,${base64}`;

    let setting = await Setting.findOne();
    if (!setting) setting = new Setting();
    setting.badgeTemplateUrl = fileUrl;
    setting.badgeTemplateMeta = {
      originalBytes: req.file.size || req.file.buffer.length,
      mimeType: req.file.mimetype,
      fileName: req.file.originalname || 'badge-template',
    };
    if (req.body?.templateType === 'pdf') {
      setting.badgeTemplateType = 'pdf';
      setting.badgeTemplatePdfPage = Math.max(1, Math.round(Number(req.body.pdfPage) || 1));
      setting.badgeTemplatePdfPageCount = Math.max(1, Math.round(Number(req.body.pdfPageCount) || 1));
    } else {
      setting.badgeTemplateType = 'image';
      setting.badgeTemplatePdfUrl = '';
      setting.badgeTemplatePdfPage = 1;
      setting.badgeTemplatePdfPageCount = 1;
    }
    await setting.save();

    console.log(
      `[BadgeQuality] Stored badge template preview: ${req.file.mimetype} • ${Math.round(
        (req.file.size || req.file.buffer.length) / 1024
      )} KB • type=${setting.badgeTemplateType}`
    );

    return res.status(200).json({
      success: true,
      message: 'Badge template uploaded and saved persistently!',
      badgeTemplateUrl: fileUrl,
      badgeTemplateType: setting.badgeTemplateType,
      badgeTemplatePdfPage: setting.badgeTemplatePdfPage,
      badgeTemplatePdfPageCount: setting.badgeTemplatePdfPageCount,
      badgeTemplateMeta: setting.badgeTemplateMeta,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to upload badge template',
      error: error.message,
    });
  }
};

// Upload Original Untouched Master PDF Badge Template (zero compression/re-encoding)
exports.uploadBadgeTemplatePdf = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No PDF template file uploaded.' });
    }
    const header = req.file.buffer.slice(0, 5).toString('ascii');
    if (!header.startsWith('%PDF-')) {
      return res.status(400).json({ success: false, message: 'Invalid or corrupted PDF file.' });
    }

    const base64 = req.file.buffer.toString('base64');
    const pdfDataUrl = `data:application/pdf;base64,${base64}`;

    let setting = await Setting.findOne();
    if (!setting) setting = new Setting();
    setting.badgeTemplatePdfUrl = pdfDataUrl;
    setting.badgeTemplateType = 'pdf';
    setting.badgeTemplatePdfPage = Math.max(1, Math.round(Number(req.body?.pdfPage) || 1));
    setting.badgeTemplatePdfPageCount = Math.max(1, Math.round(Number(req.body?.pdfPageCount) || 1));
    setting.badgeTemplateMeta = {
      originalBytes: req.file.size || req.file.buffer.length,
      mimeType: 'application/pdf',
      fileName: req.file.originalname || 'badge-template.pdf',
    };
    await setting.save();

    console.log(
      `[BadgeQuality] Stored MASTER PDF untouched: ${req.file.originalname} • ${Math.round(
        (req.file.size || req.file.buffer.length) / 1024
      )} KB • page=${setting.badgeTemplatePdfPage}/${setting.badgeTemplatePdfPageCount}`
    );

    return res.status(200).json({
      success: true,
      message: 'Original master PDF badge template saved losslessly!',
      badgeTemplateMeta: setting.badgeTemplateMeta,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to save master PDF template',
      error: error.message,
    });
  }
};

// Upload Hero Heading PNG (Admin protected - stored persistently in MongoDB)
exports.uploadHeroHeading = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No hero heading PNG uploaded.' });
    }

    const base64 = req.file.buffer.toString('base64');
    const fileUrl = `data:${req.file.mimetype};base64,${base64}`;

    let setting = await Setting.findOne();
    if (!setting) setting = new Setting();
    setting.heroHeadingImageUrl = fileUrl;
    await setting.save();

    return res.status(200).json({
      success: true,
      message: 'Hero Heading PNG uploaded and saved persistently!',
      heroHeadingImageUrl: fileUrl,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to upload hero heading PNG',
      error: error.message,
    });
  }
};

// Upload Division Title PNG Logo (Admin protected - stored persistently in MongoDB)
exports.uploadDivisionTitle = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No division title PNG uploaded.' });
    }

    const base64 = req.file.buffer.toString('base64');
    const fileUrl = `data:${req.file.mimetype};base64,${base64}`;

    let setting = await Setting.findOne();
    if (!setting) setting = new Setting();
    setting.divisionTitleImageUrl = fileUrl;
    await setting.save();

    return res.status(200).json({
      success: true,
      message: 'Division Title PNG uploaded and applied across the website!',
      divisionTitleImageUrl: fileUrl,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to upload Division Title PNG',
      error: error.message,
    });
  }
};
