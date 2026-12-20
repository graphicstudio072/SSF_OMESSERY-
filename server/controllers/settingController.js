const path = require('path');
const Setting = require('../models/Setting');

const FONT_MIME_BY_EXT = {
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
};

const DEFAULT_TICKET_TEMPLATE_CONFIG = {
  qr: { x: 74, y: 58, size: 22 },
  name: { x: 8, y: 42, fontSize: 28, color: '#111827', align: 'left', fontWeight: '700' },
  ticketId: { x: 8, y: 54, fontSize: 20, color: '#0F5132', align: 'left', fontWeight: '700' },
  unit: { x: 8, y: 65, fontSize: 20, color: '#374151', align: 'left', fontWeight: '600' },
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
  name: { x: 50, y: 62, fontSize: 30, color: '#111827', align: 'center', fontWeight: '800' },
  unit: { x: 50, y: 73, fontSize: 20, color: '#0F5132', align: 'center', fontWeight: '700' },
  sector: { x: 50, y: 82, fontSize: 18, color: '#374151', align: 'center', fontWeight: '600' },
  role: { enabled: true, x: 50, y: 90, fontSize: 16, color: '#0F5132', align: 'center', fontWeight: '700' },
};

const DEFAULT_HERO_HEADING_CONFIG = {
  maxWidth: 85,
  verticalPadding: 8,
  align: 'center',
  blendMode: 'light-glow',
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
      venue: setting.venue,
      sectorName: setting.sectorName,
      logoUrl: setting.logoUrl,
      posterUrl: setting.posterUrl,
      theme: setting.theme || 'white-green',
      headingColor: setting.headingColor || '#111827',
      heroHeadingImageUrl: setting.heroHeadingImageUrl || '',
      heroHeadingConfig: setting.heroHeadingConfig || DEFAULT_HERO_HEADING_CONFIG,
      ssfFontUrl: setting.ssfFontUrl || '',
      ssfFontName: setting.ssfFontName || '',
      ssfFontVersion: setting.ssfFontVersion || 0,
      divisionFontUrl: setting.divisionFontUrl || '',
      divisionFontName: setting.divisionFontName || '',
      divisionFontVersion: setting.divisionFontVersion || 0,
      ticketTemplateUrl: setting.ticketTemplateUrl || '',
      ticketTemplateConfig: setting.ticketTemplateConfig || DEFAULT_TICKET_TEMPLATE_CONFIG,
      badgeTemplateUrl: setting.badgeTemplateUrl || '',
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
      venue,
      sectorName,
      theme,
      headingColor,
      heroHeadingImageUrl,
      heroHeadingConfig,
      ssfFontUrl,
      ssfFontName,
      ssfFontVersion,
      divisionFontUrl,
      divisionFontName,
      divisionFontVersion,
      ticketTemplateUrl,
      ticketTemplateConfig,
      badgeTemplateUrl,
      badgeTemplateConfig,
      contactPhone,
      contactEmail,
      logoUrl,
      posterUrl,
    } = req.body;

    if (eventName !== undefined) setting.eventName = eventName.trim();
    if (eventSubtitle !== undefined) setting.eventSubtitle = eventSubtitle.trim();
    if (eventTheme !== undefined) setting.eventTheme = eventTheme.trim();
    if (eventDate !== undefined) setting.eventDate = eventDate.trim();
    if (eventTime !== undefined) setting.eventTime = eventTime.trim();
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
    if (ssfFontUrl !== undefined) setting.ssfFontUrl = ssfFontUrl.trim();
    if (ssfFontName !== undefined) setting.ssfFontName = ssfFontName.trim();
    if (ssfFontVersion !== undefined) setting.ssfFontVersion = Number(ssfFontVersion) || 0;
    if (divisionFontUrl !== undefined) setting.divisionFontUrl = divisionFontUrl.trim();
    if (divisionFontName !== undefined) setting.divisionFontName = divisionFontName.trim();
    if (divisionFontVersion !== undefined) setting.divisionFontVersion = Number(divisionFontVersion) || 0;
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
    if (posterUrl !== undefined) setting.posterUrl = posterUrl.trim();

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
    setting.posterUrl = fileUrl;
    await setting.save();

    return res.status(200).json({
      success: true,
      message: 'Event Poster uploaded and saved persistently!',
      posterUrl: fileUrl,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to upload poster image',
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
    await setting.save();

    return res.status(200).json({
      success: true,
      message: 'Badge template uploaded and saved persistently!',
      badgeTemplateUrl: fileUrl,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to upload badge template',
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

// Upload SSF Prefix Font (.woff2, .woff, .ttf, .otf)
exports.uploadSsfFont = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No font file uploaded.' });
    }
    const ext = path.extname(req.file.originalname || '').toLowerCase();
    const mime = FONT_MIME_BY_EXT[ext] || req.file.mimetype || 'font/ttf';
    const dataUri = `data:${mime};base64,${req.file.buffer.toString('base64')}`;

    let setting = await Setting.findOne();
    if (!setting) setting = new Setting();
    const version = Date.now();
    setting.ssfFontUrl = dataUri;
    setting.ssfFontName = req.file.originalname || `custom-ssf${ext}`;
    setting.ssfFontVersion = version;
    await setting.save();

    return res.status(200).json({
      success: true,
      message: 'SSF prefix font uploaded and saved!',
      ssfFontUrl: dataUri,
      ssfFontName: setting.ssfFontName,
      ssfFontVersion: version,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to upload SSF font',
      error: error.message,
    });
  }
};

// Upload Division Name Font (.woff2, .woff, .ttf, .otf)
exports.uploadDivisionFont = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No font file uploaded.' });
    }
    const ext = path.extname(req.file.originalname || '').toLowerCase();
    const mime = FONT_MIME_BY_EXT[ext] || req.file.mimetype || 'font/ttf';
    const dataUri = `data:${mime};base64,${req.file.buffer.toString('base64')}`;

    let setting = await Setting.findOne();
    if (!setting) setting = new Setting();
    const version = Date.now();
    setting.divisionFontUrl = dataUri;
    setting.divisionFontName = req.file.originalname || `custom-division${ext}`;
    setting.divisionFontVersion = version;
    await setting.save();

    return res.status(200).json({
      success: true,
      message: 'Division Name font uploaded and saved!',
      divisionFontUrl: dataUri,
      divisionFontName: setting.divisionFontName,
      divisionFontVersion: version,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to upload Division Name font',
      error: error.message,
    });
  }
};
