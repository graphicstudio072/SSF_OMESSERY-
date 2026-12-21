import React, { useState, useEffect } from 'react';
import {
  apiGetAllCandidates,
  apiToggleCandidateAttendance,
  apiDeleteCandidate,
  apiGetAllEvents,
} from '../utils/api';
import { useSettings } from '../context/SettingsContext';
import TicketModal from '../components/TicketModal';
import BadgeCard from '../components/BadgeCard';
import EditCandidateModal from '../components/EditCandidateModal';
import {
  exportSingleBadgePng,
  exportSingleBadgePdf,
  exportBulkBadgesZip,
  exportBulkBadgesPdf,
  exportA3PrintSheetPdf,
} from '../utils/badgeExport';
import {
  Users,
  Search,
  CheckCircle2,
  XCircle,
  Eye,
  Download,
  Loader2,
  Trash2,
  X,
  AlertTriangle,
  Briefcase,
  BadgeCheck,
  FileArchive,
  Printer,
  FileText,
  Pencil,
} from 'lucide-react';

// --- Toast Notification Component ---
function Toast({ message, type, onClose }) {
  useEffect(() => {
    const t = setTimeout(onClose, 3500);
    return () => clearTimeout(t);
  }, [onClose]);

  return (
    <div
      className={`fixed bottom-5 right-4 left-4 sm:left-auto sm:right-5 sm:w-80 z-[60] flex items-center space-x-3 px-4 py-3 rounded-2xl shadow-xl border text-sm font-medium animate-in slide-in-from-bottom-3 duration-300 ${
        type === 'success'
          ? 'bg-emerald-800 text-white border-emerald-700'
          : 'bg-red-700 text-white border-red-600'
      }`}
    >
      {type === 'success' ? (
        <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
      ) : (
        <AlertTriangle className="w-5 h-5 flex-shrink-0" />
      )}
      <span className="flex-1 text-xs sm:text-sm">{message}</span>
      <button onClick={onClose} className="ml-auto opacity-70 hover:opacity-100">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

// --- Delete Confirmation Modal ---
function DeleteConfirmModal({ candidate, onConfirm, onCancel, loading }) {
  if (!candidate) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-red-100 text-center">
        <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center">
          <Trash2 className="w-7 h-7" />
        </div>
        <h3 className="text-lg font-bold text-gray-900 mb-1">Delete Candidate?</h3>
        <p className="text-xs text-gray-500 mb-1">
          Are you sure you want to permanently delete:
        </p>
        <p className="text-sm font-bold text-gray-900 mb-1">{candidate.name}</p>
        <p className="text-xs text-gray-500 font-mono mb-4">{candidate.ticketId}</p>
        <p className="text-xs text-red-600 font-semibold mb-5 p-2.5 bg-red-50 rounded-xl border border-red-200">
          ⚠️ This action cannot be undone. The candidate record will be permanently removed from the database.
        </p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="flex-1 py-2.5 px-4 rounded-xl text-sm font-semibold bg-gray-100 hover:bg-gray-200 text-gray-700 transition-all"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="flex-1 py-2.5 px-4 rounded-xl text-sm font-semibold bg-red-600 hover:bg-red-700 text-white transition-all flex items-center justify-center space-x-1.5 disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Trash2 className="w-4 h-4" />
            )}
            <span>{loading ? 'Deleting...' : 'Yes, Delete'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default function CandidatesListTab() {
  const { settings, resolveImageUrl } = useSettings();
  const [candidates, setCandidates] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [eventFilter, setEventFilter] = useState('all');
  const [activeTicket, setActiveTicket] = useState(null);
  const [activeBadgeCandidate, setActiveBadgeCandidate] = useState(null);
  const [editCandidate, setEditCandidate] = useState(null);

  // Multi-select & bulk badge export state
  const [selectedIds, setSelectedIds] = useState([]);
  const [exportProgress, setExportProgress] = useState(null);
  const [a3Orientation, setA3Orientation] = useState('portrait'); // 'portrait' | 'landscape'

  // Delete state
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Toast state
  const [toast, setToast] = useState(null);
  const showToast = (message, type = 'success') => setToast({ message, type });

  const fetchCandidates = async () => {
    setLoading(true);
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (statusFilter !== 'all') params.attended = statusFilter === 'attended';
      if (eventFilter !== 'all') params.eventId = eventFilter;

      const res = await apiGetAllCandidates(params);
      if (res.success && res.candidates) {
        setCandidates(res.candidates);
      }
    } catch (err) {
      console.warn('Failed to load candidates:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    apiGetAllEvents()
      .then((res) => {
        if (res.success && res.events) setEvents(res.events);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchCandidates();
  }, [statusFilter, eventFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchCandidates();
  };

  const handleToggleAttendance = async (id) => {
    try {
      const res = await apiToggleCandidateAttendance(id);
      if (res.success && res.candidate) {
        setCandidates((prev) => prev.map((c) => (c._id === id ? res.candidate : c)));
      }
    } catch (err) {
      showToast('Failed to update attendance: ' + err.message, 'error');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await apiDeleteCandidate(deleteTarget._id);
      if (res.success) {
        setCandidates((prev) => prev.filter((c) => c._id !== deleteTarget._id));
        showToast(`"${deleteTarget.name}" deleted successfully.`, 'success');
        setDeleteTarget(null);
      } else {
        showToast(res.message || 'Deletion failed.', 'error');
      }
    } catch (err) {
      showToast(err.message || 'Server error during deletion.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === candidates.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(candidates.map((c) => c._id));
    }
  };

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const getTargetCandidates = (useSelectedOnly) => {
    if (useSelectedOnly) {
      return candidates.filter((c) => selectedIds.includes(c._id));
    }
    return candidates;
  };

  const runExport = async (label, fn) => {
    try {
      setExportProgress({ current: 0, total: 1, label: `Starting ${label}...` });
      await fn();
      showToast(`${label} downloaded successfully!`, 'success');
    } catch (err) {
      showToast(`Export failed: ${err.message}`, 'error');
    } finally {
      setExportProgress(null);
    }
  };

  const handleExportCSV = () => {
    if (candidates.length === 0) return;

    // Collect any dynamic custom field keys across exported candidates
    const customKeys = [];
    candidates.forEach((c) => {
      if (c.customFields && typeof c.customFields === 'object') {
        Object.keys(c.customFields).forEach((k) => {
          if (!customKeys.includes(k)) customKeys.push(k);
        });
      }
    });

    const headers = [
      'Name',
      'Mobile',
      'SECTOR',
      'Role',
      'Event',
      'Ticket ID',
      'Attended',
      'Check-In Time',
      'Registered At',
      ...customKeys,
    ];
    const rows = candidates.map((c) => [
      `"${c.name}"`,
      `"${c.phone}"`,
      `"${c.unit}"`,
      `"${c.role || ''}"`,
      `"${c.eventTitle || 'Main Portal'}"`,
      `"${c.ticketId}"`,
      c.attended ? 'Yes' : 'No',
      c.checkInTime ? `"${new Date(c.checkInTime).toLocaleString()}"` : '—',
      `"${new Date(c.createdAt).toLocaleString()}"`,
      ...customKeys.map((k) => {
        const v = c.customFields?.[k];
        const formatted = Array.isArray(v) ? v.join('; ') : v ?? '';
        return `"${String(formatted).replace(/"/g, '""')}"`;
      }),
    ]);
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `SSF-OMESSERY-CANDIDATES-${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-5">
      {/* Toast */}
      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
      )}

      {/* Delete Confirm Modal */}
      <DeleteConfirmModal
        candidate={deleteTarget}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
        loading={deleting}
      />

      {/* Header */}
      <div className="pb-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900 flex items-center">
            <Users className="w-5 h-5 mr-2 text-emerald-700" />
            Candidate Roster & Registrations
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            View, search, filter, manage attendance, and delete registrations.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCSV}
          disabled={candidates.length === 0}
          className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-semibold shadow-sm transition-all disabled:opacity-50 touch-manipulation"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white p-3.5 rounded-2xl border border-gray-200 shadow-sm flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
        <form onSubmit={handleSearchSubmit} className="relative flex-1">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, phone, role or ticket ID..."
            className="w-full pl-9 pr-16 py-2.5 text-xs bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-emerald-200 focus:border-emerald-600 outline-none"
          />
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <button
            type="submit"
            className="absolute right-1 top-1 bottom-1 px-3 bg-emerald-800 text-white rounded-lg text-xs font-semibold hover:bg-emerald-900 touch-manipulation"
          >
            Go
          </button>
        </form>

        <select
          value={eventFilter}
          onChange={(e) => setEventFilter(e.target.value)}
          className="px-3 py-2.5 text-xs bg-gray-50 border border-gray-300 rounded-xl text-gray-700 font-medium focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none sm:w-48"
        >
          <option value="all">All Events</option>
          <option value="default">Main Portal (General)</option>
          {events.map((ev) => (
            <option key={ev._id} value={ev._id}>
              {ev.title}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2.5 text-xs bg-gray-50 border border-gray-300 rounded-xl text-gray-700 font-medium focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none sm:w-40"
        >
          <option value="all">All Statuses</option>
          <option value="attended">Attended Only</option>
          <option value="pending">Pending Only</option>
        </select>

        <span className="inline-flex items-center justify-center px-3 py-2 bg-emerald-50 text-emerald-800 rounded-xl text-xs font-semibold border border-emerald-200 whitespace-nowrap">
          {candidates.length} Delegates
        </span>
      </div>

      {/* Bulk Badge & A3 Print Sheet Toolbar */}
      {candidates.length > 0 && (
        <div className="bg-emerald-50/50 p-3.5 rounded-2xl border border-emerald-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-bold text-emerald-950">
              {selectedIds.length > 0
                ? `${selectedIds.length} Selected`
                : `Bulk Badges (${candidates.length} Total)`}
            </span>

            {selectedIds.length > 0 && (
              <>
                <button
                  type="button"
                  disabled={!!exportProgress}
                  onClick={() =>
                    runExport('Selected Badges ZIP', () =>
                      exportBulkBadgesZip(
                        getTargetCandidates(true),
                        settings,
                        resolveImageUrl,
                        setExportProgress
                      )
                    )
                  }
                  className="inline-flex items-center space-x-1 px-3 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl font-semibold disabled:opacity-50"
                >
                  <FileArchive className="w-3.5 h-3.5" />
                  <span>Download Selected (ZIP)</span>
                </button>
                <button
                  type="button"
                  disabled={!!exportProgress}
                  onClick={() =>
                    runExport('Selected Badges PDF', () =>
                      exportBulkBadgesPdf(
                        getTargetCandidates(true),
                        settings,
                        resolveImageUrl,
                        setExportProgress
                      )
                    )
                  }
                  className="inline-flex items-center space-x-1 px-3 py-1.5 bg-white hover:bg-gray-100 text-emerald-900 border border-emerald-300 rounded-xl font-semibold disabled:opacity-50"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Selected PDF</span>
                </button>
              </>
            )}

            <button
              type="button"
              disabled={!!exportProgress}
              onClick={() =>
                runExport('All Badges ZIP', () =>
                  exportBulkBadgesZip(
                    candidates,
                    settings,
                    resolveImageUrl,
                    setExportProgress
                  )
                )
              }
              className="inline-flex items-center space-x-1 px-3 py-1.5 bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-200 rounded-xl font-semibold disabled:opacity-50"
            >
              <FileArchive className="w-3.5 h-3.5" />
              <span>Download All Badges (ZIP)</span>
            </button>
          </div>

          {/* A3 9-up Print Sheet Controls */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={a3Orientation}
              onChange={(e) => setA3Orientation(e.target.value)}
              className="px-2.5 py-1.5 bg-white border border-emerald-200 rounded-xl text-[11px] font-semibold text-gray-700 outline-none"
              title="A3 Sheet Orientation"
            >
              <option value="portrait">A3 Portrait (297×420mm)</option>
              <option value="landscape">A3 Landscape (420×297mm)</option>
            </select>

            <button
              type="button"
              disabled={!!exportProgress}
              onClick={() => {
                const list = selectedIds.length > 0 ? getTargetCandidates(true) : candidates;
                runExport('A3 Print Sheet (9-up)', () =>
                  exportA3PrintSheetPdf(
                    list,
                    settings,
                    resolveImageUrl,
                    { orientation: a3Orientation, marginMm: 10, gapMm: 6, showCropMarks: true },
                    setExportProgress
                  )
                );
              }}
              className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 bg-gradient-to-r from-emerald-800 to-teal-700 hover:from-emerald-900 hover:to-teal-800 text-white rounded-xl font-bold shadow-sm disabled:opacity-50"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>
                Export A3 Print Sheet (9-up)
                {selectedIds.length > 0 ? ` · ${selectedIds.length}` : ''}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Progress Banner */}
      {exportProgress && (
        <div className="p-3 bg-emerald-900 text-white rounded-2xl text-xs flex items-center justify-between shadow-md">
          <div className="flex items-center space-x-2.5">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-300" />
            <span className="font-semibold">{exportProgress.label}</span>
          </div>
          <span className="font-mono text-emerald-200">
            {exportProgress.current} / {exportProgress.total}
          </span>
        </div>
      )}

      {/* Candidate List */}
      <div className="bg-white rounded-3xl border border-gray-200 overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-12 text-center text-xs text-gray-400 flex items-center justify-center space-x-2">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
            <span>Loading candidates...</span>
          </div>
        ) : candidates.length === 0 ? (
          <div className="p-12 text-center text-xs text-gray-400">
            No candidates found matching the filters.
          </div>
        ) : (
          <>
            {/* Desktop Table — hidden on small screens */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-600">
                <thead className="bg-gray-50 text-gray-700 uppercase font-bold text-[10px] tracking-wider border-b border-gray-200">
                  <tr>
                    <th className="py-3 px-3 w-8">
                      <input
                        type="checkbox"
                        checked={candidates.length > 0 && selectedIds.length === candidates.length}
                        onChange={toggleSelectAll}
                        className="accent-emerald-700 rounded cursor-pointer"
                        title="Select All"
                      />
                    </th>
                    <th className="py-3 px-4">Delegate Name</th>
                    <th className="py-3 px-4">Mobile</th>
                    <th className="py-3 px-4">SECTOR</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Ticket ID</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Check-In</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {candidates.map((c) => (
                    <tr key={c._id} className="hover:bg-gray-50/70 transition-colors">
                      <td className="py-3 px-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(c._id)}
                          onChange={() => toggleSelectOne(c._id)}
                          className="accent-emerald-700 rounded cursor-pointer"
                        />
                      </td>
                      <td className="py-3 px-4 font-bold text-gray-900 whitespace-nowrap">
                        <div>{c.name}</div>
                        {c.eventTitle && (
                          <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-purple-50 text-purple-800 border border-purple-200 text-[10px] font-semibold">
                            {c.eventTitle}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono whitespace-nowrap">{c.phone}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-semibold text-[11px] border border-emerald-200">
                          {c.unit}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 font-semibold text-[11px] border border-blue-200">
                          {c.role || '—'}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-gray-800 whitespace-nowrap">{c.ticketId}</td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => handleToggleAttendance(c._id)}
                          className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider transition-colors touch-manipulation ${
                            c.attended
                              ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                          }`}
                        >
                          {c.attended ? (
                            <><CheckCircle2 className="w-3 h-3 text-emerald-600" /><span>Attended</span></>
                          ) : (
                            <><XCircle className="w-3 h-3 text-gray-400" /><span>Pending</span></>
                          )}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-gray-500 whitespace-nowrap">
                        {c.checkInTime
                          ? new Date(c.checkInTime).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })
                          : '—'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end space-x-1.5">
                          <button
                            type="button"
                            onClick={() => setEditCandidate(c)}
                            className="inline-flex items-center space-x-1 px-2.5 py-1 text-xs font-semibold text-violet-800 bg-violet-50 hover:bg-violet-100 border border-violet-200 rounded-lg transition-colors touch-manipulation"
                            title="Edit candidate"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveTicket(c)}
                            className="inline-flex items-center space-x-1 px-2.5 py-1 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors touch-manipulation"
                            title="View Pass"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Pass</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveBadgeCandidate(c)}
                            className="inline-flex items-center space-x-1 px-2.5 py-1 text-xs font-semibold text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-colors touch-manipulation"
                            title="Download Badge"
                          >
                            <BadgeCheck className="w-3.5 h-3.5" />
                            <span>Badge</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(c)}
                            className="inline-flex items-center space-x-1 px-2.5 py-1 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors touch-manipulation"
                            title="Delete candidate"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List — shown only on small screens */}
            <div className="sm:hidden divide-y divide-gray-100">
              {candidates.map((c) => (
                <div key={c._id} className="p-4 space-y-3">
                  {/* Top Row: Select + Name + Actions */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start space-x-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(c._id)}
                        onChange={() => toggleSelectOne(c._id)}
                        className="mt-1 accent-emerald-700 rounded cursor-pointer"
                      />
                      <div className="min-w-0">
                        <p className="font-bold text-gray-900 text-sm leading-tight">{c.name}</p>
                        <p className="font-mono text-xs text-gray-500 mt-0.5">{c.phone}</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-1.5 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditCandidate(c)}
                        className="p-2 text-violet-800 bg-violet-50 hover:bg-violet-100 border border-violet-200 rounded-xl touch-manipulation"
                        title="Edit candidate"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveBadgeCandidate(c)}
                        className="p-2 text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-xl touch-manipulation"
                        title="Download Badge"
                      >
                        <BadgeCheck className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTicket(c)}
                        className="p-2 text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl touch-manipulation"
                        title="View pass"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(c)}
                        className="p-2 text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-xl touch-manipulation"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Tags Row */}
                  <div className="flex flex-wrap gap-1.5">
                    {c.eventTitle && (
                      <span className="px-2 py-0.5 rounded bg-purple-50 text-purple-800 font-semibold text-[11px] border border-purple-200">
                        {c.eventTitle}
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-semibold text-[11px] border border-emerald-200">
                      {c.unit}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 font-semibold text-[11px] border border-blue-200 flex items-center space-x-1">
                      <Briefcase className="w-2.5 h-2.5" />
                      <span>{c.role || '—'}</span>
                    </span>
                    <span className="font-mono text-[11px] text-gray-600 bg-gray-100 px-2 py-0.5 rounded border border-gray-200">
                      {c.ticketId}
                    </span>
                  </div>

                  {/* Status + Check-in Row */}
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => handleToggleAttendance(c._id)}
                      className={`inline-flex items-center space-x-1 px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider transition-colors touch-manipulation ${
                        c.attended
                          ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      {c.attended ? (
                        <><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /><span>Attended</span></>
                      ) : (
                        <><XCircle className="w-3.5 h-3.5 text-gray-400" /><span>Pending</span></>
                      )}
                    </button>

                    {c.checkInTime && (
                      <span className="text-[10px] text-gray-400">
                        {new Date(c.checkInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <TicketModal
        candidate={activeTicket}
        isOpen={!!activeTicket}
        onClose={() => setActiveTicket(null)}
      />

      <EditCandidateModal
        candidate={editCandidate}
        isOpen={!!editCandidate}
        onClose={() => setEditCandidate(null)}
        onSaved={(updated) => {
          setCandidates((prev) =>
            prev.map((c) => (c._id === updated._id ? updated : c))
          );
          if (activeTicket?._id === updated._id) setActiveTicket(updated);
          if (activeBadgeCandidate?._id === updated._id) setActiveBadgeCandidate(updated);
          setEditCandidate(null);
          showToast(`"${updated.name}" updated successfully.`, 'success');
        }}
      />

      {/* Single Badge Preview & Download Modal */}
      {activeBadgeCandidate && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative bg-white rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-emerald-100 space-y-4">
            <button
              type="button"
              onClick={() => setActiveBadgeCandidate(null)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-full p-1.5"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="text-center">
              <h3 className="text-lg font-bold text-gray-900">Delegate ID Badge</h3>
              <p className="text-xs text-gray-500">{activeBadgeCandidate.name}</p>
            </div>

            <BadgeCard candidate={activeBadgeCandidate} />

            <div className="grid grid-cols-2 gap-2.5 text-xs font-bold">
              <button
                type="button"
                onClick={() =>
                  runExport('Badge PNG', () =>
                    exportSingleBadgePng(activeBadgeCandidate, settings, resolveImageUrl)
                  )
                }
                className="flex items-center justify-center space-x-1.5 py-2.5 px-3 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl shadow-sm"
              >
                <Download className="w-4 h-4" />
                <span>Download PNG</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  runExport('Badge PDF', () =>
                    exportSingleBadgePdf(activeBadgeCandidate, settings, resolveImageUrl)
                  )
                }
                className="flex items-center justify-center space-x-1.5 py-2.5 px-3 bg-indigo-700 hover:bg-indigo-800 text-white rounded-xl shadow-sm"
              >
                <FileText className="w-4 h-4" />
                <span>Download PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
