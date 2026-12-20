import React, { useState, useRef, useEffect } from 'react';
import { useSettings } from '../context/SettingsContext';
import DivisionTitle from '../components/DivisionTitle';
import {
  apiUpdateSettings,
  apiUploadLogo,
  apiUploadPoster,
  apiUploadHeroHeading,
  apiUploadSsfFont,
  apiUploadDivisionFont,
  apiChangePin,
} from '../utils/api';
import {
  Sliders,
  Image,
  Upload,
  Palette,
  KeyRound,
  Save,
  Check,
  AlertCircle,
  Loader2,
  Trash2,
  Link as LinkIcon,
  AlignLeft,
  AlignCenter,
  AlignRight,
  RotateCcw,
  Sparkles,
  Type,
} from 'lucide-react';

const DEFAULT_HERO_HEADING_CONFIG = {
  maxWidth: 85,
  verticalPadding: 8,
  align: 'center',
  blendMode: 'light-glow',
};

const getHeroHeadingFilter = (blendMode) => {
  switch (blendMode) {
    case 'crisp-white':
      return 'brightness(0) invert(1) drop-shadow(0 2px 14px rgba(255,255,255,0.35))';
    case 'light-glow':
      return 'drop-shadow(0 0 18px rgba(255,255,255,0.45)) drop-shadow(0 4px 14px rgba(103,232,249,0.28))';
    case 'subtle-shadow':
      return 'drop-shadow(0 8px 20px rgba(0,0,0,0.45))';
    default:
      return 'none';
  }
};

export default function SettingsTab() {
  const { settings, fontState, refreshSettings, resolveImageUrl } = useSettings();

  // Settings form state
  const [formData, setFormData] = useState({
    eventName: settings.eventName || '',
    eventSubtitle: settings.eventSubtitle || '',
    eventTheme: settings.eventTheme || '',
    eventDate: settings.eventDate || '',
    eventTime: settings.eventTime || '',
    venue: settings.venue || '',
    sectorName: settings.sectorName || '',
    theme: settings.theme || 'white-green',
    headingColor: settings.headingColor || '#111827',
    contactPhone: settings.contactPhone || '',
    contactEmail: settings.contactEmail || '',
  });

  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsNotice, setSettingsNotice] = useState({ type: '', text: '' });

  // File upload state
  const logoInputRef = useRef(null);
  const posterInputRef = useRef(null);
  const heroHeadingInputRef = useRef(null);
  const ssfFontInputRef = useRef(null);
  const divisionFontInputRef = useRef(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingPoster, setUploadingPoster] = useState(false);
  const [uploadingHeroHeading, setUploadingHeroHeading] = useState(false);
  const [savingHeroConfig, setSavingHeroConfig] = useState(false);
  const [stagedSsfFont, setStagedSsfFont] = useState(null);
  const [stagedDivisionFont, setStagedDivisionFont] = useState(null);
  const [uploadingFonts, setUploadingFonts] = useState(false);
  const [heroHeadingConfig, setHeroHeadingConfig] = useState({
    ...DEFAULT_HERO_HEADING_CONFIG,
    ...(settings.heroHeadingConfig || {}),
  });
  const [logoUrlInput, setLogoUrlInput] = useState('');

  // PIN change state
  const [pinForm, setPinForm] = useState({ currentPin: '', newPin: '' });
  const [savingPin, setSavingPin] = useState(false);
  const [pinNotice, setPinNotice] = useState({ type: '', text: '' });

  // Sync form fields when settings finish loading from MongoDB
  useEffect(() => {
    setFormData({
      eventName: settings.eventName || '',
      eventSubtitle: settings.eventSubtitle || '',
      eventTheme: settings.eventTheme || '',
      eventDate: settings.eventDate || '',
      eventTime: settings.eventTime || '',
      venue: settings.venue || '',
      sectorName: settings.sectorName || '',
      theme: settings.theme || 'white-green',
      headingColor: settings.headingColor || '#111827',
      contactPhone: settings.contactPhone || '',
      contactEmail: settings.contactEmail || '',
    });
    setHeroHeadingConfig({
      ...DEFAULT_HERO_HEADING_CONFIG,
      ...(settings.heroHeadingConfig || {}),
    });
  }, [settings]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSettingsNotice({ type: '', text: '' });

    const trimmedEmail = (formData.contactEmail || '').trim();
    const finalEmail = trimmedEmail || 'sofputhoorsector@gmail.com';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(finalEmail)) {
      setSettingsNotice({ type: 'error', text: 'Please enter a valid Contact Email address.' });
      return;
    }

    const trimmedPhone = (formData.contactPhone || '').trim();
    if (trimmedPhone && trimmedPhone.replace(/\D/g, '').length < 7) {
      setSettingsNotice({ type: 'error', text: 'Please enter a valid Contact Mobile Number.' });
      return;
    }

    setSavingSettings(true);

    try {
      const payload = {
        ...formData,
        contactEmail: finalEmail,
        contactPhone: trimmedPhone,
      };
      const res = await apiUpdateSettings(payload);
      if (res.success) {
        setSettingsNotice({ type: 'success', text: 'Event & site settings saved successfully!' });
        await refreshSettings();
      } else {
        setSettingsNotice({ type: 'error', text: res.message || 'Failed to save settings' });
      }
    } catch (err) {
      setSettingsNotice({ type: 'error', text: err.message || 'Server error saving settings' });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleLogoFileChange = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setSettingsNotice({ type: 'error', text: 'Logo image must be 5MB or smaller.' });
      return;
    }

    setUploadingLogo(true);
    setSettingsNotice({ type: '', text: '' });

    try {
      const res = await apiUploadLogo(file);
      if (res.success) {
        setSettingsNotice({
          type: 'success',
          text: 'Website Logo uploaded and saved persistently in MongoDB!',
        });
        await refreshSettings();
      } else {
        setSettingsNotice({ type: 'error', text: res.message || 'Failed to upload logo' });
      }
    } catch (err) {
      setSettingsNotice({ type: 'error', text: err.message || 'Upload error' });
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSetLogoUrl = async () => {
    if (!logoUrlInput.trim()) return;
    setUploadingLogo(true);
    setSettingsNotice({ type: '', text: '' });

    try {
      const res = await apiUpdateSettings({ logoUrl: logoUrlInput.trim() });
      if (res.success) {
        setLogoUrlInput('');
        setSettingsNotice({
          type: 'success',
          text: 'Website Logo URL saved across header and passes!',
        });
        await refreshSettings();
      } else {
        setSettingsNotice({ type: 'error', text: res.message || 'Failed to update logo URL' });
      }
    } catch (err) {
      setSettingsNotice({ type: 'error', text: err.message || 'Server error updating logo URL' });
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleRemoveAsset = async (field, label) => {
    setSettingsNotice({ type: '', text: '' });
    try {
      const res = await apiUpdateSettings({ [field]: '' });
      if (res.success) {
        setSettingsNotice({ type: 'success', text: `${label} removed.` });
        await refreshSettings();
      }
    } catch (err) {
      setSettingsNotice({ type: 'error', text: err.message || `Failed to remove ${label}` });
    }
  };

  const handlePosterFileChange = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setSettingsNotice({ type: 'error', text: 'Poster image must be 5MB or smaller.' });
      return;
    }

    setUploadingPoster(true);
    setSettingsNotice({ type: '', text: '' });

    try {
      const res = await apiUploadPoster(file);
      if (res.success) {
        setSettingsNotice({
          type: 'success',
          text: 'Event Poster uploaded and saved persistently in MongoDB!',
        });
        await refreshSettings();
      } else {
        setSettingsNotice({ type: 'error', text: res.message || 'Failed to upload poster' });
      }
    } catch (err) {
      setSettingsNotice({ type: 'error', text: err.message || 'Upload error' });
    } finally {
      setUploadingPoster(false);
    }
  };

  const handleHeroHeadingFileChange = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setSettingsNotice({ type: 'error', text: 'Hero Heading PNG must be 5MB or smaller.' });
      return;
    }

    setUploadingHeroHeading(true);
    setSettingsNotice({ type: '', text: '' });

    try {
      const res = await apiUploadHeroHeading(file);
      if (res.success) {
        setSettingsNotice({
          type: 'success',
          text: 'Hero Heading PNG uploaded and applied to the hero section!',
        });
        await refreshSettings();
      } else {
        setSettingsNotice({ type: 'error', text: res.message || 'Failed to upload Hero Heading PNG' });
      }
    } catch (err) {
      setSettingsNotice({ type: 'error', text: err.message || 'Upload error' });
    } finally {
      setUploadingHeroHeading(false);
    }
  };

  const handleSaveHeroHeadingConfig = async () => {
    setSavingHeroConfig(true);
    setSettingsNotice({ type: '', text: '' });
    try {
      const res = await apiUpdateSettings({ heroHeadingConfig });
      if (res.success) {
        setSettingsNotice({ type: 'success', text: 'Hero Heading layout settings saved!' });
        await refreshSettings();
      } else {
        setSettingsNotice({ type: 'error', text: res.message || 'Failed to save heading layout' });
      }
    } catch (err) {
      setSettingsNotice({ type: 'error', text: err.message || 'Server error saving heading layout' });
    } finally {
      setSavingHeroConfig(false);
    }
  };

  const handleStageFont = (e, target) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setSettingsNotice({ type: 'error', text: 'Font file must be 5MB or smaller.' });
      return;
    }
    if (target === 'ssf') setStagedSsfFont(file);
    else setStagedDivisionFont(file);
  };

  const handleUploadSingleFont = async (target) => {
    const file = target === 'ssf' ? stagedSsfFont : stagedDivisionFont;
    if (!file) return;
    setUploadingFonts(true);
    setSettingsNotice({ type: '', text: '' });
    try {
      const res =
        target === 'ssf' ? await apiUploadSsfFont(file) : await apiUploadDivisionFont(file);
      if (res.success) {
        if (target === 'ssf') setStagedSsfFont(null);
        else setStagedDivisionFont(null);
        setSettingsNotice({ type: 'success', text: res.message || 'Font uploaded and saved!' });
        await refreshSettings();
      }
    } catch (err) {
      setSettingsNotice({ type: 'error', text: err.message || 'Failed to upload font' });
    } finally {
      setUploadingFonts(false);
    }
  };

  const handleUploadBothFonts = async () => {
    if (!stagedSsfFont && !stagedDivisionFont) return;
    setUploadingFonts(true);
    setSettingsNotice({ type: '', text: '' });
    try {
      if (stagedSsfFont) await apiUploadSsfFont(stagedSsfFont);
      if (stagedDivisionFont) await apiUploadDivisionFont(stagedDivisionFont);
      setStagedSsfFont(null);
      setStagedDivisionFont(null);
      setSettingsNotice({ type: 'success', text: 'Custom division fonts uploaded and saved!' });
      await refreshSettings();
    } catch (err) {
      setSettingsNotice({ type: 'error', text: err.message || 'Failed to upload fonts' });
    } finally {
      setUploadingFonts(false);
    }
  };

  const handleResetFont = async (target) => {
    setSettingsNotice({ type: '', text: '' });
    try {
      const payload =
        target === 'ssf'
          ? { ssfFontUrl: '', ssfFontName: '', ssfFontVersion: 0 }
          : target === 'division'
          ? { divisionFontUrl: '', divisionFontName: '', divisionFontVersion: 0 }
          : {
              ssfFontUrl: '',
              ssfFontName: '',
              ssfFontVersion: 0,
              divisionFontUrl: '',
              divisionFontName: '',
              divisionFontVersion: 0,
            };
      const res = await apiUpdateSettings(payload);
      if (res.success) {
        if (target === 'ssf' || target === 'both') setStagedSsfFont(null);
        if (target === 'division' || target === 'both') setStagedDivisionFont(null);
        setSettingsNotice({ type: 'success', text: 'Font reset to default.' });
        await refreshSettings();
      }
    } catch (err) {
      setSettingsNotice({ type: 'error', text: err.message || 'Failed to reset font' });
    }
  };

  const handleChangePin = async (e) => {
    e.preventDefault();
    if (!pinForm.currentPin || !pinForm.newPin) return;

    setSavingPin(true);
    setPinNotice({ type: '', text: '' });

    try {
      const res = await apiChangePin(pinForm.currentPin, pinForm.newPin);
      if (res.success) {
        setPinNotice({ type: 'success', text: 'Admin PIN updated successfully.' });
        setPinForm({ currentPin: '', newPin: '' });
      } else {
        setPinNotice({ type: 'error', text: res.message || 'Failed to change PIN' });
      }
    } catch (err) {
      setPinNotice({ type: 'error', text: err.message || 'Error changing PIN' });
    } finally {
      setSavingPin(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="pb-4 border-b border-gray-100">
        <h2 className="text-xl font-bold text-gray-900 flex items-center">
          <Sliders className="w-5 h-5 mr-2 text-emerald-700" />
          Logo, Theme & Event Poster Settings
        </h2>
        <p className="text-xs text-gray-500 mt-0.5">
          Customize website branding, uploaded logos, event posters, theme styles, and security PIN.
        </p>
      </div>

      {/* Global Status Alert */}
      {settingsNotice.text && (
        <div
          className={`p-3.5 rounded-2xl text-xs flex items-center ${
            settingsNotice.type === 'success'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
              : 'bg-red-50 border border-red-200 text-red-800'
          }`}
        >
          {settingsNotice.type === 'success' ? (
            <Check className="w-4 h-4 mr-2 text-emerald-600 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 mr-2 text-red-600 flex-shrink-0" />
          )}
          <span>{settingsNotice.text}</span>
        </div>
      )}

      {/* SECTION 1: Brand Assets (Website Logo & Event Poster Upload) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Upload Logo Card */}
        <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <Image className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-gray-900">Website Logo</h3>
              <p className="text-[11px] text-gray-400">Updates Header, Admin bar & Ticket passes</p>
            </div>
          </div>

          <div className="flex items-center space-x-4 pt-2">
            <div className="w-20 h-20 rounded-2xl border-2 border-dashed border-gray-300 flex items-center justify-center bg-gray-50 overflow-hidden relative flex-shrink-0">
              {settings.logoUrl ? (
                <img
                  src={resolveImageUrl(settings.logoUrl)}
                  alt="Logo Preview"
                  className="w-full h-full object-contain p-1"
                />
              ) : (
                <span className="font-extrabold text-xs text-gray-400">SSF LOGO</span>
              )}
            </div>

            <div className="space-y-2 flex-1 min-w-0">
              <input
                type="file"
                ref={logoInputRef}
                onChange={handleLogoFileChange}
                accept="image/*"
                className="hidden"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  disabled={uploadingLogo}
                  className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-semibold shadow-sm transition-all disabled:opacity-50"
                >
                  {uploadingLogo ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>{uploadingLogo ? 'Uploading...' : 'Upload New Logo'}</span>
                </button>

                {settings.logoUrl && (
                  <button
                    type="button"
                    onClick={() => handleRemoveAsset('logoUrl', 'Website Logo')}
                    className="inline-flex items-center space-x-1 px-2.5 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl text-xs font-semibold transition-all"
                    title="Remove Logo"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 pt-1">
                <div className="relative flex-1">
                  <LinkIcon className="w-3 h-3 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="url"
                    value={logoUrlInput}
                    onChange={(e) => setLogoUrlInput(e.target.value)}
                    placeholder="Or paste logo image URL..."
                    className="w-full pl-7 pr-2 py-1.5 text-[11px] bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:border-emerald-500 outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSetLogoUrl}
                  disabled={uploadingLogo || !logoUrlInput.trim()}
                  className="px-2.5 py-1.5 bg-gray-800 hover:bg-black text-white rounded-lg text-[11px] font-semibold disabled:opacity-40"
                >
                  Set URL
                </button>
              </div>

              <p className="text-[10px] text-gray-400">PNG, JPG, SVG or WEBP (Max 5MB, saved in MongoDB)</p>
            </div>
          </div>
        </div>

        {/* Upload Event Poster Card */}
        <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <Image className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-gray-900">Event Poster Image</h3>
              <p className="text-[11px] text-gray-400">
                Reflected on candidate registration & ticket passes
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-2">
            <div className="w-full sm:w-44 min-h-[96px] rounded-2xl border-2 border-dashed border-gray-300 flex items-center justify-center bg-gray-50 p-1.5 overflow-hidden relative flex-shrink-0">
              {settings.posterUrl ? (
                <img
                  src={resolveImageUrl(settings.posterUrl)}
                  alt="Poster Preview"
                  className="w-auto h-auto max-w-full max-h-44 object-contain rounded-xl"
                />
              ) : (
                <span className="text-[10px] text-gray-400 text-center px-2">No Poster</span>
              )}
            </div>

            <div className="space-y-2 flex-1 min-w-0">
              <input
                type="file"
                ref={posterInputRef}
                onChange={handlePosterFileChange}
                accept="image/*"
                className="hidden"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => posterInputRef.current?.click()}
                  disabled={uploadingPoster}
                  className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-semibold shadow-sm transition-all disabled:opacity-50"
                >
                  {uploadingPoster ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>{uploadingPoster ? 'Uploading...' : 'Upload Event Poster'}</span>
                </button>

                {settings.posterUrl && (
                  <button
                    type="button"
                    onClick={() => handleRemoveAsset('posterUrl', 'Event Poster')}
                    className="inline-flex items-center space-x-1 px-2.5 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl text-xs font-semibold transition-all"
                    title="Remove Poster"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
              <p className="text-[10px] text-gray-400">Landscape or Portrait Banner (Max 5MB, saved in MongoDB)</p>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 1B: Hero Heading PNG Upload & Seamless Layout Controls */}
      <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center flex-shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-gray-900">Hero Heading PNG (Replaces NEXUS Text)</h3>
              <p className="text-[11px] text-gray-400">
                Upload a transparent PNG title logo to blend seamlessly on the dark purple hero background.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="file"
              ref={heroHeadingInputRef}
              onChange={handleHeroHeadingFileChange}
              accept=".png,.webp,.svg,image/png,image/webp,image/svg+xml"
              className="hidden"
            />
            <button
              type="button"
              onClick={() => heroHeadingInputRef.current?.click()}
              disabled={uploadingHeroHeading}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-semibold shadow-sm transition-all disabled:opacity-50"
            >
              {uploadingHeroHeading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              <span>{settings.heroHeadingImageUrl ? 'Replace Heading PNG' : 'Upload Hero Heading PNG'}</span>
            </button>

            {settings.heroHeadingImageUrl && (
              <button
                type="button"
                onClick={() => handleRemoveAsset('heroHeadingImageUrl', 'Hero Heading PNG')}
                className="inline-flex items-center space-x-1 px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-semibold transition-all"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset to Default Text</span>
              </button>
            )}
          </div>
        </div>

        {/* Live Hero Background Preview */}
        <div className="nexus-page-bg rounded-2xl p-6 text-center overflow-hidden">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.25em] text-white/90 mb-1">
            <DivisionTitle text={formData.sectorName || 'SSF OMESSERY DIVISION'} />
          </p>
          <div
            style={{
              paddingTop: `${heroHeadingConfig.verticalPadding}px`,
              paddingBottom: `${heroHeadingConfig.verticalPadding}px`,
            }}
            className={`flex ${
              heroHeadingConfig.align === 'left'
                ? 'justify-start'
                : heroHeadingConfig.align === 'right'
                ? 'justify-end'
                : 'justify-center'
            }`}
          >
            {settings.heroHeadingImageUrl ? (
              <img
                src={resolveImageUrl(settings.heroHeadingImageUrl)}
                alt="Hero Heading Preview"
                style={{
                  maxWidth: `${heroHeadingConfig.maxWidth}%`,
                  filter: getHeroHeadingFilter(heroHeadingConfig.blendMode),
                }}
                className="h-auto max-h-40 object-contain block"
              />
            ) : (
              <span className="text-4xl font-black uppercase tracking-wider nexus-hero-3d">
                {formData.eventName || 'NEXUS'}
              </span>
            )}
          </div>
          <p className="text-xs text-amber-200 italic mt-1">
            &#123; {formData.eventTheme || '"The Leaders Lab"'} &#125;
          </p>
        </div>

        {/* Size, Alignment & Contrast Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs pt-1">
          <div>
            <label className="block font-semibold text-gray-700 mb-1">
              Max Width / Scale ({heroHeadingConfig.maxWidth}%)
            </label>
            <input
              type="range"
              min={40}
              max={100}
              step={1}
              value={heroHeadingConfig.maxWidth}
              onChange={(e) =>
                setHeroHeadingConfig((prev) => ({ ...prev, maxWidth: Number(e.target.value) }))
              }
              className="w-full accent-emerald-700"
            />
          </div>

          <div>
            <label className="block font-semibold text-gray-700 mb-1">
              Vertical Padding ({heroHeadingConfig.verticalPadding}px)
            </label>
            <input
              type="range"
              min={0}
              max={48}
              step={2}
              value={heroHeadingConfig.verticalPadding}
              onChange={(e) =>
                setHeroHeadingConfig((prev) => ({
                  ...prev,
                  verticalPadding: Number(e.target.value),
                }))
              }
              className="w-full accent-emerald-700"
            />
          </div>

          <div>
            <label className="block font-semibold text-gray-700 mb-1">Alignment</label>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { val: 'left', icon: AlignLeft, label: 'Left' },
                { val: 'center', icon: AlignCenter, label: 'Center' },
                { val: 'right', icon: AlignRight, label: 'Right' },
              ].map(({ val, icon: Icon, label }) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setHeroHeadingConfig((prev) => ({ ...prev, align: val }))}
                  className={`flex items-center justify-center space-x-1 py-2 rounded-xl border font-semibold transition-all ${
                    heroHeadingConfig.align === val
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

          <div>
            <label className="block font-semibold text-gray-700 mb-1">Color / Contrast Mode</label>
            <select
              value={heroHeadingConfig.blendMode}
              onChange={(e) =>
                setHeroHeadingConfig((prev) => ({ ...prev, blendMode: e.target.value }))
              }
              className="w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-xl font-semibold text-gray-800 outline-none"
            >
              <option value="original">Original PNG</option>
              <option value="light-glow">Light Glow (Dark Bg)</option>
              <option value="crisp-white">Crisp White + Glow</option>
              <option value="subtle-shadow">Subtle Drop Shadow</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleSaveHeroHeadingConfig}
            disabled={savingHeroConfig}
            className="inline-flex items-center space-x-1.5 px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold shadow-sm transition-all disabled:opacity-50"
          >
            {savingHeroConfig ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>Save Heading Layout</span>
          </button>
        </div>
      </div>

      {/* SECTION 1C: Division Title Font Settings (Split "SSF" + Division Name) */}
      <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center flex-shrink-0">
              <Type className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-gray-900">Division Title Font Settings</h3>
              <p className="text-[11px] text-gray-400">
                Upload separate custom fonts (.woff2, .woff, .ttf, .otf) for &ldquo;SSF&rdquo; and the remaining Division Name.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(stagedSsfFont || stagedDivisionFont) && (
              <button
                type="button"
                onClick={handleUploadBothFonts}
                disabled={uploadingFonts}
                className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold shadow-sm disabled:opacity-50"
              >
                {uploadingFonts ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>Save Both Fonts</span>
              </button>
            )}
            {(settings.ssfFontUrl || settings.divisionFontUrl) && (
              <button
                type="button"
                onClick={() => handleResetFont('both')}
                className="inline-flex items-center space-x-1 px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-semibold"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Both</span>
              </button>
            )}
          </div>
        </div>

        {/* Live Side-by-Side Split Preview */}
        {(fontState?.ssfError || fontState?.divisionError) && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
            <span>{fontState.ssfError || fontState.divisionError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="nexus-page-bg rounded-2xl p-4 text-center">
            <span className="text-[10px] uppercase tracking-wider text-purple-200/75 block mb-1">
              Dark Hero Preview
            </span>
            <p className="text-sm sm:text-base font-extrabold uppercase tracking-[0.22em] text-white">
              <DivisionTitle text={formData.sectorName || 'SSF OMESSERY DIVISION'} />
            </p>
          </div>
          <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 text-center">
            <span className="text-[10px] uppercase tracking-wider text-gray-400 block mb-1">
              Light / Header Preview
            </span>
            <p className="text-sm sm:text-base font-bold text-gray-900">
              <DivisionTitle text={formData.sectorName || 'SSF OMESSERY DIVISION'} />
            </p>
          </div>
        </div>

        {/* Two Independent Font Upload Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {/* Part 1: SSF Font Upload */}
          <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200 space-y-3">
            <div>
              <h4 className="font-bold text-gray-900">1. SSF Font Upload (Prefix)</h4>
              <p className="text-[11px] text-gray-500">
                Active: <span className="font-mono font-semibold text-emerald-800">{settings.ssfFontName || 'Default System Font'}</span>
              </p>
            </div>
            <input
              ref={ssfFontInputRef}
              type="file"
              accept=".woff2,.woff,.ttf,.otf"
              onChange={(e) => handleStageFont(e, 'ssf')}
              className="hidden"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => ssfFontInputRef.current?.click()}
                className="inline-flex items-center space-x-1.5 px-3 py-2 bg-white hover:bg-gray-100 text-gray-800 border border-gray-300 rounded-xl font-semibold"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{stagedSsfFont ? stagedSsfFont.name : 'Choose SSF Font'}</span>
              </button>
              {stagedSsfFont && (
                <button
                  type="button"
                  onClick={() => handleUploadSingleFont('ssf')}
                  disabled={uploadingFonts}
                  className="inline-flex items-center space-x-1 px-3 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl font-bold disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save SSF Font</span>
                </button>
              )}
              {settings.ssfFontUrl && (
                <button
                  type="button"
                  onClick={() => handleResetFont('ssf')}
                  className="inline-flex items-center space-x-1 px-2.5 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl font-semibold"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {/* Part 2: Division Name Font Upload */}
          <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200 space-y-3">
            <div>
              <h4 className="font-bold text-gray-900">2. Division Name Font Upload (Remainder)</h4>
              <p className="text-[11px] text-gray-500">
                Active: <span className="font-mono font-semibold text-emerald-800">{settings.divisionFontName || 'Default System Font'}</span>
              </p>
            </div>
            <input
              ref={divisionFontInputRef}
              type="file"
              accept=".woff2,.woff,.ttf,.otf"
              onChange={(e) => handleStageFont(e, 'division')}
              className="hidden"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => divisionFontInputRef.current?.click()}
                className="inline-flex items-center space-x-1.5 px-3 py-2 bg-white hover:bg-gray-100 text-gray-800 border border-gray-300 rounded-xl font-semibold"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{stagedDivisionFont ? stagedDivisionFont.name : 'Choose Division Font'}</span>
              </button>
              {stagedDivisionFont && (
                <button
                  type="button"
                  onClick={() => handleUploadSingleFont('division')}
                  disabled={uploadingFonts}
                  className="inline-flex items-center space-x-1 px-3 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl font-bold disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Division Font</span>
                </button>
              )}
              {settings.divisionFontUrl && (
                <button
                  type="button"
                  onClick={() => handleResetFont('division')}
                  className="inline-flex items-center space-x-1 px-2.5 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl font-semibold"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 2: Event Details & Theme Form */}
      <form onSubmit={handleSaveSettings} className="bg-white p-6 sm:p-8 rounded-3xl border border-gray-200 shadow-sm space-y-6">
        <h3 className="text-sm font-bold text-gray-900 flex items-center">
          <Palette className="w-4 h-4 mr-1.5 text-emerald-700" />
          Event Details & Portal Theme
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          {/* Division Name */}
          <div>
            <label className="block font-semibold text-gray-700 mb-1">Division / Organization Name</label>
            <input
              type="text"
              name="sectorName"
              value={formData.sectorName}
              onChange={handleChange}
              className="w-full px-3 py-2.5 bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-emerald-200 focus:border-emerald-600 outline-none"
            />
          </div>

          {/* Event Name */}
          <div>
            <label className="block font-semibold text-gray-700 mb-1">Event Main Title</label>
            <input
              type="text"
              name="eventName"
              value={formData.eventName}
              onChange={handleChange}
              className="w-full px-3 py-2.5 bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-emerald-200 focus:border-emerald-600 outline-none"
            />
          </div>

          {/* Event Theme / Motto */}
          <div>
            <label className="block font-semibold text-gray-700 mb-1">Event Theme / Slogan</label>
            <input
              type="text"
              name="eventTheme"
              value={formData.eventTheme}
              onChange={handleChange}
              className="w-full px-3 py-2.5 bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-emerald-200 focus:border-emerald-600 outline-none"
            />
          </div>

          {/* Subtitle */}
          <div>
            <label className="block font-semibold text-gray-700 mb-1">Subtitle / Council</label>
            <input
              type="text"
              name="eventSubtitle"
              value={formData.eventSubtitle}
              onChange={handleChange}
              className="w-full px-3 py-2.5 bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-emerald-200 focus:border-emerald-600 outline-none"
            />
          </div>

          {/* Event Date */}
          <div>
            <label className="block font-semibold text-gray-700 mb-1">Event Date</label>
            <input
              type="text"
              name="eventDate"
              value={formData.eventDate}
              onChange={handleChange}
              placeholder="e.g. Sunday, 15 December 2026"
              className="w-full px-3 py-2.5 bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-emerald-200 focus:border-emerald-600 outline-none"
            />
          </div>

          {/* Event Time */}
          <div>
            <label className="block font-semibold text-gray-700 mb-1">Event Time</label>
            <input
              type="text"
              name="eventTime"
              value={formData.eventTime}
              onChange={handleChange}
              placeholder="e.g. 09:00 AM - 05:00 PM"
              className="w-full px-3 py-2.5 bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-emerald-200 focus:border-emerald-600 outline-none"
            />
          </div>

          {/* Venue */}
          <div className="sm:col-span-2">
            <label className="block font-semibold text-gray-700 mb-1">Event Venue</label>
            <input
              type="text"
              name="venue"
              value={formData.venue}
              onChange={handleChange}
              placeholder="e.g. Town Hall, Puthur, Dakshina Kannada"
              className="w-full px-3 py-2.5 bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-emerald-200 focus:border-emerald-600 outline-none"
            />
          </div>

          {/* Contact Email */}
          <div>
            <label className="block font-semibold text-gray-700 mb-1">Contact Email</label>
            <input
              type="email"
              name="contactEmail"
              value={formData.contactEmail}
              onChange={handleChange}
              placeholder="sofputhoorsector@gmail.com"
              className="w-full px-3 py-2.5 bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-emerald-200 focus:border-emerald-600 outline-none"
            />
          </div>

          {/* Contact Mobile Number */}
          <div>
            <label className="block font-semibold text-gray-700 mb-1">Contact Mobile Number</label>
            <input
              type="tel"
              name="contactPhone"
              value={formData.contactPhone}
              onChange={handleChange}
              placeholder="e.g. +91 97400 00000"
              className="w-full px-3 py-2.5 bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-emerald-200 focus:border-emerald-600 outline-none"
            />
          </div>

          {/* Main Program Heading Color */}
          <div className="sm:col-span-2">
            <label className="block font-semibold text-gray-700 mb-1.5">
              Main Program Heading Color
            </label>
            <div className="flex flex-wrap items-center gap-3 p-3 rounded-2xl border border-gray-200 bg-gray-50/70">
              <input
                type="color"
                name="headingColor"
                value={formData.headingColor || '#111827'}
                onChange={handleChange}
                className="w-10 h-10 rounded-xl border border-gray-300 cursor-pointer bg-white p-0.5"
              />
              <div className="flex-1 min-w-[140px]">
                <span className="text-xs font-mono font-bold text-gray-800 uppercase block">
                  {formData.headingColor || '#111827'}
                </span>
                <span className="text-[11px] text-gray-500">
                  Applies to the main hero heading on the public registration page
                </span>
              </div>
              <button
                type="button"
                onClick={() => setFormData((prev) => ({ ...prev, headingColor: '#111827' }))}
                className="px-3 py-1.5 bg-white hover:bg-gray-100 text-gray-700 border border-gray-300 rounded-xl text-[11px] font-semibold transition-colors"
              >
                Reset to Default
              </button>
            </div>
          </div>

          {/* Theme Palette Selection */}
          <div className="sm:col-span-2">
            <label className="block font-semibold text-gray-700 mb-1.5">
              Portal Theme Color Scheme
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { id: 'white-green', label: 'Classic White & Green', color: 'bg-emerald-800' },
                { id: 'emerald', label: 'Deep Emerald', color: 'bg-emerald-600' },
                { id: 'forest', label: 'Forest Green', color: 'bg-green-900' },
                { id: 'teal', label: 'Teal Green', color: 'bg-teal-800' },
              ].map((t) => (
                <label
                  key={t.id}
                  className={`flex items-center space-x-2 p-3 rounded-2xl border cursor-pointer transition-all ${
                    formData.theme === t.id
                      ? 'border-emerald-600 bg-emerald-50/60 ring-2 ring-emerald-200'
                      : 'border-gray-200 bg-white hover:bg-gray-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="theme"
                    value={t.id}
                    checked={formData.theme === t.id}
                    onChange={handleChange}
                    className="hidden"
                  />
                  <span className={`w-4 h-4 rounded-full ${t.color}`}></span>
                  <span className="font-semibold text-gray-800 text-xs">{t.label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={savingSettings}
          className="inline-flex items-center space-x-2 px-5 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold shadow-md transition-all disabled:opacity-50"
        >
          {savingSettings ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>Save Changes</span>
        </button>
      </form>

      {/* SECTION 3: Admin Security PIN Change */}
      <form onSubmit={handleChangePin} className="bg-white p-6 sm:p-8 rounded-3xl border border-gray-200 shadow-sm space-y-4">
        <h3 className="text-sm font-bold text-gray-900 flex items-center">
          <KeyRound className="w-4 h-4 mr-1.5 text-emerald-700" />
          Update Admin Security PIN
        </h3>
        <p className="text-xs text-gray-500">
          Change the numeric PIN required to unlock this /admin dashboard.
        </p>

        {pinNotice.text && (
          <div
            className={`p-3 rounded-xl text-xs flex items-center ${
              pinNotice.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-red-50 text-red-800 border border-red-200'
            }`}
          >
            {pinNotice.type === 'success' ? (
              <Check className="w-4 h-4 mr-2 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 mr-2 text-red-600" />
            )}
            <span>{pinNotice.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-gray-700 mb-1">Current PIN</label>
            <input
              type="password"
              inputMode="numeric"
              value={pinForm.currentPin}
              onChange={(e) => setPinForm((prev) => ({ ...prev, currentPin: e.target.value }))}
              placeholder="Enter current PIN"
              className="w-full px-3 py-2.5 bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-gray-700 mb-1">New PIN</label>
            <input
              type="password"
              inputMode="numeric"
              value={pinForm.newPin}
              onChange={(e) => setPinForm((prev) => ({ ...prev, newPin: e.target.value }))}
              placeholder="Enter new 4+ digit PIN"
              className="w-full px-3 py-2.5 bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-emerald-200 outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={savingPin || !pinForm.currentPin || !pinForm.newPin}
          className="inline-flex items-center space-x-2 px-4 py-2 bg-gray-900 hover:bg-black text-white rounded-xl text-xs font-semibold shadow-sm transition-all disabled:opacity-50"
        >
          {savingPin ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <KeyRound className="w-3.5 h-3.5" />}
          <span>Update PIN</span>
        </button>
      </form>
    </div>
  );
}
