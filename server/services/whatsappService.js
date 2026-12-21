const Setting = require('../models/Setting');
const Candidate = require('../models/Candidate');
const WhatsAppLog = require('../models/WhatsAppLog');
const {
  useMongoAuthState,
  hasSavedAuthState,
  clearMongoAuthState,
} = require('../utils/mongoAuthState');

// Anti-ban & rate-limit defaults (overridable via environment variables)
const MIN_DELAY_MS = Number(process.env.WHATSAPP_MIN_DELAY_MS) || 3000;
const MAX_DELAY_MS = Number(process.env.WHATSAPP_MAX_DELAY_MS) || 8000;
const BATCH_LIMIT = Number(process.env.WHATSAPP_BATCH_LIMIT) || 40;
const MAX_RETRIES = Number(process.env.WHATSAPP_MAX_RETRIES) || 3;
const DEFAULT_COUNTRY_CODE = (process.env.WHATSAPP_DEFAULT_COUNTRY_CODE || '91').replace(/\D/g, '');

const DEFAULT_TEMPLATE =
  'Hello {name}, this is a reminder that {eventName} is tomorrow. Your registration is confirmed. Time: {time}, Venue: {venue}.';

// Runtime singleton state
let sock = null;
let status = 'disconnected'; // disconnected | connecting | qr | connected | dependency_missing | error
let qrDataUrl = '';
let connectedPhone = '';
let lastError = '';
let isRunningJob = false;
let reconnectTimer = null;

function loadDependencies() {
  try {
    const baileys = require('@whiskeysockets/baileys');
    const QRCode = require('qrcode');
    return { baileys, QRCode };
  } catch (err) {
    status = 'dependency_missing';
    lastError =
      'WhatsApp packages are not installed yet. Run: npm install @whiskeysockets/baileys qrcode node-cron inside server/.';
    return null;
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function randomDelayMs() {
  const min = Math.min(MIN_DELAY_MS, MAX_DELAY_MS);
  const max = Math.max(MIN_DELAY_MS, MAX_DELAY_MS);
  return Math.floor(min + Math.random() * (max - min + 1));
}

function formatJid(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  const normalized =
    digits.length === 10 ? `${DEFAULT_COUNTRY_CODE}${digits}` : digits;
  return `${normalized}@s.whatsapp.net`;
}

function resolveEventTimestamp(setting) {
  if (setting?.countdownTarget && String(setting.countdownTarget).trim()) {
    const parsed = Date.parse(String(setting.countdownTarget).trim().replace(' ', 'T'));
    if (!Number.isNaN(parsed)) return parsed;
  }

  if (setting?.eventDate && String(setting.eventDate).trim()) {
    const datePart = String(setting.eventDate)
      .replace(/^[A-Za-z]+,\s*/, '')
      .trim();
    const startTime = setting.eventTime
      ? String(setting.eventTime).split(/[-–—]/)[0].trim()
      : '00:00';
    const combined = Date.parse(`${datePart} ${startTime}`);
    if (!Number.isNaN(combined)) return combined;

    const dateOnly = Date.parse(datePart);
    if (!Number.isNaN(dateOnly)) return dateOnly;
  }

  return null;
}

function buildReminderMessage(candidate, setting) {
  const template = process.env.WHATSAPP_REMINDER_TEMPLATE || DEFAULT_TEMPLATE;
  return template
    .replaceAll('{name}', candidate.name || 'Delegate')
    .replaceAll('{eventName}', setting?.eventName || 'our event')
    .replaceAll('{date}', setting?.eventDate || '')
    .replaceAll('{time}', setting?.eventTime || '')
    .replaceAll('{venue}', setting?.venue || '')
    .replaceAll('{sector}', candidate.unit || '');
}

async function connectWhatsApp() {
  const deps = loadDependencies();
  if (!deps) {
    return getStatus();
  }

  const { baileys, QRCode } = deps;
  const makeWASocket = baileys.default || baileys.makeWASocket;
  const DisconnectReason = baileys.DisconnectReason;

  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  // Close previous socket if present
  if (sock) {
    try {
      sock.ev.removeAllListeners();
      sock.end();
    } catch {
      // ignore cleanup error
    }
    sock = null;
  }

  status = 'connecting';
  qrDataUrl = '';
  lastError = '';

  const { state, saveCreds } = await useMongoAuthState(baileys);

  sock = makeWASocket({
    auth: state,
    printQRInTerminal: false,
    browser: ['SSF Omessery Division', 'Chrome', '1.0.0'],
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      status = 'qr';
      try {
        qrDataUrl = await QRCode.toDataURL(qr, { width: 280, margin: 2 });
      } catch (err) {
        lastError = `QR generation failed: ${err.message}`;
      }
    }

    if (connection === 'open') {
      status = 'connected';
      qrDataUrl = '';
      lastError = '';
      const rawId = sock?.user?.id || '';
      connectedPhone = rawId.split(':')[0].split('@')[0] || '';
      console.log(`✅ WhatsApp linked successfully (${connectedPhone || 'connected'})`);
    }

    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      const loggedOut = code === DisconnectReason?.loggedOut;

      connectedPhone = '';
      qrDataUrl = '';

      if (loggedOut) {
        status = 'disconnected';
        lastError = 'Session logged out from WhatsApp. Scan QR again to relink.';
        await clearMongoAuthState();
      } else {
        status = 'disconnected';
        lastError = 'Connection closed. Attempting automatic reconnect...';
        reconnectTimer = setTimeout(() => {
          connectWhatsApp().catch((err) => {
            status = 'error';
            lastError = err.message;
          });
        }, 5000);
      }
    }
  });

  return getStatus();
}

async function autoResumeIfSaved() {
  try {
    const saved = await hasSavedAuthState();
    if (saved) {
      console.log('📲 Found saved WhatsApp session in MongoDB — resuming...');
      await connectWhatsApp();
    }
  } catch (err) {
    console.warn('WhatsApp auto-resume skipped:', err.message);
  }
}

async function logoutWhatsApp() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (sock) {
    try {
      await sock.logout();
    } catch {
      try {
        sock.end();
      } catch {
        // ignore
      }
    }
    sock = null;
  }
  await clearMongoAuthState();
  status = 'disconnected';
  qrDataUrl = '';
  connectedPhone = '';
  lastError = '';
  return getStatus();
}

async function sendTextMessage(rawPhone, text) {
  if (status !== 'connected' || !sock) {
    throw new Error('WhatsApp is not connected. Please link via QR code first.');
  }
  const jid = formatJid(rawPhone);
  if (!jid) {
    throw new Error('Invalid recipient phone number.');
  }
  await sock.sendMessage(jid, { text });
  return jid;
}

async function runReminderCheck({ force = false } = {}) {
  if (isRunningJob) {
    return { skipped: true, reason: 'Reminder job already running.' };
  }

  if (status !== 'connected' || !sock) {
    return { skipped: true, reason: 'WhatsApp session is not connected.' };
  }

  const setting = await Setting.findOne().lean();
  const targetMs = resolveEventTimestamp(setting);

  if (!force) {
    if (!targetMs) {
      return { skipped: true, reason: 'No valid event target date/time configured.' };
    }
    const diffMs = targetMs - Date.now();
    const twentyFourHoursMs = 24 * 60 * 60 * 1000;
    if (diffMs <= 0 || diffMs > twentyFourHoursMs) {
      return {
        skipped: true,
        reason:
          diffMs <= 0
            ? 'Event has already started.'
            : 'Event is more than 24 hours away.',
      };
    }
  }

  isRunningJob = true;
  let sentCount = 0;
  let failedCount = 0;

  try {
    const pendingCandidates = await Candidate.find({
      reminderSent: { $ne: true },
      reminderAttempts: { $lt: MAX_RETRIES },
      phone: { $exists: true, $ne: '' },
    })
      .sort({ createdAt: 1 })
      .limit(BATCH_LIMIT);

    for (let i = 0; i < pendingCandidates.length; i += 1) {
      const candidate = pendingCandidates[i];
      const text = buildReminderMessage(candidate, setting);

      try {
        await sendTextMessage(candidate.phone, text);
        candidate.reminderSent = true;
        candidate.reminderSentAt = new Date();
        candidate.reminderAttempts = (candidate.reminderAttempts || 0) + 1;
        candidate.reminderLastError = '';
        await candidate.save();

        await WhatsAppLog.create({
          candidateId: candidate._id,
          name: candidate.name,
          phone: candidate.phone,
          status: 'sent',
          message: text,
          sentAt: new Date(),
        });

        sentCount += 1;
      } catch (err) {
        candidate.reminderAttempts = (candidate.reminderAttempts || 0) + 1;
        candidate.reminderLastError = err.message || 'Send failed';
        await candidate.save();

        await WhatsAppLog.create({
          candidateId: candidate._id,
          name: candidate.name,
          phone: candidate.phone,
          status: 'failed',
          message: text,
          error: err.message || 'Send failed',
          sentAt: new Date(),
        });

        failedCount += 1;
      }

      // Anti-ban randomized delay between messages (skip after final item)
      if (i < pendingCandidates.length - 1) {
        await sleep(randomDelayMs());
      }
    }

    return {
      skipped: false,
      processed: pendingCandidates.length,
      sentCount,
      failedCount,
    };
  } finally {
    isRunningJob = false;
  }
}

async function getStatus() {
  const [totalWithPhone, sentCount, pendingCount, failedCount, recentLogs, setting] =
    await Promise.all([
      Candidate.countDocuments({ phone: { $exists: true, $ne: '' } }),
      Candidate.countDocuments({ reminderSent: true }),
      Candidate.countDocuments({
        reminderSent: { $ne: true },
        reminderAttempts: { $lt: MAX_RETRIES },
        phone: { $exists: true, $ne: '' },
      }),
      Candidate.countDocuments({
        reminderSent: { $ne: true },
        reminderAttempts: { $gte: MAX_RETRIES },
      }),
      WhatsAppLog.find().sort({ sentAt: -1 }).limit(20).lean(),
      Setting.findOne().lean(),
    ]);

  const targetMs = resolveEventTimestamp(setting);
  const hoursUntilEvent = targetMs
    ? Number(((targetMs - Date.now()) / (1000 * 60 * 60)).toFixed(1))
    : null;

  return {
    status,
    qrDataUrl,
    connectedPhone,
    lastError,
    isRunningJob,
    config: {
      minDelayMs: MIN_DELAY_MS,
      maxDelayMs: MAX_DELAY_MS,
      batchLimit: BATCH_LIMIT,
      maxRetries: MAX_RETRIES,
      cronSchedule: process.env.WHATSAPP_CRON_SCHEDULE || '*/20 * * * *',
      defaultCountryCode: DEFAULT_COUNTRY_CODE,
      template: process.env.WHATSAPP_REMINDER_TEMPLATE || DEFAULT_TEMPLATE,
    },
    eventTarget: {
      timestamp: targetMs ? new Date(targetMs).toISOString() : null,
      hoursUntilEvent,
      within24Hours:
        hoursUntilEvent !== null && hoursUntilEvent > 0 && hoursUntilEvent <= 24,
    },
    stats: {
      totalWithPhone,
      sentCount,
      pendingCount,
      failedCount,
    },
    recentLogs,
  };
}

module.exports = {
  connectWhatsApp,
  autoResumeIfSaved,
  logoutWhatsApp,
  sendTextMessage,
  runReminderCheck,
  getStatus,
};
