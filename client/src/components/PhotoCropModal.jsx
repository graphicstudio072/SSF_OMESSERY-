import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  X,
  RotateCw,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Check,
  RefreshCw,
  Move,
} from 'lucide-react';

const ASPECT_OPTIONS = [
  { id: '1:1', label: '1:1 Square', ratio: 1 },
  { id: '3:4', label: '3:4 Passport', ratio: 3 / 4 },
];

/**
 * Draws the loaded image onto `canvas` with identical pan/zoom/rotation math
 * used by both the live preview and the final compressed export.
 */
const drawCroppedCanvas = (canvas, img, { zoom, offsetX, offsetY, rotation }) => {
  if (!canvas || !img) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const cw = canvas.width;
  const ch = canvas.height;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, cw, ch);

  const rad = (rotation * Math.PI) / 180;
  const isRotatedOdd = Math.abs(rotation % 180) === 90;
  const iw = isRotatedOdd ? img.naturalHeight : img.naturalWidth;
  const ih = isRotatedOdd ? img.naturalWidth : img.naturalHeight;

  if (!iw || !ih) return;

  // Base cover scale so the image always fills the crop box at zoom = 1
  const baseScale = Math.max(cw / iw, ch / ih);
  const effectiveScale = baseScale * zoom;

  ctx.save();
  ctx.translate(cw / 2 + offsetX * cw, ch / 2 + offsetY * ch);
  ctx.rotate(rad);
  ctx.scale(effectiveScale, effectiveScale);
  ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
  ctx.restore();
};

export default function PhotoCropModal({
  isOpen,
  imageSrc,
  onCancel,
  onRetake,
  onApply,
}) {
  const [aspectId, setAspectId] = useState('1:1');
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState({ x: 0, y: 0 }); // normalized fraction of crop box
  const [imgLoaded, setImgLoaded] = useState(false);

  const imgRef = useRef(null);
  const mainCanvasRef = useRef(null);
  const previewCanvasRef = useRef(null);
  const dragRef = useRef(null);

  const currentAspect = ASPECT_OPTIONS.find((a) => a.id === aspectId) || ASPECT_OPTIONS[0];
  const boxW = 280;
  const boxH = Math.round(boxW / currentAspect.ratio);

  const resetTransforms = useCallback(() => {
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
  }, []);

  // Load selected image when modal opens or imageSrc changes
  useEffect(() => {
    if (!isOpen || !imageSrc) {
      setImgLoaded(false);
      return;
    }
    resetTransforms();
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      setImgLoaded(true);
    };
    img.src = imageSrc;
  }, [isOpen, imageSrc, resetTransforms]);

  // Redraw main crop canvas & live preview whenever state changes
  useEffect(() => {
    if (!imgLoaded || !imgRef.current) return;
    const state = { zoom, offsetX: offset.x, offsetY: offset.y, rotation };
    drawCroppedCanvas(mainCanvasRef.current, imgRef.current, state);
    drawCroppedCanvas(previewCanvasRef.current, imgRef.current, state);
  }, [imgLoaded, zoom, offset, rotation, aspectId]);

  if (!isOpen || !imageSrc) return null;

  const handlePointerDown = (e) => {
    e.preventDefault();
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = (e.clientX - d.startX) / boxW;
    const dy = (e.clientY - d.startY) / boxH;
    // Clamp pan range proportionally to zoom
    const limit = 0.5 * zoom;
    setOffset({
      x: Math.min(limit, Math.max(-limit, d.origX + dx)),
      y: Math.min(limit, Math.max(-limit, d.origY + dy)),
    });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleApplyCrop = () => {
    if (!imgRef.current) return;

    const exportW = 480;
    const exportH = Math.round(exportW / currentAspect.ratio);
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = exportW;
    exportCanvas.height = exportH;

    drawCroppedCanvas(exportCanvas, imgRef.current, {
      zoom,
      offsetX: offset.x,
      offsetY: offset.y,
      rotation,
    });

    // Compress to JPEG (< 2MB guaranteed at 480px)
    const dataUrl = exportCanvas.toDataURL('image/jpeg', 0.86);
    onApply(dataUrl);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="relative bg-white text-gray-900 rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-emerald-100 space-y-4">
        {/* Close */}
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close crop modal"
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-full p-1.5 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div>
          <h3 className="text-lg font-bold text-gray-900">Crop &amp; Adjust Photo</h3>
          <p className="text-xs text-gray-500 flex items-center mt-0.5">
            <Move className="w-3.5 h-3.5 mr-1 text-emerald-700" />
            Drag to position your face cleanly inside the frame.
          </p>
        </div>

        {/* Aspect Ratio Selector */}
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex p-1 bg-gray-100 rounded-xl border border-gray-200 text-xs font-bold">
            {ASPECT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setAspectId(opt.id);
                  setOffset({ x: 0, y: 0 });
                }}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  aspectId === opt.id
                    ? 'bg-emerald-800 text-white shadow-2xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center space-x-1.5">
            <button
              type="button"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              className="inline-flex items-center space-x-1 px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-semibold"
              title="Rotate 90°"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>Rotate</span>
            </button>
            <button
              type="button"
              onClick={resetTransforms}
              className="inline-flex items-center space-x-1 px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-semibold"
              title="Reset adjustments"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Interactive Cropper + Live Preview */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 bg-gray-50 p-4 rounded-2xl border border-gray-200">
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{ width: `${boxW}px`, height: `${boxH}px` }}
            className="relative rounded-2xl overflow-hidden border-2 border-emerald-700 shadow-lg cursor-grab active:cursor-grabbing touch-none bg-white flex-shrink-0"
          >
            <canvas
              ref={mainCanvasRef}
              width={boxW * 2}
              height={boxH * 2}
              className="w-full h-full block pointer-events-none"
            />
            {/* Subtle rule-of-thirds guide */}
            <div className="absolute inset-0 pointer-events-none border border-white/30">
              <div className="absolute inset-x-0 top-1/3 h-px bg-white/25" />
              <div className="absolute inset-x-0 top-2/3 h-px bg-white/25" />
              <div className="absolute inset-y-0 left-1/3 w-px bg-white/25" />
              <div className="absolute inset-y-0 left-2/3 w-px bg-white/25" />
            </div>
          </div>

          {/* Live Cropped Preview */}
          <div className="flex sm:flex-col items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
              Live Preview
            </span>
            <div
              style={{
                width: '84px',
                height: `${Math.round(84 / currentAspect.ratio)}px`,
              }}
              className="rounded-xl overflow-hidden border-2 border-emerald-200 shadow-sm bg-white"
            >
              <canvas
                ref={previewCanvasRef}
                width={168}
                height={Math.round(168 / currentAspect.ratio)}
                className="w-full h-full block"
              />
            </div>
          </div>
        </div>

        {/* Zoom Slider */}
        <div className="flex items-center space-x-3 px-1">
          <ZoomOut className="w-4 h-4 text-gray-400 flex-shrink-0" />
          <input
            type="range"
            min={1}
            max={3}
            step={0.05}
            value={zoom}
            onChange={(e) => setZoom(parseFloat(e.target.value))}
            className="flex-1 accent-emerald-700"
          />
          <ZoomIn className="w-4 h-4 text-gray-500 flex-shrink-0" />
          <span className="text-xs font-mono font-bold text-gray-700 w-10 text-right">
            {zoom.toFixed(1)}x
          </span>
        </div>

        {/* Actions */}
        <div className="grid grid-cols-3 gap-2 text-xs font-bold pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="py-2.5 px-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onRetake}
            className="py-2.5 px-3 bg-white hover:bg-gray-50 text-gray-800 border border-gray-300 rounded-xl flex items-center justify-center space-x-1 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Choose Another</span>
          </button>
          <button
            type="button"
            onClick={handleApplyCrop}
            disabled={!imgLoaded}
            className="py-2.5 px-3 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl shadow-sm flex items-center justify-center space-x-1 transition-colors disabled:opacity-50"
          >
            <Check className="w-4 h-4" />
            <span>Apply Crop</span>
          </button>
        </div>
      </div>
    </div>
  );
}
