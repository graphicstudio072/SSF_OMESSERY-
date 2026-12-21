import React, { useState, useEffect, useMemo } from 'react';
import { Timer, CalendarCheck2 } from 'lucide-react';

/**
 * Parse an explicit target (ISO / "YYYY-MM-DD HH:MM:SS" / datetime-local)
 * or fall back to combining human-readable eventDate & eventTime strings.
 */
export function resolveCountdownTimestamp(explicitTarget, eventDate, eventTime) {
  if (explicitTarget && String(explicitTarget).trim()) {
    const normalized = String(explicitTarget).trim().replace(' ', 'T');
    const parsed = Date.parse(normalized);
    if (!Number.isNaN(parsed)) return parsed;
  }

  if (eventDate && String(eventDate).trim()) {
    // Strip leading weekday like "Sunday, " or "Friday, "
    const datePart = String(eventDate)
      .replace(/^[A-Za-z]+,\s*/, '')
      .trim();

    // Extract start time from ranges like "09:00 AM - 05:00 PM"
    const startTime = eventTime
      ? String(eventTime).split(/[-–—]/)[0].trim()
      : '00:00';

    const combined = Date.parse(`${datePart} ${startTime}`);
    if (!Number.isNaN(combined)) return combined;

    const dateOnly = Date.parse(datePart);
    if (!Number.isNaN(dateOnly)) return dateOnly;
  }

  return null;
}

const pad2 = (n) => String(Math.max(0, n)).padStart(2, '0');

export default function CountdownTimer({
  targetDate,
  eventDate,
  eventTime,
  closeOnExpire = false,
  darkTheme = true,
  onExpireChange,
}) {
  const targetMs = useMemo(
    () => resolveCountdownTimestamp(targetDate, eventDate, eventTime),
    [targetDate, eventDate, eventTime]
  );

  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!targetMs) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [targetMs]);

  const diffMs = targetMs ? targetMs - nowMs : null;
  const isExpired = diffMs !== null && diffMs <= 0;

  useEffect(() => {
    if (onExpireChange) onExpireChange(Boolean(isExpired));
  }, [isExpired, onExpireChange]);

  // If no valid event date/time can be parsed, do not render an empty timer
  if (targetMs === null) return null;

  if (isExpired) {
    return (
      <div
        role="status"
        className={`mt-4 rounded-2xl p-3.5 border flex items-center justify-center gap-2 text-xs sm:text-sm font-bold ${
          darkTheme
            ? 'bg-pink-500/15 border-pink-300/35 text-pink-100'
            : 'bg-amber-50 border-amber-200 text-amber-900'
        }`}
      >
        <CalendarCheck2 className={`w-4 h-4 flex-shrink-0 ${darkTheme ? 'text-pink-300' : 'text-amber-600'}`} />
        <span>
          {closeOnExpire ? 'Registration Closed — Event Started' : 'Event Started'}
        </span>
      </div>
    );
  }

  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const units = [
    { label: 'Days', value: pad2(days) },
    { label: 'Hours', value: pad2(hours) },
    { label: 'Mins', value: pad2(minutes) },
    { label: 'Secs', value: pad2(seconds) },
  ];

  return (
    <div
      className={`mt-4 rounded-2xl p-3 sm:p-4 border ${
        darkTheme
          ? 'bg-white/[0.08] border-white/20 backdrop-blur-md'
          : 'bg-emerald-50/70 border-emerald-200'
      }`}
      aria-live="off"
    >
      <div className="flex items-center justify-center gap-1.5 mb-2.5">
        <Timer className={`w-3.5 h-3.5 ${darkTheme ? 'text-cyan-300' : 'text-emerald-700'}`} />
        <span
          className={`text-[10px] font-bold uppercase tracking-[0.18em] ${
            darkTheme ? 'text-purple-100/90' : 'text-emerald-800'
          }`}
        >
          Event Starts In
        </span>
      </div>

      <div className="grid grid-cols-4 gap-2 sm:gap-3">
        {units.map(({ label, value }) => (
          <div
            key={label}
            className={`rounded-xl py-2 px-1 text-center border ${
              darkTheme
                ? 'bg-[#1e0a36]/75 border-white/15 shadow-inner'
                : 'bg-white border-emerald-100 shadow-sm'
            }`}
          >
            <span
              className={`font-mono font-black text-lg sm:text-2xl leading-none block ${
                darkTheme
                  ? 'bg-gradient-to-b from-white via-cyan-100 to-pink-200 bg-clip-text text-transparent'
                  : 'text-emerald-950'
              }`}
            >
              {value}
            </span>
            <span
              className={`text-[9px] sm:text-[10px] font-bold uppercase tracking-wider mt-1 block ${
                darkTheme ? 'text-purple-200/75' : 'text-emerald-700'
              }`}
            >
              {label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
