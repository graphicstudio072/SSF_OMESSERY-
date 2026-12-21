import React, { useRef, useState, useEffect } from 'react';
import { useSettings } from '../context/SettingsContext';
import { User } from 'lucide-react';

export const DEFAULT_BADGE_CONFIG = {
  photo: {
    enabled: true,
    x: 50,
    y: 32,
    width: 34,
    height: 28,
    shape: 'circle',
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  name: { enabled: true, x: 50, y: 62, fontSize: 30, color: '#111827', align: 'center', fontWeight: '800' },
  unit: { enabled: true, x: 50, y: 73, fontSize: 20, color: '#0F5132', align: 'center', fontWeight: '700' },
  sector: { enabled: true, x: 50, y: 82, fontSize: 18, color: '#374151', align: 'center', fontWeight: '600' },
  role: { enabled: true, x: 50, y: 90, fontSize: 16, color: '#0F5132', align: 'center', fontWeight: '700' },
};

const getTransform = (align) => {
  if (align === 'center') return 'translate(-50%, -50%)';
  if (align === 'right') return 'translate(-100%, -50%)';
  return 'translate(0%, -50%)';
};

const getPhotoBorderRadius = (shape) => {
  if (shape === 'circle') return '9999px';
  if (shape === 'square') return '0px';
  return '14px';
};

export const getCandidateBadgeFields = (candidate, settings) => {
  const customUnit = candidate?.customFields?.unit || candidate?.customFields?.Unit;
  const unitValue = customUnit || candidate?.unit || '';
  const sectorValue =
    candidate?.unit === 'Division'
      ? settings?.sectorName || 'SSF OMESSERY DIVISION'
      : candidate?.unit || '';

  return {
    name: candidate?.name || '',
    unit: unitValue,
    sector: sectorValue,
    role: candidate?.role?.trim() || 'Participant',
  };
};

export default function BadgeCard({ candidate, id, fixedWidth = null }) {
  const { settings, resolveImageUrl } = useSettings();
  const containerRef = useRef(null);
  const [containerWidth, setContainerWidth] = useState(fixedWidth || 360);
  const [photoFailed, setPhotoFailed] = useState(false);

  useEffect(() => {
    setPhotoFailed(false);
  }, [candidate?.photoUrl]);

  useEffect(() => {
    if (fixedWidth) {
      setContainerWidth(fixedWidth);
      return;
    }
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          setContainerWidth(entry.contentRect.width);
        }
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [settings.badgeTemplateUrl, fixedWidth]);

  if (!candidate) return null;

  const cfg = {
    photo: { ...DEFAULT_BADGE_CONFIG.photo, ...(settings.badgeTemplateConfig?.photo || {}) },
    name: { ...DEFAULT_BADGE_CONFIG.name, ...(settings.badgeTemplateConfig?.name || {}) },
    unit: { ...DEFAULT_BADGE_CONFIG.unit, ...(settings.badgeTemplateConfig?.unit || {}) },
    sector: { ...DEFAULT_BADGE_CONFIG.sector, ...(settings.badgeTemplateConfig?.sector || {}) },
    role: { ...DEFAULT_BADGE_CONFIG.role, ...(settings.badgeTemplateConfig?.role || {}) },
  };

  const fields = getCandidateBadgeFields(candidate, settings);
  const hasValidPhoto = Boolean(candidate.photoUrl) && !photoFailed;
  const resolvedPhotoUrl = hasValidPhoto ? resolveImageUrl(candidate.photoUrl) : '';
  const isExternalPhoto = /^https?:\/\//i.test(resolvedPhotoUrl);

  // Fallback clean badge design when no custom badge background is uploaded yet
  if (!settings.badgeTemplateUrl) {
    return (
      <div
        id={id}
        style={fixedWidth ? { width: `${fixedWidth}px` } : undefined}
        className="w-full max-w-[360px] aspect-[3/4] mx-auto bg-gradient-to-b from-emerald-900 via-emerald-800 to-white rounded-2xl overflow-hidden shadow-xl border border-emerald-200 flex flex-col items-center justify-between p-5 text-center select-none"
      >
        <div className="space-y-0.5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-200">
            {settings.sectorName || 'SSF OMESSERY DIVISION'}
          </p>
          <p className="text-xs font-extrabold text-white uppercase tracking-wider">
            DELEGATE BADGE
          </p>
        </div>

        {cfg.photo.enabled !== false && (
          <div
            style={{
              borderRadius: getPhotoBorderRadius(cfg.photo.shape),
              border:
                cfg.photo.borderWidth > 0
                  ? `${cfg.photo.borderWidth}px solid ${cfg.photo.borderColor || '#FFFFFF'}`
                  : 'none',
            }}
            className="w-28 h-28 bg-white overflow-hidden shadow-lg flex items-center justify-center"
          >
            {hasValidPhoto ? (
              <img
                src={resolvedPhotoUrl}
                alt={fields.name}
                crossOrigin={isExternalPhoto ? 'anonymous' : undefined}
                onError={() => setPhotoFailed(true)}
                style={{ objectFit: 'cover' }}
                className="w-full h-full block"
              />
            ) : (
              <User className="w-12 h-12 text-gray-400" />
            )}
          </div>
        )}

        {(cfg.name.enabled !== false ||
          cfg.unit.enabled !== false ||
          cfg.sector.enabled !== false ||
          cfg.role.enabled !== false) && (
          <div className="bg-white/95 w-full rounded-xl p-3 space-y-1 shadow-sm border border-emerald-100">
            {cfg.name.enabled !== false && (
              <p className="text-base font-extrabold text-gray-900 truncate">{fields.name}</p>
            )}
            {cfg.unit.enabled !== false && (
              <p className="text-xs font-bold text-emerald-800 truncate">{fields.unit}</p>
            )}
            {cfg.sector.enabled !== false && (
              <p className="text-[11px] font-semibold text-gray-500 truncate">{fields.sector}</p>
            )}
            {cfg.role.enabled !== false && (
              <p className="text-[11px] font-bold text-blue-700 truncate">{fields.role}</p>
            )}
          </div>
        )}
      </div>
    );
  }

  const scale = containerWidth / 800;

  return (
    <div
      id={id}
      ref={containerRef}
      style={fixedWidth ? { width: `${fixedWidth}px` } : undefined}
      className="relative w-full max-w-md mx-auto overflow-hidden rounded-xl shadow-xl bg-white select-none"
    >
      <img
        src={resolveImageUrl(settings.badgeTemplateUrl)}
        alt="Badge Template"
        className="w-full h-auto block"
      />

      {/* Personal Photo */}
      {cfg.photo.enabled !== false && (
        <div
          style={{
            position: 'absolute',
            left: `${cfg.photo.x}%`,
            top: `${cfg.photo.y}%`,
            transform: 'translate(-50%, -50%)',
            width: `${cfg.photo.width}%`,
            height: `${cfg.photo.height}%`,
            borderRadius: getPhotoBorderRadius(cfg.photo.shape),
            border:
              cfg.photo.borderWidth > 0
                ? `${cfg.photo.borderWidth}px solid ${cfg.photo.borderColor || '#FFFFFF'}`
                : 'none',
          }}
          className="overflow-hidden bg-gray-100 shadow-md flex items-center justify-center"
        >
          {hasValidPhoto ? (
            <img
              src={resolvedPhotoUrl}
              alt={fields.name}
              crossOrigin={isExternalPhoto ? 'anonymous' : undefined}
              onError={() => setPhotoFailed(true)}
              style={{ objectFit: 'cover' }}
              className="w-full h-full block"
            />
          ) : (
            <User className="w-1/2 h-1/2 text-gray-400" />
          )}
        </div>
      )}

      {/* Name */}
      {cfg.name.enabled !== false && (
        <div
          style={{
            position: 'absolute',
            left: `${cfg.name.x}%`,
            top: `${cfg.name.y}%`,
            transform: getTransform(cfg.name.align),
            fontSize: `${Math.max(8, cfg.name.fontSize * scale)}px`,
            color: cfg.name.color,
            fontWeight: cfg.name.fontWeight,
            textAlign: cfg.name.align,
            lineHeight: 1.15,
            whiteSpace: 'nowrap',
          }}
        >
          {fields.name}
        </div>
      )}

      {/* Unit */}
      {cfg.unit.enabled !== false && (
        <div
          style={{
            position: 'absolute',
            left: `${cfg.unit.x}%`,
            top: `${cfg.unit.y}%`,
            transform: getTransform(cfg.unit.align),
            fontSize: `${Math.max(8, cfg.unit.fontSize * scale)}px`,
            color: cfg.unit.color,
            fontWeight: cfg.unit.fontWeight,
            textAlign: cfg.unit.align,
            lineHeight: 1.15,
            whiteSpace: 'nowrap',
          }}
        >
          {fields.unit}
        </div>
      )}

      {/* Sector */}
      {cfg.sector.enabled !== false && (
        <div
          style={{
            position: 'absolute',
            left: `${cfg.sector.x}%`,
            top: `${cfg.sector.y}%`,
            transform: getTransform(cfg.sector.align),
            fontSize: `${Math.max(8, cfg.sector.fontSize * scale)}px`,
            color: cfg.sector.color,
            fontWeight: cfg.sector.fontWeight,
            textAlign: cfg.sector.align,
            lineHeight: 1.15,
            whiteSpace: 'nowrap',
          }}
        >
          {fields.sector}
        </div>
      )}

      {/* Role */}
      {cfg.role.enabled !== false && (
        <div
          style={{
            position: 'absolute',
            left: `${cfg.role.x}%`,
            top: `${cfg.role.y}%`,
            transform: getTransform(cfg.role.align),
            fontSize: `${Math.max(8, cfg.role.fontSize * scale)}px`,
            color: cfg.role.color,
            fontWeight: cfg.role.fontWeight,
            textAlign: cfg.role.align,
            lineHeight: 1.15,
            whiteSpace: 'nowrap',
          }}
        >
          {fields.role}
        </div>
      )}
    </div>
  );
}
