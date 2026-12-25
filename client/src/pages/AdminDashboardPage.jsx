import React, { useState, useEffect, Suspense, lazy } from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import PinModal from '../components/PinModal';
import DivisionTitle from '../components/DivisionTitle';
import SsfLogo from '../components/SsfLogo';

// Lazy-load heavy Admin sub-views so initial /admin paint is fast
const UnitsManagementTab = lazy(() => import('../tabs/UnitsManagementTab'));
const QrCheckInTab = lazy(() => import('../tabs/QrCheckInTab'));
const AttendanceReportTab = lazy(() => import('../tabs/AttendanceReportTab'));
const CandidatesListTab = lazy(() => import('../tabs/CandidatesListTab'));
const SettingsTab = lazy(() => import('../tabs/SettingsTab'));
const TicketTemplateTab = lazy(() => import('../tabs/TicketTemplateTab'));
const BadgeTemplateTab = lazy(() => import('../tabs/BadgeTemplateTab'));
const FormBuilderTab = lazy(() => import('../tabs/FormBuilderTab'));
const EventsTab = lazy(() => import('../tabs/EventsTab'));
const WhatsAppRemindersTab = lazy(() => import('../tabs/WhatsAppRemindersTab'));
const BadgeExportTab = lazy(() => import('../tabs/BadgeExportTab'));
const TicketsExportTab = lazy(() => import('../tabs/TicketsExportTab'));

function TabSkeleton() {
  return (
    <div className="space-y-4 animate-pulse py-4" aria-label="Loading section">
      <div className="h-6 w-48 rounded-lg bg-purple-100/80" />
      <div className="h-4 w-72 rounded bg-gray-100" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
        <div className="h-24 rounded-2xl bg-gray-100" />
        <div className="h-24 rounded-2xl bg-gray-100" />
        <div className="h-24 rounded-2xl bg-gray-100" />
      </div>
      <div className="h-56 rounded-2xl bg-gray-50 border border-gray-100" />
    </div>
  );
}
import { useSettings } from '../context/SettingsContext';
import {
  apiVerifySession,
  getAdminToken,
  clearAdminToken,
} from '../utils/api';
import {
  Building2,
  QrCode,
  BarChart3,
  Users,
  Sliders,
  LayoutTemplate,
  BadgeCheck,
  ClipboardList,
  CalendarPlus,
  Check,
  X,
  ChevronRight,
  ChevronDown,
  FolderKanban,
  Layers,
  MessageSquare,
  Download,
  Printer,
  Ticket,
} from 'lucide-react';

export default function AdminDashboardPage() {
  const { settings, isLoading: settingsLoading } = useSettings();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [activeTab, setActiveTab] = useState('units');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [copySuccess, setCopySuccess] = useState(false);
  // Collapsible sidebar dropdown states
  // "Events & Forms" MUST stay collapsed by default on load
  const [eventsFormsOpen, setEventsFormsOpen] = useState(false);
  // "Templates" auto-expands whenever a template sub-item is active
  const [templatesOpen, setTemplatesOpen] = useState(false);
  // "Export" auto-expands when Badge Export is active
  const [exportOpen, setExportOpen] = useState(false);

  useEffect(() => {
    if (activeTab === 'ticket-template' || activeTab === 'badge-template') {
      setTemplatesOpen(true);
    }
    if (activeTab === 'badge-export' || activeTab === 'tickets-export') {
      setExportOpen(true);
    }
  }, [activeTab]);

  // Check existing token on mount
  useEffect(() => {
    const checkSession = async () => {
      const token = getAdminToken();
      if (!token) {
        setIsAuthenticated(false);
        setCheckingAuth(false);
        return;
      }

      try {
        const res = await apiVerifySession();
        if (res.success && res.valid) {
          setIsAuthenticated(true);
        } else {
          clearAdminToken();
          setIsAuthenticated(false);
        }
      } catch (err) {
        clearAdminToken();
        setIsAuthenticated(false);
      } finally {
        setCheckingAuth(false);
      }
    };

    checkSession();
  }, []);

  // Close mobile drawer on Escape key
  useEffect(() => {
    if (!drawerOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [drawerOpen]);

  const handleCopyAdminLink = () => {
    const adminUrl = window.location.origin + '/admin';
    navigator.clipboard.writeText(adminUrl);
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 2500);
  };

  const handleLogout = () => {
    clearAdminToken();
    setDrawerOpen(false);
    setIsAuthenticated(false);
  };

  // Minimal unobtrusive spinner while checking session or loading initial DB settings
  if (checkingAuth || settingsLoading) {
    return (
      <div className="min-h-screen bg-[#1e0a36] flex items-center justify-center">
        <div
          aria-label="Loading"
          className="w-8 h-8 rounded-full border-2 border-purple-400/30 border-t-pink-400 animate-spin"
        />
      </div>
    );
  }

  // If not authenticated, render PIN lock modal
  if (!isAuthenticated && !checkingAuth) {
    return <PinModal onAuthenticated={() => setIsAuthenticated(true)} />;
  }

  const navGroups = [
    {
      type: 'item',
      id: 'units',
      label: 'Sectors Management',
      subtitle: 'Add, edit & remove sectors',
      icon: Building2,
    },
    {
      type: 'item',
      id: 'scanner',
      label: 'QR Scanner & Check-In',
      subtitle: 'Gate scan & manual verify',
      icon: QrCode,
    },
    {
      type: 'item',
      id: 'reports',
      label: 'Attendance & Reports',
      subtitle: 'Turnout & WhatsApp share',
      icon: BarChart3,
    },
    {
      type: 'item',
      id: 'candidates',
      label: 'Candidate Roster',
      subtitle: 'Delegates, badges & export',
      icon: Users,
    },
    {
      type: 'item',
      id: 'whatsapp',
      label: 'WhatsApp Reminders',
      subtitle: 'QR link & 24h auto-send',
      icon: MessageSquare,
    },
    {
      type: 'group',
      key: 'events-forms',
      label: 'Events & Forms',
      subtitle: 'Event links & form builder',
      icon: FolderKanban,
      isOpen: eventsFormsOpen,
      onToggle: () => setEventsFormsOpen((prev) => !prev),
      children: [
        {
          id: 'events',
          label: 'Event & Links',
          subtitle: 'Create events & share URLs',
          icon: CalendarPlus,
        },
        {
          id: 'form-builder',
          label: 'Form Builder',
          subtitle: 'Customize fields & layout',
          icon: ClipboardList,
        },
      ],
    },
    {
      type: 'group',
      key: 'templates',
      label: 'Templates',
      subtitle: 'Ticket & badge designs',
      icon: Layers,
      isOpen: templatesOpen,
      onToggle: () => setTemplatesOpen((prev) => !prev),
      children: [
        {
          id: 'ticket-template',
          label: 'Ticket Template Settings',
          subtitle: 'Pass background & placement',
          icon: LayoutTemplate,
        },
        {
          id: 'badge-template',
          label: 'Badge Template Design',
          subtitle: 'ID badge layout & photo',
          icon: BadgeCheck,
        },
      ],
    },
    {
      type: 'group',
      key: 'export',
      label: 'Export',
      subtitle: 'Print sheets & downloads',
      icon: Download,
      isOpen: exportOpen,
      onToggle: () => setExportOpen((prev) => !prev),
      children: [
        {
          id: 'badge-export',
          label: 'Badge Export',
          subtitle: 'A3 layouts (2×3, 3×3, custom)',
          icon: Printer,
        },
        {
          id: 'tickets-export',
          label: 'All Tickets Export',
          subtitle: 'PDF table & CSV spreadsheet',
          icon: Ticket,
        },
      ],
    },
    {
      type: 'item',
      id: 'settings',
      label: 'Logo, Theme & Posters',
      subtitle: 'Branding, contact & PIN',
      icon: Sliders,
    },
  ];

  const handleSelectTab = (tabId) => {
    setActiveTab(tabId);
    setDrawerOpen(false);
  };

  const renderSidebarContent = (showCloseButton = false, variant = 'desktop') => (
    <div className="h-full flex flex-col bg-gradient-to-b from-[#1e0a36] via-[#260e45] to-[#1a0730] text-white border-r border-white/10">
      {/* Brand header shown only inside the mobile slide-out drawer (desktop uses the single unified top header) */}
      {variant === 'mobile' && (
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-center space-x-3 min-w-0">
            <SsfLogo
              className="w-9 h-9 rounded-xl border border-white/20 shadow-inner"
              fallbackBg="bg-white/10"
              fallbackCompact
              alt="SSF Logo"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold tracking-wide truncate text-white">
                <DivisionTitle text={settings.sectorName || 'SSF OMESSERY DIVISION'} slot="drawer" />
              </p>
              <p className="text-[10px] text-purple-300 uppercase tracking-widest font-semibold">
                Admin Console
              </p>
            </div>
          </div>

          {showCloseButton && (
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close navigation menu"
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors touch-manipulation"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Navigation Items */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-1" aria-label="Admin Navigation">
        {navGroups.map((entry) => {
          if (entry.type === 'item') {
            const Icon = entry.icon;
            const isActive = activeTab === entry.id;
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => handleSelectTab(entry.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition-all touch-manipulation group ${
                  isActive
                    ? 'bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 text-white shadow-lg shadow-purple-950/50 ring-1 ring-white/20'
                    : 'text-purple-100/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <div className="flex items-center space-x-3 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-white/5 text-purple-300 group-hover:bg-white/15 group-hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-bold block truncate">{entry.label}</span>
                    <span
                      className={`text-[10px] block truncate ${
                        isActive ? 'text-purple-100/90' : 'text-purple-300/65'
                      }`}
                    >
                      {entry.subtitle}
                    </span>
                  </div>
                </div>
                <ChevronRight
                  className={`w-3.5 h-3.5 flex-shrink-0 transition-transform ${
                    isActive
                      ? 'text-white translate-x-0.5'
                      : 'text-purple-400/40 group-hover:text-purple-200'
                  }`}
                />
              </button>
            );
          }

          const GroupIcon = entry.icon;
          const hasActiveChild = entry.children.some((child) => child.id === activeTab);
          const groupPanelId = `sidebar-group-${variant}-${entry.key}`;

          return (
            <div key={entry.key} className="space-y-1">
              <button
                type="button"
                onClick={entry.onToggle}
                aria-expanded={entry.isOpen}
                aria-controls={groupPanelId}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition-all touch-manipulation group ${
                  hasActiveChild
                    ? 'bg-white/15 text-white ring-1 ring-white/20'
                    : 'text-purple-100/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                <div className="flex items-center space-x-3 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors ${
                      hasActiveChild
                        ? 'bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-sm'
                        : 'bg-white/5 text-purple-300 group-hover:bg-white/15 group-hover:text-white'
                    }`}
                  >
                    <GroupIcon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-bold block truncate">{entry.label}</span>
                    <span className="text-[10px] block truncate text-purple-300/70">
                      {entry.subtitle}
                    </span>
                  </div>
                </div>
                <ChevronDown
                  className={`w-4 h-4 flex-shrink-0 transition-transform duration-200 ${
                    entry.isOpen ? 'rotate-180 text-white' : 'text-purple-300/70'
                  }`}
                />
              </button>

              {entry.isOpen && (
                <div
                  id={groupPanelId}
                  className="pl-3.5 ml-4 border-l border-white/20 space-y-1 py-1"
                >
                  {entry.children.map((child) => {
                    const ChildIcon = child.icon;
                    const isChildActive = activeTab === child.id;
                    return (
                      <button
                        key={child.id}
                        type="button"
                        onClick={() => handleSelectTab(child.id)}
                        className={`w-full flex items-center space-x-2.5 px-3 py-2 rounded-xl text-left transition-all touch-manipulation ${
                          isChildActive
                            ? 'bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 text-white shadow-md shadow-purple-950/50 ring-1 ring-white/20'
                            : 'text-purple-100/80 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <ChildIcon
                          className={`w-3.5 h-3.5 flex-shrink-0 ${
                            isChildActive ? 'text-white' : 'text-purple-300'
                          }`}
                        />
                        <span className="text-xs font-semibold truncate">{child.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Sidebar Footer */}
      <div className="px-4 py-3 border-t border-white/10 text-[10px] text-purple-300/70 text-center">
        Become Life • ജീവിതമാവുക
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f2f9] text-slate-900">
      {/* Top Header */}
      <Header
        isAdmin={true}
        onToggleDrawer={() => setDrawerOpen((prev) => !prev)}
        onCopyAdminLink={handleCopyAdminLink}
        onLogout={handleLogout}
        copySuccess={copySuccess}
      />

      {/* Mobile / Tablet Slide-out Navigation Drawer (< lg only) */}
      <div
        className={`fixed inset-0 z-50 lg:hidden transition-opacity duration-200 ${
          drawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!drawerOpen}
      >
        <div
          className="fixed inset-0 bg-[#140525]/65 backdrop-blur-xs"
          onClick={() => setDrawerOpen(false)}
        />
        <aside
          className={`fixed top-0 left-0 bottom-0 w-72 sm:w-80 max-w-[85vw] shadow-2xl transform transition-transform duration-250 ease-out ${
            drawerOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {renderSidebarContent(true, 'mobile')}
        </aside>
      </div>

      {/* Full-Width Desktop Shell: Persistent Left Sidebar + Expanding Content Area */}
      <div className="flex-1 flex w-full min-h-0">
        {/* Permanent Left Sidebar on Desktop/Laptop (>= 1024px) */}
        <aside className="hidden lg:block w-64 xl:w-72 flex-shrink-0 sticky top-[65px] h-[calc(100vh-65px)] shadow-xl shadow-purple-950/10 z-20">
          {renderSidebarContent(false, 'desktop')}
        </aside>

        {/* Main Expanding Content Area */}
        <div className="flex-1 min-w-0 flex flex-col">
          <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
            {/* Full-width Tab Content Card */}
            <div className="w-full bg-white rounded-3xl p-4 sm:p-6 lg:p-8 shadow-[0_8px_30px_-10px_rgba(88,28,135,0.12)] border border-purple-100 min-h-[540px]">
              <Suspense fallback={<TabSkeleton />}>
                {activeTab === 'units' && <UnitsManagementTab />}
                {activeTab === 'scanner' && <QrCheckInTab />}
                {activeTab === 'reports' && <AttendanceReportTab />}
                {activeTab === 'whatsapp' && <WhatsAppRemindersTab />}
                {activeTab === 'candidates' && <CandidatesListTab />}
                {activeTab === 'settings' && <SettingsTab />}
                {activeTab === 'events' && <EventsTab />}
                {activeTab === 'form-builder' && <FormBuilderTab />}
                {activeTab === 'ticket-template' && <TicketTemplateTab />}
                {activeTab === 'badge-template' && <BadgeTemplateTab />}
                {activeTab === 'badge-export' && <BadgeExportTab />}
                {activeTab === 'tickets-export' && <TicketsExportTab />}
              </Suspense>
            </div>
          </main>

          <Footer />
        </div>
      </div>

      {/* Copy link floating feedback toast */}
      {copySuccess && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#2a0845] text-white text-xs px-4 py-2.5 rounded-2xl shadow-xl border border-purple-400/30 flex items-center space-x-2">
          <Check className="w-4 h-4 text-pink-300" />
          <span>Admin URL copied to clipboard!</span>
        </div>
      )}
    </div>
  );
}
