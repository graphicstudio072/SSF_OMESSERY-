import React, { useState, useEffect, useMemo } from 'react';
import { apiGetAllCandidates, apiGetAllEvents } from '../utils/api';
import { useSettings } from '../context/SettingsContext';
import {
  exportA3PrintSheetPdf,
  exportBulkBadgesPdf,
  exportBulkBadgesZip,
} from '../utils/badgeExport';
import {
  Printer,
  FileArchive,
  FileText,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Search,
  LayoutGrid,
  Scissors,
  X,
} from 'lucide-react';

const A3_PRESETS = [
  { id: '2x2', label: '2 × 2', sub: '4 / sheet', cols: 2, rows: 2 },
  { id: '2x3', label: '2 × 3', sub: '6 / sheet', cols: 2, rows: 3 },
  { id: '3x2', label: '3 × 2', sub: '6 / sheet', cols: 3, rows: 2 },
  { id: '3x3', label: '3 × 3', sub: '9 / sheet', cols: 3, rows: 3 },
  { id: '4x2', label: '4 × 2', sub: '8 / sheet', cols: 4, rows: 2 },
  { id: '4x3', label: '4 × 3', sub: '12 / sheet', cols: 4, rows: 3 },
];

export default function BadgeExportTab() {
  const { settings, resolveImageUrl } = useSettings();
  const [candidates, setCandidates] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [eventFilter, setEventFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState([]);

  // A3 Layout configuration
  const [orientation, setOrientation] = useState('portrait');
  const [cols, setCols] = useState(3);
  const [rows, setRows] = useState(3);
  const [marginMm, setMarginMm] = useState(10);
  const [gapMm, setGapMm] = useState(6);
  const [showCropMarks, setShowCropMarks] = useState(true);

  const [exportProgress, setExportProgress] = useState(null);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    apiGetAllEvents()
      .then((res) => {
        if (res.success && Array.isArray(res.events)) setEvents(res.events);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = {};
    if (eventFilter !== 'all') params.eventId = eventFilter;
    if (statusFilter !== 'all') params.attended = statusFilter === 'attended';
    if (search.trim()) params.search = search.trim();

    apiGetAllCandidates(params)
      .then((res) => {
        if (res.success && Array.isArray(res.candidates)) {
          setCandidates(res.candidates);
          setSelectedIds([]);
        }
      })
      .catch((err) => setNotice({ type: 'error', text: err.message || 'Failed to load delegates.' }))
      .finally(() => setLoading(false));
  }, [eventFilter, statusFilter]);

  const handleSearch = (e) => {
    e.preventDefault();
    setLoading(true);
    const params = {};
    if (eventFilter !== 'all') params.eventId = eventFilter;
    if (statusFilter !== 'all') params.attended = statusFilter === 'attended';
    if (search.trim()) params.search = search.trim();
    apiGetAllCandidates(params)
      .then((res) => {
        if (res.success && Array.isArray(res.candidates)) {
          setCandidates(res.candidates);
          setSelectedIds([]);
        }
      })
      .catch((err) => setNotice({ type: 'error', text: err.message || 'Search failed.' }))
      .finally(() => setLoading(false));
  };

  const targetList = useMemo(
    () =>
      selectedIds.length > 0
        ? candidates.filter((c) => selectedIds.includes(c._id))
        : candidates,
    [candidates, selectedIds]
  );

  const safeCols = Math.min(8, Math.max(1, Math.round(Number(cols) || 1)));
  const safeRows = Math.min(8, Math.max(1, Math.round(Number(rows) || 1)));
  const perPage = safeCols * safeRows;
  const pageW = orientation === 'landscape' ? 420 : 297;
  const pageH = orientation === 'landscape' ? 297 : 420;
  const cellW = Math.max(
    0,
    (pageW - marginMm * 2 - gapMm * (safeCols - 1)) / safeCols
  );
  const cellH = Math.max(
    0,
    (pageH - marginMm * 2 - gapMm * (safeRows - 1)) / safeRows
  );
  const totalPages = Math.max(1, Math.ceil(targetList.length / perPage));

  const runExport = async (label, fn) => {
    if (targetList.length === 0) {
      setNotice({ type: 'error', text: 'No delegates selected to export.' });
      return;
    }
    setNotice(null);
    try {
      setExportProgress({ current: 0, total: targetList.length, label: `Preparing ${label}...` });
      await fn();
      setNotice({ type: 'success', text: `${label} downloaded successfully!` });
    } catch (err) {
      setNotice({ type: 'error', text: `Export failed: ${err.message}` });
    } finally {
      setExportProgress(null);
    }
  };

  const toggleAll = () => {
    if (selectedIds.length === candidates.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(candidates.map((c) => c._id));
    }
  };

  const toggleOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="pb-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Printer className="w-5 h-5 text-violet-700" />
            Badge Export &amp; A3 Print Sheets
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Choose an A3 grid layout (2×3, 3×3, 4×2, custom) and export crisp 300 DPI print PDFs or PNG ZIPs.
          </p>
        </div>
        <span className="inline-flex items-center px-3 py-1 rounded-full bg-purple-50 text-purple-800 border border-purple-200 text-xs font-bold self-start sm:self-auto">
          {selectedIds.length > 0
            ? `${selectedIds.length} Selected`
            : `${candidates.length} Delegates Ready`}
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

      {/* Layout Config + Live A3 Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Grid Controls */}
        <div className="lg:col-span-7 bg-gray-50/70 p-5 rounded-3xl border border-gray-200 space-y-5">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5 mb-2.5">
              <LayoutGrid className="w-3.5 h-3.5 text-violet-700" />
              A3 Grid Layout Presets (Columns × Rows)
            </span>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {A3_PRESETS.map((preset) => {
                const active = safeCols === preset.cols && safeRows === preset.rows;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setCols(preset.cols);
                      setRows(preset.rows);
                    }}
                    className={`py-2.5 px-2 rounded-xl border text-center transition-all ${
                      active
                        ? 'bg-gradient-to-r from-violet-700 to-fuchsia-600 text-white border-violet-700 shadow-sm'
                        : 'bg-white text-gray-700 border-gray-200 hover:border-violet-400'
                    }`}
                  >
                    <span className="text-xs font-extrabold block">{preset.label}</span>
                    <span className={`text-[10px] block ${active ? 'text-purple-100' : 'text-gray-400'}`}>
                      {preset.sub}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Rows / Cols / Orientation */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-gray-700 mb-1">Columns</label>
              <input
                type="number"
                min={1}
                max={8}
                value={cols}
                onChange={(e) => setCols(Math.min(8, Math.max(1, Number(e.target.value) || 1)))}
                className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl font-bold outline-none focus:border-violet-600"
              />
            </div>
            <div>
              <label className="block font-semibold text-gray-700 mb-1">Rows</label>
              <input
                type="number"
                min={1}
                max={8}
                value={rows}
                onChange={(e) => setRows(Math.min(8, Math.max(1, Number(e.target.value) || 1)))}
                className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl font-bold outline-none focus:border-violet-600"
              />
            </div>
            <div className="col-span-2">
              <label className="block font-semibold text-gray-700 mb-1">Orientation</label>
              <select
                value={orientation}
                onChange={(e) => setOrientation(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl font-semibold text-gray-800 outline-none focus:border-violet-600"
              >
                <option value="portrait">A3 Portrait (297 × 420 mm)</option>
                <option value="landscape">A3 Landscape (420 × 297 mm)</option>
              </select>
            </div>
          </div>

          {/* Margins / Gap / Crop Marks */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs items-center">
            <div>
              <label className="block font-semibold text-gray-700 mb-1">Margin ({marginMm} mm)</label>
              <input
                type="range"
                min={4}
                max={20}
                step={1}
                value={marginMm}
                onChange={(e) => setMarginMm(Number(e.target.value))}
                className="w-full accent-violet-700"
              />
            </div>
            <div>
              <label className="block font-semibold text-gray-700 mb-1">Gap ({gapMm} mm)</label>
              <input
                type="range"
                min={0}
                max={14}
                step={1}
                value={gapMm}
                onChange={(e) => setGapMm(Number(e.target.value))}
                className="w-full accent-violet-700"
              />
            </div>
            <label className="col-span-2 sm:col-span-1 inline-flex items-center gap-2 cursor-pointer font-semibold text-gray-700 pt-3">
              <input
                type="checkbox"
                checked={showCropMarks}
                onChange={(e) => setShowCropMarks(e.target.checked)}
                className="accent-violet-700 w-4 h-4 rounded"
              />
              <Scissors className="w-3.5 h-3.5 text-gray-500" />
              <span>Crop marks</span>
            </label>
          </div>

          {/* Export Action Buttons */}
          <div className="flex flex-wrap gap-2.5 pt-2 border-t border-gray-200">
            <button
              type="button"
              disabled={!!exportProgress || targetList.length === 0}
              onClick={() =>
                runExport(`A3 Print Sheet (${safeCols}×${safeRows}, ${perPage}-up)`, () =>
                  exportA3PrintSheetPdf(
                    targetList,
                    settings,
                    resolveImageUrl,
                    { orientation, cols: safeCols, rows: safeRows, marginMm, gapMm, showCropMarks },
                    setExportProgress
                  )
                )
              }
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-violet-700 to-fuchsia-600 hover:from-violet-800 hover:to-fuchsia-700 text-white rounded-xl text-xs font-bold shadow-md disabled:opacity-40"
            >
              <Printer className="w-4 h-4" />
              <span>
                Export A3 PDF ({safeCols}×{safeRows} · {perPage}/sheet)
              </span>
            </button>

            <button
              type="button"
              disabled={!!exportProgress || targetList.length === 0}
              onClick={() =>
                runExport('Individual Badges PDF', () =>
                  exportBulkBadgesPdf(targetList, settings, resolveImageUrl, setExportProgress)
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white hover:bg-gray-100 text-gray-800 border border-gray-300 rounded-xl text-xs font-semibold disabled:opacity-40"
            >
              <FileText className="w-4 h-4" />
              <span>Single-per-Page PDF</span>
            </button>

            <button
              type="button"
              disabled={!!exportProgress || targetList.length === 0}
              onClick={() =>
                runExport('All Badges ZIP', () =>
                  exportBulkBadgesZip(targetList, settings, resolveImageUrl, setExportProgress)
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white hover:bg-gray-100 text-gray-800 border border-gray-300 rounded-xl text-xs font-semibold disabled:opacity-40"
            >
              <FileArchive className="w-4 h-4" />
              <span>PNG Archive (ZIP)</span>
            </button>
          </div>
        </div>

        {/* Right: Mini A3 Sheet Preview */}
        <div className="lg:col-span-5 bg-white p-5 rounded-3xl border border-gray-200 shadow-sm flex flex-col items-center space-y-3">
          <div className="w-full flex items-center justify-between text-xs">
            <span className="font-bold text-gray-900">A3 Sheet Layout Preview</span>
            <span className="font-mono text-[11px] text-violet-700 font-semibold">
              {pageW}×{pageH} mm
            </span>
          </div>

          <div
            className="w-full max-w-[260px] bg-gray-50 border-2 border-gray-300 rounded-lg shadow-inner p-2"
            style={{ aspectRatio: `${pageW} / ${pageH}` }}
          >
            <div
              className="w-full h-full grid"
              style={{
                gridTemplateColumns: `repeat(${safeCols}, 1fr)`,
                gridTemplateRows: `repeat(${safeRows}, 1fr)`,
                gap: `${Math.max(2, Math.round(gapMm * 0.6))}px`,
              }}
            >
              {Array.from({ length: perPage }).map((_, idx) => (
                <div
                  key={idx}
                  className="rounded border border-dashed border-violet-400 bg-violet-50/70 flex items-center justify-center text-[10px] font-bold text-violet-800"
                >
                  {idx + 1}
                </div>
              ))}
            </div>
          </div>

          <div className="w-full grid grid-cols-3 gap-2 text-center text-[11px]">
            <div className="p-2 rounded-xl bg-purple-50 border border-purple-100">
              <span className="text-gray-500 block text-[10px]">Per Sheet</span>
              <strong className="text-violet-900">{perPage} badges</strong>
            </div>
            <div className="p-2 rounded-xl bg-purple-50 border border-purple-100">
              <span className="text-gray-500 block text-[10px]">Cell Size</span>
              <strong className="text-violet-900">
                {cellW.toFixed(0)}×{cellH.toFixed(0)}mm
              </strong>
            </div>
            <div className="p-2 rounded-xl bg-purple-50 border border-purple-100">
              <span className="text-gray-500 block text-[10px]">Total Pages</span>
              <strong className="text-violet-900">{targetList.length ? totalPages : 0} A3</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Delegate Selection Filters & Table */}
      <div className="bg-white rounded-3xl border border-gray-200 overflow-hidden shadow-sm">
        <div className="p-3.5 bg-gray-50 border-b border-gray-200 flex flex-col sm:flex-row gap-2.5">
          <form onSubmit={handleSearch} className="relative flex-1">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter delegates by name, phone, role, or ticket ID..."
              className="w-full pl-9 pr-14 py-2 text-xs bg-white border border-gray-300 rounded-xl outline-none focus:border-violet-600"
            />
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <button
              type="submit"
              className="absolute right-1 top-1 bottom-1 px-2.5 bg-violet-700 text-white rounded-lg text-[11px] font-semibold"
            >
              Go
            </button>
          </form>

          <select
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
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
            onChange={(e) => setStatusFilter(e.target.value)}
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
            <span>Loading delegates...</span>
          </div>
        ) : candidates.length === 0 ? (
          <div className="p-10 text-center text-xs text-gray-400">
            No delegates match the current filter.
          </div>
        ) : (
          <div className="max-h-80 overflow-y-auto">
            <table className="w-full text-left text-xs text-gray-600">
              <thead className="bg-gray-50 sticky top-0 text-[10px] uppercase font-bold text-gray-600 border-b border-gray-200">
                <tr>
                  <th className="py-2.5 px-3 w-8">
                    <input
                      type="checkbox"
                      checked={candidates.length > 0 && selectedIds.length === candidates.length}
                      onChange={toggleAll}
                      className="accent-violet-700 rounded cursor-pointer"
                    />
                  </th>
                  <th className="py-2.5 px-3">Delegate</th>
                  <th className="py-2.5 px-3">Sector</th>
                  <th className="py-2.5 px-3">Role</th>
                  <th className="py-2.5 px-3">Ticket ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {candidates.map((c) => (
                  <tr
                    key={c._id}
                    onClick={() => toggleOne(c._id)}
                    className="hover:bg-purple-50/40 cursor-pointer"
                  >
                    <td className="py-2 px-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(c._id)}
                        onChange={() => {}}
                        className="accent-violet-700 rounded"
                      />
                    </td>
                    <td className="py-2 px-3 font-semibold text-gray-900">{c.name}</td>
                    <td className="py-2 px-3">{c.unit}</td>
                    <td className="py-2 px-3">{c.role || '—'}</td>
                    <td className="py-2 px-3 font-mono text-[11px]">{c.ticketId}</td>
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
