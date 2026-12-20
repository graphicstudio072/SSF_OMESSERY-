import React from 'react';
import { useSettings } from '../context/SettingsContext';

const SLOT_BASE_HEIGHT_PX = {
  header: 22,
  hero: 30,
  footer: 20,
  drawer: 18,
  inline: 18,
};

/**
 * Global Division Title renderer:
 * - If Admin uploaded a Division Title PNG (`settings.divisionTitleImageUrl`), renders it
 *   seamlessly (no borders, frames, or shadows) scaled proportionally to fit the target slot.
 * - Otherwise falls back cleanly to plain text ("SSF OMESSERY DIVISION").
 */
export default function DivisionTitle({
  text,
  slot = 'inline',
  className = '',
  overrideImageUrl = null,
  overrideScale = null,
}) {
  const { settings, resolveImageUrl } = useSettings();
  const label = String(text || settings.sectorName || 'SSF OMESSERY DIVISION');

  const imgUrl = overrideImageUrl !== null ? overrideImageUrl : settings.divisionTitleImageUrl;
  const scale = Number(overrideScale !== null ? overrideScale : settings.divisionTitleScale || 100) / 100;
  const baseHeight = SLOT_BASE_HEIGHT_PX[slot] || 20;
  const maxHeightPx = Math.round(baseHeight * scale);

  if (imgUrl) {
    return (
      <img
        src={resolveImageUrl(imgUrl)}
        alt={label}
        style={{
          maxHeight: `${maxHeightPx}px`,
          width: 'auto',
          maxWidth: '100%',
          objectFit: 'contain',
        }}
        className={`inline-block align-middle select-none pointer-events-none ${className}`}
      />
    );
  }

  return <span className={className}>{label}</span>;
}
