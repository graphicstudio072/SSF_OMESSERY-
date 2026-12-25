import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiGetSettings, resolveImageUrl } from '../utils/api';

const SettingsContext = createContext(null);

export const defaultSettings = {
  eventName: 'SSF OMESSERY DIVISION SAHITYOTSAV & REPRESENTATIVE MEET 2026',
  eventSubtitle: 'Sunni Students Federation • Omessery Division Council',
  eventTheme: 'Moral Revolution for Social Reformation',
  eventDate: 'Sunday, 15 December 2026',
  eventTime: '09:00 AM - 05:00 PM',
  countdownTarget: '',
  closeOnCountdownExpire: false,
  posterShuffleInterval: 4,
  venue: 'Omessery, Kozhikode',
  sectorName: 'SSF OMESSERY DIVISION',
  logoUrl: '',
  logoScale: 1,
  posterUrl: '',
  posters: [],
  theme: 'white-green',
  headingColor: '#111827',
  heroHeadingImageUrl: '',
  heroHeadingConfig: {
    maxWidth: 85,
    verticalPadding: 8,
    align: 'center',
    blendMode: 'light-glow',
  },
  divisionTitleImageUrl: '',
  divisionTitleScale: 100,
  ticketTemplateUrl: '',
  ticketTemplateConfig: {
    qr: { enabled: true, x: 74, y: 58, size: 22 },
    name: { enabled: true, x: 8, y: 42, fontSize: 28, color: '#111827', align: 'left', fontWeight: '700' },
    ticketId: { enabled: true, x: 8, y: 54, fontSize: 20, color: '#0F5132', align: 'left', fontWeight: '700' },
    unit: { enabled: true, x: 8, y: 65, fontSize: 20, color: '#374151', align: 'left', fontWeight: '600' },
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
  badgeTemplateType: 'image',
  badgeTemplatePdfPage: 1,
  badgeTemplatePdfPageCount: 1,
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
    name: { enabled: true, x: 50, y: 62, fontSize: 30, color: '#111827', align: 'center', fontWeight: '800' },
    unit: { enabled: true, x: 50, y: 73, fontSize: 20, color: '#0F5132', align: 'center', fontWeight: '700' },
    sector: { enabled: true, x: 50, y: 82, fontSize: 18, color: '#374151', align: 'center', fontWeight: '600' },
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

  return (
    <SettingsContext.Provider
      value={{
        settings,
        loading,
        isLoading: loading,
        isDBConnected,
        error,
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
