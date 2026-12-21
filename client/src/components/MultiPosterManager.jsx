import React, { useState, useRef, useEffect } from 'react';
import { useSettings } from '../context/SettingsContext';
import { apiUploadPosters, apiUpdateSettings } from '../utils/api';
import { compressImageFile } from '../utils/imageCompress';
import {
  Image as ImageIcon,
  Upload,
  Trash2,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  Save,
  Loader2,
} from 'lucide-react';

export default function MultiPosterManager({ onNotice }) {
  const { settings, refreshSettings, resolveImageUrl } = useSettings();
  const [posters, setPosters] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [shuffleInterval, setShuffleInterval] = useState(
    Number(settings.posterShuffleInterval) || 4
  );
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (settings.posterShuffleInterval) {
      setShuffleInterval(Number(settings.posterShuffleInterval) || 4);
    }
  }, [settings.posterShuffleInterval]);

  // Sync from settings (with backwards compatibility for legacy posterUrl)
  useEffect(() => {
    const raw = Array.isArray(settings.posters) ? settings.posters : [];
    if (raw.length > 0) {
      setPosters(
        [...raw]
          .sort((a, b) => (a.order || 0) - (b.order || 0))
          .map((p, idx) => ({
            id: p.id || `poster-${idx}`,
            url: p.url || '',
            caption: p.caption || '',
            active: p.active !== false,
            order: idx,
          }))
      );
    } else if (settings.posterUrl) {
      setPosters([
        {
          id: 'legacy-poster-0',
          url: settings.posterUrl,
          caption: '',
          active: true,
          order: 0,
        },
      ]);
    } else {
      setPosters([]);
    }
    setDirty(false);
  }, [settings.posters, settings.posterUrl]);

  const notify = (type, text) => {
    if (onNotice) onNotice({ type, text });
  };

  const handleUploadFiles = async (e) => {
    const rawFiles = Array.from(e.target.files || []);
    e.target.value = '';
    if (rawFiles.length === 0) return;

    const validFiles = rawFiles.filter((f) => f.type?.startsWith('image/'));
    if (validFiles.length === 0) {
      notify('error', 'Please select valid image files (JPG, PNG, or WEBP).');
      return;
    }

    setUploading(true);
    notify('', '');

    try {
      // Compress/resize each image client-side for fast loading & lean storage
      const compressedFiles = await Promise.all(
        validFiles.map((file) =>
          compressImageFile(file, {
            maxWidth: 1400,
            maxHeight: 1600,
            quality: 0.82,
            preferWebP: true,
          })
        )
      );

      const res = await apiUploadPosters(compressedFiles);
      if (res.success) {
        notify(
          'success',
          `${compressedFiles.length} poster(s) compressed, uploaded, and saved!`
        );
        await refreshSettings();
      } else {
        notify('error', res.message || 'Failed to upload posters.');
      }
    } catch (err) {
      notify('error', err.message || 'Error uploading posters.');
    } finally {
      setUploading(false);
    }
  };

  const movePoster = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= posters.length) return;
    const next = [...posters];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setPosters(next.map((p, idx) => ({ ...p, order: idx })));
    setDirty(true);
  };

  const toggleActive = (id) => {
    setPosters((prev) =>
      prev.map((p) => (p.id === id ? { ...p, active: !p.active } : p))
    );
    setDirty(true);
  };

  const updateCaption = (id, caption) => {
    setPosters((prev) =>
      prev.map((p) => (p.id === id ? { ...p, caption } : p))
    );
    setDirty(true);
  };

  const removePoster = async (id) => {
    const next = posters
      .filter((p) => p.id !== id)
      .map((p, idx) => ({ ...p, order: idx }));
    setPosters(next);
    setSaving(true);
    try {
      const res = await apiUpdateSettings({ posters: next });
      if (res.success) {
        notify('success', 'Poster deleted.');
        await refreshSettings();
      } else {
        notify('error', res.message || 'Failed to delete poster.');
      }
    } catch (err) {
      notify('error', err.message || 'Server error deleting poster.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveOrderAndDetails = async () => {
    setSaving(true);
    notify('', '');
    try {
      const payload = posters.map((p, idx) => ({ ...p, order: idx }));
      const res = await apiUpdateSettings({
        posters: payload,
        posterShuffleInterval: shuffleInterval,
      });
      if (res.success) {
        setDirty(false);
        notify('success', 'Poster order, captions, visibility & shuffle interval saved!');
        await refreshSettings();
      } else {
        notify('error', res.message || 'Failed to save poster changes.');
      }
    } catch (err) {
      notify('error', err.message || 'Server error saving posters.');
    } finally {
      setSaving(false);
    }
  };

  const activeCount = posters.filter((p) => p.active !== false).length;

  return (
    <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 rounded-xl bg-violet-50 text-violet-700 flex items-center justify-center flex-shrink-0">
            <ImageIcon className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-gray-900">
              Event Posters Carousel ({activeCount} active / {posters.length} total)
            </h3>
            <p className="text-[11px] text-gray-400">
              Upload multiple posters (auto-compressed to WebP), reorder, caption, or hide.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleUploadFiles}
            accept="image/png,image/jpeg,image/webp"
            multiple
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-violet-700 hover:bg-violet-800 text-white rounded-xl text-xs font-semibold shadow-sm transition-all disabled:opacity-50"
          >
            {uploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            <span>{uploading ? 'Compressing & Uploading...' : 'Add Posters'}</span>
          </button>

          {posters.length > 0 && (
            <button
              type="button"
              onClick={handleSaveOrderAndDetails}
              disabled={saving || !dirty}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-semibold shadow-sm transition-all disabled:opacity-40"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>{dirty ? 'Save Changes' : 'Saved'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Auto-Shuffle Interval Control */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-violet-50/70 border border-violet-200/70 text-xs">
        <div>
          <span className="font-bold text-violet-950 block">Auto-Shuffle Interval</span>
          <span className="text-[11px] text-violet-700/80">
            Cycles automatically when 2 or more posters are active.
          </span>
        </div>
        <select
          value={shuffleInterval}
          onChange={(e) => {
            setShuffleInterval(Number(e.target.value));
            setDirty(true);
          }}
          aria-label="Auto-shuffle interval"
          className="px-3 py-1.5 bg-white border border-violet-300 rounded-xl font-bold text-violet-900 text-xs outline-none focus:ring-2 focus:ring-violet-200"
        >
          {[2, 3, 4, 5, 8, 10, 15].map((sec) => (
            <option key={sec} value={sec}>
              Every {sec}s
            </option>
          ))}
        </select>
      </div>

      {/* Poster Items List */}
      {posters.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50 p-6 text-center space-y-1.5">
          <p className="text-xs font-semibold text-gray-600">No posters uploaded yet</p>
          <p className="text-[11px] text-gray-400">
            Click “Add Posters” to upload 1, 2, 3, or more images for the auto-sliding carousel.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
          {posters.map((poster, idx) => (
            <div
              key={poster.id}
              className={`flex items-center gap-3 p-2.5 rounded-2xl border transition-all ${
                poster.active
                  ? 'bg-gray-50/80 border-gray-200'
                  : 'bg-gray-100/70 border-dashed border-gray-300 opacity-70'
              }`}
            >
              {/* Thumbnail */}
              <div className="w-16 h-16 rounded-xl overflow-hidden bg-white border border-gray-200 flex-shrink-0 flex items-center justify-center">
                <img
                  src={resolveImageUrl(poster.url)}
                  alt={poster.caption || `Poster ${idx + 1}`}
                  loading="lazy"
                  className="w-full h-full object-contain"
                />
              </div>

              {/* Caption & Order Badge */}
              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-violet-100 text-violet-800">
                    #{idx + 1}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                      poster.active
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-gray-200 text-gray-600'
                    }`}
                  >
                    {poster.active ? 'Active' : 'Hidden'}
                  </span>
                </div>
                <input
                  type="text"
                  value={poster.caption}
                  onChange={(e) => updateCaption(poster.id, e.target.value)}
                  placeholder="Optional caption / alt text..."
                  className="w-full px-2.5 py-1.5 text-[11px] bg-white border border-gray-200 rounded-lg focus:border-violet-500 outline-none"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-center gap-1 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => movePoster(idx, -1)}
                  disabled={idx === 0}
                  aria-label="Move poster up"
                  className="p-1.5 rounded-lg bg-white hover:bg-gray-100 border border-gray-200 text-gray-700 disabled:opacity-30"
                  title="Move Up"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => movePoster(idx, 1)}
                  disabled={idx === posters.length - 1}
                  aria-label="Move poster down"
                  className="p-1.5 rounded-lg bg-white hover:bg-gray-100 border border-gray-200 text-gray-700 disabled:opacity-30"
                  title="Move Down"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => toggleActive(poster.id)}
                  aria-label={poster.active ? 'Hide poster' : 'Show poster'}
                  className={`p-1.5 rounded-lg border ${
                    poster.active
                      ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-700'
                      : 'bg-gray-200 hover:bg-gray-300 border-gray-300 text-gray-600'
                  }`}
                  title={poster.active ? 'Active (click to hide)' : 'Hidden (click to show)'}
                >
                  {poster.active ? (
                    <Eye className="w-3.5 h-3.5" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => removePoster(poster.id)}
                  disabled={saving}
                  aria-label="Delete poster"
                  className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 disabled:opacity-40"
                  title="Delete Poster"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
