import React, { useState, useRef, useEffect } from 'react';
import { useSettings } from '../context/SettingsContext';
import DivisionTitle from './DivisionTitle';
import {
  Calendar,
  MapPin,
  Menu,
  User,
  Link2,
  Check,
  Lock,
  ShieldCheck,
  X,
  Ticket,
  Search,
  Sparkles,
} from 'lucide-react';

export default function Header({
  isAdmin = false,
  onToggleDrawer,
  onCopyAdminLink,
  onLogout,
  copySuccess,
  onJumpToRegister,
  onJumpToLookup,
}) {
  const { settings, resolveImageUrl } = useSettings();
  const [profileOpen, setProfileOpen] = useState(false);
  const [publicMenuOpen, setPublicMenuOpen] = useState(false);
  const profileRef = useRef(null);
  const publicMenuRef = useRef(null);

  useEffect(() => {
    if (!profileOpen && !publicMenuOpen) return;

    const handleClickOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
      if (publicMenuRef.current && !publicMenuRef.current.contains(e.target)) {
        setPublicMenuOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setProfileOpen(false);
        setPublicMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [profileOpen, publicMenuOpen]);

  // Theme-aware Admin Header Bar
  if (isAdmin) {
    const adminThemeStyles = {
      'white-green': {
        bar: 'bg-white/95 border-emerald-100 text-gray-900 shadow-sm',
        menuBtn: 'text-gray-700 hover:text-emerald-800 hover:bg-emerald-50 border-gray-200 hover:border-emerald-200',
        title: 'text-gray-900',
        subtitle: 'text-emerald-800/80',
        badge: 'bg-emerald-100 text-emerald-800 border-emerald-300',
        profileOpen: 'bg-emerald-800 text-white border-emerald-800 ring-4 ring-emerald-100',
        profileClosed: 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100',
      },
      emerald: {
        bar: 'bg-emerald-900/95 border-emerald-700/50 text-white shadow-lg shadow-emerald-950/25',
        menuBtn: 'text-emerald-100 hover:text-white bg-white/10 hover:bg-white/20 border-white/15',
        title: 'text-white',
        subtitle: 'text-emerald-200',
        badge: 'bg-emerald-400/20 text-emerald-100 border-emerald-300/30',
        profileOpen: 'bg-emerald-600 text-white border-emerald-400 ring-4 ring-emerald-400/25',
        profileClosed: 'bg-white/10 text-emerald-100 border-white/15 hover:bg-white/20 hover:text-white',
      },
      forest: {
        bar: 'bg-green-950/95 border-green-800/50 text-white shadow-lg shadow-black/25',
        menuBtn: 'text-green-100 hover:text-white bg-white/10 hover:bg-white/20 border-white/15',
        title: 'text-white',
        subtitle: 'text-green-200',
        badge: 'bg-green-400/20 text-green-100 border-green-300/30',
        profileOpen: 'bg-green-700 text-white border-green-500 ring-4 ring-green-400/25',
        profileClosed: 'bg-white/10 text-green-100 border-white/15 hover:bg-white/20 hover:text-white',
      },
      teal: {
        bar: 'bg-teal-900/95 border-teal-700/50 text-white shadow-lg shadow-teal-950/25',
        menuBtn: 'text-teal-100 hover:text-white bg-white/10 hover:bg-white/20 border-white/15',
        title: 'text-white',
        subtitle: 'text-teal-200',
        badge: 'bg-teal-400/20 text-teal-100 border-teal-300/30',
        profileOpen: 'bg-teal-600 text-white border-teal-400 ring-4 ring-teal-400/25',
        profileClosed: 'bg-white/10 text-teal-100 border-white/15 hover:bg-white/20 hover:text-white',
      },
      purple: {
        bar: 'bg-[#2a0845]/95 border-white/15 text-white shadow-lg shadow-black/25',
        menuBtn: 'text-purple-100 hover:text-white bg-white/10 hover:bg-white/20 border-white/15',
        title: 'text-white',
        subtitle: 'text-purple-200',
        badge: 'bg-pink-500/20 text-pink-200 border-pink-400/30',
        profileOpen: 'bg-pink-600 text-white border-pink-400 ring-4 ring-pink-500/25',
        profileClosed: 'bg-white/10 text-pink-200 border-white/15 hover:bg-white/20 hover:text-white',
      },
      dark: {
        bar: 'bg-gray-950/95 border-white/10 text-white shadow-lg shadow-black/25',
        menuBtn: 'text-gray-200 hover:text-white bg-white/10 hover:bg-white/20 border-white/15',
        title: 'text-white',
        subtitle: 'text-gray-300',
        badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30',
        profileOpen: 'bg-emerald-600 text-white border-emerald-500 ring-4 ring-emerald-500/25',
        profileClosed: 'bg-white/10 text-emerald-300 border-white/15 hover:bg-white/20 hover:text-white',
      },
    };

    const t = adminThemeStyles[settings.theme] || adminThemeStyles.dark;

    return (
      <header className={`sticky top-0 z-40 backdrop-blur-md border-b transition-all ${t.bar}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between py-2.5 sm:py-3 gap-2.5 sm:gap-3 flex-nowrap">
            <div className="flex items-center space-x-2.5 sm:space-x-3 min-w-0 flex-1">
              {onToggleDrawer && (
                <button
                  type="button"
                  onClick={onToggleDrawer}
                  aria-label="Open navigation menu"
                  className={`w-10 h-10 rounded-xl flex items-center justify-center border transition-colors touch-manipulation flex-shrink-0 ${t.menuBtn}`}
                >
                  <Menu className="w-5 h-5" />
                </button>
              )}

              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-700 to-emerald-950 flex items-center justify-center text-white shadow-md shadow-emerald-950/40 ring-1 ring-white/20 overflow-hidden flex-shrink-0">
                {settings.logoUrl ? (
                  <img
                    src={resolveImageUrl(settings.logoUrl)}
                    alt="SSF Logo"
                    className="w-full h-full object-contain p-0.5"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center font-black tracking-tighter leading-none">
                    <span className="text-[11px] text-emerald-300 font-extrabold leading-none">SSF</span>
                    <span className="text-[7px] text-emerald-100 tracking-wider font-semibold uppercase mt-0.5">
                      Omessery
                    </span>
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center space-x-2 min-w-0">
                  <h1 className={`text-sm sm:text-lg font-bold leading-tight truncate ${t.title}`}>
                    <DivisionTitle text={settings.sectorName || 'SSF OMESSERY DIVISION'} slot="header" />
                  </h1>
                  <span className={`hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border flex-shrink-0 ${t.badge}`}>
                    Admin Portal
                  </span>
                </div>
                <p className={`text-[11px] sm:text-xs font-medium truncate ${t.subtitle}`}>
                  {settings.eventSubtitle || 'Become Life • ജീവിതമാവുക'}
                </p>
              </div>
            </div>

            <div className="relative flex-shrink-0" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileOpen((prev) => !prev)}
                aria-label="Admin profile and actions"
                aria-expanded={profileOpen}
                className={`w-10 h-10 rounded-xl flex items-center justify-center border transition-all shadow-sm touch-manipulation flex-shrink-0 ${
                  profileOpen ? t.profileOpen : t.profileClosed
                }`}
              >
                <User className="w-5 h-5" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-60 bg-white rounded-2xl shadow-xl border border-emerald-100 py-2 z-50">
                  <div className="px-4 py-2.5 border-b border-gray-100 flex items-center space-x-2.5">
                    <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center flex-shrink-0">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-gray-900 truncate">Admin Portal</p>
                      <p className="text-[11px] text-emerald-700 font-medium">Authenticated Session</p>
                    </div>
                  </div>

                  <div className="p-1.5 space-y-1">
                    {onCopyAdminLink && (
                      <button
                        type="button"
                        onClick={onCopyAdminLink}
                        className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold text-gray-700 hover:bg-emerald-50 hover:text-emerald-900 transition-colors"
                      >
                        <span className="flex items-center space-x-2.5">
                          {copySuccess ? (
                            <Check className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <Link2 className="w-4 h-4 text-emerald-700" />
                          )}
                          <span>{copySuccess ? 'Link Copied!' : 'Copy Admin Link'}</span>
                        </span>
                      </button>
                    )}

                    {onLogout && (
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          onLogout();
                        }}
                        className="w-full flex items-center space-x-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-red-700 hover:bg-red-50 transition-colors"
                      >
                        <Lock className="w-4 h-4" />
                        <span>Lock</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>
    );
  }

  // Public Translucent Dark Purple-Magenta Header (NO Admin links or clues)
  return (
    <header className="sticky top-0 z-40 bg-[#2a0845]/75 backdrop-blur-xl border-b border-white/15 shadow-lg shadow-black/20 transition-all">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between py-3 gap-3 flex-nowrap">
          {/* Left: Green-Teal SSF Emblem + Title & Malayalam/English Subtitle */}
          <div className="flex items-center space-x-3 min-w-0 flex-1">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center text-white shadow-md shadow-teal-500/25 ring-1 ring-white/25 overflow-hidden flex-shrink-0">
              {settings.logoUrl ? (
                <img
                  src={resolveImageUrl(settings.logoUrl)}
                  alt="SSF Emblem"
                  className="w-full h-full object-contain p-0.5"
                />
              ) : (
                <div className="flex flex-col items-center justify-center font-black tracking-tighter leading-none">
                  <span className="text-[11px] text-white font-extrabold leading-none">SSF</span>
                  <span className="text-[6px] text-teal-100 tracking-wider font-semibold uppercase mt-0.5">
                    Omessery
                  </span>
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <h1 className="text-sm sm:text-base font-extrabold text-white tracking-wide leading-tight truncate">
                <DivisionTitle text={settings.sectorName || 'SSF OMESSERY DIVISION'} slot="header" />
              </h1>
              <p className="text-[11px] sm:text-xs text-purple-200/90 font-medium truncate">
                {settings.eventSubtitle || 'Become Life • ജീവിതമാവുക'}
              </p>
            </div>
          </div>

          {/* Right: Event Quick Pills (Desktop) + Rounded Glass Hamburger Button (Public Nav Only) */}
          <div className="flex items-center space-x-2.5 flex-shrink-0" ref={publicMenuRef}>
            <div className="hidden md:flex items-center space-x-2 text-xs font-medium">
              <span className="inline-flex items-center text-cyan-100 bg-white/10 px-3 py-1.5 rounded-full border border-white/15 backdrop-blur-md">
                <Calendar className="w-3.5 h-3.5 mr-1.5 text-cyan-300" />
                {settings.eventDate || '25 Dec 2026'}
              </span>
              <span className="inline-flex items-center text-pink-100 bg-white/10 px-3 py-1.5 rounded-full border border-white/15 backdrop-blur-md">
                <MapPin className="w-3.5 h-3.5 mr-1.5 text-pink-300" />
                {settings.venue ? settings.venue.split(',')[0] : 'Omessery'}
              </span>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setPublicMenuOpen((prev) => !prev)}
                aria-label="Open event menu"
                aria-expanded={publicMenuOpen}
                className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 backdrop-blur-md flex items-center justify-center text-white shadow-sm transition-all touch-manipulation"
              >
                {publicMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>

              {publicMenuOpen && (
                <div className="absolute right-0 mt-2.5 w-56 rounded-2xl bg-[#2a0845]/95 backdrop-blur-xl border border-white/20 shadow-2xl py-2 z-50 text-white">
                  <div className="px-4 py-2 border-b border-white/10">
                    <p className="text-[10px] uppercase tracking-widest text-cyan-300 font-bold">
                      Event Navigation
                    </p>
                  </div>
                  <div className="p-1.5 space-y-1 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => {
                        setPublicMenuOpen(false);
                        onJumpToRegister?.();
                      }}
                      className="w-full flex items-center space-x-2.5 px-3 py-2.5 rounded-xl hover:bg-white/10 text-left transition-colors"
                    >
                      <Ticket className="w-4 h-4 text-pink-400" />
                      <span>Delegate Registration</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPublicMenuOpen(false);
                        onJumpToLookup?.();
                      }}
                      className="w-full flex items-center space-x-2.5 px-3 py-2.5 rounded-xl hover:bg-white/10 text-left transition-colors"
                    >
                      <Search className="w-4 h-4 text-cyan-300" />
                      <span>Find My Ticket</span>
                    </button>
                    <div className="px-3 py-2 text-[11px] text-purple-200/80 flex items-center space-x-2 border-t border-white/10 mt-1 pt-2">
                      <Sparkles className="w-3.5 h-3.5 text-amber-300 flex-shrink-0" />
                      <span className="truncate">{settings.venue || 'Omessery'}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
