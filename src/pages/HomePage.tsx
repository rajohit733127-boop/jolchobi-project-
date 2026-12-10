import React, {useState} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import {motion} from 'motion/react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CloudRain,
  Database,
  FileText,
  GraduationCap,
  Layers,
  ShieldCheck,
  Sprout,
  Users,
  WifiOff,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {seedSampleData} from '../db/sampleData';
import {JolChhobiLogo} from '../components/Logo';
import {PWAInstallButton} from '../components/PWAInstallButton';

const HERO_IMG = '/src/assets/images/hero_tapan_paddy_sky_1796887814478.jpg';
const GAUGE_IMG = '/src/assets/images/field_rain_gauge_1796887815144.jpg';

export const HomePage: React.FC = () => {
  const {t, notify} = useApp();
  const navigate = useNavigate();
  const [loadingSample, setLoadingSample] = useState(false);
  const [heroImgErr, setHeroImgErr] = useState(false);
  const [gaugeImgErr, setGaugeImgErr] = useState(false);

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

  const featureIcons = [CloudRain, Sprout, Layers, BarChart3, FileText, BookOpen];
  const beneficiaryIcons = [Sprout, GraduationCap, Users, Database];

  return (
    <div className="space-y-14 lg:space-y-20">
      {/* Hero Section — Balanced 2-Column Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch pt-2">
        <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <JolChhobiLogo size={44} />
              <div className="text-xs font-medium text-[#B47B09] dark:text-[#F0B93E]">
                {t.home.kicker}
              </div>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-[#1B2A22] dark:text-[#F6F2E7] leading-[1.15]">
              {t.home.heroTitle}
            </h1>

            <p className="text-sm sm:text-base font-medium text-[#0369A1] dark:text-[#38BDF8]">
              {t.brand.tagline}
            </p>

            <p className="text-sm sm:text-base text-[#4E6056] dark:text-[#A3B5AC] leading-relaxed max-w-xl">
              {t.home.heroSubtitle}
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/add"
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold shadow-sm active:scale-[0.98] transition-all whitespace-nowrap"
              >
                <span>{t.home.startRecording}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <Link
                to="/dashboard"
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl border border-[#D49B1A]/60 bg-[#FAF3DE] dark:bg-[#24332C] hover:bg-[#F5E6BE] dark:hover:bg-[#2D4037] text-[#1B2A22] dark:text-[#F6F2E7] text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <span>{t.home.openDashboard}</span>
              </Link>

              <button
                type="button"
                onClick={handleLoadDemo}
                disabled={loadingSample}
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-2.5 rounded-xl text-sm font-medium text-[#0369A1] dark:text-[#38BDF8] hover:bg-[#E0F2FE]/60 dark:hover:bg-[#0C2D42] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                <span>{loadingSample ? t.common.loading : t.home.trySampleData}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[#4E6056] dark:text-[#A3B5AC]">
              <span className="inline-flex items-center gap-1.5">
                <WifiOff className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#38BDF8]" />
                {t.home.offlineReady}
              </span>
              <PWAInstallButton compact />
            </div>
          </div>
        </div>

        {/* Hero Visual Frame */}
        <motion.div
          initial={{opacity: 0, scale: 0.985}}
          animate={{opacity: 1, scale: 1}}
          transition={{duration: 0.35, ease: [0.16, 1, 0.3, 1]}}
          className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#F6F0DF] dark:bg-[#16221D] min-h-[260px] lg:min-h-[380px]"
        >
          {!heroImgErr ? (
            <img
              src={HERO_IMG}
              alt="Golden morning light over rural West Bengal paddy fields in Tapan Block"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgErr(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#E0F2FE] via-[#FDFBF4] to-[#FEF3C7] dark:from-[#0C2D42] dark:via-[#16221D] dark:to-[#33270B]">
              <JolChhobiLogo size={64} />
              <p className="mt-4 font-display text-lg font-semibold text-[#1B2A22] dark:text-[#F6F2E7]">
                {t.brand.name}
              </p>
              <p className="text-xs text-[#4E6056] dark:text-[#A3B5AC] mt-1">{t.brand.region}</p>
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-5 text-white">
            <div className="text-xs font-medium text-[#FDE68A]">{t.brand.region}</div>
            <div className="text-sm font-medium mt-0.5 text-white/95">
              {t.brand.subtitle}
            </div>
          </div>
        </motion.div>
      </section>

      {/* Core Features Grid */}
      <section className="space-y-8 border-t border-[#E5DCC4] dark:border-[#2A3D35] pt-12">
        <div className="max-w-2xl space-y-2">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1B2A22] dark:text-[#F6F2E7]">
            {t.home.featuresTitle}
          </h2>
          <p className="text-sm sm:text-base text-[#4E6056] dark:text-[#A3B5AC] leading-relaxed">
            {t.home.featuresSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {t.home.featureList.map((feat, idx) => {
            const Icon = featureIcons[idx % featureIcons.length];
            const accentSky = idx % 2 === 0;
            return (
              <motion.div
                key={feat.title}
                whileHover={{y: -3}}
                transition={{duration: 0.18}}
                className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-6 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                      accentSky
                        ? 'bg-[#E0F2FE] dark:bg-[#0C2D42] text-[#0284C7] dark:text-[#38BDF8]'
                        : 'bg-[#FEF3C7] dark:bg-[#33270B] text-[#B47B09] dark:text-[#F0B93E]'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-display text-lg font-semibold text-[#1B2A22] dark:text-[#F6F2E7]">
                    {feat.title}
                  </h3>
                  <p className="text-sm text-[#4E6056] dark:text-[#A3B5AC] leading-relaxed">
                    {feat.desc}
                  </p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* How JolChhobi Works + Rain Gauge Documentary Feature */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch border-t border-[#E5DCC4] dark:border-[#2A3D35] pt-12">
        <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#F6F0DF] dark:bg-[#16221D] min-h-[260px]">
          {!gaugeImgErr ? (
            <img
              src={GAUGE_IMG}
              alt="Field rain gauge next to young paddy seedlings in rural West Bengal"
              referrerPolicy="no-referrer"
              onError={() => setGaugeImgErr(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center p-8 text-[#0284C7]">
              <CloudRain className="w-16 h-16" />
            </div>
          )}
        </div>

        <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1B2A22] dark:text-[#F6F2E7]">
            {t.home.howItWorksTitle}
          </h2>
          <div className="space-y-5">
            {t.home.steps.map((step) => (
              <div
                key={step.num}
                className="flex items-start gap-4 pb-5 border-b border-[#E5DCC4] dark:border-[#2A3D35] last:border-b-0 last:pb-0"
              >
                <span className="font-mono-num text-sm font-semibold text-[#B47B09] dark:text-[#F0B93E] pt-0.5 shrink-0">
                  {step.num}.
                </span>
                <div className="space-y-1">
                  <h3 className="font-display text-base sm:text-lg font-semibold text-[#1B2A22] dark:text-[#F6F2E7]">
                    {step.title}
                  </h3>
                  <p className="text-sm text-[#4E6056] dark:text-[#A3B5AC] leading-relaxed">
                    {step.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Target Beneficiaries */}
      <section className="space-y-8 border-t border-[#E5DCC4] dark:border-[#2A3D35] pt-12">
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1B2A22] dark:text-[#F6F2E7]">
          {t.home.beneficiariesTitle}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {t.home.beneficiaries.map((item, idx) => {
            const Icon = beneficiaryIcons[idx % beneficiaryIcons.length];
            return (
              <div
                key={item.role}
                className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FAF6EA] dark:bg-[#16221D] p-5 space-y-3"
              >
                <Icon className="w-5 h-5 text-[#0284C7] dark:text-[#38BDF8]" />
                <h3 className="font-display text-base font-semibold text-[#1B2A22] dark:text-[#F6F2E7]">
                  {item.role}
                </h3>
                <p className="text-sm text-[#4E6056] dark:text-[#A3B5AC] leading-relaxed">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* About & Scientific Reliability */}
      <section className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-6 sm:p-8 space-y-5">
        <div className="max-w-3xl space-y-3">
          <h2 className="font-display text-2xl font-bold text-[#1B2A22] dark:text-[#F6F2E7]">
            {t.home.aboutTitle}
          </h2>
          <p className="text-sm sm:text-base text-[#4E6056] dark:text-[#A3B5AC] leading-relaxed">
            {t.home.aboutBody}
          </p>
        </div>

        <div className="pt-4 border-t border-[#E5DCC4] dark:border-[#2A3D35] flex items-start gap-3 text-sm text-[#1B2A22] dark:text-[#F6F2E7]">
          <ShieldCheck className="w-5 h-5 text-[#1E6B45] dark:text-[#4ADE80] shrink-0 mt-0.5" />
          <p className="leading-relaxed text-[#4E6056] dark:text-[#A3B5AC]">
            {t.home.reliabilityNote}
          </p>
        </div>
      </section>
    </div>
  );
};
