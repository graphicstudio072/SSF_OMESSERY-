import React, { useState, useEffect, useMemo } from 'react';
import { apiGetAllCandidates, apiGetAllEvents } from '../utils/api';
import { useSettings } from '../context/SettingsContext';
import { exportTicketsPdf, exportTicketsCsv } from '../utils/ticketsExport';
import {
  FileSpreadsheet,
  FileText,
  Search,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  X,
  Ticket,
} from 'lucide-react';

export default function TicketsExportTab() {
  const { settings } = useSettings();
  const [allCandidates, setAllCandidates] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  const [scope, setScope] = useState('all'); // 'all' | 'filtered'
  const [search, setSearch] = useState('');
  const [eventFilter, setEventFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [orientation, setOrientation] = useState('landscape');

  const [exportProgress, setExportProgress] = useState(null);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    Promise.all([
      apiGetAllCandidates({}),
      apiGetAllEvents().catch(() => ({ success: false, events: [] })),
    ])
      .then(([candRes, evRes]) => {
        if (candRes.success && Array.isArray(candRes.candidates)) {
          setAllCandidates(candRes.candidates);
        }
        if (evRes.success && Array.isArray(evRes.events)) {
          setEvents(evRes.events);
        }
      })
      .catch((err) =>
        setNotice({ type: 'error', text: err.message || 'Failed to load tickets.' })
      )
      .finally(() => setLoading(false));
  }, []);

  const filteredCandidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allCandidates.filter((c) => {
      if (eventFilter === 'default' && c.eventId) return false;
      if (eventFilter !== 'all' && eventFilter !== 'default' && c.eventId !== eventFilter) {
        return false;
      }
      if (statusFilter === 'attended' && !c.attended) return false;
      if (statusFilter === 'pending' && c.attended) return false;
      if (q) {
        const hay = `${c.name || ''} ${c.phone || ''} ${c.unit || ''} ${c.role || ''} ${
          c.ticketId || ''
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allCandidates, search, eventFilter, statusFilter]);

  const exportList = scope === 'all' ? allCandidates : filteredCandidates;

  const handleExportPdf = async () => {
    if (exportList.length === 0) {
      setNotice({ type: 'error', text: 'No tickets available for the selected scope.' });
      return;
    }
    setNotice(null);
    try {
      setExportProgress({ current: 0, total: exportList.length, label: 'Generating PDF...' });
      await exportTicketsPdf(
        exportList,
        settings,
        {
          orientation,
          scopeLabel: scope === 'all' ? 'All Tickets in Database' : 'Filtered Tickets',
        },
        setExportProgress
      );
      setNotice({
        type: 'success',
        text: `Exported ${exportList.length} ticket(s) to A4 PDF successfully!`,
      });
    } catch (err) {
      setNotice({ type: 'error', text: `PDF export failed: ${err.message}` });
    } finally {
      setExportProgress(null);
    }
  };

  const handleExportCsv = () => {
    if (exportList.length === 0) {
      setNotice({ type: 'error', text: 'No tickets available for the selected scope.' });
      return;
    }
    try {
      exportTicketsCsv(
        exportList,
        scope === 'all' ? 'SSF-ALL-TICKETS' : 'SSF-FILTERED-TICKETS'
      );
      setNotice({
        type: 'success',
        text: `Exported ${exportList.length} ticket(s) to Excel-ready CSV!`,
      });
    } catch (err) {
      setNotice({ type: 'error', text: `CSV export failed: ${err.message}` });
    }
  };

  const attendedCount = exportList.filter((c) => c.attended).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="pb-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Ticket className="w-5 h-5 text-violet-700" />
            All Tickets Export
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Download all or filtered registration tickets as a print-ready A4 PDF or Excel-ready CSV spreadsheet.
          </p>
        </div>

        <span className="inline-flex items-center px-3 py-1 rounded-full bg-purple-50 text-purple-800 border border-purple-200 text-xs font-bold self-start sm:self-auto">
          {exportList.length} Tickets Selected
        </span>
      </div>

      {/* Notice */}
      {notice && (
        <div
          className={`p-3.5 rounded-2xl text-xs flex items-center justify-between gap-2 border ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <span className="inline-flex items-center gap-2 font-medium">
            {notice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0" />
            )}
            <span>{notice.text}</span>
          </span>
          <button type="button" onClick={() => setNotice(null)} className="opacity-70 hover:opacity-100">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Progress Bar */}
      {exportProgress && (
        <div className="p-3.5 rounded-2xl bg-[#260e45] text-white text-xs space-y-2 shadow-md">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 font-semibold">
              <Loader2 className="w-4 h-4 animate-spin text-pink-300" />
              <span>{exportProgress.label}</span>
            </span>
            <span className="font-mono text-purple-200">
              {exportProgress.current} / {exportProgress.total}
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-cyan-300 via-pink-400 to-violet-400 transition-all duration-200"
              style={{
                width: `${
                  exportProgress.total > 0
                    ? Math.min(100, Math.round((exportProgress.current / exportProgress.total) * 100))
                    : 0
                }%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Scope & Export Controls */}
      <div className="bg-gray-50/80 p-5 rounded-3xl border border-gray-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-xl bg-white border border-purple-200" role="group">
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${
                scope === 'all'
                  ? 'bg-gradient-to-r from-violet-700 to-fuchsia-600 text-white shadow-sm'
                  : 'text-gray-700 hover:bg-purple-50'
              }`}
            >
              All Tickets in DB ({allCandidates.length})
            </button>
            <button
              type="button"
              onClick={() => setScope('filtered')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${
                scope === 'filtered'
                  ? 'bg-gradient-to-r from-violet-700 to-fuchsia-600 text-white shadow-sm'
                  : 'text-gray-700 hover:bg-purple-50'
              }`}
            >
              Filtered Tickets ({filteredCandidates.length})
            </button>
          </div>

          <select
            value={orientation}
            onChange={(e) => setOrientation(e.target.value)}
            aria-label="PDF orientation"
            className="px-3 py-2 text-xs bg-white border border-gray-300 rounded-xl font-semibold text-gray-800 outline-none focus:border-violet-600 sm:w-52"
          >
            <option value="landscape">A4 Landscape PDF (Best Fit)</option>
            <option value="portrait">A4 Portrait PDF</option>
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-2xl bg-white border border-gray-200">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block">
              Tickets to Export
            </span>
            <span className="text-xl font-extrabold text-violet-900">{exportList.length}</span>
          </div>
          <div className="p-3 rounded-2xl bg-white border border-gray-200">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block">
              Attended / Verified
            </span>
            <span className="text-xl font-extrabold text-emerald-700">{attendedCount}</span>
          </div>
          <div className="p-3 rounded-2xl bg-white border border-gray-200">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block">
              Pending Check-In
            </span>
            <span className="text-xl font-extrabold text-amber-700">
              {exportList.length - attendedCount}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 pt-2 border-t border-gray-200">
          <button
            type="button"
            disabled={!!exportProgress || exportList.length === 0 || loading}
            onClick={handleExportPdf}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-violet-700 to-fuchsia-600 hover:from-violet-800 hover:to-fuchsia-700 text-white rounded-xl text-xs font-bold shadow-md disabled:opacity-40"
          >
            <FileText className="w-4 h-4" />
            <span>Export Tickets PDF (A4)</span>
          </button>

          <button
            type="button"
            disabled={!!exportProgress || exportList.length === 0 || loading}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold shadow-sm disabled:opacity-40"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Export Spreadsheet (CSV / Excel)</span>
          </button>
        </div>
      </div>

      {/* Filters & Preview Table */}
      <div className="bg-white rounded-3xl border border-gray-200 overflow-hidden shadow-sm">
        <div className="p-3.5 bg-gray-50 border-b border-gray-200 flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                if (scope === 'all' && e.target.value.trim()) setScope('filtered');
              }}
              placeholder="Filter by ticket ID, name, mobile, sector, or role..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-gray-300 rounded-xl outline-none focus:border-violet-600"
            />
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <select
            value={eventFilter}
            onChange={(e) => {
              setEventFilter(e.target.value);
              if (e.target.value !== 'all') setScope('filtered');
            }}
            className="px-3 py-2 text-xs bg-white border border-gray-300 rounded-xl outline-none sm:w-44"
          >
            <option value="all">All Events</option>
            <option value="default">Main Portal</option>
            {events.map((ev) => (
              <option key={ev._id} value={ev._id}>
                {ev.title}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              if (e.target.value !== 'all') setScope('filtered');
            }}
            className="px-3 py-2 text-xs bg-white border border-gray-300 rounded-xl outline-none sm:w-36"
          >
            <option value="all">All Statuses</option>
            <option value="attended">Attended</option>
            <option value="pending">Pending</option>
          </select>
        </div>

        {loading ? (
          <div className="p-10 text-center text-xs text-gray-400 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-violet-600" />
            <span>Loading tickets...</span>
          </div>
        ) : exportList.length === 0 ? (
          <div className="p-10 text-center text-xs text-gray-400">
            No tickets found for the current selection.
          </div>
        ) : (
          <div className="max-h-96 overflow-auto">
            <table className="w-full text-left text-xs text-gray-600">
              <thead className="bg-gray-50 sticky top-0 text-[10px] uppercase font-bold text-gray-600 border-b border-gray-200">
                <tr>
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">Ticket ID</th>
                  <th className="py-2.5 px-3">Attendee Name</th>
                  <th className="py-2.5 px-3">Mobile</th>
                  <th className="py-2.5 px-3">Sector / Div</th>
                  <th className="py-2.5 px-3">Role</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Date / Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {exportList.slice(0, 200).map((c, idx) => (
                  <tr key={c._id} className="hover:bg-purple-50/30">
                    <td className="py-2 px-3 text-gray-400">{idx + 1}</td>
                    <td className="py-2 px-3 font-mono font-bold text-violet-900 whitespace-nowrap">
                      {c.ticketId}
                    </td>
                    <td className="py-2 px-3 font-semibold text-gray-900 whitespace-nowrap">
                      {c.name}
                    </td>
                    <td className="py-2 px-3 font-mono whitespace-nowrap">{c.phone || '—'}</td>
                    <td className="py-2 px-3 whitespace-nowrap">{c.unit}</td>
                    <td className="py-2 px-3 whitespace-nowrap">{c.role || '—'}</td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          c.attended
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {c.attended ? 'Attended' : 'Pending'}
                      </span>
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap text-gray-500">
                      {c.createdAt
                        ? new Date(c.createdAt).toLocaleString('en-IN', {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {exportList.length > 200 && (
              <div className="p-3 bg-gray-50 border-t border-gray-200 text-center text-[11px] text-gray-500">
                Showing first 200 of {exportList.length} tickets in preview — all {exportList.length} will be included in the exported file.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
