import React, {useEffect, useMemo, useState} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CloudRain,
  Database,
  Expand,
  FileText,
  GraduationCap,
  Layers,
  MapPin,
  Presentation,
  ShieldCheck,
  Sprout,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {useAgriculturalData} from '../hooks/useAgriculturalData';
import {seedSampleData} from '../db/sampleData';
import {JolChhobiLogo} from '../components/Logo';
import {PWAInstallButton} from '../components/PWAInstallButton';
import {HeroFieldScene} from '../components/HeroFieldScene';
import {JudgeTourPPT} from '../components/JudgeTourPPT';
import {MyInventorSection} from '../components/MyInventorSection';

import prototypeImg from '../assets/images/jolchhobi_field_prototype_1797257881249.jpg';
import gaugeImg from '../assets/images/field_rain_gauge_1796887815144.jpg';

const PROTOTYPE_IMG = prototypeImg;
const GAUGE_IMG = gaugeImg;

type ShowcasePhotoId = 'prototype' | 'gauge';

export const HomePage: React.FC = () => {
  const {t, lang, notify, rainfallUnit} = useApp();
  const {rainfallRecords, cropRecords, fieldObservations, villages} = useAgriculturalData();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();

  const [loadingSample, setLoadingSample] = useState(false);
  const [protoImgErr, setProtoImgErr] = useState(false);
  const [gaugeImgErr, setGaugeImgErr] = useState(false);
  const [lightboxId, setLightboxId] = useState<ShowcasePhotoId | null>(null);
  const [pptTrigger, setPptTrigger] = useState(0);

  useEffect(() => {
    if (!lightboxId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxId]);

  const handleLoadDemo = async () => {
    setLoadingSample(true);
    try {
      await seedSampleData();
      notify(t.status.sampleModeBanner, 'info');
      navigate('/dashboard');
    } catch {
      notify(t.common.errorGeneric, 'error');
    } finally {
      setLoadingSample(false);
    }
  };

  const liveStats = useMemo(() => {
    const totalMm = rainfallRecords.reduce((acc, r) => acc + r.amountMm, 0);
    const totalLogs = rainfallRecords.length + cropRecords.length + fieldObservations.length;
    const formattedRain =
      rainfallUnit === 'in'
        ? `${(totalMm / 25.4).toFixed(2)} ${t.common.inches}`
        : `${totalMm.toFixed(1)} ${t.common.mm}`;
    return {
      hasRecords: totalLogs > 0,
      formattedRain,
      villageCount: villages.length,
      totalLogs,
    };
  }, [
    rainfallRecords,
    cropRecords,
    fieldObservations,
    villages,
    rainfallUnit,
    t.common.inches,
    t.common.mm,
  ]);

  const springTransition = prefersReducedMotion
    ? {duration: 0}
    : {type: 'spring' as const, stiffness: 260, damping: 26, mass: 0.9};

  const featureIcons = [CloudRain, Sprout, Layers, BarChart3, FileText, BookOpen];
  const featureGradients = [
    'from-[#0284C7] to-[#38BDF8]',
    'from-[#16A34A] to-[#4ADE80]',
    'from-[#D97706] to-[#FBBF24]',
    'from-[#0D9488] to-[#2DD4BF]',
    'from-[#4F46E5] to-[#818CF8]',
    'from-[#E11D48] to-[#FB7185]',
  ];
  const beneficiaryIcons = [Sprout, GraduationCap, Users, Database];
  const beneficiaryAccents = [
    'from-[#DCFCE7]/70 to-[#FFFFFF] dark:from-[#12291E] dark:to-[#16221D] border-[#BBF7D0]/80 dark:border-[#1E4732]',
    'from-[#E0F2FE]/70 to-[#FFFFFF] dark:from-[#0C2433] dark:to-[#16221D] border-[#BAE6FD]/80 dark:border-[#183E57]',
    'from-[#FEF3C7]/70 to-[#FFFFFF] dark:from-[#29200C] dark:to-[#16221D] border-[#FDE68A]/80 dark:border-[#4D3B12]',
    'from-[#CCFBF1]/70 to-[#FFFFFF] dark:from-[#102925] dark:to-[#16221D] border-[#99F6E4]/80 dark:border-[#1A453E]',
  ];

  const showcasePhotos: {
    id: ShowcasePhotoId;
    src: string;
    err: boolean;
    onErr: () => void;
    title: string;
    caption: string;
    alt: string;
  }[] = [
    {
      id: 'prototype',
      src: PROTOTYPE_IMG,
      err: protoImgErr,
      onErr: () => setProtoImgErr(true),
      title: t.home.prototypeLabel,
      caption: t.home.prototypeCaption,
      alt: 'JolChhobi student-built field monitoring prototype with bamboo tripod, rain gauge, soil probe, and smartphone app in rural West Bengal',
    },
    {
      id: 'gauge',
      src: GAUGE_IMG,
      err: gaugeImgErr,
      onErr: () => setGaugeImgErr(true),
      title: t.home.fieldGaugeLabel,
      caption: t.home.fieldGaugeCaption,
      alt: 'Field rain gauge next to young paddy seedlings in rural West Bengal',
    },
  ];

  const activeLightboxPhoto = showcasePhotos.find((p) => p.id === lightboxId) ?? null;

  return (
    <div className="space-y-6 sm:space-y-8 lg:space-y-9">
      {/* Compact Hero Section — Preserves Interactive 3D Paddy Animation + iOS Minimalist Polish */}
      <section className="group/hero relative overflow-hidden rounded-[24px] border border-black/[0.07] dark:border-white/[0.1] bg-gradient-to-br from-[#F3FAF5] via-[#FFFFFF] to-[#F0F8FF] dark:from-[#0E2017] dark:via-[#121D18] dark:to-[#0E1E28] shadow-[0_8px_32px_-16px_rgba(14,77,47,0.14)] transition-[box-shadow,border-color] duration-300 ease-out p-4 sm:p-6 lg:p-7 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-stretch">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-20 h-56 w-56 rounded-full bg-gradient-to-br from-[#38BDF8]/18 via-[#4ADE80]/14 to-transparent blur-3xl opacity-55 group-hover/hero:opacity-95 transition-opacity duration-500"
        />

        <div className="relative z-10 lg:col-span-6 flex flex-col justify-between space-y-4">
          <div className="space-y-2.5 sm:space-y-3">
            <motion.div
              initial={prefersReducedMotion ? false : {opacity: 0, y: 10}}
              animate={{opacity: 1, y: 0}}
              transition={{...springTransition, delay: prefersReducedMotion ? 0 : 0.04}}
              className="flex flex-wrap items-center gap-2.5"
            >
              <div className="rounded-xl p-1 bg-white/80 dark:bg-white/5 ring-1 ring-[#D4E6D8] dark:ring-white/10 shadow-xs">
                <JolChhobiLogo variant="full" size={44} />
              </div>
              <div className="text-[11px] font-semibold tracking-wide text-[#146B3A] dark:text-[#6EE7B7]">
                {t.home.kicker}
              </div>
            </motion.div>

            <motion.h1
              initial={prefersReducedMotion ? false : {opacity: 0, y: 12}}
              animate={{opacity: 1, y: 0}}
              transition={{...springTransition, delay: prefersReducedMotion ? 0 : 0.08}}
              className="font-display text-2xl sm:text-3xl lg:text-[2.2rem] font-bold tracking-tight text-[#103824] dark:text-[#F4F8F5] leading-[1.15]"
            >
              {t.home.heroTitle}
            </motion.h1>

            <motion.p
              initial={prefersReducedMotion ? false : {opacity: 0, y: 10}}
              animate={{opacity: 1, y: 0}}
              transition={{...springTransition, delay: prefersReducedMotion ? 0 : 0.12}}
              className="text-xs sm:text-sm font-semibold bg-gradient-to-r from-[#0E4D2F] via-[#0D9488] to-[#0284C7] dark:from-[#4ADE80] dark:to-[#38BDF8] bg-clip-text text-transparent"
            >
              {t.brand.tagline}
            </motion.p>

            <motion.p
              initial={prefersReducedMotion ? false : {opacity: 0, y: 10}}
              animate={{opacity: 1, y: 0}}
              transition={{...springTransition, delay: prefersReducedMotion ? 0 : 0.15}}
              className="text-xs sm:text-sm font-light text-[#4E6056] dark:text-[#A3B5AC] leading-relaxed max-w-xl"
            >
              {t.home.heroSubtitle}
            </motion.p>
          </div>

          {/* Compact Frosted-Glass Live Field Snapshot Strip */}
          <motion.div
            initial={prefersReducedMotion ? false : {opacity: 0, y: 10}}
            animate={{opacity: 1, y: 0}}
            transition={{...springTransition, delay: prefersReducedMotion ? 0 : 0.18}}
            className="grid grid-cols-3 gap-2"
          >
            <Link
              to="/rainfall"
              className="min-w-0 group/tile rounded-xl border border-[#DCECE0] dark:border-white/10 bg-white/75 dark:bg-[#162620]/75 backdrop-blur-sm px-2 sm:px-2.5 py-2 hover:bg-white dark:hover:bg-[#1C3029] hover:border-[#7DD3FC] hover:-translate-y-0.5 transition-[transform,background-color,border-color] duration-200"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-medium text-[#4E6056] dark:text-[#A3B5AC] truncate">
                  {liveStats.hasRecords ? t.home.snapshotRainfall : t.home.snapshotSubOffline}
                </span>
                <CloudRain className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#38BDF8] shrink-0" />
              </div>
              <div className="mt-0.5 font-mono-num text-xs sm:text-sm font-bold text-[#103824] dark:text-white truncate">
                {liveStats.hasRecords ? liveStats.formattedRain : t.home.snapshotOfflineReady}
              </div>
            </Link>

            <Link
              to="/comparison"
              className="min-w-0 group/tile rounded-xl border border-[#DCECE0] dark:border-white/10 bg-white/75 dark:bg-[#162620]/75 backdrop-blur-sm px-2 sm:px-2.5 py-2 hover:bg-white dark:hover:bg-[#1C3029] hover:border-[#5EEAD4] hover:-translate-y-0.5 transition-[transform,background-color,border-color] duration-200"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-medium text-[#4E6056] dark:text-[#A3B5AC] truncate">
                  {liveStats.hasRecords ? t.home.snapshotVillages : t.home.snapshotSubBilingual}
                </span>
                <MapPin className="w-3.5 h-3.5 text-[#0D9488] dark:text-[#2DD4BF] shrink-0" />
              </div>
              <div className="mt-0.5 font-mono-num text-xs sm:text-sm font-bold text-[#103824] dark:text-white truncate">
                {liveStats.hasRecords ? liveStats.villageCount : t.home.snapshotBilingual}
              </div>
            </Link>

            <Link
              to="/dashboard"
              className="min-w-0 group/tile rounded-xl border border-[#DCECE0] dark:border-white/10 bg-white/75 dark:bg-[#162620]/75 backdrop-blur-sm px-2 sm:px-2.5 py-2 hover:bg-white dark:hover:bg-[#1C3029] hover:border-[#86EFAC] hover:-translate-y-0.5 transition-[transform,background-color,border-color] duration-200"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-medium text-[#4E6056] dark:text-[#A3B5AC] truncate">
                  {liveStats.hasRecords ? t.home.snapshotEntries : t.home.snapshotSubModel}
                </span>
                <Sprout className="w-3.5 h-3.5 text-[#16A34A] dark:text-[#4ADE80] shrink-0" />
              </div>
              <div className="mt-0.5 font-mono-num text-xs sm:text-sm font-bold text-[#103824] dark:text-white truncate">
                {liveStats.hasRecords ? liveStats.totalLogs : t.home.snapshot3DModel}
              </div>
            </Link>
          </motion.div>

          {/* Compact Action Row + Quick 2-Min Judge PPT Trigger */}
          <motion.div
            initial={prefersReducedMotion ? false : {opacity: 0, y: 10}}
            animate={{opacity: 1, y: 0}}
            transition={{...springTransition, delay: prefersReducedMotion ? 0 : 0.22}}
            className="space-y-2.5"
          >
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
              <Link
                to="/add"
                className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#146B3A] to-[#47A534] hover:from-[#0F552E] hover:to-[#3A8E29] text-white text-xs sm:text-sm font-semibold shadow-sm active:scale-[0.98] transition-[transform,opacity] whitespace-nowrap"
              >
                <span>{t.home.startRecording}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>

              <button
                type="button"
                onClick={() => setPptTrigger((n) => n + 1)}
                className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#0284C7] to-[#0D9488] hover:from-[#0369A1] hover:to-[#0F766E] text-white text-xs sm:text-sm font-semibold shadow-sm active:scale-[0.98] transition-[transform,opacity] cursor-pointer whitespace-nowrap"
              >
                <Presentation className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? '২-মিনিট PPT ট্যুর' : '2-Min Judge PPT'}</span>
              </button>

              <Link
                to="/dashboard"
                className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl border border-[#CDE3D2] dark:border-white/14 bg-white/85 dark:bg-[#192A22] hover:bg-white text-[#103824] dark:text-[#F4F8F5] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <span>{t.home.openDashboard}</span>
              </Link>

              <button
                type="button"
                onClick={handleLoadDemo}
                disabled={loadingSample}
                className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold text-[#146B3A] dark:text-[#6EE7B7] hover:bg-[#EAF6ED] dark:hover:bg-[#193024] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                <span>{loadingSample ? t.common.loading : t.home.trySampleData}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-light text-[#4E6056] dark:text-[#A3B5AC]">
              <span className="inline-flex items-center gap-1.5">
                <WifiOff className="w-3.5 h-3.5 text-[#146B3A] dark:text-[#4ADE80]" />
                {t.home.offlineReady}
              </span>
              <PWAInstallButton compact />
            </div>
          </motion.div>
        </div>

        {/* Preserved Interactive Three.js 3D Animated Paddy Field & Rain-Gauge Scene */}
        <div className="relative z-10 lg:col-span-6 flex min-h-[260px] sm:min-h-[320px] lg:min-h-[370px]">
          <HeroFieldScene />
        </div>
      </section>

      {/* Interactive 2-Minute Judge Tour PPT Deck right on the Home Page */}
      <JudgeTourPPT externalFullscreenTrigger={pptTrigger} />

      {/* Compact Core Features Grid */}
      <section className="space-y-4">
        <div className="max-w-2xl space-y-1">
          <h2 className="font-display text-lg sm:text-2xl font-bold text-[#103824] dark:text-white">
            {t.home.featuresTitle}
          </h2>
          <p className="text-xs sm:text-sm font-light text-[#4E6056] dark:text-[#A3B5AC] leading-relaxed">
            {t.home.featuresSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {t.home.featureList.map((feat, idx) => {
            const Icon = featureIcons[idx % featureIcons.length];
            const grad = featureGradients[idx % featureGradients.length];
            return (
              <div
                key={feat.title}
                className="group rounded-[20px] border border-[#DCECE0] dark:border-[#243D30] bg-white dark:bg-[#14231C] p-4 flex flex-col justify-between space-y-2.5 shadow-[0_2px_8px_rgba(14,77,47,0.04)] hover:border-[#86EFAC] dark:hover:border-[#4ADE80]/35 hover:-translate-y-0.5 transition-[transform,border-color] duration-200"
              >
                <div className="space-y-2">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-8 h-8 rounded-xl bg-gradient-to-br ${grad} text-white flex items-center justify-center shrink-0 shadow-xs`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <h3 className="font-display text-sm sm:text-base font-semibold text-[#103824] dark:text-white leading-snug">
                      {feat.title}
                    </h3>
                  </div>
                  <p className="text-xs sm:text-[13px] font-light text-[#4E6056] dark:text-[#A3B5AC] leading-relaxed">
                    {feat.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Compact How JolChhobi Works + Side-by-Side Prototype & Field Rain-Gauge Showcase */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch border-t border-[#DCECE0] dark:border-[#243D30] pt-6 sm:pt-7">
        <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-3 items-stretch">
          {showcasePhotos.map((photo) => (
            <button
              key={photo.id}
              type="button"
              onClick={() => setLightboxId(photo.id)}
              aria-label={`${photo.title} — ${t.home.tapToInspect}`}
              className="group relative flex flex-col rounded-[20px] overflow-hidden border border-[#CDE3D2] dark:border-white/12 bg-[#EAF4EC] dark:bg-[#16221D] min-h-[205px] sm:min-h-[255px] text-left cursor-pointer shadow-xs hover:border-[#4ADE80] hover:-translate-y-0.5 transition-[transform,border-color] duration-200"
            >
              {!photo.err ? (
                <img
                  src={photo.src}
                  alt={photo.alt}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  decoding="async"
                  onError={photo.onErr}
                  className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-6 text-[#146B3A]">
                  <CloudRain className="w-10 h-10" />
                  <span className="text-xs font-medium text-center">{photo.title}</span>
                </div>
              )}

              <span
                aria-hidden="true"
                className="absolute top-2.5 right-2.5 w-7 h-7 rounded-lg bg-black/45 backdrop-blur-md border border-white/25 text-white flex items-center justify-center opacity-85 group-hover:opacity-100"
              >
                <Expand className="w-3.5 h-3.5" />
              </span>

              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent pt-8 pb-3 px-3">
                <div className="text-xs sm:text-sm font-display font-semibold text-white leading-snug">
                  {photo.title}
                </div>
                <p className="mt-0.5 text-[10px] sm:text-[11px] text-white/85 leading-snug line-clamp-2">
                  {photo.caption}
                </p>
              </div>
            </button>
          ))}
        </div>

        <div className="lg:col-span-6 flex flex-col justify-center space-y-3.5">
          <h2 className="font-display text-lg sm:text-2xl font-bold text-[#103824] dark:text-white">
            {t.home.howItWorksTitle}
          </h2>
          <div className="space-y-3">
            {t.home.steps.map((step, idx) => {
              const stepGrad = featureGradients[idx % featureGradients.length];
              return (
                <div
                  key={step.num}
                  className="flex items-start gap-3 pb-3 border-b border-[#DCECE0] dark:border-[#243D30] last:border-b-0 last:pb-0"
                >
                  <span
                    className={`w-7 h-7 rounded-lg bg-gradient-to-br ${stepGrad} text-white font-mono-num text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5`}
                  >
                    {step.num}
                  </span>
                  <div className="space-y-0.5">
                    <h3 className="font-display text-sm sm:text-base font-semibold text-[#103824] dark:text-white">
                      {step.title}
                    </h3>
                    <p className="text-xs sm:text-[13px] font-light text-[#4E6056] dark:text-[#A3B5AC] leading-relaxed">
                      {step.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Compact Target Beneficiaries */}
      <section className="space-y-4 border-t border-[#DCECE0] dark:border-[#243D30] pt-6 sm:pt-7">
        <h2 className="font-display text-lg sm:text-2xl font-bold text-[#103824] dark:text-white">
          {t.home.beneficiariesTitle}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {t.home.beneficiaries.map((item, idx) => {
            const Icon = beneficiaryIcons[idx % beneficiaryIcons.length];
            const cardTone = beneficiaryAccents[idx % beneficiaryAccents.length];
            const iconGrad = featureGradients[idx % featureGradients.length];
            return (
              <div
                key={item.role}
                className={`rounded-[20px] border bg-gradient-to-b ${cardTone} p-4 space-y-2`}
              >
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-8 h-8 rounded-xl bg-gradient-to-br ${iconGrad} text-white flex items-center justify-center shrink-0`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="font-display text-sm sm:text-base font-semibold text-[#103824] dark:text-white">
                    {item.role}
                  </h3>
                </div>
                <p className="text-xs sm:text-[13px] font-light text-[#4E6056] dark:text-[#A3B5AC] leading-relaxed">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Dedicated My Inventor Section — Rohit Roy · PM SHRI Jawahar Navodaya Vidyalaya · rohitroy.lovable.app */}
      <MyInventorSection />

      {/* Compact About & Scientific Reliability */}
      <section className="rounded-[24px] border border-black/[0.07] dark:border-white/[0.09] bg-white/95 dark:bg-[#121E18]/95 p-5 sm:p-6 space-y-3.5 shadow-[0_4px_24px_-12px_rgba(16,56,36,0.08)]">
        <div className="max-w-3xl space-y-2">
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#103824] dark:text-white">
            {t.home.aboutTitle}
          </h2>
          <p className="text-xs sm:text-sm font-light text-[#4E6056] dark:text-[#A3B5AC] leading-relaxed">
            {t.home.aboutBody}
          </p>
        </div>

        <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.08] flex items-start gap-2.5 text-xs sm:text-sm">
          <ShieldCheck className="w-4 h-4 text-[#16A34A] dark:text-[#4ADE80] shrink-0 mt-0.5" />
          <p className="font-light leading-relaxed text-[#4E6056] dark:text-[#A3B5AC]">
            {t.home.reliabilityNote}
          </p>
        </div>
      </section>

      {/* Frosted iOS-Style Side-by-Side Photo Inspector Lightbox */}
      <AnimatePresence>
        {activeLightboxPhoto && (
          <motion.div
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: 0.18}}
            onClick={() => setLightboxId(null)}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-label={activeLightboxPhoto.title}
          >
            <motion.div
              initial={prefersReducedMotion ? false : {opacity: 0, scale: 0.94, y: 12}}
              animate={{opacity: 1, scale: 1, y: 0}}
              exit={prefersReducedMotion ? undefined : {opacity: 0, scale: 0.96, y: 8}}
              transition={springTransition}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl rounded-[24px] overflow-hidden border border-white/15 bg-[#121D18]/95 text-[#F6F2E7] shadow-2xl"
            >
              <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10">
                <div className="min-w-0">
                  <div className="font-display text-base font-semibold truncate">
                    {activeLightboxPhoto.title}
                  </div>
                  <div className="text-xs text-[#A3B5AC] truncate">
                    {activeLightboxPhoto.caption}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxId(null)}
                  aria-label={t.common.close}
                  className="min-h-[38px] min-w-[38px] rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="bg-black/40 flex items-center justify-center max-h-[65vh] overflow-hidden">
                <img
                  src={activeLightboxPhoto.src}
                  alt={activeLightboxPhoto.alt}
                  referrerPolicy="no-referrer"
                  className="w-full max-h-[65vh] object-contain"
                />
              </div>

              <div className="flex items-center justify-center gap-2 p-3 bg-[#0F1714] border-t border-white/10">
                {showcasePhotos.map((p) => {
                  const selected = p.id === activeLightboxPhoto.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setLightboxId(p.id)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                        selected
                          ? 'bg-gradient-to-r from-[#146B3A] to-[#47A534] text-white shadow-sm'
                          : 'bg-white/10 text-[#C5D4CC] hover:bg-white/15'
                      }`}
                    >
                      {p.title}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
