import React, { useState, useEffect } from 'react';
import { apiGetAttendanceStats } from '../utils/api';
import { useSettings } from '../context/SettingsContext';
import {
  BarChart3,
  Users,
  UserCheck,
  UserX,
  Share2,
  Copy,
  Check,
  Building,
  RefreshCw,
  Loader2,
  ClipboardList,
} from 'lucide-react';

export default function AttendanceReportTab() {
  const { settings } = useSettings();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedUnit, setSelectedUnit] = useState('all');
  // 'registered' = Registered Only (no Pending labels forced) | 'attendance' = Full Attendance breakdown
  const [reportMode, setReportMode] = useState('registered');
  const [copiedUnit, setCopiedUnit] = useState(false);
  const [copiedFull, setCopiedFull] = useState(false);
  const [copiedRegistered, setCopiedRegistered] = useState(false);
  const [copiedBulk, setCopiedBulk] = useState(false);

  const fetchStats = async () => {
    setLoading(true);
    try {
      const res = await apiGetAttendanceStats();
      if (res.success && res.stats) {
        setStats(res.stats);
      }
    } catch (err) {
      console.warn('Failed to load attendance stats:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const getTimestamp = () =>
    new Date().toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });

  // Registered-only list for a sector (combining checked-in and not-yet-checked-in registrants)
  const getRegisteredCandidatesForUnit = (unit) => {
    if (!unit) return [];
    return [...(unit.attendees || []), ...(unit.absentees || [])];
  };

  // Format Registered-Only full division report (NO Pending labels)
  const generateRegisteredOnlyFullText = () => {
    if (!stats) return '';
    const now = getTimestamp();

    let text = `*SSF OMESSERY DIVISION - REGISTERED REPORT*\n`;
    text += `🌟 *Event:* ${settings.eventName || 'SSF OMESSERY DIVISION EVENT 2026'}\n`;
    text += `👥 *Total Registered:* ${stats.totalRegistered || 0}\n`;
    text += `🕒 *Report Time:* ${now}\n`;
    text += `━━━━━━━━━━━━━━━━━━━━━\n\n`;

    text += `*SECTOR-WISE REGISTERED COUNT:*\n`;
    if (stats.unitStats && stats.unitStats.length > 0) {
      stats.unitStats.forEach((u, i) => {
        text += `${i + 1}. *${u.unitName}*: ${u.total}\n`;
      });
    } else {
      text += `_No sectors available._\n`;
    }

    text += `\n━━━━━━━━━━━━━━━━━━━━━\n`;
    text += `✅ *Total Registered:* ${stats.totalRegistered || 0}\n`;
    text += `\n_Generated via SSF Omessery Division Official Portal_`;
    return text;
  };

  // Format Registered-Only single sector report (NO Ticket ID, NO Pending labels)
  const generateRegisteredOnlyUnitText = (unit) => {
    if (!unit) return '';
    const now = getTimestamp();
    const registeredList = getRegisteredCandidatesForUnit(unit);

    let text = `*SSF OMESSERY DIVISION - SECTOR REGISTERED REPORT*\n`;
    text += `📌 *SECTOR:* ${unit.unitName}\n`;
    text += `👥 *Total Registered:* ${unit.total || registeredList.length}\n`;
    text += `🕒 *Generated:* ${now}\n`;
    text += `━━━━━━━━━━━━━━━━━━━━━\n\n`;

    if (registeredList.length > 0) {
      text += `*REGISTERED LIST (${registeredList.length}):*\n`;
      registeredList.forEach((c, idx) => {
        text += `${idx + 1}. ${c.name}\n`;
      });
    } else {
      text += `_No registrations yet from this sector._\n`;
    }

    text += `\n_Generated via SSF Omessery Division Portal_`;
    return text;
  };

  // Format single sector attendance report (NO Ticket ID)
  const generateUnitAttendanceText = (unit) => {
    if (!unit) return '';
    const now = getTimestamp();

    let text = `*SSF OMESSERY DIVISION - SECTOR ATTENDANCE REPORT*\n`;
    text += `📌 *SECTOR:* ${unit.unitName}\n`;
    text += `👥 *Attended / Registered:* ${unit.attendedCount} / ${unit.total} (${unit.percentage}%)\n`;
    text += `🕒 *Generated:* ${now}\n`;
    text += `━━━━━━━━━━━━━━━━━━━━━\n\n`;

    if (unit.attendees && unit.attendees.length > 0) {
      text += `*ATTENDEES LIST (${unit.attendees.length}):*\n`;
      unit.attendees.forEach((c, idx) => {
        text += `${idx + 1}. ${c.name}\n`;
      });
    } else {
      text += `_No attendees checked in yet from this sector._\n`;
    }

    text += `\n_Generated via SSF Omessery Division Portal_`;
    return text;
  };

  // Format ALL sectors combined into one readable bulk WhatsApp message (Names ONLY, NO Ticket ID)
  const generateBulkAllSectorsText = () => {
    if (!stats) return '';
    const now = getTimestamp();
    const isRegisteredMode = reportMode === 'registered';
    const overallCount = isRegisteredMode
      ? stats.totalRegistered || 0
      : stats.totalAttended || 0;

    let text = `*SSF OMESSERY DIVISION - ALL SECTORS ${
      isRegisteredMode ? 'REGISTERED' : 'ATTENDANCE'
    } REPORT*\n`;
    text += `🌟 *Event:* ${settings.eventName || 'SSF OMESSERY DIVISION EVENT 2026'}\n`;
    text += `👥 *Total ${isRegisteredMode ? 'Registered' : 'Attended'}:* ${overallCount}${
      !isRegisteredMode ? ` / ${stats.totalRegistered || 0} (${stats.overallPercentage || 0}%)` : ''
    }\n`;
    text += `🕒 *Report Time:* ${now}\n`;
    text += `━━━━━━━━━━━━━━━━━━━━━\n`;

    if (stats.unitStats && stats.unitStats.length > 0) {
      stats.unitStats.forEach((u) => {
        const list = isRegisteredMode
          ? getRegisteredCandidatesForUnit(u)
          : u.attendees || [];
        const countLabel = isRegisteredMode
          ? `${list.length}`
          : `${list.length} / ${u.total}`;

        text += `\n📌 *${u.unitName}* (${countLabel})\n`;
        if (list.length > 0) {
          list.forEach((c, idx) => {
            text += `${idx + 1}. ${c.name}\n`;
          });
        } else {
          text += `_No ${isRegisteredMode ? 'registrations' : 'attendees'} yet_\n`;
        }
      });
    } else {
      text += `\n_No sectors available._\n`;
    }

    text += `\n━━━━━━━━━━━━━━━━━━━━━\n`;
    text += `✅ *Overall Total:* ${overallCount}\n`;
    text += `\n_Generated via SSF Omessery Division Official Portal_`;
    return text;
  };

  // Format full division attendance report (Full Attendance mode)
  const generateFullAttendanceText = () => {
    if (!stats) return '';
    const now = getTimestamp();

    let text = `*SSF OMESSERY DIVISION - FULL ATTENDANCE REPORT*\n`;
    text += `🌟 *Event:* ${settings.eventName || 'SSF OMESSERY DIVISION EVENT 2026'}\n`;
    text += `📊 *Total Attendance:* ${stats.totalAttended} / ${stats.totalRegistered} (${stats.overallPercentage}%)\n`;
    text += `🕒 *Report Time:* ${now}\n`;
    text += `━━━━━━━━━━━━━━━━━━━━━\n\n`;

    text += `*SECTOR-WISE SUMMARY BREAKDOWN:*\n`;
    if (stats.unitStats && stats.unitStats.length > 0) {
      stats.unitStats.forEach((u, i) => {
        text += `${i + 1}. *${u.unitName}*: ${u.attendedCount} / ${u.total} (${u.percentage}%)\n`;
      });
    }

    text += `\n━━━━━━━━━━━━━━━━━━━━━\n`;
    text += `👥 *Total Registered:* ${stats.totalRegistered}\n`;
    text += `✅ *Total Attended:* ${stats.totalAttended}\n`;
    text += `⏳ *Total Pending:* ${stats.totalPending}\n`;
    text += `\n_Generated via SSF Omessery Division Official Portal_`;
    return text;
  };

  const handleShareRegisteredFullWhatsApp = () => {
    const text = generateRegisteredOnlyFullText();
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  const handleCopyRegisteredFullText = () => {
    const text = generateRegisteredOnlyFullText();
    navigator.clipboard.writeText(text);
    setCopiedRegistered(true);
    setTimeout(() => setCopiedRegistered(false), 2000);
  };

  const handleShareBulkAllSectorsWhatsApp = () => {
    const text = generateBulkAllSectorsText();
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  const handleCopyBulkAllSectorsText = () => {
    const text = generateBulkAllSectorsText();
    navigator.clipboard.writeText(text);
    setCopiedBulk(true);
    setTimeout(() => setCopiedBulk(false), 2000);
  };

  const handleShareUnitWhatsApp = (unit) => {
    const text =
      reportMode === 'registered'
        ? generateRegisteredOnlyUnitText(unit)
        : generateUnitAttendanceText(unit);
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  const handleCopyUnitText = (unit) => {
    const text =
      reportMode === 'registered'
        ? generateRegisteredOnlyUnitText(unit)
        : generateUnitAttendanceText(unit);
    navigator.clipboard.writeText(text);
    setCopiedUnit(true);
    setTimeout(() => setCopiedUnit(false), 2000);
  };

  const handleShareFullWhatsApp = () => {
    const text =
      reportMode === 'registered'
        ? generateRegisteredOnlyFullText()
        : generateFullAttendanceText();
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  const handleCopyFullText = () => {
    const text =
      reportMode === 'registered'
        ? generateRegisteredOnlyFullText()
        : generateFullAttendanceText();
    navigator.clipboard.writeText(text);
    setCopiedFull(true);
    setTimeout(() => setCopiedFull(false), 2000);
  };

  if (loading && !stats) {
    return (
      <div className="p-12 text-center text-xs text-gray-400 flex items-center justify-center space-x-2">
        <Loader2 className="w-5 h-5 animate-spin text-violet-600" />
        <span>Calculating report statistics...</span>
      </div>
    );
  }

  const selectedUnitData =
    selectedUnit === 'all'
      ? null
      : stats?.unitStats?.find((u) => u.unitName === selectedUnit);

  const selectedRegisteredList = selectedUnitData
    ? getRegisteredCandidatesForUnit(selectedUnitData)
    : [];

  return (
    <div className="space-y-6">
      {/* Header + Report Mode Toggle */}
      <div className="pb-4 border-b border-gray-100 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900 flex items-center">
            <BarChart3 className="w-5 h-5 mr-2 text-violet-700" />
            Attendance & WhatsApp Report
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Generate clean Registered-Only summaries or full attendance breakdowns for WhatsApp.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Segmented Report Mode Selector */}
          <div
            className="inline-flex items-center p-1 rounded-xl bg-purple-50 border border-purple-200/80"
            role="group"
            aria-label="Report mode"
          >
            <button
              type="button"
              onClick={() => setReportMode('registered')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                reportMode === 'registered'
                  ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-sm'
                  : 'text-purple-900 hover:bg-purple-100/70'
              }`}
            >
              Registered Only
            </button>
            <button
              type="button"
              onClick={() => setReportMode('attendance')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                reportMode === 'attendance'
                  ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-sm'
                  : 'text-purple-900 hover:bg-purple-100/70'
              }`}
            >
              Full Attendance
            </button>
          </div>

          <button
            type="button"
            onClick={fetchStats}
            disabled={loading}
            className="inline-flex items-center space-x-1.5 px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold rounded-xl transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Total Registered */}
        <div className="bg-gradient-to-br from-violet-50 to-white p-5 rounded-2xl border border-violet-200 shadow-sm flex items-center space-x-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white flex items-center justify-center flex-shrink-0 shadow-md shadow-violet-700/20">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-violet-800 block">
              Total Registered
            </span>
            <span className="text-2xl font-extrabold text-gray-900">
              {stats?.totalRegistered || 0}
            </span>
            <span className="text-[11px] text-gray-500 block">Across all sectors</span>
          </div>
        </div>

        {/* Total Attended */}
        <div className="bg-gradient-to-br from-emerald-50 to-white p-5 rounded-2xl border border-emerald-200 shadow-sm flex items-center space-x-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center flex-shrink-0 shadow-md shadow-emerald-700/20">
            <UserCheck className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 block">
              Checked In / Attended
            </span>
            <div className="flex items-baseline space-x-2">
              <span className="text-2xl font-extrabold text-emerald-950">
                {stats?.totalAttended || 0}
              </span>
              <span className="text-xs font-bold text-emerald-700">
                ({stats?.overallPercentage || 0}%)
              </span>
            </div>
            <span className="text-[11px] text-emerald-800/70 block">Official gate scans</span>
          </div>
        </div>

        {/* Total Pending */}
        <div className="bg-white p-5 rounded-2xl border border-amber-200 shadow-sm flex items-center space-x-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center flex-shrink-0">
            <UserX className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 block">
              Pending Check-In
            </span>
            <span className="text-2xl font-extrabold text-amber-950">
              {stats?.totalPending || 0}
            </span>
            <span className="text-[11px] text-amber-700/80 block">Yet to arrive</span>
          </div>
        </div>
      </div>

      {/* Dedicated Registered-Only WhatsApp Report Card */}
      <div className="bg-gradient-to-r from-[#2a0845] via-[#4a117a] to-[#8e1b6e] text-white p-6 rounded-3xl shadow-lg border border-purple-400/20 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white/15 text-purple-100 uppercase tracking-widest mb-1.5">
            <ClipboardList className="w-3 h-3" />
            Registered Count Only
          </span>
          <h3 className="text-lg font-bold text-white">
            Registered-Only WhatsApp Report
          </h3>
          <p className="text-xs text-purple-100/85 mt-0.5">
            Shares total registered count ({stats?.totalRegistered || 0}) and sector-wise registered counts — with no pending labels.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 flex-shrink-0">
          <button
            type="button"
            onClick={handleShareRegisteredFullWhatsApp}
            className="inline-flex items-center space-x-1.5 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-emerald-950 rounded-xl text-xs font-bold shadow-md transition-all active:scale-95"
          >
            <Share2 className="w-4 h-4" />
            <span>Share Registered Count</span>
          </button>

          <button
            type="button"
            onClick={handleCopyRegisteredFullText}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 bg-white/15 hover:bg-white/25 text-white rounded-xl text-xs font-semibold transition-all border border-white/15"
            title="Copy Registered-Only WhatsApp Report"
          >
            {copiedRegistered ? (
              <Check className="w-4 h-4 text-emerald-300" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
            <span>{copiedRegistered ? 'Copied!' : 'Generate / Copy Report'}</span>
          </button>

          <button
            type="button"
            onClick={handleShareBulkAllSectorsWhatsApp}
            className="inline-flex items-center space-x-1.5 px-4 py-2.5 bg-fuchsia-500 hover:bg-fuchsia-400 text-white rounded-xl text-xs font-bold shadow-md transition-all active:scale-95"
            title="Share all sectors with attendee names in one WhatsApp message"
          >
            <Share2 className="w-4 h-4" />
            <span>Share All Sectors (Bulk)</span>
          </button>

          <button
            type="button"
            onClick={handleCopyBulkAllSectorsText}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 bg-white/15 hover:bg-white/25 text-white rounded-xl text-xs font-semibold transition-all border border-white/15"
            title="Copy combined all-sectors list (names only)"
          >
            {copiedBulk ? (
              <Check className="w-4 h-4 text-emerald-300" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
            <span>{copiedBulk ? 'Copied Bulk!' : 'Copy Bulk'}</span>
          </button>
        </div>
      </div>

      {/* Full Attendance Report Broadcast Card (shown when Full Attendance mode is selected) */}
      {reportMode === 'attendance' && (
        <div className="bg-gradient-to-r from-emerald-900 to-emerald-950 text-white p-6 rounded-3xl shadow-lg border border-emerald-800/40 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-400/20 text-emerald-200 uppercase tracking-widest mb-1">
              Division-Wide Attendance
            </span>
            <h3 className="text-lg font-bold text-white">Full Division Attendance Report</h3>
            <p className="text-xs text-emerald-200/80 mt-0.5">
              Includes registered, attended, pending counts, and turnout percentages.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 flex-shrink-0">
            <button
              type="button"
              onClick={handleShareFullWhatsApp}
              className="inline-flex items-center space-x-1.5 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-emerald-950 rounded-xl text-xs font-bold shadow-md transition-all active:scale-95"
            >
              <Share2 className="w-4 h-4" />
              <span>Share Full to WhatsApp</span>
            </button>

            <button
              type="button"
              onClick={handleShareBulkAllSectorsWhatsApp}
              className="inline-flex items-center space-x-1.5 px-4 py-2.5 bg-teal-400 hover:bg-teal-300 text-teal-950 rounded-xl text-xs font-bold shadow-md transition-all active:scale-95"
            >
              <Share2 className="w-4 h-4" />
              <span>Share All Sectors (Bulk)</span>
            </button>

            <button
              type="button"
              onClick={handleCopyFullText}
              className="inline-flex items-center space-x-1.5 px-3 py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-semibold transition-all"
              title="Copy Report Text"
            >
              {copiedFull ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
              <span>{copiedFull ? 'Copied!' : 'Copy Text'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Sector Selector & Single Sector WhatsApp Share */}
      <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-gray-900 flex items-center">
              <Building className="w-4 h-4 mr-1.5 text-violet-700" />
              Sector-Specific {reportMode === 'registered' ? 'Registered' : 'Attendance'} Report
            </h3>
            <p className="text-xs text-gray-500">
              {reportMode === 'registered'
                ? 'Select a sector to view its registered delegates and share its Registered-Only report.'
                : 'Select a sector to view its attendees and broadcast that sector’s attendance report.'}
            </p>
          </div>

          <div className="w-full sm:w-72">
            <select
              value={selectedUnit}
              onChange={(e) => setSelectedUnit(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-300 rounded-xl font-semibold text-gray-800 focus:bg-white focus:ring-2 focus:ring-violet-200 focus:border-violet-600 outline-none"
            >
              <option value="all">-- Select a SECTOR to Share --</option>
              {stats?.unitStats?.map((u) => (
                <option key={u.unitId} value={u.unitName}>
                  {reportMode === 'registered'
                    ? `${u.unitName} (${u.total} Registered)`
                    : `${u.unitName} (${u.attendedCount}/${u.total} - ${u.percentage}%)`}
                </option>
              ))}
            </select>
          </div>
        </div>

        {selectedUnitData ? (
          <div className="p-5 rounded-2xl bg-purple-50/50 border border-purple-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-purple-200/70">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-violet-800">
                  Selected SECTOR
                </span>
                <h4 className="text-base font-extrabold text-gray-900">
                  {selectedUnitData.unitName} Sector
                </h4>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-600 mt-1">
                  <span>
                    Registered: <strong className="text-violet-900">{selectedUnitData.total}</strong>
                  </span>
                  {reportMode === 'attendance' && (
                    <>
                      <span>•</span>
                      <span>
                        Attended: <strong className="text-emerald-800">{selectedUnitData.attendedCount}</strong>
                      </span>
                      <span>•</span>
                      <span>
                        Rate: <strong className="text-emerald-800">{selectedUnitData.percentage}%</strong>
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleShareUnitWhatsApp(selectedUnitData)}
                  className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-semibold shadow-sm transition-all active:scale-95"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>
                    {reportMode === 'registered'
                      ? 'Share Registered to WhatsApp'
                      : 'Share Sector to WhatsApp'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCopyUnitText(selectedUnitData)}
                  className="inline-flex items-center space-x-1.5 px-3 py-2 bg-white hover:bg-gray-100 text-gray-700 border border-gray-300 rounded-xl text-xs font-semibold transition-all"
                >
                  {copiedUnit ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedUnit ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            {reportMode === 'registered' ? (
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-2 block">
                  Registered Delegates ({selectedRegisteredList.length})
                </span>
                {selectedRegisteredList.length === 0 ? (
                  <p className="text-xs text-gray-400 italic">No registrations yet from this sector.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {selectedRegisteredList.map((c) => (
                      <div
                        key={c._id}
                        className="p-2.5 bg-white rounded-xl border border-gray-200 text-xs shadow-2xs"
                      >
                        <span className="font-bold text-gray-900 block truncate">{c.name}</span>
                        <div className="flex justify-between items-center text-[10px] text-gray-500 mt-1">
                          <span className="font-mono text-violet-700 font-semibold">{c.ticketId}</span>
                          {c.phone && <span className="truncate ml-2">{c.phone}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-2 block">
                  Attendees Checked In ({selectedUnitData.attendees.length})
                </span>
                {selectedUnitData.attendees.length === 0 ? (
                  <p className="text-xs text-gray-400 italic">No attendees checked in yet.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {selectedUnitData.attendees.map((c) => (
                      <div
                        key={c._id}
                        className="p-2.5 bg-white rounded-xl border border-gray-200 text-xs shadow-2xs"
                      >
                        <span className="font-bold text-gray-900 block truncate">{c.name}</span>
                        <div className="flex justify-between items-center text-[10px] text-gray-500 mt-1">
                          <span className="font-mono text-emerald-700 font-semibold">{c.ticketId}</span>
                          <span>
                            {c.checkInTime
                              ? new Date(c.checkInTime).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : ''}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-gray-400 italic">
            Select a sector from the dropdown above to view details and share that sector’s customized report.
          </p>
        )}
      </div>

      {/* All Sectors Breakdown Table */}
      <div className="bg-white rounded-3xl border border-gray-200 overflow-hidden shadow-sm">
        <div className="p-4 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700">
            Division Sectors Breakdown
          </h3>
          <span className="text-[11px] text-gray-500">
            {reportMode === 'registered' ? 'Registered Counts Only' : 'Live Attendance Percentages'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-gray-600">
            <thead className="bg-gray-50/50 text-gray-700 uppercase font-bold text-[10px] tracking-wider border-b border-gray-200">
              <tr>
                <th className="py-3 px-4">SECTOR</th>
                <th className="py-3 px-4">Registered</th>
                {reportMode === 'attendance' && (
                  <>
                    <th className="py-3 px-4">Attended</th>
                    <th className="py-3 px-4">Pending</th>
                    <th className="py-3 px-4">Attendance %</th>
                  </>
                )}
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {stats?.unitStats?.map((u) => (
                <tr key={u.unitId} className="hover:bg-gray-50/70 transition-colors">
                  <td className="py-3.5 px-4 font-bold text-gray-900">{u.unitName}</td>
                  <td className="py-3.5 px-4 font-bold text-violet-900">{u.total}</td>
                  {reportMode === 'attendance' && (
                    <>
                      <td className="py-3.5 px-4 font-bold text-emerald-800">{u.attendedCount}</td>
                      <td className="py-3.5 px-4 text-amber-700">{u.pendingCount}</td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center space-x-2">
                          <div className="w-20 bg-gray-200 rounded-full h-2 overflow-hidden">
                            <div
                              className="bg-emerald-600 h-2 rounded-full"
                              style={{ width: `${Math.min(u.percentage, 100)}%` }}
                            ></div>
                          </div>
                          <span className="font-semibold text-gray-800 text-[11px]">
                            {u.percentage}%
                          </span>
                        </div>
                      </td>
                    </>
                  )}
                  <td className="py-3.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleShareUnitWhatsApp(u)}
                      className="inline-flex items-center space-x-1 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors"
                      title={
                        reportMode === 'registered'
                          ? 'Share Registered Count to WhatsApp'
                          : 'Share Attendance to WhatsApp'
                      }
                    >
                      <Share2 className="w-3 h-3" />
                      <span>WhatsApp</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
