import React, { useState, useEffect } from 'react';
import {
  apiGetAllEvents,
  apiCreateEvent,
  apiUpdateEvent,
  apiDeleteEvent,
  apiGetAllForms,
} from '../utils/api';
import {
  CalendarPlus,
  Copy,
  Check,
  ExternalLink,
  Pencil,
  Trash2,
  Loader2,
  AlertCircle,
  Calendar,
  Clock,
  MapPin,
  Users,
  X,
} from 'lucide-react';

export default function EventsTab() {
  const [events, setEvents] = useState([]);
  const [forms, setForms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState({ type: '', text: '' });
  const [copiedId, setCopiedId] = useState(null);

  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    eventDate: '',
    eventTime: '',
    venue: '',
    active: true,
    formId: '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [evRes, frmRes] = await Promise.all([apiGetAllEvents(), apiGetAllForms()]);
      if (evRes.success) setEvents(evRes.events || []);
      if (frmRes.success) setForms(frmRes.forms || []);
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Failed to load events' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setFormData({
      title: '',
      description: '',
      eventDate: '',
      eventTime: '',
      venue: '',
      active: true,
      formId: '',
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) return;

    setSaving(true);
    setNotice({ type: '', text: '' });

    try {
      const payload = {
        ...formData,
        formId: formData.formId || null,
      };
      const res = editingId
        ? await apiUpdateEvent(editingId, payload)
        : await apiCreateEvent(payload);

      if (res.success) {
        setNotice({
          type: 'success',
          text: editingId ? 'Event updated successfully!' : 'Event created with shareable link!',
        });
        resetForm();
        await loadData();
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Failed to save event' });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (ev) => {
    setEditingId(ev._id);
    setFormData({
      title: ev.title || '',
      description: ev.description || '',
      eventDate: ev.eventDate || '',
      eventTime: ev.eventTime || '',
      venue: ev.venue || '',
      active: ev.active !== false,
      formId: ev.formId || '',
    });
    setNotice({ type: '', text: '' });
  };

  const handleToggleActive = async (ev) => {
    try {
      const res = await apiUpdateEvent(ev._id, { active: !ev.active });
      if (res.success) {
        setEvents((prev) => prev.map((item) => (item._id === ev._id ? { ...item, active: !ev.active } : item)));
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Failed to toggle event status' });
    }
  };

  const handleDelete = async (ev) => {
    if (!window.confirm(`Delete event "${ev.title}"? Existing registrations will remain in the database.`)) {
      return;
    }
    try {
      const res = await apiDeleteEvent(ev._id);
      if (res.success) {
        setNotice({ type: 'success', text: `Event "${ev.title}" deleted.` });
        setEvents((prev) => prev.filter((item) => item._id !== ev._id));
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Failed to delete event' });
    }
  };

  const getShareUrl = (slug) => `${window.location.origin}/register?event=${encodeURIComponent(slug)}`;

  const handleCopyLink = (ev) => {
    navigator.clipboard.writeText(getShareUrl(ev.slug));
    setCopiedId(ev._id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="pb-4 border-b border-gray-100">
        <h2 className="text-xl font-bold text-gray-900 flex items-center">
          <CalendarPlus className="w-5 h-5 mr-2 text-emerald-700" />
          Events &amp; Shareable Registration Links
        </h2>
        <p className="text-xs text-gray-500 mt-0.5">
          Create events, assign custom registration forms, and copy unique shareable links for attendees.
        </p>
      </div>

      {notice.text && (
        <div
          className={`p-3.5 rounded-2xl text-xs flex items-center ${
            notice.type === 'success'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
              : 'bg-red-50 border border-red-200 text-red-800'
          }`}
        >
          {notice.type === 'success' ? (
            <Check className="w-4 h-4 mr-2 text-emerald-600 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 mr-2 text-red-600 flex-shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Create / Edit Event Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-emerald-50/40 p-5 rounded-3xl border border-emerald-100 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-950">
            {editingId ? 'Edit Event' : 'Create New Event'}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center space-x-1 text-xs font-semibold text-gray-500 hover:text-gray-800"
            >
              <X className="w-3.5 h-3.5" />
              <span>Cancel Edit</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="sm:col-span-2">
            <label className="block font-semibold text-gray-700 mb-1">
              Event Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={formData.title}
              onChange={(e) => setFormData((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g. Omessery Division Sahityotsav 2026"
              className="w-full px-3 py-2.5 bg-white border border-gray-300 rounded-xl outline-none focus:border-emerald-600"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block font-semibold text-gray-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={formData.description}
              onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))}
              placeholder="Short description shown on the event registration page"
              className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block font-semibold text-gray-700 mb-1">Date</label>
            <input
              type="text"
              value={formData.eventDate}
              onChange={(e) => setFormData((p) => ({ ...p, eventDate: e.target.value }))}
              placeholder="e.g. 20 December 2026"
              className="w-full px-3 py-2.5 bg-white border border-gray-300 rounded-xl outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block font-semibold text-gray-700 mb-1">Time</label>
            <input
              type="text"
              value={formData.eventTime}
              onChange={(e) => setFormData((p) => ({ ...p, eventTime: e.target.value }))}
              placeholder="e.g. 09:00 AM - 05:00 PM"
              className="w-full px-3 py-2.5 bg-white border border-gray-300 rounded-xl outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block font-semibold text-gray-700 mb-1">Venue</label>
            <input
              type="text"
              value={formData.venue}
              onChange={(e) => setFormData((p) => ({ ...p, venue: e.target.value }))}
              placeholder="e.g. Omessery Town Hall"
              className="w-full px-3 py-2.5 bg-white border border-gray-300 rounded-xl outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block font-semibold text-gray-700 mb-1">Registration Form Template</label>
            <select
              value={formData.formId}
              onChange={(e) => setFormData((p) => ({ ...p, formId: e.target.value }))}
              className="w-full px-3 py-2.5 bg-white border border-gray-300 rounded-xl outline-none focus:border-emerald-600"
            >
              <option value="">Use Default Registration Form</option>
              {forms.map((f) => (
                <option key={f._id} value={f._id}>
                  {f.name} {f.isDefault ? '(Default)' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center space-x-2 text-xs font-semibold text-gray-700 cursor-pointer">
            <input
              type="checkbox"
              checked={formData.active}
              onChange={(e) => setFormData((p) => ({ ...p, active: e.target.checked }))}
              className="accent-emerald-700 rounded"
            />
            <span>Registration Active (Open for public submissions)</span>
          </label>

          <button
            type="submit"
            disabled={saving || !formData.title.trim()}
            className="inline-flex items-center space-x-1.5 px-5 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold shadow-sm transition-all disabled:opacity-50"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{editingId ? 'Save Event Changes' : 'Create Event & Generate Link'}</span>
          </button>
        </div>
      </form>

      {/* Events List */}
      {loading ? (
        <div className="p-8 text-center text-xs text-gray-400 flex items-center justify-center space-x-2">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
          <span>Loading events...</span>
        </div>
      ) : events.length === 0 ? (
        <div className="p-10 bg-gray-50 rounded-3xl border border-dashed border-gray-300 text-center text-xs text-gray-500">
          No events created yet. Create your first event above to generate a shareable registration link.
        </div>
      ) : (
        <div className="space-y-3">
          {events.map((ev) => {
            const shareUrl = getShareUrl(ev.slug);
            const isCopied = copiedId === ev._id;
            return (
              <div
                key={ev._id}
                className="bg-white p-4 sm:p-5 rounded-3xl border border-gray-200 shadow-sm space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-base font-bold text-gray-900">{ev.title}</h4>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(ev)}
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          ev.active
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {ev.active ? 'Active' : 'Closed'}
                      </button>
                      <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-800 text-[10px] font-bold">
                        <Users className="w-3 h-3" />
                        <span>{ev.registrationsCount || 0} Registered</span>
                      </span>
                    </div>
                    {ev.description && (
                      <p className="text-xs text-gray-500">{ev.description}</p>
                    )}
                    <div className="flex flex-wrap gap-3 text-[11px] text-gray-500 pt-1">
                      {ev.eventDate && (
                        <span className="inline-flex items-center">
                          <Calendar className="w-3 h-3 mr-1 text-emerald-700" />
                          {ev.eventDate}
                        </span>
                      )}
                      {ev.eventTime && (
                        <span className="inline-flex items-center">
                          <Clock className="w-3 h-3 mr-1 text-emerald-700" />
                          {ev.eventTime}
                        </span>
                      )}
                      {ev.venue && (
                        <span className="inline-flex items-center">
                          <MapPin className="w-3 h-3 mr-1 text-emerald-700" />
                          {ev.venue}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center space-x-1.5 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEdit(ev)}
                      className="p-2 text-gray-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-xl"
                      title="Edit Event"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(ev)}
                      className="p-2 text-gray-400 hover:text-red-700 hover:bg-red-50 rounded-xl"
                      title="Delete Event"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Shareable Registration Link Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 p-2.5 bg-gray-50 rounded-2xl border border-gray-200">
                  <input
                    type="text"
                    readOnly
                    value={shareUrl}
                    className="flex-1 bg-transparent text-[11px] font-mono text-gray-700 outline-none px-1 truncate"
                  />
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopyLink(ev)}
                      className="inline-flex items-center space-x-1 px-3 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-[11px] font-semibold transition-all"
                    >
                      {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{isCopied ? 'Copied!' : 'Copy Link'}</span>
                    </button>
                    <a
                      href={shareUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center space-x-1 px-3 py-1.5 bg-white hover:bg-gray-100 text-gray-700 border border-gray-300 rounded-xl text-[11px] font-semibold transition-all"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open</span>
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
