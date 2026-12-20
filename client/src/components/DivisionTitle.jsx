import React from 'react';
import { useSettings } from '../context/SettingsContext';

/**
 * Splits a division title (e.g. "SSF OMESSERY DIVISION" or "SSF Homoeopathy Division")
 * into two independent spans:
 *   - Part 1 (Prefix): "SSF" -> styled with unique versioned fontState.ssfFamily
 *   - Part 2 (Remainder): rest of the title -> styled with unique versioned fontState.divisionFamily
 *
 * NOTE: Never use CSS-wide `inherit` inside a comma-separated font-family list,
 * as browsers invalidate the entire property when `inherit` appears in a fallback stack.
 */
export default function DivisionTitle({ text, className = '' }) {
  const { settings, fontState } = useSettings();
  const raw = String(text || 'SSF OMESSERY DIVISION');

  const match = raw.match(/^(\s*ssf)(\s+.*)?$/i);
  const prefix = match ? match[1] : '';
  const remainder = match ? match[2] || '' : raw;

  const ssfFamily = fontState?.ssfFamily;
  const divisionFamily = fontState?.divisionFamily;

  const ssfStyle =
    ssfFamily && settings.ssfFontUrl
      ? { fontFamily: `'${ssfFamily}', 'Inter', system-ui, sans-serif` }
      : undefined;
  const divisionStyle =
    divisionFamily && settings.divisionFontUrl
      ? { fontFamily: `'${divisionFamily}', 'Inter', system-ui, sans-serif` }
      : undefined;

  return (
    <span className={className}>
      {prefix && <span style={ssfStyle}>{prefix}</span>}
      {remainder && <span style={divisionStyle}>{remainder}</span>}
    </span>
  );
}
