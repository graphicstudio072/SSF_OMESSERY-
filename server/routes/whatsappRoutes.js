const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const Candidate = require('../models/Candidate');
const {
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

router.post('/test', async (req, res) => {
  try {
    const { phone, message } = req.body || {};
    if (!phone) {
      return res.status(400).json({ success: false, message: 'Phone number is required.' });
    }
    const text =
      (message && String(message).trim()) ||
      'Hello! This is a test reminder from SSF OMESSERY DIVISION portal.';
    const jid = await sendTextMessage(phone, text);
    return res.status(200).json({ success: true, message: `Test message sent to ${jid}.` });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

router.post('/reset-reminders', async (req, res) => {
  try {
    const update = await Candidate.updateMany(
      {},
      {
        $set: {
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
