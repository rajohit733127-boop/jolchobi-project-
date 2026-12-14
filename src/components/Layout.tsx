import React, {useEffect, useState} from 'react';
import {Link, NavLink, useLocation} from 'react-router-dom';
import {AnimatePresence, motion} from 'motion/react';
import {
  BarChart3,
  CloudRain,
  FileText,
  GitCompare,
  HardDrive,
  Home,
  Languages,
  Layers,
  LayoutDashboard,
  Menu,
  Moon,
  PlusCircle,
  Settings,
  Sprout,
  Sun,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {useOnlineStatus} from '../hooks/usePWA';
import {JolChhobiLogo} from './Logo';
import {PWAInstallButton} from './PWAInstallButton';
import {ToastBanner} from './CommonUI';

interface LayoutProps {
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({children}) => {
  const {lang, setLang, theme, toggleTheme, t, showSampleData, backupRecommended} = useApp();
  const isOnline = useOnlineStatus();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Instant scroll-to-top on route change without laggy smooth-scroll fighting
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const navItems = [
    {to: '/', label: t.nav.home, icon: Home, end: true},
    {to: '/dashboard', label: t.nav.dashboard, icon: LayoutDashboard},
    {to: '/add', label: t.nav.addRecord, icon: PlusCircle},
    {to: '/rainfall', label: t.nav.rainfall, icon: CloudRain},
    {to: '/crops', label: t.nav.crops, icon: Sprout},
    {to: '/soil', label: t.nav.soil, icon: Layers},
    {to: '/analytics', label: t.nav.analytics, icon: BarChart3},
    {to: '/comparison', label: t.nav.comparison, icon: GitCompare},
    {to: '/reports', label: t.nav.reports, icon: FileText},
    {to: '/settings', label: t.nav.settings, icon: Settings},
  ];

  const mobilePrimaryTabs = [
    {to: '/', label: t.nav.home, icon: Home, end: true},
    {to: '/dashboard', label: t.nav.dashboard, icon: LayoutDashboard},
    {to: '/add', label: t.nav.addRecord, icon: PlusCircle},
    {to: '/rainfall', label: t.nav.rainfall, icon: CloudRain},
  ];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#FDFBF4] dark:bg-[#0F1714] text-[#1B2A22] dark:text-[#F6F2E7] transition-colors duration-200">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 border-r border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FAF6EA] dark:bg-[#131E19] z-30">
        <div className="px-5 py-5 border-b border-[#E5DCC4] dark:border-[#2A3D35]">
          <Link to="/" className="flex items-center gap-3 group">
            <JolChhobiLogo size={38} className="transition-transform duration-200 group-hover:scale-105" />
            <div className="min-w-0">
              <div className="font-display text-lg font-bold tracking-tight text-[#1B2A22] dark:text-[#F6F2E7] leading-tight truncate">
                {t.brand.name}
              </div>
              <div className="text-[11px] text-[#4E6056] dark:text-[#A3B5AC] truncate">
                {t.brand.subtitle}
              </div>
            </div>
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Main navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({isActive}) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors duration-150 ${
                    isActive
                      ? 'bg-[#E0F2FE] dark:bg-[#0C2D42] text-[#0369A1] dark:text-[#38BDF8] shadow-xs'
                      : 'text-[#3A4D43] dark:text-[#B9C9C0] hover:bg-[#F3EBD3]/70 dark:hover:bg-[#1C2A24] hover:text-[#1B2A22] dark:hover:text-[#F6F2E7]'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Sidebar Local-First Status & Install */}
        <div className="p-4 border-t border-[#E5DCC4] dark:border-[#2A3D35] space-y-3 bg-[#F6F0DF]/60 dark:bg-[#111B17]">
          <div className="space-y-1.5 text-xs text-[#4E6056] dark:text-[#A3B5AC]">
            <div className="flex items-center gap-2">
              {isOnline ? (
                <Wifi className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#38BDF8] shrink-0" />
              ) : (
                <WifiOff className="w-3.5 h-3.5 text-[#B47B09] dark:text-[#F0B93E] shrink-0" />
              )}
              <span className="font-medium text-[#1B2A22] dark:text-[#F6F2E7]">
                {isOnline ? t.status.online : t.status.offline}
              </span>
              <span aria-hidden="true">·</span>
              <span>{t.status.locallySaved}</span>
            </div>
            <div className="flex items-center gap-2">
              <HardDrive className="w-3.5 h-3.5 text-[#B47B09] dark:text-[#F0B93E] shrink-0" />
              <Link
                to="/reports"
                className="hover:underline text-[#4E6056] dark:text-[#A3B5AC] truncate"
              >
                {backupRecommended ? t.status.backupRequired : t.status.backupUpToDate}
              </Link>
            </div>
          </div>

          <PWAInstallButton compact />
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 flex flex-col lg:pl-64 min-h-screen">
        {/* Top Header Bar (Desktop & Mobile Compact — solid surface avoids scroll-blur lag) */}
        <header className="sticky top-0 z-20 h-14 border-b border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FDFBF4]/[0.97] dark:bg-[#0F1714]/[0.97] px-4 lg:px-8 flex items-center justify-between gap-4">
          {/* Left: Persistent JolChhobi Logo & Brand Heading on Every Page */}
          <div className="flex items-center gap-2.5 shrink-0">
            <Link to="/" className="flex items-center gap-2.5 shrink-0 whitespace-nowrap group">
              <JolChhobiLogo
                size={34}
                className="transition-transform duration-200 group-hover:scale-105"
              />
              <span className="font-display text-base lg:text-lg font-bold tracking-tight text-[#1B2A22] dark:text-[#F6F2E7] group-hover:text-[#0284C7] dark:group-hover:text-[#38BDF8] transition-colors whitespace-nowrap">
                {t.brand.name}
              </span>
            </Link>
          </div>

          {/* Right: Language Switch, Theme Switch, Primary Add Action */}
          <div className="flex items-center gap-2 shrink-0">
            <div
              className="inline-flex items-center rounded-lg border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FAF6EA] dark:bg-[#16221D] p-0.5"
              role="group"
              aria-label="Language selector"
            >
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  lang === 'en'
                    ? 'bg-[#FFFFFF] dark:bg-[#24332C] text-[#0369A1] dark:text-[#38BDF8] shadow-xs'
                    : 'text-[#4E6056] dark:text-[#A3B5AC] hover:text-[#1B2A22] dark:hover:text-[#F6F2E7]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('bn')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  lang === 'bn'
                    ? 'bg-[#FFFFFF] dark:bg-[#24332C] text-[#0369A1] dark:text-[#38BDF8] shadow-xs'
                    : 'text-[#4E6056] dark:text-[#A3B5AC] hover:text-[#1B2A22] dark:hover:text-[#F6F2E7]'
                }`}
              >
                বাংলা
              </button>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FAF6EA] dark:bg-[#16221D] text-[#B47B09] dark:text-[#F0B93E] hover:bg-[#F3EBD3] dark:hover:bg-[#1D2C26] transition-colors cursor-pointer"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            <Link
              to="/add"
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <PlusCircle className="w-4 h-4" />
              <span>{t.nav.addRecord}</span>
            </Link>
          </div>
        </header>

        {/* Contextual Banners (Offline / Demo Mode) */}
        {!isOnline && (
          <div className="bg-[#FEF3C7] dark:bg-[#33270B] border-b border-[#E5C158] dark:border-[#6B4E0E] px-4 lg:px-8 py-2 text-xs font-medium text-[#784A06] dark:text-[#FDE68A] flex items-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>{t.status.offlineBanner}</span>
          </div>
        )}

        {showSampleData && (
          <div className="bg-[#E0F2FE] dark:bg-[#0C2D42] border-b border-[#BAE6FD] dark:border-[#075985] px-4 lg:px-8 py-2 text-xs font-medium text-[#075985] dark:text-[#BAE6FD] flex items-center justify-between gap-3 flex-wrap">
            <span>{t.status.sampleModeBanner}</span>
            <Link
              to="/settings"
              className="underline font-semibold whitespace-nowrap hover:text-[#0369A1] dark:hover:text-white"
            >
              {t.nav.settings}
            </Link>
          </div>
        )}

        {/* Main Viewport with Zero-Blocking GPU-Composited Entry */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          <div key={location.pathname} className="jc-page-enter">
            {children}
          </div>
        </main>

        {/* Footer */}
        <footer className="border-t border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FAF6EA] dark:bg-[#131E19] px-4 lg:px-8 py-6 mb-16 lg:mb-0">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#4E6056] dark:text-[#A3B5AC]">
            <div className="flex items-center gap-3">
              <JolChhobiLogo size={36} />
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 text-[#1B2A22] dark:text-[#F6F2E7] font-semibold">
                  <span>{t.brand.name}</span>
                  <span aria-hidden="true">·</span>
                  <span>{t.brand.subtitle}</span>
                </div>
                <div>
                  {t.brand.program} · {t.brand.region}
                </div>
              </div>
            </div>
            <div className="flex flex-col sm:items-end gap-1">
              <div className="font-semibold text-[#B47B09] dark:text-[#F0B93E] tracking-wide">
                {t.brand.madeBy}
              </div>
              <div className="text-[11px] opacity-80">
                {t.status.locallySaved} · {isOnline ? t.status.online : t.status.offline}
              </div>
            </div>
          </div>
        </footer>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar (solid surface avoids GPU scroll-blur stutter) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#FDFBF4]/[0.98] dark:bg-[#131E19]/[0.98] border-t border-[#E5DCC4] dark:border-[#2A3D35] pb-safe"
      >
        <div className="grid grid-cols-5 h-15 items-center">
          {mobilePrimaryTabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                onClick={() => setMobileMenuOpen(false)}
                className={({isActive}) =>
                  `flex flex-col items-center justify-center min-h-[48px] px-1 transition-colors ${
                    isActive
                      ? 'text-[#0284C7] dark:text-[#38BDF8] font-semibold'
                      : 'text-[#4E6056] dark:text-[#A3B5AC]'
                  }`
                }
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] mt-0.5 truncate max-w-full">{tab.label}</span>
              </NavLink>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className={`flex flex-col items-center justify-center min-h-[48px] px-1 cursor-pointer transition-colors ${
              mobileMenuOpen
                ? 'text-[#0284C7] dark:text-[#38BDF8] font-semibold'
                : 'text-[#4E6056] dark:text-[#A3B5AC]'
            }`}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            <span className="text-[10px] mt-0.5">{t.nav.more}</span>
          </button>
        </div>
      </nav>

      {/* Mobile Slide-Up More Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{opacity: 0}}
              animate={{opacity: 1}}
              exit={{opacity: 0}}
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden fixed inset-0 z-40 bg-black/50"
            />
            <motion.div
              initial={{y: '100%'}}
              animate={{y: 0}}
              exit={{y: '100%'}}
              transition={{duration: 0.22, ease: [0.16, 1, 0.3, 1]}}
              className="lg:hidden fixed bottom-0 left-0 right-0 z-50 rounded-t-3xl bg-[#FDFBF4] dark:bg-[#16221D] border-t border-[#E5DCC4] dark:border-[#2A3D35] p-5 pb-8 max-h-[82vh] overflow-y-auto shadow-2xl"
            >
              <div className="w-10 h-1.5 rounded-full bg-[#D8CCA9] dark:bg-[#2E4239] mx-auto mb-4" />
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2.5 font-display text-base font-semibold text-[#1B2A22] dark:text-[#F6F2E7]">
                  <JolChhobiLogo size={30} />
                  <span>{t.brand.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label={t.common.close}
                  className="p-2 rounded-lg text-[#4E6056] hover:bg-[#F3EBD3] dark:hover:bg-[#1D2C26]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {navItems.slice(4).map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileMenuOpen(false)}
                      className={({isActive}) =>
                        `flex items-center gap-2.5 min-h-[48px] px-3.5 py-2.5 rounded-xl border text-sm font-medium transition-colors ${
                          isActive
                            ? 'bg-[#E0F2FE] dark:bg-[#0C2D42] border-[#7DD3FC] dark:border-[#0284C7] text-[#0369A1] dark:text-[#38BDF8]'
                            : 'bg-[#FFFFFF] dark:bg-[#1D2C26] border-[#E5DCC4] dark:border-[#2A3D35] text-[#1B2A22] dark:text-[#F6F2E7]'
                        }`
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0 text-[#0284C7] dark:text-[#38BDF8]" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>

              <div className="mt-5 pt-4 border-t border-[#E5DCC4] dark:border-[#2A3D35] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-[#4E6056] dark:text-[#A3B5AC]">
                  <Languages className="w-4 h-4 text-[#B47B09] dark:text-[#F0B93E]" />
                  <span>{isOnline ? t.status.online : t.status.offline}</span>
                  <span>·</span>
                  <span>{t.status.locallySaved}</span>
                </div>
                <PWAInstallButton compact />
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <ToastBanner />
    </div>
  );
};
