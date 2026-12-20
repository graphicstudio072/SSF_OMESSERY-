import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiGetSettings, resolveImageUrl } from '../utils/api';

const SettingsContext = createContext(null);

export const defaultSettings = {
  eventName: 'SSF OMESSERY DIVISION SAHITYOTSAV & REPRESENTATIVE MEET 2026',
  eventSubtitle: 'Sunni Students Federation • Omessery Division Council',
  eventTheme: 'Moral Revolution for Social Reformation',
  eventDate: 'Sunday, 15 December 2026',
  eventTime: '09:00 AM - 05:00 PM',
  venue: 'Omessery, Kozhikode',
  sectorName: 'SSF OMESSERY DIVISION',
  logoUrl: '',
  posterUrl: '',
  theme: 'white-green',
  headingColor: '#111827',
  heroHeadingImageUrl: '',
  heroHeadingConfig: {
    maxWidth: 85,
    verticalPadding: 8,
    align: 'center',
    blendMode: 'light-glow',
  },
  ssfFontUrl: '',
  ssfFontName: '',
  ssfFontVersion: 0,
  divisionFontUrl: '',
  divisionFontName: '',
  divisionFontVersion: 0,
  ticketTemplateUrl: '',
  ticketTemplateConfig: {
    qr: { x: 74, y: 58, size: 22 },
    name: { x: 8, y: 42, fontSize: 28, color: '#111827', align: 'left', fontWeight: '700' },
    ticketId: { x: 8, y: 54, fontSize: 20, color: '#0F5132', align: 'left', fontWeight: '700' },
    unit: { x: 8, y: 65, fontSize: 20, color: '#374151', align: 'left', fontWeight: '600' },
    photo: {
      enabled: true,
      x: 74,
      y: 26,
      width: 20,
      height: 24,
      shape: 'rounded',
      borderWidth: 2,
      borderColor: '#FFFFFF',
    },
  },
  badgeTemplateUrl: '',
  badgeTemplateConfig: {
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
    name: { x: 50, y: 62, fontSize: 30, color: '#111827', align: 'center', fontWeight: '800' },
    unit: { x: 50, y: 73, fontSize: 20, color: '#0F5132', align: 'center', fontWeight: '700' },
    sector: { x: 50, y: 82, fontSize: 18, color: '#374151', align: 'center', fontWeight: '600' },
    role: { enabled: true, x: 50, y: 90, fontSize: 16, color: '#0F5132', align: 'center', fontWeight: '700' },
  },
  contactPhone: '+91 97400 00000',
  contactEmail: 'sofputhoorsector@gmail.com',
};

export const SettingsProvider = ({ children }) => {
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);
  const [isDBConnected, setIsDBConnected] = useState(false);
  const [error, setError] = useState(null);
  const [fontState, setFontState] = useState({
    ssfFamily: '',
    divisionFamily: '',
    ssfError: '',
    divisionError: '',
  });

  const fetchSettings = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiGetSettings();
      if (res.success && res.settings) {
        const merged = { ...defaultSettings, ...res.settings };
        setSettings(merged);
        setIsDBConnected(true);
        if (typeof document !== 'undefined' && merged.sectorName) {
          document.title = `${merged.sectorName} | ${merged.eventName || 'Registration Portal'}`;
        }
      } else {
        setIsDBConnected(false);
        setError('Unable to load portal settings from database.');
      }
    } catch (err) {
      setIsDBConnected(false);
      setError(err.message || 'Unable to connect to the server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  // Dynamically register uploaded custom fonts via FontFace API + @font-face with unique versioned names
  useEffect(() => {
    if (typeof document === 'undefined') return;
    let cancelled = false;

    const getFormat = (url, name = '') => {
      const target = `${name} ${url}`.toLowerCase();
      if (target.includes('woff2')) return 'woff2';
      if (target.includes('woff')) return 'woff';
      if (target.includes('otf') || target.includes('opentype')) return 'opentype';
      return 'truetype';
    };

    const loadSingleFont = async (url, name, version, prefix) => {
      if (!url) return { family: '', error: '' };
      const src = resolveImageUrl(url);
      const fmt = getFormat(src, name);
      const ver = version || Math.abs(src.length);
      const familyName = `${prefix}_${ver}`;

      try {
        if (typeof FontFace !== 'undefined') {
          const face = new FontFace(familyName, `url("${src}") format('${fmt}')`, {
            weight: '100 900',
            style: 'normal',
            display: 'swap',
          });
          const loadedFace = await face.load();
          if (!cancelled) {
            document.fonts.add(loadedFace);
          }
        }
        return { family: familyName, src, fmt, error: '' };
      } catch (err) {
        console.error(`[CustomFont] Failed to load ${prefix} (${name}):`, err);
        return {
          family: '',
          src,
          fmt,
          error: `Could not load font "${name || prefix}": ${err.message || 'Invalid font file'}`,
        };
      }
    };

    const applyFonts = async () => {
      const [ssfRes, divRes] = await Promise.all([
        loadSingleFont(
          settings.ssfFontUrl,
          settings.ssfFontName,
          settings.ssfFontVersion,
          'SSFPrefixFont'
        ),
        loadSingleFont(
          settings.divisionFontUrl,
          settings.divisionFontName,
          settings.divisionFontVersion,
          'SSFDivisionFont'
        ),
      ]);

      if (cancelled) return;

      // Also inject @font-face CSS rule as backup with full weight range
      const styleId = 'ssf-custom-fonts';
      let styleEl = document.getElementById(styleId);
      if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = styleId;
        document.head.appendChild(styleEl);
      }

      const rules = [];
      if (ssfRes.family && ssfRes.src) {
        rules.push(
          `@font-face { font-family: '${ssfRes.family}'; src: url("${ssfRes.src}") format('${ssfRes.fmt}'); font-weight: 100 900; font-style: normal; font-display: swap; }`
        );
      }
      if (divRes.family && divRes.src) {
        rules.push(
          `@font-face { font-family: '${divRes.family}'; src: url("${divRes.src}") format('${divRes.fmt}'); font-weight: 100 900; font-style: normal; font-display: swap; }`
        );
      }
      styleEl.textContent = rules.join('\n');

      if (document.fonts?.ready) {
        await document.fonts.ready.catch(() => {});
      }

      if (!cancelled) {
        setFontState({
          ssfFamily: ssfRes.family,
          divisionFamily: divRes.family,
          ssfError: ssfRes.error,
          divisionError: divRes.error,
        });
      }
    };

    applyFonts();

    return () => {
      cancelled = true;
    };
  }, [
    settings.ssfFontUrl,
    settings.ssfFontName,
    settings.ssfFontVersion,
    settings.divisionFontUrl,
    settings.divisionFontName,
    settings.divisionFontVersion,
  ]);

  return (
    <SettingsContext.Provider
      value={{
        settings,
        loading,
        isLoading: loading,
        isDBConnected,
        error,
        fontState,
        refreshSettings: fetchSettings,
        retryFetch: fetchSettings,
        resolveImageUrl,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
};
