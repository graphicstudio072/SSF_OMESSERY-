import React from 'react';
import { useSettings } from '../context/SettingsContext';

/**
 * Splits a division title (e.g. "SSF OMESSERY DIVISION" or "SSF Homoeopathy Division")
 * into two independent spans:
 *   - Part 1 (Prefix): "SSF" -> styled with SSFPrefixCustomFont when uploaded
 *   - Part 2 (Remainder): rest of the title -> styled with SSFDivisionCustomFont when uploaded
 */
export default function DivisionTitle({ text, className = '' }) {
  const { settings } = useSettings();
  const raw = String(text || 'SSF OMESSERY DIVISION');

  const match = raw.match(/^(\s*ssf)(\s+.*)?$/i);
  const prefix = match ? match[1] : '';
  const remainder = match ? match[2] || '' : raw;

  const ssfStyle = settings.ssfFontUrl
    ? { fontFamily: "'SSFPrefixCustomFont', inherit" }
    : undefined;
  const divisionStyle = settings.divisionFontUrl
    ? { fontFamily: "'SSFDivisionCustomFont', inherit" }
    : undefined;

  return (
    <span className={className}>
      {prefix && <span style={ssfStyle}>{prefix}</span>}
      {remainder && <span style={divisionStyle}>{remainder}</span>}
    </span>
  );
}
