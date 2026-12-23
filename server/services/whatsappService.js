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
const MAX_AUTO_RECONNECTS = Number(process.env.WHATSAPP_MAX_RECONNECTS) || 3;
const DEFAULT_COUNTRY_CODE = (process.env.WHATSAPP_DEFAULT_COUNTRY_CODE || '91').replace(/\D/g, '');

const DEFAULT_TEMPLATE =
  'Hello {name}, this is a reminder that {eventName} is tomorrow. Your registration is confirmed. Ticket ID: {ticketId}, Time: {time}, Venue: {venue}.';

const DEFAULT_ENABLED_VARIABLES = [
  'name',
  'eventName',
  'time',
  'venue',
  'ticketId',
  'sector',
];

function getReminderConfigFromSetting(setting) {
  const cfg = setting?.whatsappReminderConfig || {};
  return {
    template:
      typeof cfg.template === 'string' && cfg.template.trim()
        ? cfg.template
        : process.env.WHATSAPP_REMINDER_TEMPLATE || DEFAULT_TEMPLATE,
    includeTicketId: cfg.includeTicketId !== false,
    attachTicket: Boolean(cfg.attachTicket),
    enabledVariables:
      Array.isArray(cfg.enabledVariables) && cfg.enabledVariables.length > 0
        ? cfg.enabledVariables
        : DEFAULT_ENABLED_VARIABLES,
  };
}

// Runtime singleton state + concurrency locks
let sock = null;
let status = 'disconnected'; // disconnected | connecting | qr | connected | dependency_missing | error
let qrDataUrl = '';
let qrGeneratedAt = null;
let qrAttempt = 0;
let connectedPhone = '';
let lastError = '';
let lastDisconnectCode = null;
let lastDisconnectReason = '';
let isRunningJob = false;
let isConnecting = false;
let connectPromise = null;
let reconnectTimer = null;
let reconnectAttempts = 0;
let restart515Attempts = 0;
let manualDisconnect = false;
let activeFlushWrites = null;

// Minimal pino-compatible silent logger so Baileys doesn't spam Render logs
// while still surfacing fatal/error messages cleanly.
function createBaileysLogger() {
  try {
    const pino = require('pino');
    return pino({ level: process.env.WHATSAPP_LOG_LEVEL || 'error' });
  } catch {
    const noop = () => {};
    return {
      level: 'silent',
      trace: noop,
      debug: noop,
      info: noop,
      warn: (...args) => console.warn('[Baileys]', ...args),
      error: (...args) => console.error('[Baileys]', ...args),
      fatal: (...args) => console.error('[Baileys FATAL]', ...args),
      child: function child() {
        return this;
      },
    };
  }
}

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

/**
 * Normalize raw phone input into digits suitable for WhatsApp JID.
 * - Strips spaces, +, dashes, parentheses, and any non-digits
 * - Strips international prefix "00" or leading "0" (e.g. 09876543210 -> 9876543210)
 * - Prepends default country code (91) for 10-digit Indian numbers
 */
function normalizePhoneDigits(rawPhone) {
  let digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';

  // Remove international exit prefix 00
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }

  // Strip leading trunk zero(s) on local numbers (e.g. 09876543210 -> 9876543210)
  while (digits.length > 10 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  if (digits.length === 10) {
    digits = `${DEFAULT_COUNTRY_CODE}${digits}`;
  }

  // Reject clearly invalid lengths (E.164 is 8..15 digits; Indian mobile with 91 is 12)
  if (digits.length < 10 || digits.length > 15) {
    return '';
  }

  return digits;
}

function formatJid(rawPhone) {
  const digits = normalizePhoneDigits(rawPhone);
  if (!digits) return '';
  return `${digits}@s.whatsapp.net`;
}

function extractBaileysErrorDetails(err, jid = '') {
  const statusCode =
    err?.output?.statusCode ??
    err?.statusCode ??
    err?.data?.status ??
    null;
  const boomError = err?.output?.payload?.error || '';
  const boomMessage = err?.output?.payload?.message || '';
  const rawMessage = err?.message || 'Unknown WhatsApp send error';
  const reason = boomMessage || rawMessage;
  const extraData =
    err?.data && typeof err.data === 'object'
      ? (() => {
          try {
            return JSON.stringify(err.data).slice(0, 300);
          } catch {
            return '';
          }
        })()
      : err?.data
      ? String(err.data).slice(0, 300)
      : '';
  const causeMsg = err?.cause?.message || '';

  return {
    message: rawMessage,
    reason,
    statusCode,
    boomError,
    jid,
    extraData,
    causeMsg,
    details: [
      statusCode ? `HTTP/WA ${statusCode}` : null,
      boomError && boomError !== reason ? boomError : null,
      reason,
      causeMsg && causeMsg !== reason ? `cause: ${causeMsg}` : null,
      jid ? `target: ${jid}` : null,
    ]
      .filter(Boolean)
      .join(' • '),
  };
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

function buildReminderMessage(candidate, setting, overrideConfig = null) {
  const cfg = overrideConfig || getReminderConfigFromSetting(setting);
  let template = cfg.template || DEFAULT_TEMPLATE;

  const includeTicketId = cfg.includeTicketId !== false;
  const ticketIdValue = includeTicketId ? candidate.ticketId || '' : '';

  if (!includeTicketId) {
    // Cleanly drop common "Ticket ID: {ticketId}" snippets when disabled
    template = template
      .replace(/,?\s*Ticket\s*(?:ID|No\.?|Number)?\s*[:#-]?\s*\{ticketId\}/gi, '')
      .replace(/\{ticketId\}/gi, '');
  }

  return template
    .replaceAll('{name}', candidate.name || 'Delegate')
    .replaceAll('{eventName}', setting?.eventName || 'our event')
    .replaceAll('{date}', setting?.eventDate || '')
    .replaceAll('{time}', setting?.eventTime || '')
    .replaceAll('{venue}', setting?.venue || '')
    .replaceAll('{ticketId}', ticketIdValue)
    .replaceAll('{sector}', candidate.unit || '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([,.])/g, '$1')
    .trim();
}

/**
 * Resolves a candidate's ticket attachment as a Buffer for Baileys media sending.
 * Supports:
 *   1. Saved data URI or HTTP(S) ticketImageUrl / ticketUrl on the candidate document
 *   2. Server-generated scannable Ticket QR PNG buffer via `qrcode` (zero native deps)
 * Returns null if unavailable so sending safely falls back to text-only.
 */
async function resolveCandidateTicketAttachment(candidate, setting) {
  try {
    const rawUrl = candidate?.ticketImageUrl || candidate?.ticketUrl || '';
    if (typeof rawUrl === 'string' && rawUrl.trim()) {
      const trimmed = rawUrl.trim();
      const dataMatch = trimmed.match(/^data:([^;]+);base64,(.+)$/i);
      if (dataMatch) {
        const mimetype = dataMatch[1].toLowerCase();
        const buffer = Buffer.from(dataMatch[2], 'base64');
        const isPdf = mimetype === 'application/pdf';
        return {
          buffer,
          mimetype,
          kind: isPdf ? 'document' : 'image',
          fileName: `TICKET_${candidate.ticketId || 'PASS'}.${isPdf ? 'pdf' : 'png'}`,
        };
      }
      if (/^https?:\/\//i.test(trimmed) && typeof fetch === 'function') {
        const resp = await fetch(trimmed);
        if (resp.ok) {
          const arrayBuf = await resp.arrayBuffer();
          const contentType = (resp.headers.get('content-type') || 'image/png').split(';')[0].trim().toLowerCase();
          const isPdf = contentType === 'application/pdf';
          return {
            buffer: Buffer.from(arrayBuf),
            mimetype: contentType,
            kind: isPdf ? 'document' : 'image',
            fileName: `TICKET_${candidate.ticketId || 'PASS'}.${isPdf ? 'pdf' : 'png'}`,
          };
        }
      }
    }

    // Fallback: generate a crisp, scannable QR ticket PNG using qrcode package
    const deps = loadDependencies();
    if (deps?.QRCode && candidate?.ticketId) {
      const payload = JSON.stringify({
        ticketId: candidate.ticketId,
        name: candidate.name || 'Delegate',
        unit: candidate.unit || '',
        phone: candidate.phone || '',
      });
      const buffer = await deps.QRCode.toBuffer(payload, {
        type: 'png',
        width: 512,
        margin: 2,
        errorCorrectionLevel: 'H',
        color: {
          dark: '#0F5132',
          light: '#FFFFFF',
        },
      });
      return {
        buffer,
        mimetype: 'image/png',
        kind: 'image',
        fileName: `TICKET_${candidate.ticketId}.png`,
      };
    }
  } catch (err) {
    console.warn(`[WhatsApp] Ticket attachment fallback to text-only for ${candidate?.ticketId || 'unknown'}:`, err.message);
  }
  return null;
}

function cancelPendingReconnect() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

function destroyActiveSocket() {
  if (!sock) return;
  try {
    sock.ev.removeAllListeners();
    if (typeof sock.ws?.close === 'function') {
      sock.ws.close();
    }
    sock.end(new Error('Socket replaced'));
  } catch {
    // ignore cleanup errors
  }
  sock = null;
}

function describeDisconnect(code, errMsg, DisconnectReason = {}) {
  if (code === DisconnectReason.loggedOut || code === 401) {
    return 'Logged out or unauthorized (401). Clear session and scan a fresh QR code.';
  }
  if (code === 403) {
    return 'Access forbidden (403). Account may be restricted or session invalid. Clear session and retry.';
  }
  if (code === DisconnectReason.restartRequired || code === 515) {
    return 'Restart required by WhatsApp (515). Click "Clear Session & Retry" if it does not recover.';
  }
  if (code === DisconnectReason.badSession) {
    return 'Corrupted WhatsApp session (500). Clear session and scan QR again.';
  }
  if (code === DisconnectReason.connectionReplaced || code === 440) {
    return 'Connection replaced by another session (440). Close other instances and retry.';
  }
  if (code === DisconnectReason.multideviceMismatch || code === 411) {
    return 'Multi-device mismatch (411). Clear session and relink.';
  }
  if (code === 405) {
    return 'Client version rejected by WhatsApp (405). Retry to fetch latest WA Web version.';
  }
  if (code === DisconnectReason.timedOut || code === 408) {
    return 'Connection timed out (408).';
  }
  if (errMsg) return `${errMsg}${code ? ` (code ${code})` : ''}`;
  return code ? `Connection closed (code ${code}).` : 'Connection closed.';
}

async function connectWhatsApp({ forceFresh = false, waitForQrMs = 0 } = {}) {
  // Single-instance lock: if already connecting and not forcing a reset, reuse in-flight promise
  if (connectPromise && !forceFresh) {
    return connectPromise;
  }

  const run = async () => {
    const deps = loadDependencies();
    if (!deps) {
      return getStatus();
    }

    const { baileys, QRCode } = deps;
    const makeWASocket = baileys.default || baileys.makeWASocket;
    const DisconnectReason = baileys.DisconnectReason || {};
    const fetchLatestBaileysVersion = baileys.fetchLatestBaileysVersion;
    const makeCacheableSignalKeyStore = baileys.makeCacheableSignalKeyStore;

    cancelPendingReconnect();
    manualDisconnect = false;
    isConnecting = true;

    if (forceFresh) {
      destroyActiveSocket();
      await clearMongoAuthState();
      reconnectAttempts = 0;
      restart515Attempts = 0;
      qrAttempt = 0;
      connectedPhone = '';
      lastDisconnectCode = null;
      lastDisconnectReason = '';
    } else if (status === 'connected' && sock) {
      isConnecting = false;
      return getStatus();
    } else {
      destroyActiveSocket();
    }

    status = 'connecting';
    qrDataUrl = '';
    qrGeneratedAt = null;
    lastError = '';

    let waVersion;
    try {
      if (typeof fetchLatestBaileysVersion === 'function') {
        const fetched = await fetchLatestBaileysVersion();
        waVersion = fetched?.version;
      }
    } catch (err) {
      console.warn('[Baileys] fetchLatestBaileysVersion failed, using library default:', err.message);
    }

    const logger = createBaileysLogger();
    const { state, saveCreds, flushWrites } = await useMongoAuthState(baileys);
    activeFlushWrites = flushWrites;

    const authConfig = makeCacheableSignalKeyStore
      ? {
          creds: state.creds,
          keys: makeCacheableSignalKeyStore(state.keys, logger),
        }
      : state;

    let resolveFirstQr = null;
    const firstQrPromise =
      waitForQrMs > 0
        ? new Promise((resolve) => {
            resolveFirstQr = resolve;
          })
        : null;

    const currentSock = makeWASocket({
      version: waVersion,
      auth: authConfig,
      logger,
      printQRInTerminal: false,
      browser: baileys.Browsers?.ubuntu
        ? baileys.Browsers.ubuntu('Chrome')
        : ['SSF Omessery Division', 'Chrome', '120.0'],
      markOnlineOnConnect: false,
      syncFullHistory: false,
      generateHighQualityLinkPreview: false,
      getMessage: async () => undefined,
      connectTimeoutMs: 30000,
      defaultQueryTimeoutMs: 30000,
      keepAliveIntervalMs: 25000,
    });

    sock = currentSock;

    currentSock.ev.on('creds.update', async () => {
      try {
        await saveCreds();
      } catch (err) {
        console.error('[Baileys] Failed to save creds to MongoDB:', err.message);
      }
    });

    currentSock.ev.on('connection.update', async (update) => {
      // Ignore stale events from a replaced socket instance
      if (sock !== currentSock) return;

      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        qrAttempt += 1;
        status = 'qr';
        lastError = '';
        lastDisconnectCode = null;
        lastDisconnectReason = '';
        try {
          qrDataUrl = await QRCode.toDataURL(qr, {
            width: 300,
            margin: 2,
            errorCorrectionLevel: 'M',
          });
          qrGeneratedAt = new Date().toISOString();
          console.log(`📲 WhatsApp QR generated (attempt #${qrAttempt})`);
          if (resolveFirstQr) {
            resolveFirstQr(true);
            resolveFirstQr = null;
          }
        } catch (err) {
          lastError = `QR generation failed: ${err.message}`;
          if (resolveFirstQr) {
            resolveFirstQr(false);
            resolveFirstQr = null;
          }
        }
      }

      if (connection === 'open') {
        status = 'connected';
        qrDataUrl = '';
        qrGeneratedAt = null;
        qrAttempt = 0;
        reconnectAttempts = 0;
        restart515Attempts = 0;
        lastError = '';
        lastDisconnectCode = null;
        lastDisconnectReason = '';
        const rawId = currentSock?.user?.id || '';
        connectedPhone = rawId.split(':')[0].split('@')[0] || '';
        console.log(`✅ WhatsApp linked successfully (${connectedPhone || 'connected'})`);
        // Persist latest creds right after opening
        await saveCreds().catch(() => {});
        await flushWrites().catch(() => {});
        if (resolveFirstQr) {
          resolveFirstQr(true);
          resolveFirstQr = null;
        }
      }

      if (connection === 'close') {
        const errObj = lastDisconnect?.error;
        const code = errObj?.output?.statusCode ?? errObj?.statusCode ?? null;
        const rawMsg = errObj?.output?.payload?.message || errObj?.message || '';
        const reason = describeDisconnect(code, rawMsg, DisconnectReason);

        // Flush any in-flight MongoDB auth state writes before tearing down / restarting
        if (activeFlushWrites) {
          await activeFlushWrites().catch(() => {});
        }
        try {
          currentSock.ev.removeAllListeners();
        } catch {
          // ignore
        }

        lastDisconnectCode = code;
        lastDisconnectReason = reason;
        connectedPhone = '';
        qrDataUrl = '';
        qrGeneratedAt = null;
        sock = null;

        if (resolveFirstQr) {
          resolveFirstQr(false);
          resolveFirstQr = null;
        }

        // Terminal codes that MUST NOT enter an automatic reconnect loop
        const fatalCodes = new Set(
          [
            DisconnectReason.loggedOut,
            DisconnectReason.badSession,
            DisconnectReason.connectionReplaced,
            DisconnectReason.multideviceMismatch,
            DisconnectReason.forbidden,
            401,
            403,
            411,
            440,
          ].filter((v) => v !== undefined && v !== null)
        );

        const isManual = manualDisconnect;
        const is515 = code === DisconnectReason.restartRequired || code === 515;
        const hasCreds = await hasSavedAuthState().catch(() => false);

        if (isManual) {
          status = 'disconnected';
          lastError = '';
          return;
        }

        if (fatalCodes.has(code)) {
          status = 'disconnected';
          lastError = reason;
          reconnectAttempts = 0;
          restart515Attempts = 0;
          console.warn(`⚠️ WhatsApp stopped without auto-reconnect: ${reason}`);
          return;
        }

        // Safe automatic restart on WhatsApp 515 (common right after QR pairing)
        // Ensures saved MongoDB creds are reused without wiping them or looping infinitely.
        if (is515) {
          if (hasCreds && restart515Attempts < 2) {
            restart515Attempts += 1;
            status = 'connecting';
            lastError = `WhatsApp requested session restart (515). Reconnecting (${restart515Attempts}/2)...`;
            console.log(`🔁 WhatsApp 515 restart (${restart515Attempts}/2) using saved MongoDB auth state...`);
            cancelPendingReconnect();
            reconnectTimer = setTimeout(() => {
              connectWhatsApp({ forceFresh: false }).catch((err) => {
                status = 'error';
                lastError = err.message;
              });
            }, 1500);
          } else {
            status = 'disconnected';
            lastError = reason;
            restart515Attempts = 0;
          }
          return;
        }

        // Do NOT auto-reconnect an unpaired session (prevents infinite QR loops on Render)
        if (!hasCreds || !currentSock?.authState?.creds?.registered) {
          status = 'disconnected';
          lastError = reason;
          reconnectAttempts = 0;
          return;
        }

        // Bounded backoff auto-reconnect for already-paired sessions only
        if (reconnectAttempts < MAX_AUTO_RECONNECTS) {
          reconnectAttempts += 1;
          const delayMs = Math.min(30000, 4000 * reconnectAttempts);
          status = 'disconnected';
          lastError = `${reason} Retrying (${reconnectAttempts}/${MAX_AUTO_RECONNECTS}) in ${Math.round(
            delayMs / 1000
          )}s...`;
          reconnectTimer = setTimeout(() => {
            connectWhatsApp({ forceFresh: false }).catch((err) => {
              status = 'error';
              lastError = err.message;
            });
          }, delayMs);
        } else {
          status = 'error';
          lastError = `${reason} Auto-reconnect paused after ${MAX_AUTO_RECONNECTS} attempts. Click "Clear Session & Retry".`;
        }
      }
    });

    isConnecting = false;

    if (firstQrPromise) {
      await Promise.race([firstQrPromise, sleep(waitForQrMs)]);
    }

    return getStatus();
  };

  connectPromise = run().finally(() => {
    connectPromise = null;
    isConnecting = false;
  });

  return connectPromise;
}

async function generateFreshQr() {
  return connectWhatsApp({ forceFresh: true, waitForQrMs: 12000 });
}

async function resetSession() {
  manualDisconnect = true;
  cancelPendingReconnect();
  destroyActiveSocket();
  await clearMongoAuthState();
  status = 'disconnected';
  qrDataUrl = '';
  qrGeneratedAt = null;
  qrAttempt = 0;
  connectedPhone = '';
  lastError = '';
  lastDisconnectCode = null;
  lastDisconnectReason = '';
  reconnectAttempts = 0;
  restart515Attempts = 0;
  activeFlushWrites = null;
  return getStatus();
}

async function recoverStuckSendingCandidates() {
  try {
    const res = await Candidate.updateMany(
      { reminderStatus: 'sending', reminderSent: { $ne: true } },
      { $set: { reminderStatus: 'failed', reminderLastError: 'Interrupted by server restart' } }
    );
    if (res.modifiedCount > 0) {
      console.log(`🔁 Recovered ${res.modifiedCount} candidate(s) stuck in "sending" status.`);
    }
  } catch (err) {
    console.warn('[WhatsApp] Could not recover stuck sending candidates:', err.message);
  }
}

async function autoResumeIfSaved() {
  try {
    await recoverStuckSendingCandidates();
    const saved = await hasSavedAuthState();
    if (saved) {
      console.log('📲 Found saved WhatsApp session in MongoDB — resuming...');
      await connectWhatsApp({ forceFresh: false });
    }
  } catch (err) {
    console.warn('WhatsApp auto-resume skipped:', err.message);
  }
}

async function logoutWhatsApp() {
  manualDisconnect = true;
  cancelPendingReconnect();
  if (sock) {
    try {
      await sock.logout();
    } catch {
      destroyActiveSocket();
    }
    sock = null;
  }
  await clearMongoAuthState();
  status = 'disconnected';
  qrDataUrl = '';
  qrGeneratedAt = null;
  qrAttempt = 0;
  connectedPhone = '';
  lastError = '';
  lastDisconnectCode = null;
  lastDisconnectReason = '';
  reconnectAttempts = 0;
  restart515Attempts = 0;
  activeFlushWrites = null;
  return getStatus();
}

function isSocketReady(targetSock) {
  if (!targetSock || status !== 'connected' || isConnecting) return false;
  if (!targetSock.user?.id) return false;
  // Baileys v6 exposes ws.isOpen (boolean) or ws.readyState (1 = OPEN)
  if (targetSock.ws) {
    if (typeof targetSock.ws.isOpen === 'boolean' && !targetSock.ws.isOpen) {
      return false;
    }
    if (typeof targetSock.ws.readyState === 'number' && targetSock.ws.readyState !== 1) {
      return false;
    }
  }
  return true;
}

const MAX_CAPTION_LEN = 1024;
function clampCaption(text) {
  if (!text) return undefined;
  return text.length > MAX_CAPTION_LEN ? `${text.slice(0, MAX_CAPTION_LEN - 3)}...` : text;
}

const TRANSIENT_WA_CODES = new Set([408, 429, 500, 502, 503, 504]);

function isTransientSendError(err) {
  const code = err?.output?.statusCode ?? err?.statusCode ?? err?.data?.status ?? null;
  if (TRANSIENT_WA_CODES.has(code)) return true;
  const msg = String(err?.message || '').toLowerCase();
  return (
    msg.includes('internal server error') ||
    msg.includes('timed out') ||
    msg.includes('timeout') ||
    msg.includes('rate-overlimit') ||
    msg.includes('temporarily unavailable')
  );
}

/**
 * Calls sock.sendMessage() with limited retries + exponential backoff for
 * temporary WhatsApp errors (500/408/429/503), and confirms a message ID
 * was returned before reporting success.
 */
async function sendWithRetry(activeSock, targetJid, content, maxRetries = 2) {
  let lastErr = null;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    if (sock !== activeSock || !isSocketReady(activeSock)) {
      const closedErr = new Error('WhatsApp socket disconnected before send could finish.');
      closedErr.statusCode = 503;
      throw closedErr;
    }

    try {
      const result = await activeSock.sendMessage(targetJid, content);
      // Confirm WhatsApp accepted the stanza (do not falsely report success without a key.id)
      if (!result || !result.key || !result.key.id) {
        const ackErr = new Error('WhatsApp did not confirm message delivery (missing message key.id).');
        ackErr.statusCode = 502;
        throw ackErr;
      }
      return result;
    } catch (err) {
      lastErr = err;
      const details = extractBaileysErrorDetails(err, targetJid);
      console.error(
        `[WhatsApp] sendMessage attempt ${attempt + 1}/${maxRetries + 1} failed:`,
        {
          statusCode: details.statusCode,
          reason: details.reason,
          extraData: details.extraData,
          cause: details.causeMsg,
          jid: targetJid,
        },
        err?.stack ? err.stack.split('\n').slice(0, 4).join(' | ') : ''
      );

      if (attempt < maxRetries && isTransientSendError(err)) {
        const backoffMs = 1500 * Math.pow(2, attempt); // 1.5s, 3s
        await sleep(backoffMs);
        continue;
      }
      break;
    }
  }

  throw lastErr;
}

async function sendTextMessage(rawPhone, text, attachment = null) {
  if (isConnecting || status === 'connecting') {
    const err = new Error('WhatsApp session is currently reconnecting. Please wait a few seconds and retry.');
    err.statusCode = 409;
    throw err;
  }

  const activeSock = sock;
  if (!isSocketReady(activeSock)) {
    const err = new Error(
      'WhatsApp socket is not ready or connection closed. Please wait or relink via QR code.'
    );
    err.statusCode = 503;
    throw err;
  }

  const normalizedDigits = normalizePhoneDigits(rawPhone);
  if (!normalizedDigits) {
    const err = new Error(
      `Invalid phone number "${rawPhone}". Enter a valid 10-digit Indian mobile number (e.g., 9876543210).`
    );
    err.statusCode = 400;
    throw err;
  }

  const cleanText = typeof text === 'string' ? text.trim() : '';
  const hasValidAttachment = Boolean(
    attachment &&
      Buffer.isBuffer(attachment.buffer) &&
      attachment.buffer.length > 0
  );

  if (!cleanText && !hasValidAttachment) {
    const err = new Error('Message text cannot be empty.');
    err.statusCode = 400;
    throw err;
  }

  // Default strictly to <number>@s.whatsapp.net (never send to malformed numbers or LIDs)
  let targetJid = `${normalizedDigits}@s.whatsapp.net`;

  // Verify WhatsApp registration via onWhatsApp() when supported
  if (typeof activeSock.onWhatsApp === 'function') {
    try {
      const results = await activeSock.onWhatsApp(normalizedDigits);
      const match = Array.isArray(results) ? results[0] : null;
      if (match && match.exists === false) {
        const err = new Error(
          `The number +${normalizedDigits} is not registered on WhatsApp.`
        );
        err.statusCode = 400;
        err.jid = targetJid;
        throw err;
      }
      // Prefer returned phone JID only if it is @s.whatsapp.net (ignore @lid)
      if (match?.jid && match.jid.endsWith('@s.whatsapp.net')) {
        targetJid = match.jid;
      }
    } catch (lookupErr) {
      if (lookupErr.statusCode === 400) throw lookupErr;
      console.warn(
        `[WhatsApp] onWhatsApp lookup warning for +${normalizedDigits}:`,
        lookupErr.message
      );
    }
  }

  // Re-verify socket is still open after async lookup
  if (sock !== activeSock || !isSocketReady(activeSock)) {
    const err = new Error('WhatsApp connection closed before sending. Please retry shortly.');
    err.statusCode = 503;
    throw err;
  }

  const safeCaption = clampCaption(cleanText);

  if (hasValidAttachment) {
    try {
      const safeMime =
        typeof attachment.mimetype === 'string' && attachment.mimetype.includes('/')
          ? attachment.mimetype
          : attachment.kind === 'document'
          ? 'application/pdf'
          : 'image/png';
      const safeFileName =
        typeof attachment.fileName === 'string' && attachment.fileName.trim()
          ? attachment.fileName.trim()
          : attachment.kind === 'document'
          ? 'ticket.pdf'
          : 'ticket.png';

      let sentMsg;
      if (attachment.kind === 'document') {
        sentMsg = await sendWithRetry(
          activeSock,
          targetJid,
          {
            document: attachment.buffer,
            mimetype: safeMime,
            fileName: safeFileName,
            caption: safeCaption,
          },
          1
        );
      } else {
        sentMsg = await sendWithRetry(
          activeSock,
          targetJid,
          {
            image: attachment.buffer,
            mimetype: safeMime,
            caption: safeCaption,
          },
          1
        );
      }
      return {
        jid: targetJid,
        messageId: sentMsg.key.id,
        normalizedPhone: `+${normalizedDigits}`,
        attached: true,
        kind: attachment.kind,
        fallbackUsed: false,
      };
    } catch (mediaErr) {
      const mediaDetails = extractBaileysErrorDetails(mediaErr, targetJid);
      console.warn(
        `[WhatsApp] Media send failed (${mediaDetails.details}). Falling back to text-only.`
      );
      if (!cleanText) {
        const enriched = new Error(`Media send failed: ${mediaDetails.details}`);
        enriched.details = mediaDetails;
        enriched.statusCode = 502;
        throw enriched;
      }
      // Safe fallback to text-only so the attendee still receives the reminder
      try {
        const fallbackSent = await sendWithRetry(activeSock, targetJid, { text: cleanText }, 2);
        return {
          jid: targetJid,
          messageId: fallbackSent.key.id,
          normalizedPhone: `+${normalizedDigits}`,
          attached: false,
          kind: 'text',
          fallbackUsed: true,
          mediaError: mediaDetails.details,
        };
      } catch (textErr) {
        const textDetails = extractBaileysErrorDetails(textErr, targetJid);
        const enriched = new Error(textDetails.details);
        enriched.details = textDetails;
        enriched.statusCode = textDetails.statusCode === 400 ? 400 : 502;
        throw enriched;
      }
    }
  }

  try {
    const sentMsg = await sendWithRetry(activeSock, targetJid, { text: cleanText }, 2);
    return {
      jid: targetJid,
      messageId: sentMsg.key.id,
      normalizedPhone: `+${normalizedDigits}`,
      attached: false,
      kind: 'text',
      fallbackUsed: false,
    };
  } catch (err) {
    const errDetails = extractBaileysErrorDetails(err, targetJid);
    const enriched = new Error(errDetails.details);
    enriched.details = errDetails;
    enriched.statusCode = errDetails.statusCode === 400 ? 400 : 502;
    throw enriched;
  }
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
  let abortedReason = '';
  const errors = [];

  try {
    const pendingCandidates = await Candidate.find({
      reminderSent: { $ne: true },
      $or: [
        { reminderAttempts: { $lt: MAX_RETRIES } },
        { reminderAttempts: { $exists: false } },
      ],
      phone: { $exists: true, $ne: '' },
    })
      .sort({ createdAt: 1 })
      .limit(BATCH_LIMIT);

    const reminderConfig = getReminderConfigFromSetting(setting);

    for (let i = 0; i < pendingCandidates.length; i += 1) {
      const candidate = pendingCandidates[i];

      // Atomically claim this candidate so overlapping cron / Force Send runs cannot duplicate
      const claimed = await Candidate.findOneAndUpdate(
        {
          _id: candidate._id,
          reminderSent: { $ne: true },
          reminderStatus: { $ne: 'sending' },
        },
        { $set: { reminderStatus: 'sending' } },
        { new: true }
      );
      if (!claimed) continue;

      const text = buildReminderMessage(claimed, setting, reminderConfig);

      try {
        const attachment = reminderConfig.attachTicket
          ? await resolveCandidateTicketAttachment(claimed, setting)
          : null;
        await sendTextMessage(claimed.phone, text, attachment);

        claimed.reminderStatus = 'sent';
        claimed.reminderSent = true;
        claimed.reminderSentAt = new Date();
        claimed.reminderAttempts = (claimed.reminderAttempts || 0) + 1;
        claimed.reminderLastError = '';
        await claimed.save();

        await WhatsAppLog.create({
          candidateId: claimed._id,
          name: claimed.name,
          phone: claimed.phone,
          status: 'sent',
          message: text,
          sentAt: new Date(),
        });

        sentCount += 1;
      } catch (err) {
        claimed.reminderStatus = 'failed';
        claimed.reminderSent = false;
        claimed.reminderAttempts = (claimed.reminderAttempts || 0) + 1;
        claimed.reminderLastError = err.message || 'Send failed';
        await claimed.save();

        await WhatsAppLog.create({
          candidateId: claimed._id,
          name: claimed.name,
          phone: claimed.phone,
          status: 'failed',
          message: text,
          error: err.message || 'Send failed',
          sentAt: new Date(),
        });

        failedCount += 1;
        if (errors.length < 5) {
          errors.push({
            name: claimed.name || 'Delegate',
            phone: claimed.phone,
            error: err.message || 'Send failed',
          });
        }

        // Only stop the batch early if the WhatsApp socket itself disconnected.
        // Do NOT delete auth credentials or abort remaining contacts on individual 500 errors.
        if (!isSocketReady(sock)) {
          abortedReason = 'Paused batch because the WhatsApp connection dropped. Remaining delegates stay Pending for automatic retry once reconnected.';
          console.warn(`[WhatsApp] ${abortedReason}`);
          break;
        }
      }

      if (i < pendingCandidates.length - 1) {
        await sleep(randomDelayMs());
      }
    }

    return {
      skipped: false,
      processed: sentCount + failedCount,
      sentCount,
      failedCount,
      aborted: Boolean(abortedReason),
      abortedReason,
      errors,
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
        $or: [
          { reminderAttempts: { $lt: MAX_RETRIES } },
          { reminderAttempts: { $exists: false } },
        ],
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

  const reminderConfig = getReminderConfigFromSetting(setting);

  return {
    status,
    isConnecting,
    qrDataUrl,
    qrGeneratedAt,
    qrAttempt,
    connectedPhone,
    lastError,
    lastDisconnectCode,
    lastDisconnectReason,
    reconnectAttempts,
    maxAutoReconnects: MAX_AUTO_RECONNECTS,
    isRunningJob,
    reminderConfig,
    config: {
      minDelayMs: MIN_DELAY_MS,
      maxDelayMs: MAX_DELAY_MS,
      batchLimit: BATCH_LIMIT,
      maxRetries: MAX_RETRIES,
      cronSchedule: process.env.WHATSAPP_CRON_SCHEDULE || '*/20 * * * *',
      defaultCountryCode: DEFAULT_COUNTRY_CODE,
      template: reminderConfig.template,
      includeTicketId: reminderConfig.includeTicketId,
      attachTicket: reminderConfig.attachTicket,
      enabledVariables: reminderConfig.enabledVariables,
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
  DEFAULT_TEMPLATE,
  DEFAULT_ENABLED_VARIABLES,
  normalizePhoneDigits,
  formatJid,
  getReminderConfigFromSetting,
  buildReminderMessage,
  resolveCandidateTicketAttachment,
  connectWhatsApp,
  generateFreshQr,
  resetSession,
  autoResumeIfSaved,
  logoutWhatsApp,
  sendTextMessage,
  runReminderCheck,
  getStatus,
};
