const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

// Helper to get token
export const getAdminToken = () => localStorage.getItem('ssf_admin_token');
export const setAdminToken = (token) => localStorage.setItem('ssf_admin_token', token);
export const clearAdminToken = () => localStorage.removeItem('ssf_admin_token');

// Resolve static upload URLs
export const resolveImageUrl = (path) => {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return path;
  }
  const base = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/api$/, '');
  return `${base}${path.startsWith('/') ? path : '/' + path}`;
};

// Lightweight GET response cache + in-flight deduplication
const getCache = new Map();
const inFlightRequests = new Map();
const CACHE_TTL_MS = 15000;
const CACHEABLE_PATHS = new Set(['/settings', '/units', '/forms/active', '/candidates/roles']);

export const invalidateApiCache = (prefix) => {
  if (!prefix) {
    getCache.clear();
    return;
  }
  for (const key of getCache.keys()) {
    if (key.startsWith(prefix)) getCache.delete(key);
  }
};

// Generic Fetch wrapper with JSON parsing, auth headers, GET dedupe & short-lived cache
async function request(endpoint, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const isCacheableGet = method === 'GET' && CACHEABLE_PATHS.has(endpoint);

  if (isCacheableGet) {
    const cached = getCache.get(endpoint);
    if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
      return cached.data;
    }
    if (inFlightRequests.has(endpoint)) {
      return inFlightRequests.get(endpoint);
    }
  } else if (method !== 'GET') {
    // Invalidate cached GET entries on any mutation so UI stays fresh
    getCache.clear();
  }

  const exec = (async () => {
    const url = `${API_BASE}${endpoint}`;
    const headers = { ...options.headers };

    const token = getAdminToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    if (!(options.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
    }

    const response = await fetch(url, {
      ...options,
      headers,
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const errorMsg = data.message || `Request failed with status ${response.status}`;
      const err = new Error(errorMsg);
      err.status = response.status;
      err.data = data;
      throw err;
    }

    if (isCacheableGet) {
      getCache.set(endpoint, { data, ts: Date.now() });
    }

    return data;
  })();

  if (isCacheableGet) {
    inFlightRequests.set(endpoint, exec);
    try {
      return await exec;
    } finally {
      inFlightRequests.delete(endpoint);
    }
  }

  return exec;
}

// ================= API ENDPOINTS =================

// Settings
export const apiGetSettings = () => request('/settings');
export const apiUpdateSettings = (body) =>
  request('/settings', { method: 'PUT', body: JSON.stringify(body) });
export const apiUploadLogo = (file) => {
  const formData = new FormData();
  formData.append('logo', file);
  return request('/settings/upload-logo', { method: 'POST', body: formData });
};
export const apiUploadPoster = (file) => {
  const formData = new FormData();
  formData.append('poster', file);
  return request('/settings/upload-poster', { method: 'POST', body: formData });
};
export const apiUploadPosters = (files) => {
  const formData = new FormData();
  Array.from(files).forEach((file) => formData.append('posters', file));
  return request('/settings/upload-posters', { method: 'POST', body: formData });
};
export const apiUploadTicketTemplate = (file) => {
  const formData = new FormData();
  formData.append('template', file);
  return request('/settings/upload-ticket-template', { method: 'POST', body: formData });
};
export const apiUploadBadgeTemplate = (file, meta = {}) => {
  const formData = new FormData();
  formData.append('template', file);
  if (meta.templateType) formData.append('templateType', meta.templateType);
  if (meta.pdfPage) formData.append('pdfPage', String(meta.pdfPage));
  if (meta.pdfPageCount) formData.append('pdfPageCount', String(meta.pdfPageCount));
  return request('/settings/upload-badge-template', { method: 'POST', body: formData });
};
export const apiUploadBadgeTemplatePdf = (file, meta = {}) => {
  const formData = new FormData();
  formData.append('pdf', file);
  if (meta.pdfPage) formData.append('pdfPage', String(meta.pdfPage));
  if (meta.pdfPageCount) formData.append('pdfPageCount', String(meta.pdfPageCount));
  return request('/settings/upload-badge-template-pdf', { method: 'POST', body: formData });
};
export const apiUploadHeroHeading = (file) => {
  const formData = new FormData();
  formData.append('heroHeading', file);
  return request('/settings/upload-hero-heading', { method: 'POST', body: formData });
};
export const apiUploadDivisionTitle = (file) => {
  const formData = new FormData();
  formData.append('divisionTitle', file);
  return request('/settings/upload-division-title', { method: 'POST', body: formData });
};

// Units
export const apiGetUnits = () => request('/units');
export const apiAddUnit = (body) =>
  request('/units', { method: 'POST', body: JSON.stringify(body) });
export const apiUpdateUnit = (id, body) =>
  request(`/units/${id}`, { method: 'PUT', body: JSON.stringify(body) });
export const apiDeleteUnit = (id) => request(`/units/${id}`, { method: 'DELETE' });

// Candidates & Check-In
export const apiGetRoles = () => request('/candidates/roles');
export const apiRegisterCandidate = (body) =>
  request('/candidates/register', { method: 'POST', body: JSON.stringify(body) });
export const apiGetCandidateByTicket = (ticketId) =>
  request(`/candidates/ticket/${encodeURIComponent(ticketId)}`);
export const apiGetAllCandidates = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return request(`/candidates${query ? `?${query}` : ''}`);
};
export const apiCheckInCandidate = (ticketId) =>
  request('/candidates/check-in', {
    method: 'POST',
    body: JSON.stringify({ ticketId }),
  });
export const apiUpdateCandidate = (id, body) =>
  request(`/candidates/${id}`, { method: 'PUT', body: JSON.stringify(body) });
export const apiToggleCandidateAttendance = (id) =>
  request(`/candidates/${id}/toggle-attendance`, { method: 'PATCH' });
export const apiDeleteCandidate = (id) =>
  request(`/candidates/${id}`, { method: 'DELETE' });
export const apiGetAttendanceStats = () => request('/candidates/attendance-stats');

// Admin Auth
export const apiVerifyPin = (pin) =>
  request('/auth/verify-pin', { method: 'POST', body: JSON.stringify({ pin }) });
export const apiVerifySession = () => request('/auth/verify-session');
export const apiChangePin = (currentPin, newPin) =>
  request('/auth/change-pin', {
    method: 'POST',
    body: JSON.stringify({ currentPin, newPin }),
  });

// Dynamic Form Builder
export const apiGetActiveForm = () => request('/forms/active');
export const apiGetAllForms = () => request('/forms');
export const apiCreateForm = (body) =>
  request('/forms', { method: 'POST', body: JSON.stringify(body) });
export const apiUpdateForm = (id, body) =>
  request(`/forms/${id}`, { method: 'PUT', body: JSON.stringify(body) });
export const apiDeleteForm = (id) => request(`/forms/${id}`, { method: 'DELETE' });
export const apiUploadFormAsset = (file) => {
  const formData = new FormData();
  formData.append('asset', file);
  return request('/forms/upload-asset', { method: 'POST', body: formData });
};

// Events & Shareable Registration Links
export const apiGetPublicEvent = (slugOrId) =>
  request(`/events/public/${encodeURIComponent(slugOrId)}`);
export const apiGetAllEvents = () => request('/events');
export const apiCreateEvent = (body) =>
  request('/events', { method: 'POST', body: JSON.stringify(body) });
export const apiUpdateEvent = (id, body) =>
  request(`/events/${id}`, { method: 'PUT', body: JSON.stringify(body) });
export const apiDeleteEvent = (id) => request(`/events/${id}`, { method: 'DELETE' });

// Automated 24-Hour WhatsApp Reminders (Baileys QR Session)
export const apiGetWhatsAppStatus = () => request('/whatsapp/status');
export const apiConnectWhatsApp = () =>
  request('/whatsapp/connect', { method: 'POST' });
export const apiGenerateWhatsAppQr = () =>
  request('/whatsapp/qr/generate', { method: 'POST' });
export const apiResetWhatsAppSession = () =>
  request('/whatsapp/reset-session', { method: 'POST' });
export const apiLogoutWhatsApp = () =>
  request('/whatsapp/logout', { method: 'POST' });
export const apiSendWhatsAppReminders = (force = false) =>
  request('/whatsapp/send-reminders', {
    method: 'POST',
    body: JSON.stringify({ force }),
  });
export const apiSendWhatsAppTest = (phone, message, options = {}) =>
  request('/whatsapp/test', {
    method: 'POST',
    body: JSON.stringify({ phone, message, ...options }),
  });
export const apiGetWhatsAppTemplate = () => request('/whatsapp/template');
export const apiSaveWhatsAppTemplate = (body) =>
  request('/whatsapp/template', {
    method: 'PUT',
    body: JSON.stringify(body),
  });
export const apiResetWhatsAppReminders = () =>
  request('/whatsapp/reset-reminders', { method: 'POST' });
