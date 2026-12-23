import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useSettings } from '../context/SettingsContext';
import {
  apiGetWhatsAppStatus,
  apiGenerateWhatsAppQr,
  apiResetWhatsAppSession,
  apiLogoutWhatsApp,
  apiSendWhatsAppReminders,
  apiSendWhatsAppTest,
  apiSaveWhatsAppTemplate,
  apiResetWhatsAppReminders,
} from '../utils/api';
import {
  MessageSquare,
  QrCode,
  RefreshCw,
  LogOut,
  Send,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Loader2,
  RotateCcw,
  Clock,
  Save,
  Paperclip,
  Eye,
} from 'lucide-react';

const DEFAULT_TEMPLATE_TEXT =
  'Hello {name}, this is a reminder that {eventName} is tomorrow. Your registration is confirmed. Ticket ID: {ticketId}, Time: {time}, Venue: {venue}.';

const TEMPLATE_VARIABLES = [
  { key: 'name', token: '{name}', label: '+ Name' },
  { key: 'eventName', token: '{eventName}', label: '+ Event Name' },
  { key: 'time', token: '{time}', label: '+ Time' },
  { key: 'venue', token: '{venue}', label: '+ Venue' },
  { key: 'ticketId', token: '{ticketId}', label: '+ Ticket ID' },
  { key: 'sector', token: '{sector}', label: '+ Sector' },
];

export default function WhatsAppRemindersTab() {
  const { settings } = useSettings();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState('');
  const [notice, setNotice] = useState({ type: '', text: '' });
  const [testPhone, setTestPhone] = useState('');
  const [testMessage, setTestMessage] = useState('');
  const [testAttachTicket, setTestAttachTicket] = useState(false);

  // Editable Template Builder state
  const [templateText, setTemplateText] = useState(DEFAULT_TEMPLATE_TEXT);
  const [includeTicketId, setIncludeTicketId] = useState(true);
  const [attachTicket, setAttachTicket] = useState(false);
  const [templateDirty, setTemplateDirty] = useState(false);
  const textareaRef = useRef(null);
  const hydratedTemplateRef = useRef(false);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await apiGetWhatsAppStatus();
      if (res.success) {
        setData(res);
        if (!hydratedTemplateRef.current && res.reminderConfig) {
          setTemplateText(res.reminderConfig.template || DEFAULT_TEMPLATE_TEXT);
          setIncludeTicketId(res.reminderConfig.includeTicketId !== false);
          setAttachTicket(Boolean(res.reminderConfig.attachTicket));
          setTestAttachTicket(Boolean(res.reminderConfig.attachTicket));
          hydratedTemplateRef.current = true;
        }
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Failed to load WhatsApp status.' });
    } finally {
      setLoading(false);
    }
  }, []);

  const insertVariable = (token) => {
    const el = textareaRef.current;
    if (!el) {
      setTemplateText((prev) => `${prev}${prev.endsWith(' ') || !prev ? '' : ' '}${token}`);
      setTemplateDirty(true);
      return;
    }
    const start = el.selectionStart ?? templateText.length;
    const end = el.selectionEnd ?? templateText.length;
    const next = templateText.slice(0, start) + token + templateText.slice(end);
    setTemplateText(next);
    setTemplateDirty(true);
    requestAnimationFrame(() => {
      el.focus();
      const cursor = start + token.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const renderPreview = () => {
    let preview = templateText || DEFAULT_TEMPLATE_TEXT;
    if (!includeTicketId) {
      preview = preview
        .replace(/,?\s*Ticket\s*(?:ID|No\.?|Number)?\s*[:#-]?\s*\{ticketId\}/gi, '')
        .replace(/\{ticketId\}/gi, '');
    }
    return preview
      .replaceAll('{name}', 'Mohammed Fayis')
      .replaceAll('{eventName}', settings.eventName || 'SSF Omessery Division Event')
      .replaceAll('{date}', settings.eventDate || 'Friday, 25 Dec 2026')
      .replaceAll('{time}', settings.eventTime || '09:00 AM - 05:00 PM')
      .replaceAll('{venue}', settings.venue || 'Omessery')
      .replaceAll('{ticketId}', includeTicketId ? 'SSF-OMY-100201' : '')
      .replaceAll('{sector}', 'Omessery')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\s+([,.])/g, '$1')
      .trim();
  };

  const handleSaveTemplate = async () => {
    setBusyAction('save-template');
    setNotice({ type: '', text: '' });
    try {
      const res = await apiSaveWhatsAppTemplate({
        template: templateText.trim() || DEFAULT_TEMPLATE_TEXT,
        includeTicketId,
        attachTicket,
        enabledVariables: TEMPLATE_VARIABLES.map((v) => v.key),
      });
      if (res.success) {
        setTemplateDirty(false);
        setNotice({ type: 'success', text: 'WhatsApp reminder template saved to MongoDB!' });
        await fetchStatus();
      } else {
        setNotice({ type: 'error', text: res.message || 'Failed to save template.' });
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Error saving template.' });
    } finally {
      setBusyAction('');
    }
  };

  const handleResetTemplate = () => {
    setTemplateText(DEFAULT_TEMPLATE_TEXT);
    setIncludeTicketId(true);
    setAttachTicket(false);
    setTemplateDirty(true);
  };

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  // Poll automatically while connecting / displaying QR / sending reminders
  useEffect(() => {
    if (!data) return;
    if (!['connecting', 'qr'].includes(data.status) && !data.isConnecting && !data.isRunningJob) return;
    const id = setInterval(fetchStatus, 2500);
    return () => clearInterval(id);
  }, [data, fetchStatus]);

  const runAction = async (key, fn, successText) => {
    setBusyAction(key);
    setNotice({ type: '', text: '' });
    try {
      const res = await fn();
      if (res && typeof res.status === 'string') {
        setData(res);
      } else {
        await fetchStatus();
      }
      if (successText) {
        const msg = typeof successText === 'function' ? successText(res) : successText;
        if (msg) {
          setNotice({
            type: res?.status === 'error' || (res?.lastError && !res?.qrDataUrl && res?.status === 'disconnected')
              ? 'error'
              : 'success',
            text: msg,
          });
        }
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Action failed.' });
    } finally {
      setBusyAction('');
    }
  };

  if (loading && !data) {
    return (
      <div className="p-12 text-center text-xs text-gray-400 flex items-center justify-center gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
        <span>Loading WhatsApp reminder status...</span>
      </div>
    );
  }

  const statusBadgeMap = {
    connected: { label: 'Connected', cls: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
    qr: { label: 'QR Ready', cls: 'bg-amber-100 text-amber-800 border-amber-300' },
    connecting: { label: 'Connecting', cls: 'bg-blue-100 text-blue-800 border-blue-300' },
    dependency_missing: {
      label: 'Setup Required',
      cls: 'bg-red-100 text-red-800 border-red-300',
    },
    error: { label: 'Error', cls: 'bg-red-100 text-red-800 border-red-300' },
    disconnected: { label: 'Disconnected', cls: 'bg-gray-100 text-gray-700 border-gray-300' },
  };
  const badge = statusBadgeMap[data?.status] || statusBadgeMap.disconnected;
  const isGeneratingQr = busyAction === 'connect' || busyAction === 'reset-retry' || Boolean(data?.isConnecting);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="pb-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900 flex items-center">
            <MessageSquare className="w-5 h-5 mr-2 text-emerald-700" />
            Automated 24-Hour WhatsApp Reminders
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            QR-linked personal WhatsApp (Baileys) with MongoDB-persisted session &amp; cron scheduler.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className={`px-3 py-1 rounded-full text-[11px] font-bold border ${badge.cls}`}>
            {badge.label}
          </span>
          <button
            type="button"
            onClick={fetchStatus}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-semibold"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Notice */}
      {notice.text && (
        <div
          className={`p-3.5 rounded-2xl text-xs flex items-center gap-2 border ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {notice.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600" />
          ) : (
            <XCircle className="w-4 h-4 flex-shrink-0 text-red-600" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Last error / disconnect status code banner */}
      {(data?.lastError || data?.lastDisconnectReason) && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2 min-w-0">
            <ShieldAlert className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-600" />
            <div className="min-w-0 space-y-0.5">
              <p className="font-semibold">{data.lastError || data.lastDisconnectReason}</p>
              {data.lastDisconnectCode !== null && data.lastDisconnectCode !== undefined && (
                <p className="text-[11px] font-mono text-amber-800">
                  Last disconnect code: {data.lastDisconnectCode}
                  {data.reconnectAttempts > 0 && ` • Retries: ${data.reconnectAttempts}/${data.maxAutoReconnects || 3}`}
                </p>
              )}
            </div>
          </div>
          {data?.status !== 'connected' && data?.status !== 'dependency_missing' && (
            <button
              type="button"
              disabled={isGeneratingQr}
              onClick={() =>
                runAction(
                  'reset-retry',
                  apiGenerateWhatsAppQr,
                  (res) =>
                    res.qrDataUrl
                      ? 'Stale session cleared. Scan the new QR code.'
                      : 'Session cleared. Waiting for QR code...'
                )
              }
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-[11px] font-bold flex-shrink-0 disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear Session &amp; Retry</span>
            </button>
          )}
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'With Phone', val: data?.stats?.totalWithPhone || 0, cls: 'text-gray-900' },
          { label: 'Reminders Sent', val: data?.stats?.sentCount || 0, cls: 'text-emerald-700' },
          { label: 'Pending', val: data?.stats?.pendingCount || 0, cls: 'text-amber-700' },
          { label: 'Failed (Max Retries)', val: data?.stats?.failedCount || 0, cls: 'text-red-700' },
        ].map(({ label, val, cls }) => (
          <div key={label} className="bg-gray-50 p-4 rounded-2xl border border-gray-200">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 block">
              {label}
            </span>
            <span className={`text-2xl font-extrabold mt-1 block ${cls}`}>{val}</span>
          </div>
        ))}
      </div>

      {/* Link QR & Manual Controls Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: QR Code / Session Control */}
        <div className="lg:col-span-5 bg-white p-5 rounded-3xl border border-gray-200 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
            <QrCode className="w-4 h-4 text-emerald-700" />
            WhatsApp Session Link
          </h3>

          {data?.status === 'connected' ? (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
              <p className="text-sm font-bold text-emerald-950">WhatsApp Connected</p>
              {data.connectedPhone && (
                <p className="text-xs font-mono text-emerald-800">+{data.connectedPhone}</p>
              )}
              <p className="text-[11px] text-emerald-700/85">
                Session is saved in MongoDB and will auto-resume on server restart.
              </p>
              <button
                type="button"
                disabled={busyAction === 'logout'}
                onClick={() =>
                  runAction('logout', apiLogoutWhatsApp, 'WhatsApp session unlinked and cleared.')
                }
                className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-semibold disabled:opacity-50"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Disconnect &amp; Clear Session</span>
              </button>
            </div>
          ) : data?.qrDataUrl ? (
            <div className="text-center space-y-3">
              <div className="inline-block p-3 bg-white rounded-2xl border-2 border-emerald-200 shadow-md">
                <img
                  src={data.qrDataUrl}
                  alt="WhatsApp Link QR Code"
                  className="w-56 h-56 mx-auto block"
                />
              </div>
              <p className="text-xs text-gray-600">
                Open WhatsApp → <strong>Linked Devices</strong> → <strong>Link a Device</strong> and scan this QR code.
              </p>
              {data.qrGeneratedAt && (
                <p className="text-[10px] text-gray-400 font-mono">
                  QR #{data.qrAttempt || 1} generated at{' '}
                  {new Date(data.qrGeneratedAt).toLocaleTimeString()}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={isGeneratingQr}
                  onClick={() =>
                    runAction('connect', apiGenerateWhatsAppQr, 'Fresh QR code generated.')
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-[11px] font-semibold disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isGeneratingQr ? 'animate-spin' : ''}`} />
                  <span>Refresh QR</span>
                </button>
                <button
                  type="button"
                  disabled={busyAction === 'reset-session'}
                  onClick={() =>
                    runAction(
                      'reset-session',
                      apiResetWhatsAppSession,
                      'MongoDB session cleared.'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-[11px] font-semibold disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Session</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="p-6 rounded-2xl bg-gray-50 border border-dashed border-gray-300 text-center space-y-3">
              {isGeneratingQr ? (
                <Loader2 className="w-10 h-10 text-emerald-600 mx-auto animate-spin" />
              ) : (
                <QrCode className="w-10 h-10 text-gray-400 mx-auto" />
              )}
              <p className="text-xs text-gray-500">
                {isGeneratingQr
                  ? 'Clearing stale session and requesting a fresh QR code from WhatsApp...'
                  : 'Click below to generate a fresh QR code and link your WhatsApp account.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={isGeneratingQr}
                  onClick={() =>
                    runAction(
                      'connect',
                      apiGenerateWhatsAppQr,
                      (res) => {
                        if (res?.status === 'connected') return 'WhatsApp connected!';
                        if (res?.status === 'qr' && res?.qrDataUrl) return 'QR Ready! Scan with WhatsApp Linked Devices.';
                        if (res?.status === 'connecting') return 'Connecting to WhatsApp...';
                        if (res?.lastError) return res.lastError;
                        return 'Waiting for QR code...';
                      }
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold shadow-sm disabled:opacity-50"
                >
                  {isGeneratingQr ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <QrCode className="w-4 h-4" />
                  )}
                  <span>{isGeneratingQr ? 'Generating QR...' : 'Generate Link QR Code'}</span>
                </button>

                <button
                  type="button"
                  disabled={busyAction === 'reset-session' || isGeneratingQr}
                  onClick={() =>
                    runAction(
                      'reset-session',
                      apiResetWhatsAppSession,
                      'Saved WhatsApp session cleared from MongoDB.'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-white hover:bg-gray-100 text-gray-700 border border-gray-300 rounded-xl text-xs font-semibold disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset / Clear Session</span>
                </button>
              </div>
            </div>
          )}

          {/* Scheduler Window Info */}
          <div className="p-3 rounded-2xl bg-purple-50/70 border border-purple-200 text-xs space-y-1">
            <div className="flex items-center gap-1.5 font-bold text-purple-900">
              <Clock className="w-3.5 h-3.5" />
              <span>Cron Schedule: {data?.config?.cronSchedule || '*/20 * * * *'}</span>
            </div>
            <p className="text-[11px] text-purple-800">
              {data?.eventTarget?.timestamp
                ? `Next Event: ${new Date(data.eventTarget.timestamp).toLocaleString()} (${
                    data.eventTarget.hoursUntilEvent
                  }h remaining)`
                : 'Set Event Date & Time in Logo, Theme & Posters settings.'}
            </p>
            <p className="text-[10px] text-purple-700/80">
              Delay: {(data?.config?.minDelayMs || 3000) / 1000}–
              {(data?.config?.maxDelayMs || 8000) / 1000}s random • Batch limit:{' '}
              {data?.config?.batchLimit || 40}/run • Max retries: {data?.config?.maxRetries || 3}
            </p>
          </div>
        </div>

        {/* Right: Actions, Test Message & Anti-Ban Advice */}
        <div className="lg:col-span-7 space-y-5">
          {/* Manual Trigger & Reset */}
          <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-gray-900">Reminder Actions</h3>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busyAction === 'run' || data?.status !== 'connected'}
                onClick={() =>
                  runAction(
                    'run',
                    () => apiSendWhatsAppReminders(false),
                    (res) => {
                      if (res.result?.skipped) return `Skipped: ${res.result.reason}`;
                      const firstErr = res.result?.errors?.[0]?.error;
                      return `Sent ${res.result.sentCount}, Failed ${res.result.failedCount}.${
                        firstErr ? ` Last error: ${firstErr}` : ''
                      }`;
                    }
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold disabled:opacity-40"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Run 24h Check Now</span>
              </button>

              <button
                type="button"
                disabled={busyAction === 'force' || data?.status !== 'connected'}
                onClick={() =>
                  runAction(
                    'force',
                    () => apiSendWhatsAppReminders(true),
                    (res) => {
                      if (res.result?.skipped) return `Skipped: ${res.result.reason}`;
                      if (res.result?.aborted && res.result?.abortedReason) {
                        return `${res.result.abortedReason} (${res.result.sentCount} sent, ${res.result.failedCount} failed)`;
                      }
                      const firstErr = res.result?.errors?.[0]?.error;
                      return `Force send complete: ${res.result.sentCount} sent, ${res.result.failedCount} failed.${
                        firstErr ? ` Reason: ${firstErr}` : ''
                      }`;
                    }
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-violet-700 hover:bg-violet-800 text-white rounded-xl text-xs font-semibold disabled:opacity-40"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Force Send Batch</span>
              </button>

              <button
                type="button"
                disabled={busyAction === 'reset'}
                onClick={() =>
                  runAction(
                    'reset',
                    apiResetWhatsAppReminders,
                    (res) => res.message || 'Reminder flags reset.'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-xl text-xs font-semibold disabled:opacity-40"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Flags for New Event</span>
              </button>
            </div>

          </div>

          {/* Editable Message Template Builder */}
          <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Editable Message Template</h3>
                <p className="text-[11px] text-gray-500">
                  Customize the reminder caption &amp; attach each attendee&apos;s generated ticket.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetTemplate}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-[11px] font-semibold"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset to Default</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveTemplate}
                  disabled={busyAction === 'save-template'}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-[11px] font-bold shadow-sm disabled:opacity-50"
                >
                  {busyAction === 'save-template' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>{templateDirty ? 'Save Template *' : 'Save Template'}</span>
                </button>
              </div>
            </div>

            {/* Editable Textarea */}
            <textarea
              ref={textareaRef}
              rows={3}
              value={templateText}
              onChange={(e) => {
                setTemplateText(e.target.value);
                setTemplateDirty(true);
              }}
              placeholder="Write your personalized reminder message..."
              className="w-full p-3 text-xs bg-gray-50 border border-gray-300 rounded-2xl focus:bg-white focus:ring-2 focus:ring-emerald-200 focus:border-emerald-600 outline-none resize-y leading-relaxed"
            />

            {/* Clickable Variable Chips */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mr-1">
                Insert:
              </span>
              {TEMPLATE_VARIABLES.map((v) => (
                <button
                  key={v.key}
                  type="button"
                  onClick={() => insertVariable(v.token)}
                  className="px-2.5 py-1 rounded-full bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 text-[11px] font-semibold transition-colors"
                >
                  {v.label}
                </button>
              ))}
            </div>

            {/* Ticket ID & Attachment Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <label className="flex items-center justify-between p-3 rounded-xl bg-gray-50 border border-gray-200 cursor-pointer text-xs">
                <span className="font-semibold text-gray-800">
                  Include <code className="text-emerald-700">&#123;ticketId&#125;</code> in text
                </span>
                <input
                  type="checkbox"
                  checked={includeTicketId}
                  onChange={(e) => {
                    setIncludeTicketId(e.target.checked);
                    setTemplateDirty(true);
                  }}
                  className="accent-emerald-700 w-4 h-4 rounded"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 cursor-pointer text-xs">
                <span className="font-semibold text-emerald-950 inline-flex items-center gap-1.5">
                  <Paperclip className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Attach generated ticket with reminder</span>
                </span>
                <input
                  type="checkbox"
                  checked={attachTicket}
                  onChange={(e) => {
                    setAttachTicket(e.target.checked);
                    setTemplateDirty(true);
                  }}
                  className="accent-emerald-700 w-4 h-4 rounded"
                />
              </label>
            </div>

            {/* Live Preview */}
            <div className="p-3.5 rounded-2xl bg-[#efeae2] border border-[#d6cfc4] space-y-2">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-gray-600">
                <span className="inline-flex items-center gap-1">
                  <Eye className="w-3 h-3" />
                  Live WhatsApp Preview
                </span>
                {attachTicket && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-700 text-white">
                    <Paperclip className="w-2.5 h-2.5" />
                    Ticket QR PNG Attached
                  </span>
                )}
              </div>
              <div className="bg-white rounded-2xl rounded-tl-sm px-3.5 py-2.5 shadow-sm text-xs text-gray-900 whitespace-pre-wrap leading-relaxed">
                {renderPreview()}
              </div>
            </div>
          </div>

          {/* Send Test Message */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!testPhone.trim()) return;
              runAction(
                'test',
                () =>
                  apiSendWhatsAppTest(testPhone.trim(), testMessage.trim(), {
                    attachTicket: testAttachTicket,
                    includeTicketId,
                    template: templateText,
                  }),
                (res) => res.message || 'Test message sent!'
              );
            }}
            className="bg-white p-5 rounded-3xl border border-gray-200 shadow-sm space-y-3"
          >
            <h3 className="text-sm font-bold text-gray-900">Send Test Message</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="tel"
                value={testPhone}
                onChange={(e) => setTestPhone(e.target.value)}
                placeholder="10-digit mobile number"
                className="px-3 py-2 text-xs bg-gray-50 border border-gray-300 rounded-xl outline-none focus:border-emerald-600"
              />
              <input
                type="text"
                value={testMessage}
                onChange={(e) => setTestMessage(e.target.value)}
                placeholder="Leave blank to use template above..."
                className="px-3 py-2 text-xs bg-gray-50 border border-gray-300 rounded-xl outline-none focus:border-emerald-600"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={testAttachTicket}
                  onChange={(e) => setTestAttachTicket(e.target.checked)}
                  className="accent-emerald-700 rounded w-4 h-4"
                />
                <span>Attach sample ticket PNG</span>
              </label>

              <button
                type="submit"
                disabled={busyAction === 'test' || data?.status !== 'connected' || !testPhone.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-gray-900 hover:bg-black text-white rounded-xl text-xs font-semibold disabled:opacity-40"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send Test</span>
              </button>
            </div>
          </form>

          {/* Anti-Ban Safety Notes */}
          <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 text-[11px] text-amber-950 space-y-1">
            <p className="font-bold flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-amber-600" />
              Anti-Ban &amp; Account Safety Recommendations
            </p>
            <ul className="list-disc pl-5 space-y-0.5 text-amber-900/90">
              <li>Use a dedicated, warmed-up number rather than your primary personal WhatsApp.</li>
              <li>Keep random delays enabled (3–8s minimum) and cap batches at 30–50 messages per cron run.</li>
              <li>Only message delegates who explicitly registered and opted in for this event.</li>
              <li>Avoid sending identical bursts at midnight; keep Render awake with a light uptime ping if using the free tier.</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Recent Logs */}
      <div className="bg-white rounded-3xl border border-gray-200 overflow-hidden shadow-sm">
        <div className="px-4 py-3 bg-gray-50 border-b border-gray-200 text-xs font-bold uppercase tracking-wider text-gray-700">
          Recent Delivery Logs
        </div>
        {!data?.recentLogs || data.recentLogs.length === 0 ? (
          <div className="p-8 text-center text-xs text-gray-400">
            No WhatsApp reminders have been sent yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-gray-600">
              <thead className="bg-gray-50/50 text-[10px] uppercase font-bold text-gray-600 border-b border-gray-200">
                <tr>
                  <th className="py-2.5 px-4">Delegate</th>
                  <th className="py-2.5 px-4">Phone</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Time</th>
                  <th className="py-2.5 px-4">Error / Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {data.recentLogs.map((log) => (
                  <tr key={log._id}>
                    <td className="py-2.5 px-4 font-semibold text-gray-900">{log.name || '—'}</td>
                    <td className="py-2.5 px-4 font-mono">{log.phone}</td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          log.status === 'sent'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {log.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      {log.sentAt ? new Date(log.sentAt).toLocaleString() : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-red-600">{log.error || 'Delivered'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
