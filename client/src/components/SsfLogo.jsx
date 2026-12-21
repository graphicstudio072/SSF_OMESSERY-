import React, { useState, useEffect } from 'react';
import { useSettings } from '../context/SettingsContext';

/**
 * Centralized edge-to-edge SSF logo renderer.
 * - Zero inner padding or forced white background box.
 * - Uses object-fit: cover with overflow: hidden so logos fill their container cleanly.
 * - Applies settings.logoScale (or optional scale prop) to crop baked-in outer whitespace.
 */
export default function SsfLogo({
  className = 'w-10 h-10 rounded-xl',
  imgClassName = '',
  scale,
  alt = 'SSF Logo',
  fallbackBg = 'bg-gradient-to-br from-emerald-500 to-teal-700',
  fallbackCompact = false,
}) {
  const { settings, resolveImageUrl } = useSettings();
  const [imgError, setImgError] = useState(false);

  const logoSrc = settings.logoUrl ? resolveImageUrl(settings.logoUrl) : '';

  useEffect(() => {
    setImgError(false);
  }, [logoSrc]);

  const rawScale =
    scale !== undefined
      ? Number(scale)
      : settings.logoScale !== undefined
      ? Number(settings.logoScale)
      : 1;
  const safeScale = Number.isFinite(rawScale)
    ? Math.min(1.8, Math.max(1, rawScale))
    : 1;

  const hasImage = Boolean(logoSrc) && !imgError;

  return (
    <div
      className={`relative overflow-hidden flex-shrink-0 flex items-center justify-center ${
        hasImage ? '' : fallbackBg
      } ${className}`}
    >
      {hasImage ? (
        <img
          src={logoSrc}
          alt={alt}
          onError={() => setImgError(true)}
          className={`w-full h-full object-cover object-center block select-none ${imgClassName}`}
          style={
            safeScale !== 1
              ? { transform: `scale(${safeScale})`, transformOrigin: 'center' }
              : undefined
          }
        />
      ) : (
        <div className="flex flex-col items-center justify-center font-black tracking-tighter leading-none text-white w-full h-full">
          <span
            className={
              fallbackCompact
                ? 'text-[10px] font-extrabold leading-none'
                : 'text-[11px] font-extrabold leading-none'
            }
          >
            SSF
          </span>
          {!fallbackCompact && (
            <span className="text-[6px] text-white/85 tracking-wider font-semibold uppercase mt-0.5">
              Omessery
            </span>
          )}
        </div>
      )}
    </div>
  );
}
