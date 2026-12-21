import React, { useState, useEffect, useMemo } from 'react';
import { Maximize2, X } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import DivisionTitle from './DivisionTitle';

export default function PosterCarousel({ posters: postersProp }) {
  const { settings, resolveImageUrl } = useSettings();

  // Build ordered active list with backwards compatibility for single posterUrl
  const slides = useMemo(() => {
    const rawList = Array.isArray(postersProp)
      ? postersProp
      : Array.isArray(settings.posters)
      ? settings.posters
      : [];

    const activeFromArray = rawList
      .filter((p) => p && p.url && p.active !== false)
      .sort((a, b) => (a.order || 0) - (b.order || 0));

    if (activeFromArray.length > 0) return activeFromArray;

    if (settings.posterUrl) {
      return [
        {
          id: 'legacy-poster-0',
          url: settings.posterUrl,
          caption: settings.eventName || 'Official Event Poster',
          active: true,
          order: 0,
        },
      ];
    }

    return [];
  }, [postersProp, settings.posters, settings.posterUrl, settings.eventName]);

  const shuffleMs = Math.min(30, Math.max(2, Number(settings.posterShuffleInterval) || 4)) * 1000;

  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  // Keep activeIndex in bounds when slides change
  useEffect(() => {
    if (activeIndex >= slides.length) {
      setActiveIndex(0);
    }
  }, [slides.length, activeIndex]);

  // Continuously auto-shuffle when 2+ posters are active (pauses only while fullscreen lightbox is open)
  useEffect(() => {
    if (slides.length <= 1 || lightboxOpen) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, shuffleMs);
    return () => clearInterval(timer);
  }, [slides.length, shuffleMs, lightboxOpen]);

  // Close lightbox on Escape
  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setLightboxOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen]);

  // Fallback artwork when no poster is uploaded
  if (slides.length === 0) {
    return (
      <div className="relative rounded-3xl p-3 sm:p-4 bg-gradient-to-br from-[#23063d]/95 via-[#320b57]/90 to-[#4a1060]/95 border border-white/20 shadow-[0_20px_50px_-10px_rgba(15,4,34,0.75)] overflow-hidden">
        <div className="absolute -top-12 -right-12 w-44 h-44 rounded-full bg-pink-500/20 blur-2xl pointer-events-none" />
        <div className="absolute -bottom-12 -left-12 w-44 h-44 rounded-full bg-purple-500/25 blur-2xl pointer-events-none" />

        <div className="relative rounded-2xl p-6 sm:p-10 bg-gradient-to-br from-[#1f0636] via-[#2f0c52] to-[#3f0e58] border border-white/15 text-center space-y-4 overflow-hidden">
          <div className="absolute top-4 right-4 w-24 h-24 rounded-full border border-pink-400/25 pointer-events-none" />
          <div className="absolute -bottom-6 -left-6 w-32 h-32 rounded-full border border-cyan-300/20 pointer-events-none" />

          <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.22em] text-purple-200/90">
            04 December 2026 • Friday 3:00 PM • Omassery
          </p>
          <h3 className="text-3xl sm:text-5xl font-black uppercase tracking-wide text-[#ff7052] drop-shadow-[0_4px_18px_rgba(255,112,82,0.4)]">
            STUDENTS COUNCIL
          </h3>
          <p className="text-xs sm:text-sm font-semibold text-white/95">
            Talk: <span className="text-cyan-200">Muhammed Anas K.P</span>{' '}
            <span className="text-purple-200/80">(Secretary, SSF Kerala)</span>
          </p>
          <div className="pt-2 text-[11px] text-purple-200/75 flex flex-wrap items-center justify-center gap-3">
            <span>{settings.sectorName || 'SSF OMESSERY DIVISION'}</span>
            <span>•</span>
            <span>{settings.contactPhone || '+91 97400 00000'}</span>
          </div>
        </div>

        <div className="mt-2.5 px-1 flex items-center justify-between text-[11px] text-purple-200/85 font-semibold relative z-10">
          <span className="uppercase tracking-wider">Official Event Poster</span>
          <span className="text-pink-300">
            <DivisionTitle text={settings.sectorName || 'SSF OMESSERY DIVISION'} />
          </span>
        </div>
      </div>
    );
  }

  const activeSlide = slides[activeIndex] || slides[0];

  return (
    <div className="relative rounded-3xl p-3 sm:p-4 bg-gradient-to-br from-[#23063d]/95 via-[#320b57]/90 to-[#4a1060]/95 border border-white/20 shadow-[0_20px_50px_-10px_rgba(15,4,34,0.75)] overflow-hidden">
      <div className="absolute -top-12 -right-12 w-44 h-44 rounded-full bg-pink-500/20 blur-2xl pointer-events-none" />
      <div className="absolute -bottom-12 -left-12 w-44 h-44 rounded-full bg-purple-500/25 blur-2xl pointer-events-none" />

      {/* Clean Auto-Sliding Poster Viewport (no counter pill, no arrows, no bottom thumbnails/dots) */}
      <div className="relative rounded-2xl overflow-hidden bg-black/30 border border-white/15 select-none">
        <div
          className="flex transition-transform duration-700 ease-in-out"
          style={{ transform: `translateX(-${activeIndex * 100}%)` }}
        >
          {slides.map((slide, idx) => (
            <div
              key={slide.id || idx}
              className="w-full flex-shrink-0 flex items-center justify-center bg-black/20 min-h-[240px] sm:min-h-[340px]"
            >
              <img
                src={resolveImageUrl(slide.url)}
                alt={slide.caption || `Event Poster ${idx + 1}`}
                loading={idx === 0 ? 'eager' : 'lazy'}
                decoding={idx === 0 ? 'sync' : 'async'}
                fetchPriority={idx === 0 ? 'high' : 'auto'}
                className="w-full h-auto max-h-[580px] object-contain mx-auto block"
              />
            </div>
          ))}
        </div>

        {/* Subtle Square Expand / Zoom Icon in bottom-right corner */}
        <button
          type="button"
          onClick={() => setLightboxOpen(true)}
          aria-label="Expand poster"
          title="View full poster"
          className="absolute bottom-2.5 right-2.5 w-8 h-8 rounded-lg bg-black/45 hover:bg-black/70 text-white/90 hover:text-white border border-white/25 backdrop-blur-md flex items-center justify-center transition-all active:scale-95"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Caption & Division Footer Row */}
      <div className="mt-2.5 px-1 flex items-center justify-between gap-2 text-[11px] text-purple-200/85 font-semibold relative z-10">
        <span className="uppercase tracking-wider truncate">
          {activeSlide?.caption || 'Official Event Poster'}
        </span>
        <span className="text-pink-300 flex-shrink-0">
          <DivisionTitle text={settings.sectorName || 'SSF OMESSERY DIVISION'} />
        </span>
      </div>

      {/* Fullscreen Poster Lightbox Modal */}
      {lightboxOpen && activeSlide && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Poster preview"
        >
          <div
            className="relative max-w-4xl max-h-[90vh] w-full flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="Close poster preview"
              className="absolute -top-2 -right-2 sm:top-2 sm:right-2 z-10 w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 text-white border border-white/25 flex items-center justify-center backdrop-blur-md"
            >
              <X className="w-5 h-5" />
            </button>

            <img
              src={resolveImageUrl(activeSlide.url)}
              alt={activeSlide.caption || 'Event Poster'}
              className="max-h-[80vh] w-auto max-w-full object-contain rounded-2xl shadow-2xl border border-white/15"
            />

            {activeSlide.caption && (
              <p className="text-xs sm:text-sm text-purple-100 font-semibold text-center px-4">
                {activeSlide.caption}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
