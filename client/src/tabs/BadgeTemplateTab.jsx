import React, { useState, useRef, useEffect } from 'react';
import { useSettings } from '../context/SettingsContext';
import { apiUploadBadgeTemplate, apiUploadBadgeTemplatePdf, apiUpdateSettings } from '../utils/api';
import { DEFAULT_BADGE_CONFIG } from '../components/BadgeCard';
import { openPdfTemplateFile, renderPdfPageToPngFile } from '../utils/pdfTemplateRenderer';
import {
  BadgeCheck,
  Upload,
  Save,
  Eye,
  EyeOff,
  Pencil,
  Trash2,
  Loader2,
  Check,
  AlertCircle,
  User,
  Building2,
  MapPin,
  Camera,
  AlignLeft,
  AlignCenter,
  AlignRight,
  RotateCcw,
  Briefcase,
  FileUp,
  X,
} from 'lucide-react';

const SAMPLE_BADGE = {
  name: 'Mohammed Fayis',
  unit: 'Omessery',
  sector: 'Omessery Sector',
  role: 'President',
};

const FIELD_META = [
  { key: 'photo', label: 'Personal Photo', icon: Camera },
  { key: 'name', label: 'Full Name', icon: User },
  { key: 'unit', label: 'Unit', icon: Building2 },
  { key: 'sector', label: 'Sector', icon: MapPin },
  { key: 'role', label: 'Role', icon: Briefcase },
];

const getPhotoBorderRadius = (shape) => {
  if (shape === 'circle') return '9999px';
  if (shape === 'square') return '0px';
  return '14px';
};

export default function BadgeTemplateTab() {
  const { settings, refreshSettings, resolveImageUrl } = useSettings();

  const [config, setConfig] = useState(() => ({
    photo: { ...DEFAULT_BADGE_CONFIG.photo, ...(settings.badgeTemplateConfig?.photo || {}) },
    name: { ...DEFAULT_BADGE_CONFIG.name, ...(settings.badgeTemplateConfig?.name || {}) },
    unit: { ...DEFAULT_BADGE_CONFIG.unit, ...(settings.badgeTemplateConfig?.unit || {}) },
    sector: { ...DEFAULT_BADGE_CONFIG.sector, ...(settings.badgeTemplateConfig?.sector || {}) },
    role: { ...DEFAULT_BADGE_CONFIG.role, ...(settings.badgeTemplateConfig?.role || {}) },
  }));

  const [selectedField, setSelectedField] = useState('photo');
  const [previewMode, setPreviewMode] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState({ type: '', text: '' });

  const fileInputRef = useRef(null);
  const pdfInputRef = useRef(null);
  const canvasRef = useRef(null);
  const [canvasWidth, setCanvasWidth] = useState(480);
  const dragStateRef = useRef(null);

  // PDF multi-page picker modal state
  const [pdfPicker, setPdfPicker] = useState(null); // { pdfDoc, fileName, pageCount, selectedPage, previewUrl, rendering }

  useEffect(() => {
    return () => {
      if (pdfPicker?.previewUrl) {
        URL.revokeObjectURL(pdfPicker.previewUrl);
      }
    };
  }, [pdfPicker?.previewUrl]);

  useEffect(() => {
    if (settings.badgeTemplateConfig) {
      setConfig({
        photo: { ...DEFAULT_BADGE_CONFIG.photo, ...(settings.badgeTemplateConfig.photo || {}) },
        name: { ...DEFAULT_BADGE_CONFIG.name, ...(settings.badgeTemplateConfig.name || {}) },
        unit: { ...DEFAULT_BADGE_CONFIG.unit, ...(settings.badgeTemplateConfig.unit || {}) },
        sector: { ...DEFAULT_BADGE_CONFIG.sector, ...(settings.badgeTemplateConfig.sector || {}) },
        role: { ...DEFAULT_BADGE_CONFIG.role, ...(settings.badgeTemplateConfig.role || {}) },
      });
    }
  }, [settings.badgeTemplateConfig]);

  useEffect(() => {
    if (!canvasRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          setCanvasWidth(entry.contentRect.width);
        }
      }
    });
    observer.observe(canvasRef.current);
    return () => observer.disconnect();
  }, [settings.badgeTemplateUrl]);

  const scale = canvasWidth / 800;

  const handleUploadTemplate = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setNotice({ type: 'error', text: 'Badge template image must be 5MB or smaller.' });
      return;
    }

    setUploading(true);
    setNotice({ type: '', text: '' });
    try {
      const res = await apiUploadBadgeTemplate(file, { templateType: 'image' });
      if (res.success) {
        setNotice({ type: 'success', text: 'Badge template uploaded and saved persistently!' });
        await refreshSettings();
      } else {
        setNotice({ type: 'error', text: res.message || 'Failed to upload badge template' });
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Upload error' });
    } finally {
      setUploading(false);
    }
  };

  const handleUploadPdfSelect = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploading(true);
    setNotice({ type: '', text: '' });
    try {
      const { pdfDoc, pageCount } = await openPdfTemplateFile(file, 10);
      const rendered = await renderPdfPageToPngFile(
        pdfDoc,
        1,
        file.name.replace(/\.pdf$/i, '') || 'badge-pdf',
        2400
      );

      if (pageCount === 1) {
        // Persist original untouched PDF master bytes + lossless 2400px PNG preview in parallel
        const [pdfRes, pngRes] = await Promise.allSettled([
          apiUploadBadgeTemplatePdf(file, { pdfPage: 1, pdfPageCount: 1 }),
          apiUploadBadgeTemplate(rendered.file, {
            templateType: 'pdf',
            pdfPage: 1,
            pdfPageCount: 1,
          }),
        ]);
        URL.revokeObjectURL(rendered.previewUrl);
        const res = pngRes.status === 'fulfilled' ? pngRes.value : null;
        if (res?.success) {
          console.info('[BadgeQuality] PDF uploaded:', {
            originalPdfKB: Math.round(file.size / 1024),
            previewPngPx: `${Math.round(rendered.width)}×${Math.round(rendered.height)}`,
            masterPdfSaved: pdfRes.status === 'fulfilled' && pdfRes.value?.success,
          });
          setNotice({
            type: 'success',
            text: 'Master PDF stored losslessly & high-DPI preview generated!',
          });
          await refreshSettings();
        } else {
          setNotice({ type: 'error', text: res?.message || 'Failed to save PDF template' });
        }
      } else {
        // Multi-page PDF: open page picker defaulting to Page 1
        setPdfPicker({
          pdfDoc,
          rawFile: file,
          fileName: file.name,
          pageCount,
          selectedPage: 1,
          previewUrl: rendered.previewUrl,
          renderedFile: rendered.file,
          rendering: false,
        });
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Failed to open PDF template.' });
    } finally {
      setUploading(false);
    }
  };

  const handleSelectPdfPage = async (pageNum) => {
    if (!pdfPicker || pdfPicker.rendering) return;
    setPdfPicker((prev) => (prev ? { ...prev, selectedPage: pageNum, rendering: true } : null));
    try {
      const rendered = await renderPdfPageToPngFile(
        pdfPicker.pdfDoc,
        pageNum,
        pdfPicker.fileName.replace(/\.pdf$/i, '') || 'badge-pdf',
        2400
      );
      setPdfPicker((prev) => {
        if (!prev) {
          URL.revokeObjectURL(rendered.previewUrl);
          return null;
        }
        return {
          ...prev,
          selectedPage: pageNum,
          previewUrl: rendered.previewUrl,
          renderedFile: rendered.file,
          rendering: false,
        };
      });
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Failed to render selected PDF page.' });
      setPdfPicker((prev) => (prev ? { ...prev, rendering: false } : null));
    }
  };

  const handleConfirmPdfPage = async () => {
    if (!pdfPicker?.renderedFile) return;
    setUploading(true);
    setNotice({ type: '', text: '' });
    try {
      const chosenPage = pdfPicker.selectedPage;
      const totalPages = pdfPicker.pageCount;
      const uploadTasks = [
        apiUploadBadgeTemplate(pdfPicker.renderedFile, {
          templateType: 'pdf',
          pdfPage: chosenPage,
          pdfPageCount: totalPages,
        }),
      ];
      if (pdfPicker.rawFile) {
        uploadTasks.push(
          apiUploadBadgeTemplatePdf(pdfPicker.rawFile, {
            pdfPage: chosenPage,
            pdfPageCount: totalPages,
          })
        );
      }
      const [pngRes] = await Promise.allSettled(uploadTasks);
      const res = pngRes.status === 'fulfilled' ? pngRes.value : null;
      if (pdfPicker.previewUrl) URL.revokeObjectURL(pdfPicker.previewUrl);
      setPdfPicker(null);

      if (res?.success) {
        setNotice({
          type: 'success',
          text: `Master PDF + page ${chosenPage} of ${totalPages} saved losslessly!`,
        });
        await refreshSettings();
      } else {
        setNotice({ type: 'error', text: res?.message || 'Failed to save PDF template' });
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Error uploading PDF template.' });
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveTemplate = async () => {
    setNotice({ type: '', text: '' });
    try {
      const res = await apiUpdateSettings({
        badgeTemplateUrl: '',
        badgeTemplatePdfUrl: '',
        badgeTemplateType: 'image',
        badgeTemplatePdfPage: 1,
        badgeTemplatePdfPageCount: 1,
      });
      if (res.success) {
        setNotice({ type: 'success', text: 'Badge template removed.' });
        await refreshSettings();
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Failed to remove template' });
    }
  };

  const handleSaveConfig = async () => {
    setSaving(true);
    setNotice({ type: '', text: '' });
    try {
      const res = await apiUpdateSettings({ badgeTemplateConfig: config });
      if (res.success) {
        setNotice({ type: 'success', text: 'Badge template configuration saved!' });
        await refreshSettings();
      } else {
        setNotice({ type: 'error', text: res.message || 'Failed to save configuration' });
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Server error saving configuration' });
    } finally {
      setSaving(false);
    }
  };

  const updateField = (fieldKey, patch) => {
    setConfig((prev) => ({
      ...prev,
      [fieldKey]: { ...prev[fieldKey], ...patch },
    }));
  };

  const handlePointerDown = (e, fieldKey) => {
    if (previewMode) return;
    e.preventDefault();
    e.stopPropagation();
    setSelectedField(fieldKey);

    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    dragStateRef.current = {
      fieldKey,
      startX: e.clientX,
      startY: e.clientY,
      origX: config[fieldKey].x,
      origY: config[fieldKey].y,
      rectWidth: rect.width,
      rectHeight: rect.height,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e) => {
    const drag = dragStateRef.current;
    if (!drag) return;

    const dxPct = ((e.clientX - drag.startX) / drag.rectWidth) * 100;
    const dyPct = ((e.clientY - drag.startY) / drag.rectHeight) * 100;

    const nextX = Math.min(98, Math.max(2, Number((drag.origX + dxPct).toFixed(1))));
    const nextY = Math.min(98, Math.max(2, Number((drag.origY + dyPct).toFixed(1))));

    updateField(drag.fieldKey, { x: nextX, y: nextY });
  };

  const handlePointerUp = () => {
    dragStateRef.current = null;
  };

  const getTransform = (align) => {
    if (align === 'center') return 'translate(-50%, -50%)';
    if (align === 'right') return 'translate(-100%, -50%)';
    return 'translate(0%, -50%)';
  };

  const activeCfg = config[selectedField];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="pb-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900 flex items-center">
            <BadgeCheck className="w-5 h-5 mr-2 text-emerald-700" />
            Badge Template Designer
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Upload a custom badge background and position Personal Photo, Name, Unit, and Sector.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleUploadTemplate}
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
          />
          <input
            type="file"
            ref={pdfInputRef}
            onChange={handleUploadPdfSelect}
            accept=".pdf,application/pdf"
            className="hidden"
          />
          <button
            type="button"
            onClick={() => pdfInputRef.current?.click()}
            disabled={uploading}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-violet-700 hover:bg-violet-800 text-white rounded-xl text-xs font-semibold shadow-sm transition-all disabled:opacity-50"
          >
            {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileUp className="w-3.5 h-3.5" />}
            <span>Upload PDF Template</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-semibold shadow-sm transition-all disabled:opacity-50"
          >
            {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
            <span>{settings.badgeTemplateUrl ? 'Replace Image' : 'Upload Image'}</span>
          </button>

          {settings.badgeTemplateUrl && (
            <>
              <button
                type="button"
                onClick={() => setPreviewMode((prev) => !prev)}
                className={`inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${
                  previewMode
                    ? 'bg-amber-50 text-amber-800 border-amber-300'
                    : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                }`}
              >
                {previewMode ? <Pencil className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{previewMode ? 'Back to Editor' : 'Sample Preview'}</span>
              </button>

              <button
                type="button"
                onClick={handleSaveConfig}
                disabled={saving}
                className="inline-flex items-center space-x-1.5 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold shadow-md transition-all disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>Save Badge Layout</span>
              </button>
            </>
          )}
        </div>
      </div>

      {notice.text && (
        <div
          className={`p-3.5 rounded-2xl text-xs flex items-center ${
            notice.type === 'success'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
              : 'bg-red-50 border border-red-200 text-red-800'
          }`}
        >
          {notice.type === 'success' ? (
            <Check className="w-4 h-4 mr-2 text-emerald-600 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 mr-2 text-red-600 flex-shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {!settings.badgeTemplateUrl ? (
        <div className="p-10 bg-emerald-50/40 rounded-3xl border-2 border-dashed border-emerald-200 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <BadgeCheck className="w-7 h-7" />
          </div>
          <div className="max-w-md mx-auto">
            <h3 className="text-base font-bold text-gray-900">No Custom Badge Template Uploaded</h3>
            <p className="text-xs text-gray-500 mt-1">
              Upload your ID badge background image (PNG, JPG, or WebP, max 5MB). Then drag and style Personal Photo, Name, Unit, and Sector directly on top of it.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => pdfInputRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center space-x-2 px-5 py-2.5 bg-violet-700 hover:bg-violet-800 text-white rounded-xl text-xs font-bold shadow-md transition-all"
            >
              <FileUp className="w-4 h-4" />
              <span>{uploading ? 'Processing PDF...' : 'Upload PDF Template'}</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center space-x-2 px-5 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold shadow-md transition-all"
            >
              <Upload className="w-4 h-4" />
              <span>{uploading ? 'Uploading...' : 'Upload Image Template'}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Interactive Canvas */}
          <div className="lg:col-span-6 space-y-3">
            <div className="flex items-center justify-between text-xs text-gray-500">
              <span>
                {previewMode
                  ? 'Sample Preview Mode'
                  : 'Drag Photo, Name, Unit, or Sector on the badge'}
              </span>
              <button
                type="button"
                onClick={handleRemoveTemplate}
                className="inline-flex items-center space-x-1 text-red-600 hover:text-red-700 font-semibold"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove Template</span>
              </button>
            </div>

            <div className="bg-gray-100 p-3 rounded-2xl border border-gray-200 flex justify-center">
              <div
                ref={canvasRef}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="relative w-full max-w-md select-none overflow-hidden rounded-xl shadow-md bg-white touch-none"
              >
                <img
                  src={resolveImageUrl(settings.badgeTemplateUrl)}
                  alt="Badge Template"
                  draggable={false}
                  className="w-full h-auto block pointer-events-none"
                />

                {/* Photo Placeholder */}
                {config.photo.enabled !== false && (
                  <div
                    onPointerDown={(e) => handlePointerDown(e, 'photo')}
                    style={{
                      position: 'absolute',
                      left: `${config.photo.x}%`,
                      top: `${config.photo.y}%`,
                      transform: 'translate(-50%, -50%)',
                      width: `${config.photo.width}%`,
                      height: `${config.photo.height}%`,
                      borderRadius: getPhotoBorderRadius(config.photo.shape),
                      border:
                        config.photo.borderWidth > 0
                          ? `${config.photo.borderWidth}px solid ${config.photo.borderColor || '#FFFFFF'}`
                          : 'none',
                    }}
                    className={`overflow-hidden bg-emerald-50 flex flex-col items-center justify-center shadow-md ${
                      previewMode
                        ? ''
                        : `cursor-move ${
                            selectedField === 'photo'
                              ? 'ring-2 ring-emerald-600'
                              : 'ring-1 ring-dashed ring-emerald-500/70'
                          }`
                    }`}
                  >
                    <User className="w-1/2 h-1/2 text-emerald-700/60" />
                    {!previewMode && (
                      <span className="text-[9px] font-bold uppercase tracking-wider text-emerald-800/80">
                        Photo
                      </span>
                    )}
                  </div>
                )}

                {/* Name, Unit, Sector, Role */}
                {['name', 'unit', 'sector', 'role'].map((key) => {
                  const fCfg = config[key];
                  if (fCfg?.enabled === false) return null;
                  return (
                    <div
                      key={key}
                      onPointerDown={(e) => handlePointerDown(e, key)}
                      style={{
                        position: 'absolute',
                        left: `${fCfg.x}%`,
                        top: `${fCfg.y}%`,
                        transform: getTransform(fCfg.align),
                        fontSize: `${Math.max(8, fCfg.fontSize * scale)}px`,
                        color: fCfg.color,
                        fontWeight: fCfg.fontWeight,
                        textAlign: fCfg.align,
                        lineHeight: 1.15,
                        whiteSpace: 'nowrap',
                      }}
                      className={`${
                        previewMode
                          ? ''
                          : `cursor-move px-1.5 py-0.5 rounded border ${
                              selectedField === key
                                ? 'border-emerald-600 bg-emerald-500/15 ring-2 ring-emerald-500/40'
                                : 'border-dashed border-gray-400/70 bg-white/30 hover:border-emerald-500'
                            }`
                      }`}
                    >
                      {SAMPLE_BADGE[key]}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Field Controls */}
          <div className="lg:col-span-6 bg-white p-5 rounded-3xl border border-gray-200 shadow-sm space-y-5">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 block mb-2">
                Select Badge Element
              </span>
              <div className="grid grid-cols-2 gap-2">
                {FIELD_META.map(({ key, label, icon: Icon }) => {
                  const isEnabled = config[key]?.enabled !== false;
                  const isSelected = selectedField === key;
                  return (
                    <div
                      key={key}
                      className={`flex items-center justify-between gap-1 px-2.5 py-2 rounded-xl border transition-all ${
                        isSelected
                          ? 'bg-emerald-800 text-white border-emerald-800 shadow-sm'
                          : isEnabled
                          ? 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-emerald-50'
                          : 'bg-gray-100/70 text-gray-400 border-dashed border-gray-300 opacity-75 hover:opacity-100'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedField(key)}
                        className="flex items-center space-x-2 min-w-0 flex-1 text-left text-xs font-bold"
                      >
                        <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                        <span className="truncate">{label}</span>
                        {!isEnabled && (
                          <span
                            className={`text-[9px] uppercase font-bold px-1.5 py-0.5 rounded flex-shrink-0 ${
                              isSelected
                                ? 'bg-white/20 text-white'
                                : 'bg-gray-200 text-gray-500'
                            }`}
                          >
                            Hidden
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => updateField(key, { enabled: !isEnabled })}
                        title={isEnabled ? `Hide ${label}` : `Show ${label}`}
                        aria-label={isEnabled ? `Hide ${label} on badge` : `Show ${label} on badge`}
                        className={`p-1 rounded-lg transition-colors flex-shrink-0 ${
                          isSelected
                            ? 'hover:bg-white/15 text-white'
                            : isEnabled
                            ? 'hover:bg-emerald-100 text-emerald-700'
                            : 'hover:bg-gray-200 text-gray-400'
                        }`}
                      >
                        {isEnabled ? (
                          <Eye className="w-3.5 h-3.5" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  X Position ({activeCfg.x}%)
                </label>
                <input
                  type="range"
                  min={2}
                  max={98}
                  step={0.5}
                  value={activeCfg.x}
                  onChange={(e) => updateField(selectedField, { x: Number(e.target.value) })}
                  className="w-full accent-emerald-700"
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Y Position ({activeCfg.y}%)
                </label>
                <input
                  type="range"
                  min={2}
                  max={98}
                  step={0.5}
                  value={activeCfg.y}
                  onChange={(e) => updateField(selectedField, { y: Number(e.target.value) })}
                  className="w-full accent-emerald-700"
                />
              </div>
            </div>

            {/* Universal Show / Hide Toggle for Selected Element */}
            {(() => {
              const selectedMeta = FIELD_META.find((f) => f.key === selectedField);
              const isVisible = activeCfg.enabled !== false;
              return (
                <label className="flex items-center justify-between p-3 rounded-xl border border-gray-200 bg-gray-50/70 cursor-pointer hover:bg-emerald-50/40 transition-colors">
                  <span className="inline-flex items-center space-x-2 text-xs font-semibold text-gray-800">
                    <input
                      type="checkbox"
                      checked={isVisible}
                      onChange={(e) =>
                        updateField(selectedField, { enabled: e.target.checked })
                      }
                      className="accent-emerald-700 rounded w-4 h-4"
                    />
                    <span>Show {selectedMeta?.label || selectedField} on Badge</span>
                  </span>
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                      isVisible
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-gray-200 text-gray-500'
                    }`}
                  >
                    {isVisible ? 'Visible' : 'Hidden'}
                  </span>
                </label>
              );
            })()}

            {selectedField === 'photo' ? (
              <div className="space-y-4 text-xs">

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">
                      Width ({config.photo.width}%)
                    </label>
                    <input
                      type="range"
                      min={10}
                      max={65}
                      step={1}
                      value={config.photo.width}
                      onChange={(e) => updateField('photo', { width: Number(e.target.value) })}
                      className="w-full accent-emerald-700"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">
                      Height ({config.photo.height}%)
                    </label>
                    <input
                      type="range"
                      min={10}
                      max={65}
                      step={1}
                      value={config.photo.height}
                      onChange={(e) => updateField('photo', { height: Number(e.target.value) })}
                      className="w-full accent-emerald-700"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Photo Shape</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { val: 'square', label: 'Square' },
                      { val: 'rounded', label: 'Rounded' },
                      { val: 'circle', label: 'Circle' },
                    ].map(({ val, label }) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => updateField('photo', { shape: val })}
                        className={`py-2 rounded-xl border font-semibold transition-all ${
                          config.photo.shape === val
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                            : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">
                      Border ({config.photo.borderWidth}px)
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={10}
                      step={1}
                      value={config.photo.borderWidth}
                      onChange={(e) => updateField('photo', { borderWidth: Number(e.target.value) })}
                      className="w-full accent-emerald-700"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">Border Color</label>
                    <div className="flex items-center space-x-2 p-1.5 bg-gray-50 border border-gray-200 rounded-xl">
                      <input
                        type="color"
                        value={config.photo.borderColor || '#FFFFFF'}
                        onChange={(e) => updateField('photo', { borderColor: e.target.value })}
                        className="w-8 h-8 rounded-lg border-0 cursor-pointer bg-transparent"
                      />
                      <span className="font-mono text-[11px] uppercase text-gray-700">
                        {config.photo.borderColor || '#FFFFFF'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4 text-xs">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Font Size ({activeCfg.fontSize}px @ 800w)
                  </label>
                  <input
                    type="range"
                    min={12}
                    max={64}
                    step={1}
                    value={activeCfg.fontSize}
                    onChange={(e) => updateField(selectedField, { fontSize: Number(e.target.value) })}
                    className="w-full accent-emerald-700"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">Text Color</label>
                    <div className="flex items-center space-x-2 p-1.5 bg-gray-50 border border-gray-200 rounded-xl">
                      <input
                        type="color"
                        value={activeCfg.color}
                        onChange={(e) => updateField(selectedField, { color: e.target.value })}
                        className="w-8 h-8 rounded-lg border-0 cursor-pointer bg-transparent"
                      />
                      <span className="font-mono text-[11px] uppercase text-gray-700">
                        {activeCfg.color}
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">Font Weight</label>
                    <select
                      value={activeCfg.fontWeight}
                      onChange={(e) => updateField(selectedField, { fontWeight: e.target.value })}
                      className="w-full px-2.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl font-semibold text-gray-800 outline-none"
                    >
                      <option value="400">Regular (400)</option>
                      <option value="500">Medium (500)</option>
                      <option value="600">SemiBold (600)</option>
                      <option value="700">Bold (700)</option>
                      <option value="800">ExtraBold (800)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Alignment</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { val: 'left', icon: AlignLeft, label: 'Left' },
                      { val: 'center', icon: AlignCenter, label: 'Center' },
                      { val: 'right', icon: AlignRight, label: 'Right' },
                    ].map(({ val, icon: Icon, label }) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => updateField(selectedField, { align: val })}
                        className={`flex items-center justify-center space-x-1 py-2 rounded-xl border font-semibold transition-all ${
                          activeCfg.align === val
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                            : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-gray-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setConfig(DEFAULT_BADGE_CONFIG)}
                className="inline-flex items-center space-x-1 text-xs font-semibold text-gray-500 hover:text-gray-800"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Positions</span>
              </button>

              <button
                type="button"
                onClick={handleSaveConfig}
                disabled={saving}
                className="inline-flex items-center space-x-1.5 px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold shadow-sm transition-all disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>Save Badge Layout</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Multi-Page PDF Template Page Picker Modal */}
      {pdfPicker && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => {
            if (pdfPicker.previewUrl) URL.revokeObjectURL(pdfPicker.previewUrl);
            setPdfPicker(null);
          }}
        >
          <div
            className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-purple-100 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-gray-100">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-gray-900 truncate">
                  Select PDF Page for Badge
                </h3>
                <p className="text-xs text-gray-500 truncate">
                  {pdfPicker.fileName} • {pdfPicker.pageCount} pages
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (pdfPicker.previewUrl) URL.revokeObjectURL(pdfPicker.previewUrl);
                  setPdfPicker(null);
                }}
                className="p-1.5 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-center bg-gray-100 rounded-2xl p-3 border border-gray-200 min-h-[260px]">
              {pdfPicker.rendering ? (
                <div className="flex items-center gap-2 text-xs text-gray-500">
                  <Loader2 className="w-4 h-4 animate-spin text-violet-600" />
                  <span>Rendering page {pdfPicker.selectedPage}...</span>
                </div>
              ) : (
                <img
                  src={pdfPicker.previewUrl}
                  alt={`PDF page ${pdfPicker.selectedPage}`}
                  className="max-h-72 w-auto rounded-lg shadow-md object-contain"
                />
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-gray-600 mr-1">Page:</span>
              {Array.from({ length: pdfPicker.pageCount }).map((_, idx) => {
                const pageNum = idx + 1;
                const active = pdfPicker.selectedPage === pageNum;
                return (
                  <button
                    key={pageNum}
                    type="button"
                    disabled={pdfPicker.rendering}
                    onClick={() => handleSelectPdfPage(pageNum)}
                    className={`w-8 h-8 rounded-lg text-xs font-bold border transition-all ${
                      active
                        ? 'bg-violet-700 text-white border-violet-700'
                        : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-violet-50'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}
            </div>

            <div className="flex gap-3 pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={() => {
                  if (pdfPicker.previewUrl) URL.revokeObjectURL(pdfPicker.previewUrl);
                  setPdfPicker(null);
                }}
                className="flex-1 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={uploading || pdfPicker.rendering}
                onClick={handleConfirmPdfPage}
                className="flex-1 py-2.5 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {uploading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>Use Page {pdfPicker.selectedPage}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
