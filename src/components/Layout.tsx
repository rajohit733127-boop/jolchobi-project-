import React, {useEffect, useRef, useState} from 'react';
import {Link, NavLink, useLocation, useNavigate} from 'react-router-dom';
import {AnimatePresence, motion} from 'motion/react';
import {
  BarChart3,
  Bell,
  Check,
  ChevronDown,
  CloudRain,
  FileText,
  GitCompare,
  Globe,
  GraduationCap,
  Home,
  Layers,
  LayoutDashboard,
  LogIn,
  LogOut,
  MailCheck,
  Menu,
  Moon,
  PlusCircle,
  Settings,
  Sparkles,
  Sprout,
  Sun,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {useAuth} from '../context/AuthContext';
import {useOnlineStatus} from '../hooks/usePWA';
import {JolChhobiLogo} from './Logo';
import {PWAInstallButton} from './PWAInstallButton';
import {ToastBanner} from './CommonUI';
import sidebarPaddyImg from '../assets/images/hero_tapan_paddy_sky_1796887814478.jpg';

interface LayoutProps {
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({children}) => {
  const {lang, setLang, theme, toggleTheme, t, showSampleData, notify} = useApp();
  const {
    user,
    profile,
    authReady,
    openAuthModal,
    signOutUser,
    resendVerificationEmail,
    refreshVerificationStatus,
  } = useAuth();
  const isOnline = useOnlineStatus();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [resendingVerify, setResendingVerify] = useState(false);
  const [checkingVerify, setCheckingVerify] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onOutside);
    return () => window.removeEventListener('mousedown', onOutside);
  }, [accountMenuOpen]);

  const navItems = [
    {to: '/', label: t.nav.home, icon: Home, end: true},
    {to: '/dashboard', label: t.nav.dashboard, icon: LayoutDashboard},
    {to: '/add', label: t.nav.addRecord, icon: PlusCircle},
    {to: '/rainfall', label: t.nav.rainfall, icon: CloudRain},
    {to: '/crops', label: t.nav.crops, icon: Sprout},
    {to: '/soil', label: t.nav.soil, icon: Layers},
    {to: '/analytics', label: t.nav.analytics, icon: BarChart3},
    {to: '/intelligence', label: t.nav.intelligence, icon: Sparkles},
    {to: '/comparison', label: t.nav.comparison, icon: GitCompare},
    {to: '/reports', label: t.nav.reports, icon: FileText},
    {to: '/inventor', label: t.nav.inventor, icon: GraduationCap},
    {to: '/settings', label: t.nav.settings, icon: Settings},
  ];

  const mobilePrimaryTabs = [
    {to: '/', label: t.nav.home, icon: Home, end: true},
    {to: '/dashboard', label: t.nav.dashboard, icon: LayoutDashboard},
    {to: '/add', label: t.nav.addRecord, icon: PlusCircle},
    {to: '/rainfall', label: t.nav.rainfall, icon: CloudRain},
  ];

  const activeRouteLabel =
    navItems.find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
    )?.label ?? t.nav.home;

  const displayName =
    profile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'User';
  const userInitial = (displayName[0] || 'U').toUpperCase();

  const handleSignOut = async () => {
    setAccountMenuOpen(false);
    try {
      await signOutUser();
      notify(lang === 'bn' ? 'সাইন আউট সম্পন্ন হয়েছে।' : 'Signed out cleanly.', 'info');
    } catch {
      notify(t.common.errorGeneric, 'error');
    }
  };

  const handleResendVerify = async () => {
    setResendingVerify(true);
    try {
      await resendVerificationEmail();
      notify(
        lang === 'bn'
          ? 'যাচাইকরণ ইমেইল পুনরায় পাঠানো হয়েছে।'
          : 'Verification email sent. Please check your inbox.',
        'success'
      );
    } catch {
      notify(t.common.errorGeneric, 'error');
    } finally {
      setResendingVerify(false);
    }
  };

  const handleCheckVerified = async () => {
    setCheckingVerify(true);
    try {
      const ok = await refreshVerificationStatus();
      notify(
        ok
          ? lang === 'bn'
            ? 'ইমেইল যাচাই সফল হয়েছে! প্রোফাইল ক্লাউডে সিঙ্ক হয়েছে।'
            : 'Email verified! Your profile is now synced.'
          : lang === 'bn'
            ? 'এখনো যাচাই সম্পন্ন হয়নি। ইনবক্সের লিঙ্কে ক্লিক করে আবার চেষ্টা করুন।'
            : 'Still pending — click the link in your inbox, then tap Check Status.',
        ok ? 'success' : 'info'
      );
    } catch {
      notify(t.common.errorGeneric, 'error');
    } finally {
      setCheckingVerify(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F2F5F3] dark:bg-[#08100C] text-[#102B1D] dark:text-[#F4F8F5] transition-colors duration-200">
      {/* Desktop Compact Forest-Emerald iOS-Style Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-56 lg:fixed lg:inset-y-0 bg-gradient-to-b from-[#0E4A2C] via-[#0C4026] to-[#09321E] text-white z-30 border-r border-white/10 overflow-hidden">
        <div
          aria-hidden="true"
          className="jc-ambient-glow pointer-events-none -top-12 -right-12 w-44 h-44 rounded-full bg-radial from-[#4ADE80]/18 via-[#38BDF8]/8 to-transparent blur-2xl absolute"
        />

        {/* Brand Header */}
        <div className="relative z-10 px-4 pt-3.5 pb-2.5 border-b border-white/10">
          <Link to="/" className="flex items-center gap-2.5 group">
            <motion.div
              whileHover={{scale: 1.05}}
              whileTap={{scale: 0.96}}
              transition={{type: 'spring', stiffness: 380, damping: 24}}
              className="rounded-xl bg-white/95 p-1 shadow-xs shrink-0"
            >
              <JolChhobiLogo size={30} />
            </motion.div>
            <div className="min-w-0">
              <div className="font-display text-[17px] font-bold tracking-tight text-white leading-tight truncate">
                {t.brand.name}
              </div>
              <div className="text-[10.5px] text-[#BEE3CB] leading-tight truncate">
                {lang === 'bn' ? 'বৃষ্টিপাত ও ফসল ডায়েরি' : 'Rainfall & Crop Diary'}
              </div>
            </div>
          </Link>
        </div>

        {/* Spring-Animated Navigation Links */}
        <nav className="relative z-10 flex-1 overflow-y-auto px-2.5 py-2 space-y-0.5" aria-label="Main navigation">
          {navItems.map((item, idx) => {
            const Icon = item.icon;
            const active = item.end
              ? location.pathname === item.to
              : location.pathname.startsWith(item.to);
            return (
              <motion.div
                key={item.to}
                initial={{opacity: 0, x: -6}}
                animate={{opacity: 1, x: 0}}
                transition={{
                  duration: 0.2,
                  delay: Math.min(idx * 0.02, 0.22),
                  ease: [0.16, 1, 0.3, 1],
                }}
              >
                <NavLink
                  to={item.to}
                  end={item.end}
                  className="relative group flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-[13px] font-medium transition-colors duration-150 overflow-hidden"
                >
                  {active && (
                    <motion.span
                      layoutId="sidebar-active-pill"
                      transition={{type: 'spring', stiffness: 360, damping: 30}}
                      className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#5EC03D] to-[#44A32D] shadow-[0_6px_16px_-6px_rgba(94,192,61,0.8)]"
                      aria-hidden="true"
                    />
                  )}
                  {!active && (
                    <span
                      className="absolute inset-0 rounded-xl bg-white/0 group-hover:bg-white/10 transition-colors duration-150"
                      aria-hidden="true"
                    />
                  )}
                  <Icon
                    className={`relative z-10 w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                      active ? 'text-white' : 'text-[#BEE3CB] group-hover:text-white'
                    }`}
                  />
                  <span
                    className={`relative z-10 truncate ${
                      active ? 'text-white font-semibold' : 'text-[#DCEFE2] group-hover:text-white'
                    }`}
                  >
                    {item.label}
                  </span>
                </NavLink>
              </motion.div>
            );
          })}
        </nav>

        {/* Minimalist Inventor Attribution */}
        <Link
          to="/inventor"
          className="relative z-10 block px-3.5 pt-1.5 pb-1.5 text-[10.5px] font-light tracking-wide text-[#CBE7D5] hover:text-white leading-snug transition-colors"
        >
          <div className="font-normal text-white/95">Made by Rohit Roy</div>
          <div className="text-[9.5px] tracking-[0.02em] text-[#B6DEC5]">
            PM SHRI Jawahar Navodaya Vidyalaya
          </div>
        </Link>

        {/* Compact Offline/Online Status Card */}
        <div className="relative pt-1 pb-3 px-2.5">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 overflow-hidden opacity-35"
          >
            <img
              src={sidebarPaddyImg}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-bottom"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#09321E] via-[#09321E]/60 to-transparent" />
          </div>

          <div className="relative z-10 rounded-xl bg-[#185B37]/92 backdrop-blur-sm border border-white/15 px-2.5 py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-full bg-[#2B824E] flex items-center justify-center shrink-0">
                {isOnline ? (
                  <Wifi className="w-3.5 h-3.5 text-[#A7F3D0]" />
                ) : (
                  <WifiOff className="w-3.5 h-3.5 text-[#FDE68A]" />
                )}
              </div>
              <div className="min-w-0 leading-tight">
                <div className="text-[11.5px] font-semibold text-white truncate">
                  {isOnline
                    ? lang === 'bn'
                      ? 'অনলাইন মোড'
                      : 'Online Mode'
                    : lang === 'bn'
                      ? 'অফলাইন মোড'
                      : 'Offline Mode'}
                </div>
                <div className="text-[10px] text-[#C6EBD3] truncate">
                  {t.status.locallySaved}
                </div>
              </div>
            </div>
            <Check className="w-3.5 h-3.5 text-[#86EFAC] shrink-0" />
          </div>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 flex flex-col lg:pl-56 min-h-screen min-w-0 overflow-x-clip">
        {/* iOS Translucent Top Navigation Bar — Language Toggle Always Visible on Mobile & PC */}
        <header className="sticky top-0 z-20 h-13 border-b border-black/[0.06] dark:border-white/[0.08] bg-[#F2F5F3]/82 dark:bg-[#08100C]/82 backdrop-blur-2xl px-3 sm:px-5 lg:px-6 flex items-center justify-between gap-2">
          {/* Left: Compact Brand on Mobile / Clean Route Title on Desktop */}
          <div className="flex items-center gap-2 min-w-0 shrink">
            <Link to="/" className="lg:hidden flex items-center gap-1.5 shrink-0 whitespace-nowrap group">
              <JolChhobiLogo
                size={26}
                className="transition-transform duration-150 group-active:scale-95 shrink-0"
              />
              <span className="font-display text-[15px] font-bold tracking-tight text-[#103824] dark:text-white whitespace-nowrap">
                {t.brand.name}
              </span>
            </Link>

            <div className="hidden lg:flex items-center gap-2 text-xs font-medium text-[#51665B] dark:text-[#9CB1A6]">
              <span className="text-[#102B1D] dark:text-white font-semibold">{activeRouteLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{t.brand.region}</span>
            </div>
          </div>

          {/* Right: Always-Visible iOS Segmented Language Toggle + Theme + Account */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Compact iOS Segmented Language Control (Fits effortlessly on 375px Mobile!) */}
            <div
              className="inline-flex items-center rounded-xl bg-[#E7EEEA] dark:bg-[#192821] p-0.5 border border-black/[0.05] dark:border-white/[0.08] shrink-0"
              role="group"
              aria-label="Language toggle"
            >
              <Globe className="w-3.5 h-3.5 text-[#146B3A] dark:text-[#4ADE80] ml-1.5 mr-1 hidden sm:block shrink-0" />
              <button
                type="button"
                onClick={() => setLang('en')}
                aria-pressed={lang === 'en'}
                className={`min-h-[30px] px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-semibold rounded-[10px] transition-all cursor-pointer whitespace-nowrap ${
                  lang === 'en'
                    ? 'bg-white dark:bg-[#253B30] text-[#103824] dark:text-[#6EE7B7] shadow-xs'
                    : 'text-[#51665B] dark:text-[#9CB1A6] hover:text-[#103824] dark:hover:text-white'
                }`}
              >
                <span className="sm:hidden">EN</span>
                <span className="hidden sm:inline">English</span>
              </button>
              <button
                type="button"
                onClick={() => setLang('bn')}
                aria-pressed={lang === 'bn'}
                className={`min-h-[30px] px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-semibold rounded-[10px] transition-all cursor-pointer whitespace-nowrap ${
                  lang === 'bn'
                    ? 'bg-white dark:bg-[#253B30] text-[#103824] dark:text-[#6EE7B7] shadow-xs'
                    : 'text-[#51665B] dark:text-[#9CB1A6] hover:text-[#103824] dark:hover:text-white'
                }`}
              >
                বাংলা
              </button>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-xl border border-black/[0.06] dark:border-white/[0.09] bg-white/90 dark:bg-[#17261F] text-[#B47B09] dark:text-[#F0B93E] hover:bg-white dark:hover:bg-[#1F352B] active:scale-95 transition-[transform,background-color] cursor-pointer shrink-0"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              aria-label={lang === 'bn' ? 'সতর্কতা ও ড্যাশবোর্ড' : 'Field alerts & dashboard'}
              title={lang === 'bn' ? 'ড্যাশবোর্ড সতর্কতা দেখুন' : 'View rainfall & water-stress alerts'}
              className="hidden sm:inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl border border-black/[0.06] dark:border-white/[0.09] bg-white/90 dark:bg-[#17261F] text-[#103824] dark:text-[#D5E8DC] hover:bg-white dark:hover:bg-[#1F352B] active:scale-95 transition-[transform,background-color] cursor-pointer shrink-0"
            >
              <Bell className="w-4 h-4" />
            </button>

            {/* Auth Account Trigger / Profile Dropdown */}
            <div className="relative shrink-0" ref={accountMenuRef}>
              {!authReady ? (
                <div className="h-[36px] w-16 sm:w-20 rounded-xl bg-[#E7EEEA] dark:bg-[#192821] animate-pulse" />
              ) : user ? (
                <>
                  <button
                    type="button"
                    onClick={() => setAccountMenuOpen((v) => !v)}
                    aria-expanded={accountMenuOpen}
                    className="min-h-[36px] pl-1 pr-2 sm:pl-1.5 sm:pr-2.5 py-0.5 rounded-xl border border-black/[0.06] dark:border-white/[0.09] bg-white/90 dark:bg-[#17261F] hover:bg-white dark:hover:bg-[#1E352A] flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={displayName}
                        referrerPolicy="no-referrer"
                        className="w-7 h-7 rounded-lg object-cover"
                      />
                    ) : (
                      <span className="w-7 h-7 rounded-lg bg-[#146B3A] text-white text-xs font-bold flex items-center justify-center shrink-0">
                        {userInitial}
                      </span>
                    )}
                    <span className="text-xs font-semibold text-[#102B1D] dark:text-[#F4F8F5] max-w-[90px] truncate hidden sm:inline">
                      {displayName}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-[#51665B] dark:text-[#9CB1A6]" />
                  </button>

                  <AnimatePresence>
                    {accountMenuOpen && (
                      <motion.div
                        initial={{opacity: 0, y: 6, scale: 0.97}}
                        animate={{opacity: 1, y: 0, scale: 1}}
                        exit={{opacity: 0, y: 4, scale: 0.97}}
                        transition={{duration: 0.14}}
                        className="absolute right-0 mt-2 w-64 rounded-2xl border border-black/[0.08] dark:border-white/[0.1] bg-white/96 dark:bg-[#14221B]/96 backdrop-blur-xl shadow-xl p-3 space-y-2.5 z-40"
                      >
                        <div className="px-2 py-1.5 border-b border-black/[0.06] dark:border-white/[0.08]">
                          <div className="text-sm font-semibold text-[#102B1D] dark:text-white truncate">
                            {displayName}
                          </div>
                          <div className="text-xs text-[#51665B] dark:text-[#9CB1A6] truncate">
                            {user.email}
                          </div>
                        </div>

                        {user.provider === 'google' && !user.emailVerified && (
                          <div className="rounded-xl bg-[#FEF7E6] dark:bg-[#2C230D] border border-[#FDE68A] dark:border-[#5C4612] p-2.5 space-y-2 text-[11px] text-[#854D0E] dark:text-[#FDE68A]">
                            <div>
                              {lang === 'bn'
                                ? 'ক্লাউড প্রোফাইল সিঙ্ক করতে ইমেইল যাচাই করুন।'
                                : 'Verify your email to sync your profile securely.'}
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={handleResendVerify}
                                disabled={resendingVerify}
                                className="inline-flex items-center gap-1 font-semibold underline cursor-pointer disabled:opacity-60"
                              >
                                <MailCheck className="w-3.5 h-3.5" />
                                <span>
                                  {resendingVerify
                                    ? lang === 'bn'
                                      ? 'পাঠানো হচ্ছে...'
                                      : 'Sending...'
                                    : lang === 'bn'
                                      ? 'ইমেইল পাঠান'
                                      : 'Resend email'}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={handleCheckVerified}
                                disabled={checkingVerify}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#146B3A] text-white font-semibold cursor-pointer disabled:opacity-60"
                              >
                                <Check className="w-3 h-3" />
                                <span>
                                  {checkingVerify
                                    ? '...'
                                    : lang === 'bn'
                                      ? 'যাচাই হয়েছে'
                                      : 'Check Status'}
                                </span>
                              </button>
                            </div>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={handleSignOut}
                          className="w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold text-[#B91C1C] dark:text-[#FCA5A5] hover:bg-[#FEF2F2] dark:hover:bg-[#2E1416] flex items-center gap-2 transition-colors cursor-pointer"
                        >
                          <LogOut className="w-4 h-4" />
                          <span>{lang === 'bn' ? 'সাইন আউট' : 'Sign Out'}</span>
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => openAuthModal('signin')}
                  className="min-h-[36px] px-2.5 sm:px-3.5 py-1 rounded-xl bg-[#103824] hover:bg-[#0B291A] dark:bg-[#1E6B45] dark:hover:bg-[#14532D] text-white text-[11.5px] sm:text-xs font-semibold inline-flex items-center gap-1.5 active:scale-[0.97] transition-[transform,background-color] cursor-pointer whitespace-nowrap"
                >
                  <LogIn className="w-3.5 h-3.5 shrink-0" />
                  <span>{lang === 'bn' ? 'সাইন ইন' : 'Sign In'}</span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Contextual Banners (Offline / Demo Mode) */}
        {!isOnline && (
          <div className="bg-[#FEF3C7] dark:bg-[#33270B] border-b border-[#E5C158] dark:border-[#6B4E0E] px-3.5 sm:px-6 lg:px-8 py-2 text-xs font-medium text-[#784A06] dark:text-[#FDE68A] flex items-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>{t.status.offlineBanner}</span>
          </div>
        )}

        {showSampleData && (
          <div className="bg-[#E8F7EE] dark:bg-[#10291D] border-b border-[#BBE5C8] dark:border-[#1E4A33] px-3.5 sm:px-6 lg:px-8 py-2 text-xs font-medium text-[#0E4D2F] dark:text-[#86EFAC] flex items-center justify-between gap-3 flex-wrap">
            <span>{t.status.sampleModeBanner}</span>
            <Link
              to="/settings"
              className="underline font-semibold whitespace-nowrap hover:text-[#146B3A] dark:hover:text-white"
            >
              {t.nav.settings}
            </Link>
          </div>
        )}

        {/* Compact Main Viewport */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-5 lg:px-7 py-4 sm:py-5 pb-24 lg:pb-8">
          <div key={location.pathname} className="jc-page-enter">
            {children}
          </div>
        </main>

        {/* Minimalist Apple-Clean Footer */}
        <footer className="border-t border-black/[0.06] dark:border-white/[0.08] bg-white/70 dark:bg-[#0D1612] px-4 lg:px-7 py-4 mb-20 lg:mb-0">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#51665B] dark:text-[#9CB1A6]">
            <div className="flex items-center gap-2.5">
              <JolChhobiLogo size={26} />
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 text-[#102B1D] dark:text-[#F4F8F5] font-medium">
                  <span>{t.brand.name}</span>
                  <span aria-hidden="true" className="opacity-50">·</span>
                  <span className="font-light text-[#51665B] dark:text-[#9CB1A6]">
                    {t.brand.subtitle}
                  </span>
                </div>
                <div className="font-light text-[10.5px]">
                  {t.brand.program} · {t.brand.region}
                </div>
              </div>
            </div>
            <div className="flex flex-col sm:items-end gap-0.5">
              <Link
                to="/inventor"
                className="font-light tracking-wide text-[#103824] dark:text-[#C5D4CC] hover:underline text-[11px]"
              >
                {t.brand.madeBy}
              </Link>
              <div className="text-[10.5px] font-light opacity-80">
                {t.status.locallySaved} · {isOnline ? t.status.online : t.status.offline}
              </div>
            </div>
          </div>
        </footer>
      </div>

      {/* Smooth Mobile Floating iOS Tab Bar */}
      <nav
        aria-label="Mobile floating navigation"
        className="lg:hidden fixed bottom-2.5 left-2.5 right-2.5 mx-auto max-w-md z-30 rounded-[26px] border border-black/[0.06] dark:border-white/[0.1] bg-white/88 dark:bg-[#13201A]/90 backdrop-blur-2xl shadow-[0_10px_32px_-8px_rgba(10,40,24,0.28)] px-1 py-1"
      >
        <div className="grid grid-cols-5 items-center gap-0.5">
          {mobilePrimaryTabs.map((tab) => {
            const Icon = tab.icon;
            const isAddTab = tab.to === '/add';
            const active =
              !mobileMenuOpen &&
              (tab.end ? location.pathname === tab.to : location.pathname.startsWith(tab.to));
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                onClick={() => setMobileMenuOpen(false)}
                className="relative flex flex-col items-center justify-center min-h-[46px] px-1 py-1 rounded-[20px] active:scale-95 transition-transform duration-150 overflow-hidden"
              >
                {active && (
                  <motion.span
                    layoutId="mobile-active-pill"
                    transition={{type: 'spring', stiffness: 380, damping: 30}}
                    className="absolute inset-0 rounded-[20px] bg-gradient-to-tr from-[#146B3A] to-[#4DAE37] shadow-xs"
                    aria-hidden="true"
                  />
                )}
                <Icon
                  className={`relative z-10 w-[18px] h-[18px] transition-transform duration-150 ${
                    active
                      ? 'text-white scale-105'
                      : isAddTab
                        ? 'text-[#146B3A] dark:text-[#4ADE80]'
                        : 'text-[#51665B] dark:text-[#9CB1A6]'
                  }`}
                />
                <span
                  className={`relative z-10 text-[9.5px] mt-0.5 truncate max-w-full leading-tight ${
                    active
                      ? 'text-white font-semibold'
                      : isAddTab
                        ? 'text-[#146B3A] dark:text-[#4ADE80] font-medium'
                        : 'text-[#51665B] dark:text-[#9CB1A6]'
                  }`}
                >
                  {tab.label}
                </span>
              </NavLink>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="relative flex flex-col items-center justify-center min-h-[46px] px-1 py-1 rounded-[20px] cursor-pointer active:scale-95 transition-transform duration-150 overflow-hidden"
          >
            {mobileMenuOpen && (
              <motion.span
                layoutId="mobile-active-pill"
                transition={{type: 'spring', stiffness: 380, damping: 30}}
                className="absolute inset-0 rounded-[20px] bg-gradient-to-tr from-[#0E4D2F] to-[#1D7A47] shadow-xs"
                aria-hidden="true"
              />
            )}
            {mobileMenuOpen ? (
              <X className="relative z-10 w-[18px] h-[18px] text-white" />
            ) : (
              <Menu className="relative z-10 w-[18px] h-[18px] text-[#51665B] dark:text-[#9CB1A6]" />
            )}
            <span
              className={`relative z-10 text-[9.5px] mt-0.5 leading-tight ${
                mobileMenuOpen ? 'text-white font-semibold' : 'text-[#51665B] dark:text-[#9CB1A6]'
              }`}
            >
              {t.nav.more}
            </span>
          </button>
        </div>
      </nav>

      {/* Mobile iOS Slide-Up Sheet */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{opacity: 0}}
              animate={{opacity: 1}}
              exit={{opacity: 0}}
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden fixed inset-0 z-40 bg-black/45 backdrop-blur-xs"
            />
            <motion.div
              initial={{y: '100%'}}
              animate={{y: 0}}
              exit={{y: '100%'}}
              transition={{duration: 0.22, ease: [0.16, 1, 0.3, 1]}}
              className="lg:hidden fixed bottom-0 left-0 right-0 z-50 rounded-t-[28px] bg-[#F5F7F6]/96 dark:bg-[#121E18]/96 backdrop-blur-2xl border-t border-black/[0.08] dark:border-white/[0.1] p-5 pb-8 max-h-[84vh] overflow-y-auto shadow-2xl"
            >
              <div className="w-10 h-1.5 rounded-full bg-black/15 dark:bg-white/20 mx-auto mb-4" />
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2.5 font-display text-base font-semibold text-[#102B1D] dark:text-[#F4F8F5]">
                  <JolChhobiLogo size={28} />
                  <span>{t.brand.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label={t.common.close}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#51665B] hover:bg-black/[0.05] dark:hover:bg-white/[0.08]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Explicit Mobile Language Control in Drawer for Maximum Discoverability */}
              <div className="mb-4 p-2.5 rounded-2xl bg-white dark:bg-[#182720] border border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#102B1D] dark:text-white">
                  <Globe className="w-4 h-4 text-[#146B3A] dark:text-[#4ADE80]" />
                  <span>{lang === 'bn' ? 'ভাষা / Language' : 'Language / ভাষা'}</span>
                </div>
                <div className="inline-flex rounded-xl bg-[#EAF0EC] dark:bg-[#0F1A15] p-0.5">
                  <button
                    type="button"
                    onClick={() => setLang('en')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      lang === 'en'
                        ? 'bg-white dark:bg-[#23392E] text-[#103824] dark:text-[#6EE7B7] shadow-xs'
                        : 'text-[#51665B] dark:text-[#9CB1A6]'
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => setLang('bn')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      lang === 'bn'
                        ? 'bg-white dark:bg-[#23392E] text-[#103824] dark:text-[#6EE7B7] shadow-xs'
                        : 'text-[#51665B] dark:text-[#9CB1A6]'
                    }`}
                  >
                    বাংলা
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {navItems.slice(4).map((item, idx) => {
                  const Icon = item.icon;
                  const drawerGradients = [
                    'from-[#16A34A] to-[#4ADE80]',
                    'from-[#D97706] to-[#FBBF24]',
                    'from-[#0284C7] to-[#38BDF8]',
                    'from-[#7C3AED] to-[#A78BFA]',
                    'from-[#0D9488] to-[#2DD4BF]',
                    'from-[#E11D48] to-[#FB7185]',
                    'from-[#0E4D2F] to-[#0284C7]',
                    'from-[#146B3A] to-[#57BA3B]',
                  ];
                  const iconGrad = drawerGradients[idx % drawerGradients.length];
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileMenuOpen(false)}
                      className={({isActive}) =>
                        `flex items-center gap-2.5 min-h-[50px] px-3 py-2.5 rounded-2xl border text-xs sm:text-sm font-medium active:scale-[0.98] transition-[transform,background-color,border-color] duration-150 ${
                          isActive
                            ? 'bg-gradient-to-r from-[#E6F8EB] to-[#E0F2FE]/70 dark:from-[#123322] dark:to-[#0C2D42] border-[#6EE7B7] dark:border-[#16A34A] text-[#0E4D2F] dark:text-[#6EE7B7]'
                            : 'bg-white dark:bg-[#192821] border-black/[0.06] dark:border-white/[0.08] text-[#102B1D] dark:text-[#F4F8F5]'
                        }`
                      }
                    >
                      <span
                        className={`w-7 h-7 rounded-xl bg-gradient-to-br ${iconGrad} text-white flex items-center justify-center shrink-0`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </span>
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>

              <div className="mt-4 pt-3 border-t border-black/[0.06] dark:border-white/[0.08] text-[11px] font-light tracking-wide text-[#51665B] dark:text-[#94A59C]">
                {t.brand.madeBy}
              </div>

              <div className="mt-3 pt-3 border-t border-black/[0.06] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-[#51665B] dark:text-[#9CB1A6]">
                  {isOnline ? (
                    <Wifi className="w-4 h-4 text-[#146B3A] dark:text-[#4ADE80]" />
                  ) : (
                    <WifiOff className="w-4 h-4 text-[#B47B09] dark:text-[#F0B93E]" />
                  )}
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
