import React, { useState, useRef, useEffect } from 'react';
import { useSettings } from '../context/SettingsContext';
import DivisionTitle from './DivisionTitle';
import SsfLogo from './SsfLogo';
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

  // Unified dark purple/indigo Admin Header matching the sidebar theme
  if (isAdmin) {
    const t = {
      bar: 'bg-[#1e0a36]/95 border-white/10 text-white shadow-lg shadow-black/25',
      menuBtn: 'text-purple-100 hover:text-white bg-white/10 hover:bg-white/20 border-white/15',
      title: 'text-white',
      subtitle: 'text-purple-200/85',
      badge: 'bg-purple-500/20 text-purple-100 border-purple-400/30',
      profileOpen: 'bg-fuchsia-600 text-white border-fuchsia-400 ring-4 ring-fuchsia-500/25',
      profileClosed: 'bg-white/10 text-purple-100 border-white/15 hover:bg-white/20 hover:text-white',
    };

    return (
      <header className={`sticky top-0 z-40 backdrop-blur-md border-b transition-all ${t.bar}`}>
        <div className="w-full px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between py-2.5 sm:py-3 gap-2.5 sm:gap-3 flex-nowrap">
            <div className="flex items-center space-x-2.5 sm:space-x-3 min-w-0 flex-1">
              {onToggleDrawer && (
                <button
                  type="button"
                  onClick={onToggleDrawer}
                  aria-label="Open navigation menu"
                  className={`lg:hidden w-10 h-10 rounded-xl flex items-center justify-center border transition-colors touch-manipulation flex-shrink-0 ${t.menuBtn}`}
                >
                  <Menu className="w-5 h-5" />
                </button>
              )}

              <SsfLogo
                className="w-10 h-10 rounded-xl shadow-md shadow-emerald-950/40 ring-1 ring-white/20"
                fallbackBg="bg-gradient-to-br from-emerald-700 to-emerald-950"
                alt="SSF Logo"
              />

              <div className="min-w-0 flex-1">
                <div className="flex items-center space-x-2 min-w-0">
                  <h1 className={`text-sm sm:text-lg font-bold leading-tight truncate ${t.title}`}>
                    <DivisionTitle text={settings.sectorName || 'SSF OMESSERY DIVISION'} slot="header" />
                  </h1>
                  <span className={`hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border flex-shrink-0 ${t.badge}`}>
                    Admin Console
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
            <SsfLogo
              className="w-10 h-10 rounded-xl shadow-md shadow-teal-500/25 ring-1 ring-white/25"
              fallbackBg="bg-gradient-to-br from-emerald-500 to-teal-700"
              alt="SSF Emblem"
            />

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
