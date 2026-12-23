const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const Candidate = require('../models/Candidate');
const Setting = require('../models/Setting');
const {
  DEFAULT_TEMPLATE,
  DEFAULT_ENABLED_VARIABLES,
  getReminderConfigFromSetting,
  buildReminderMessage,
  resolveCandidateTicketAttachment,
  connectWhatsApp,
  generateFreshQr,
  resetSession,
  logoutWhatsApp,
  sendTextMessage,
  runReminderCheck,
  getStatus,
} = require('../services/whatsappService');

// All WhatsApp endpoints are Admin-protected
router.use(authMiddleware);

router.get('/status', async (req, res) => {
  try {
    const data = await getStatus();
    return res.status(200).json({ success: true, ...data });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/connect', async (req, res) => {
  try {
    const data = await connectWhatsApp({ forceFresh: false, waitForQrMs: 10000 });
    return res.status(200).json({ success: true, ...data });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// Dedicated endpoint to wipe stale session and generate a fresh scannable QR code
router.post('/qr/generate', async (req, res) => {
  try {
    const data = await generateFreshQr();
    return res.status(200).json({ success: true, ...data });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// Clear corrupted/stale MongoDB auth state without starting a reconnect loop
router.post('/reset-session', async (req, res) => {
  try {
    const data = await resetSession();
    return res.status(200).json({
      success: true,
      message: 'WhatsApp session cleared from MongoDB.',
      ...data,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/logout', async (req, res) => {
  try {
    const data = await logoutWhatsApp();
    return res.status(200).json({ success: true, ...data });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/send-reminders', async (req, res) => {
  try {
    const force = Boolean(req.body?.force);
    const result = await runReminderCheck({ force });
    return res.status(200).json({ success: true, result });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// GET saved WhatsApp reminder template & attachment configuration
router.get('/template', async (req, res) => {
  try {
    const setting = await Setting.findOne().lean();
    const reminderConfig = getReminderConfigFromSetting(setting);
    return res.status(200).json({
      success: true,
      reminderConfig,
      defaults: {
        template: DEFAULT_TEMPLATE,
        includeTicketId: true,
        attachTicket: false,
        enabledVariables: DEFAULT_ENABLED_VARIABLES,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// PUT save WhatsApp reminder template, enabled variables & ticket attachment toggle
router.put('/template', async (req, res) => {
  try {
    const { template, includeTicketId, attachTicket, enabledVariables } = req.body || {};
    let setting = await Setting.findOne();
    if (!setting) setting = new Setting();

    const current = getReminderConfigFromSetting(setting);
    const nextConfig = {
      template:
        typeof template === 'string' && template.trim()
          ? template.trim()
          : DEFAULT_TEMPLATE,
      includeTicketId:
        includeTicketId !== undefined ? Boolean(includeTicketId) : current.includeTicketId,
      attachTicket:
        attachTicket !== undefined ? Boolean(attachTicket) : current.attachTicket,
      enabledVariables: Array.isArray(enabledVariables)
        ? enabledVariables.filter((v) => DEFAULT_ENABLED_VARIABLES.includes(v))
        : current.enabledVariables,
    };

    setting.whatsappReminderConfig = nextConfig;
    setting.markModified('whatsappReminderConfig');
    await setting.save();

    return res.status(200).json({
      success: true,
      message: 'WhatsApp reminder template saved successfully.',
      reminderConfig: nextConfig,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/test', async (req, res) => {
  try {
    const { phone, message, attachTicket, includeTicketId, template } = req.body || {};
    const rawPhone = typeof phone === 'string' ? phone.trim() : String(phone || '').trim();
    if (!rawPhone) {
      return res.status(400).json({
        success: false,
        message: 'Phone number is required. Enter a valid 10-digit mobile number.',
      });
    }

    const setting = await Setting.findOne().lean();
    const savedCfg = getReminderConfigFromSetting(setting);
    const sampleCandidate = {
      name: 'Sample Delegate',
      ticketId: 'SSF-OMY-100201',
      unit: 'Omessery',
      phone: rawPhone,
    };

    const effectiveCfg = {
      ...savedCfg,
      ...(typeof template === 'string' && template.trim() ? { template: template.trim() } : {}),
      ...(includeTicketId !== undefined ? { includeTicketId: Boolean(includeTicketId) } : {}),
      ...(attachTicket !== undefined ? { attachTicket: Boolean(attachTicket) } : {}),
    };

    const customMsg = typeof message === 'string' ? message.trim() : '';
    const text = customMsg || buildReminderMessage(sampleCandidate, setting, effectiveCfg);

    const attachment = effectiveCfg.attachTicket
      ? await resolveCandidateTicketAttachment(sampleCandidate, setting)
      : null;

    const sendRes = await sendTextMessage(rawPhone, text, attachment);
    const targetJid = typeof sendRes === 'string' ? sendRes : sendRes.jid;
    const attached = typeof sendRes === 'object' ? Boolean(sendRes.attached) : false;
    const fallbackUsed = typeof sendRes === 'object' ? Boolean(sendRes.fallbackUsed) : false;

    let msg = `Test message sent to ${targetJid}`;
    if (attached) {
      msg += ' (with ticket attached).';
    } else if (fallbackUsed) {
      msg += ` (text only — media attachment failed: ${sendRes.mediaError}).`;
    } else {
      msg += ' (text only).';
    }

    return res.status(200).json({
      success: true,
      jid: targetJid,
      attached,
      fallbackUsed,
      message: msg,
    });
  } catch (err) {
    console.error('[WhatsApp /test error]', {
      message: err.message,
      details: err.details || null,
      statusCode: err.statusCode || null,
      stack: err.stack ? err.stack.split('\n').slice(0, 4).join(' | ') : null,
    });
    const allowedStatuses = new Set([400, 409, 502, 503]);
    const httpStatus = allowedStatuses.has(err.statusCode) ? err.statusCode : 500;
    return res.status(httpStatus).json({
      success: false,
      message: err.message || 'Failed to send WhatsApp test message.',
      errorDetails: err.details || null,
    });
  }
});

router.post('/reset-reminders', async (req, res) => {
  try {
    const update = await Candidate.updateMany(
      {},
      {
        $set: {
          reminderStatus: 'pending',
          reminderSent: false,
          reminderSentAt: null,
          reminderAttempts: 0,
          reminderLastError: '',
        },
      }
    );
    return res.status(200).json({
      success: true,
      message: `Reset reminder status for ${update.modifiedCount} candidate(s).`,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
