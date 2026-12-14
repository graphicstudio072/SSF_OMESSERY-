import React, { useRef } from 'react';
import { Calendar, Clock, MapPin } from 'lucide-react';

export const DEFAULT_FORM_DESIGN = {
  mode: 'standard',
  background: {
    type: 'solid',
    color: '#F8FAF9',
    gradient: 'linear-gradient(135deg, #F8FAF9 0%, #ECFDF5 100%)',
    imageUrl: '',
    imageSize: 'cover',
    imageRepeat: 'no-repeat',
    overlayOpacity: 0,
  },
  cardStyle: {
    maxWidth: 720,
    padding: 28,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderColor: '#D1FAE5',
    labelColor: '#374151',
    inputBg: '#F9FAFB',
    buttonBg: '#065F46',
    buttonText: '#FFFFFF',
    submitLabel: 'Complete Registration & Get Ticket',
  },
  elements: [],
};

export default function VisualFormLayout({
  design,
  activeEvent = null,
  children, // Rendered registration form fields + submit button
  footerSlot = null, // Optional Quick Ticket Lookup / Guidelines below form
  interactive = false,
  selectedElementId = null,
  onSelectElement = null,
  onMoveCanvasElement = null,
  isMobilePreview = false,
}) {
  const containerRef = useRef(null);
  const dragRef = useRef(null);

  const bg = { ...DEFAULT_FORM_DESIGN.background, ...(design?.background || {}) };
  const card = { ...DEFAULT_FORM_DESIGN.cardStyle, ...(design?.cardStyle || {}) };
  const elements = Array.isArray(design?.elements) ? design.elements : [];

  const canvasElements = elements.filter((el) => el.placement === 'canvas');
  const flowElements = elements.filter((el) => el.placement !== 'canvas');

  const sectionStyle = {
    backgroundColor: bg.type === 'solid' ? bg.color : '#F8FAF9',
    backgroundImage:
      bg.type === 'gradient'
        ? bg.gradient
        : bg.type === 'image' && bg.imageUrl
        ? `url("${bg.imageUrl}")`
        : undefined,
    backgroundSize: bg.type === 'image' ? bg.imageSize || 'cover' : undefined,
    backgroundRepeat: bg.type === 'image' ? bg.imageRepeat || 'no-repeat' : undefined,
    backgroundPosition: 'center',
  };

  const handlePointerDown = (e, el) => {
    if (!interactive || !onMoveCanvasElement) return;
    e.preventDefault();
    e.stopPropagation();
    onSelectElement?.(el.id);

    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    dragRef.current = {
      id: el.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: el.x ?? 50,
      origY: el.y ?? 12,
      w: rect.width,
      h: rect.height,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e) => {
    const d = dragRef.current;
    if (!d || !onMoveCanvasElement) return;
    const dx = ((e.clientX - d.startX) / d.w) * 100;
    const dy = ((e.clientY - d.startY) / d.h) * 100;
    const nextX = Math.min(96, Math.max(4, Number((d.origX + dx).toFixed(1))));
    const nextY = Math.min(96, Math.max(4, Number((d.origY + dy).toFixed(1))));
    onMoveCanvasElement(d.id, nextX, nextY);
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const renderElementContent = (el) => {
    if (el.kind === 'image') {
      if (!el.imageUrl) {
        return (
          <div className="px-3 py-2 border border-dashed border-gray-300 rounded-xl text-[11px] text-gray-400 bg-white/70">
            No image uploaded
          </div>
        );
      }
      return (
        <img
          src={el.imageUrl}
          alt="Visual asset"
          draggable={false}
          style={{
            width: el.width ? `${el.width}px` : 'auto',
            height: el.height ? `${el.height}px` : 'auto',
            maxWidth: '100%',
            objectFit: el.objectFit || 'contain',
          }}
          className="block rounded-xl pointer-events-none"
        />
      );
    }

    if (el.kind === 'divider') {
      return (
        <hr
          style={{
            width: el.width ? `${el.width}px` : '100%',
            maxWidth: '100%',
            borderTopWidth: `${el.thickness || 2}px`,
            borderColor: el.color || '#D1FAE5',
          }}
        />
      );
    }

    // Text block
    return (
      <div
        style={{
          fontSize: `${isMobilePreview ? Math.max(12, Math.round((el.fontSize || 20) * 0.85)) : el.fontSize || 20}px`,
          fontWeight: el.fontWeight || '700',
          color: el.color || '#111827',
          textAlign: el.align || 'center',
          width: el.placement === 'flow' ? '100%' : el.width ? `${el.width}px` : 'auto',
          maxWidth: '100%',
          lineHeight: 1.3,
        }}
        className="whitespace-pre-wrap break-words"
      >
        {el.text || 'Sample Text Block'}
      </div>
    );
  };

  const getAlignmentJustify = (side) => {
    if (side === 'left') return 'justify-start';
    if (side === 'right') return 'justify-end';
    return 'justify-center';
  };

  return (
    <div
      ref={containerRef}
      style={sectionStyle}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="relative w-full min-h-[540px] py-8 px-4 sm:px-6 overflow-hidden transition-all"
    >
      {/* Background Overlay */}
      {bg.overlayOpacity > 0 && (
        <div
          style={{ backgroundColor: `rgba(255, 255, 255, ${bg.overlayOpacity})` }}
          className="absolute inset-0 pointer-events-none"
        />
      )}

      {/* Absolute / Canvas-Positioned Visual Elements */}
      {canvasElements.map((el) => {
        const isSelected = interactive && selectedElementId === el.id;
        return (
          <div
            key={el.id}
            onPointerDown={(e) => handlePointerDown(e, el)}
            onClick={(e) => {
              if (!interactive) return;
              e.stopPropagation();
              onSelectElement?.(el.id);
            }}
            style={{
              position: 'absolute',
              left: `${el.x ?? 50}%`,
              top: `${el.y ?? 15}%`,
              transform: 'translate(-50%, -50%)',
              zIndex: el.zIndex ?? 10,
              padding: `${el.padding ?? 4}px`,
              opacity: el.opacity ?? 1,
              maxWidth: '92%',
            }}
            className={`${
              interactive
                ? `cursor-move touch-none rounded-xl transition-shadow ${
                    isSelected
                      ? 'ring-2 ring-emerald-600 bg-emerald-500/10'
                      : 'hover:ring-1 hover:ring-emerald-400'
                  }`
                : 'pointer-events-none sm:pointer-events-auto'
            }`}
          >
            {renderElementContent(el)}
          </div>
        );
      })}

      {/* Main Centered Content Column */}
      <div
        style={{ maxWidth: `${card.maxWidth || 720}px` }}
        className="relative z-20 mx-auto space-y-5"
      >
        {/* Flow Elements (stacked cleanly in order above form card) */}
        {flowElements.length > 0 && (
          <div className="space-y-3">
            {flowElements.map((el) => {
              const isSelected = interactive && selectedElementId === el.id;
              return (
                <div
                  key={el.id}
                  onClick={() => interactive && onSelectElement?.(el.id)}
                  style={{
                    padding: `${el.padding ?? 8}px`,
                    opacity: el.opacity ?? 1,
                    zIndex: el.zIndex ?? 10,
                  }}
                  className={`flex ${getAlignmentJustify(el.side)} ${
                    interactive
                      ? `cursor-pointer rounded-xl ${
                          isSelected ? 'ring-2 ring-emerald-600 bg-white/40' : 'hover:bg-white/25'
                        }`
                      : ''
                  }`}
                >
                  {renderElementContent(el)}
                </div>
              );
            })}
          </div>
        )}

        {/* Event Banner (if linked to a specific Event) */}
        {activeEvent && (
          <div className="bg-white/95 backdrop-blur-sm rounded-2xl p-4 sm:p-5 border border-emerald-200 shadow-sm space-y-2">
            <h2 className="text-lg sm:text-2xl font-extrabold text-gray-900">
              {activeEvent.title}
            </h2>
            {activeEvent.description && (
              <p className="text-xs sm:text-sm text-gray-600">{activeEvent.description}</p>
            )}
            <div className="flex flex-wrap gap-3 text-xs text-emerald-900 pt-1">
              {activeEvent.eventDate && (
                <span className="inline-flex items-center">
                  <Calendar className="w-3.5 h-3.5 mr-1 text-emerald-700" />
                  {activeEvent.eventDate}
                </span>
              )}
              {activeEvent.eventTime && (
                <span className="inline-flex items-center">
                  <Clock className="w-3.5 h-3.5 mr-1 text-emerald-700" />
                  {activeEvent.eventTime}
                </span>
              )}
              {activeEvent.venue && (
                <span className="inline-flex items-center">
                  <MapPin className="w-3.5 h-3.5 mr-1 text-emerald-700" />
                  {activeEvent.venue}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Styled Registration Form Card */}
        <div
          style={{
            backgroundColor: card.backgroundColor || '#FFFFFF',
            borderColor: card.borderColor || '#D1FAE5',
            borderRadius: `${card.borderRadius ?? 24}px`,
            padding: `${isMobilePreview ? Math.min(card.padding ?? 28, 20) : card.padding ?? 28}px`,
          }}
          className="border shadow-xl"
        >
          {children}
        </div>

        {footerSlot}
      </div>
    </div>
  );
}
