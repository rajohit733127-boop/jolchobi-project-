import React, {useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {useLiveQuery} from 'dexie-react-hooks';
import {
  Database,
  HardDrive,
  Info,
  Languages,
  Moon,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {db} from '../db/database';
import {clearAllRealData} from '../db/services';
import {clearSampleData, resetSampleData, seedSampleData} from '../db/sampleData';
import {usePWAInstall} from '../hooks/usePWA';
import {PWAInstallButton} from '../components/PWAInstallButton';
import {ConfirmDialog} from '../components/CommonUI';
import {JolChhobiLogo} from '../components/Logo';

export const SettingsPage: React.FC = () => {
  const {
    t,
    lang,
    setLang,
    theme,
    setTheme,
    rainfallUnit,
    setRainfallUnit,
    showSampleData,
    setShowSampleData,
    notify,
  } = useApp();
  const {isInstalled} = usePWAInstall();

  const [storageEstimate, setStorageEstimate] = useState<{usageKb: number; quotaMb: number} | null>(
    null
  );
  const [busyDemo, setBusyDemo] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const dbStats = useLiveQuery(async () => {
    const [v, f, fl, r, c, o, photos] = await Promise.all([
      db.villages.count(),
      db.farmers.count(),
      db.fields.count(),
      db.rainfallRecords.count(),
      db.cropRecords.count(),
      db.fieldObservations.count(),
      db.photos.toArray(),
    ]);
    const sampleCount = await db.villages.filter((x) => x.isSample).count();
    const photoBytes = photos.reduce((s, p) => s + (p.sizeBytes || p.blob.size || 0), 0);
    return {
      totalRecords: v + f + fl + r + c + o,
      photoCount: photos.length,
      photoKb: Math.round(photoBytes / 1024),
      hasSample: sampleCount > 0,
    };
  }, []);

  useEffect(() => {
    if (navigator.storage && navigator.storage.estimate) {
      navigator.storage
        .estimate()
        .then((est) => {
          setStorageEstimate({
            usageKb: Math.round((est.usage ?? 0) / 1024),
            quotaMb: Math.round((est.quota ?? 0) / (1024 * 1024)),
          });
        })
        .catch(() => {});
    }
  }, [dbStats?.totalRecords, dbStats?.photoCount]);

  const handleToggleDemo = async () => {
    setBusyDemo(true);
    try {
      if (!showSampleData) {
        if (!dbStats?.hasSample) {
          await seedSampleData();
        } else {
          setShowSampleData(true);
        }
        notify(t.status.sampleModeBanner, 'info');
      } else {
        setShowSampleData(false);
        notify(t.settings.hideDemo, 'info');
      }
    } catch {
      notify(t.common.errorGeneric, 'error');
    } finally {
      setBusyDemo(false);
    }
  };

  const handleResetDemo = async () => {
    setBusyDemo(true);
    try {
      await resetSampleData();
      notify(t.settings.resetDemo);
    } catch {
      notify(t.common.errorGeneric, 'error');
    } finally {
      setBusyDemo(false);
    }
  };

  const handleRemoveDemo = async () => {
    setBusyDemo(true);
    try {
      await clearSampleData();
      notify(t.settings.clearDemo);
    } catch {
      notify(t.common.errorGeneric, 'error');
    } finally {
      setBusyDemo(false);
    }
  };

  const handleClearAllReal = async () => {
    try {
      await clearAllRealData();
      notify(t.common.deletedSuccess);
    } catch {
      notify(t.common.errorGeneric, 'error');
    } finally {
      setConfirmClearAll(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1B2A22] dark:text-[#F6F2E7]">
          {t.settings.title}
        </h1>
        <p className="text-sm text-[#4E6056] dark:text-[#A3B5AC] mt-1">{t.settings.subtitle}</p>
      </div>

      {/* Preferences: Language, Theme, Rainfall Unit */}
      <section className="rounded-[22px] border border-black/[0.07] dark:border-white/[0.09] bg-white dark:bg-[#121E18] p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Language */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Languages className="w-4 h-4 text-[#0284C7]" />
              <span>{t.settings.language}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`min-h-[44px] rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                  lang === 'en'
                    ? 'bg-[#E0F2FE] dark:bg-[#0C2D42] border-[#0284C7] text-[#0369A1] dark:text-[#38BDF8]'
                    : 'bg-[#FDFBF4] dark:bg-[#1D2C26] border-[#E5DCC4] dark:border-[#2A3D35]'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLang('bn')}
                className={`min-h-[44px] rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                  lang === 'bn'
                    ? 'bg-[#E0F2FE] dark:bg-[#0C2D42] border-[#0284C7] text-[#0369A1] dark:text-[#38BDF8]'
                    : 'bg-[#FDFBF4] dark:bg-[#1D2C26] border-[#E5DCC4] dark:border-[#2A3D35]'
                }`}
              >
                বাংলা
              </button>
            </div>
          </div>

          {/* Theme */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold">
              {theme === 'light' ? (
                <Sun className="w-4 h-4 text-[#B47B09]" />
              ) : (
                <Moon className="w-4 h-4 text-[#F0B93E]" />
              )}
              <span>{t.settings.theme}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`min-h-[44px] px-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                  theme === 'light'
                    ? 'bg-[#FAF3DE] border-[#D49B1A] text-[#784A06]'
                    : 'bg-[#FDFBF4] dark:bg-[#1D2C26] border-[#E5DCC4] dark:border-[#2A3D35]'
                }`}
              >
                {t.settings.light}
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`min-h-[44px] px-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                  theme === 'dark'
                    ? 'bg-[#0C2D42] border-[#38BDF8] text-[#38BDF8]'
                    : 'bg-[#FDFBF4] dark:bg-[#1D2C26] border-[#E5DCC4] dark:border-[#2A3D35]'
                }`}
              >
                {t.settings.dark}
              </button>
            </div>
          </div>

          {/* Rainfall Unit */}
          <div className="space-y-2.5">
            <div className="text-sm font-semibold">{t.settings.rainfallUnit}</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRainfallUnit('mm')}
                className={`min-h-[44px] rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                  rainfallUnit === 'mm'
                    ? 'bg-[#E0F2FE] dark:bg-[#0C2D42] border-[#0284C7] text-[#0369A1] dark:text-[#38BDF8]'
                    : 'bg-[#FDFBF4] dark:bg-[#1D2C26] border-[#E5DCC4] dark:border-[#2A3D35]'
                }`}
              >
                mm ({t.common.mm})
              </button>
              <button
                type="button"
                onClick={() => setRainfallUnit('in')}
                className={`min-h-[44px] rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                  rainfallUnit === 'in'
                    ? 'bg-[#E0F2FE] dark:bg-[#0C2D42] border-[#0284C7] text-[#0369A1] dark:text-[#38BDF8]'
                    : 'bg-[#FDFBF4] dark:bg-[#1D2C26] border-[#E5DCC4] dark:border-[#2A3D35]'
                }`}
              >
                inches ({t.common.inches})
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Demonstration Mode */}
      <section className="rounded-[22px] border border-black/[0.07] dark:border-white/[0.09] bg-white dark:bg-[#121E18] p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Database className="w-5 h-5 text-[#B47B09] dark:text-[#F0B93E]" />
          <h2 className="font-display text-lg font-semibold">{t.settings.demoMode}</h2>
        </div>
        <p className="text-sm text-[#4E6056] dark:text-[#A3B5AC] leading-relaxed">
          {t.settings.demoModeDesc}
        </p>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={busyDemo}
            onClick={handleToggleDemo}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
          >
            {showSampleData ? t.settings.hideDemo : t.settings.enableDemo}
          </button>
          {dbStats?.hasSample && (
            <>
              <button
                type="button"
                disabled={busyDemo}
                onClick={handleResetDemo}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FAF6EA] dark:bg-[#1D2C26] text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{t.settings.resetDemo}</span>
              </button>
              <button
                type="button"
                disabled={busyDemo}
                onClick={handleRemoveDemo}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#FCA5A5] text-[#DC2626] dark:text-[#FCA5A5] text-xs font-semibold cursor-pointer"
              >
                {t.settings.clearDemo}
              </button>
            </>
          )}
        </div>
      </section>

      {/* Storage Usage & PWA Installation */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="rounded-[22px] border border-black/[0.07] dark:border-white/[0.09] bg-white dark:bg-[#121E18] p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <HardDrive className="w-5 h-5 text-[#0284C7]" />
            <h2 className="font-display text-lg font-semibold">{t.settings.storageUsage}</h2>
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-[#4E6056] dark:text-[#A3B5AC]">{t.settings.recordsStored}</span>
              <strong className="font-mono-num">{dbStats?.totalRecords ?? 0}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#4E6056] dark:text-[#A3B5AC]">{t.settings.photosStored}</span>
              <strong className="font-mono-num">
                {dbStats?.photoCount ?? 0} ({dbStats?.photoKb ?? 0} KB)
              </strong>
            </div>
            {storageEstimate && (
              <div className="flex justify-between">
                <span className="text-[#4E6056] dark:text-[#A3B5AC]">{t.settings.estimatedSize}</span>
                <strong className="font-mono-num">
                  {storageEstimate.usageKb} KB / {storageEstimate.quotaMb} MB
                </strong>
              </div>
            )}
          </div>
          <Link
            to="/reports"
            className="inline-block text-xs font-semibold text-[#0284C7] dark:text-[#38BDF8] hover:underline pt-1"
          >
            {t.reports.backupSection} →
          </Link>
        </section>

        <section className="rounded-[22px] border border-black/[0.07] dark:border-white/[0.09] bg-white dark:bg-[#121E18] p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Smartphone className="w-5 h-5 text-[#B47B09] dark:text-[#F0B93E]" />
            <h2 className="font-display text-lg font-semibold">{t.settings.pwaSection}</h2>
          </div>
          <p className="text-sm text-[#4E6056] dark:text-[#A3B5AC] leading-relaxed">
            {isInstalled ? t.settings.pwaInstalled : t.settings.pwaReady}
          </p>
          <PWAInstallButton />
        </section>
      </div>

      {/* Privacy & Scientific Reliability */}
      <section className="rounded-[22px] border border-black/[0.07] dark:border-white/[0.09] bg-white dark:bg-[#121E18] p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 text-[#1E6B45] dark:text-[#4ADE80]" />
          <h2 className="font-display text-lg font-semibold">{t.settings.privacyTitle}</h2>
        </div>
        <ul className="space-y-2 text-sm text-[#4E6056] dark:text-[#A3B5AC] list-disc list-inside leading-relaxed">
          {t.settings.privacyItems.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      </section>

      {/* About JolChhobi & My Inventor */}
      <section className="rounded-2xl border border-black/[0.07] dark:border-white/[0.09] bg-white dark:bg-[#16221D] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <JolChhobiLogo variant="full" size={68} />
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Info className="w-5 h-5 text-[#0284C7]" />
              <h2 className="font-display text-lg font-semibold">{t.settings.aboutTitle}</h2>
            </div>
            <p className="text-sm text-[#4E6056] dark:text-[#A3B5AC] leading-relaxed">
              {t.settings.aboutText}
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-[#B47B09] dark:text-[#F0B93E] pt-0.5">
              <span>{t.brand.madeBy} · {t.brand.program}</span>
              <a
                href="https://rohitroy.lovable.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#0284C7] dark:text-[#38BDF8] hover:underline"
              >
                rohitroy.lovable.app ↗
              </a>
              <Link
                to="/inventor"
                className="text-[#146B3A] dark:text-[#4ADE80] hover:underline"
              >
                {t.nav.inventor} →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Clear Local Data (Danger Zone) */}
      <section className="rounded-2xl border border-[#FCA5A5] dark:border-[#7F1D1D] bg-[#FEF2F2]/60 dark:bg-[#2A1212] p-6 space-y-3">
        <h2 className="font-display text-lg font-semibold text-[#991B1B] dark:text-[#FECACA]">
          {t.settings.dangerZone}
        </h2>
        <p className="text-sm text-[#7F1D1D] dark:text-[#FCA5A5]">{t.settings.clearAllDesc}</p>
        <button
          type="button"
          onClick={() => setConfirmClearAll(true)}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
          <span>{t.settings.clearAllBtn}</span>
        </button>
      </section>

      <ConfirmDialog
        open={confirmClearAll}
        title={t.settings.dangerZone}
        body={t.settings.clearConfirmText}
        confirmLabel={t.settings.clearAllBtn}
        cancelLabel={t.common.cancel}
        onConfirm={handleClearAllReal}
        onCancel={() => setConfirmClearAll(false)}
      />
    </div>
  );
};
