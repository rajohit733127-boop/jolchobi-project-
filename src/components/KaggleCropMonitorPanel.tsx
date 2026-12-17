import React, {useMemo, useState} from 'react';
import {
  CheckCircle2,
  Database,
  Droplets,
  FlaskConical,
  Plus,
  Search,
  Sprout,
  Thermometer,
  TrendingUp,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {saveCropRecord, todayIsoDate} from '../db/services';
import {
  KAGGLE_CROP_BENCHMARKS,
  scoreBenchmarkSuitability,
  type KaggleCropBenchmark,
} from '../data/kaggleCropBenchmarks';
import type {
  CropCategory,
  CropRecord,
  FieldObservation,
  FieldPlot,
  RainfallRecord,
  Village,
} from '../types/models';

interface KaggleCropMonitorPanelProps {
  cropRecords: CropRecord[];
  rainfallRecords: RainfallRecord[];
  fieldObservations: FieldObservation[];
  villages: Village[];
  fields: FieldPlot[];
}

export const KaggleCropMonitorPanel: React.FC<KaggleCropMonitorPanelProps> = ({
  cropRecords,
  rainfallRecords,
  fieldObservations,
  villages,
  fields,
}) => {
  const {t, lang, notify} = useApp();
  const isBn = lang === 'bn';

  const [categoryFilter, setCategoryFilter] = useState<'all' | CropCategory>('all');
  const [query, setQuery] = useState('');
  const [importingId, setImportingId] = useState<string | null>(null);

  // Recent 14-day cumulative rainfall from IndexedDB diary
  const {recent14dRainMm, latestSoil} = useMemo(() => {
    const today = todayIsoDate();
    const d = new Date(today + 'T00:00:00');
    d.setDate(d.getDate() - 14);
    const cutoff = d.toISOString().slice(0, 10);
    const recentSum = rainfallRecords
      .filter((r) => r.date >= cutoff)
      .reduce((acc, r) => acc + r.amountMm, 0);
    const sortedSoil = [...fieldObservations].sort((a, b) => b.date.localeCompare(a.date));
    return {
      recent14dRainMm: Math.round(recentSum * 10) / 10,
      latestSoil: sortedSoil[0]?.soilCondition,
    };
  }, [rainfallRecords, fieldObservations]);

  const filteredBenchmarks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return KAGGLE_CROP_BENCHMARKS.filter((b) => {
      if (categoryFilter !== 'all' && b.category !== categoryFilter) return false;
      if (q) {
        return (
          b.cropNameEn.toLowerCase().includes(q) ||
          b.cropNameBn.toLowerCase().includes(q) ||
          b.variety.toLowerCase().includes(q) ||
          b.seasonEn.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [categoryFilter, query]);

  const categoryGapStats = useMemo(() => {
    const totalLogged = cropRecords.length;
    const stressedCount = cropRecords.filter((c) => c.condition !== 'normal').length;
    const healthyPct = totalLogged > 0 ? Math.round(((totalLogged - stressedCount) / totalLogged) * 100) : 100;
    return {totalLogged, stressedCount, healthyPct};
  }, [cropRecords]);

  const handleImportBenchmark = async (b: KaggleCropBenchmark) => {
    const targetVillage = villages[0];
    const targetField =
      fields.find((f) => f.villageId === targetVillage?.id) ?? fields[0];

    if (!targetVillage || !targetField) {
      notify(
        isBn
          ? 'প্রথমে "তথ্য যোগ করুন" পাতা থেকে একটি গ্রাম ও জমি যোগ করুন।'
          : 'Add at least one Village & Field in Add Record before importing a plot.',
        'error'
      );
      return;
    }

    setImportingId(b.id);
    try {
      const today = todayIsoDate();
      const sowing = new Date(today + 'T00:00:00');
      sowing.setDate(sowing.getDate() - 35);
      await saveCropRecord({
        villageId: targetVillage.id,
        fieldId: targetField.id,
        category: b.category,
        cropName: isBn ? b.cropNameBn : b.cropNameEn,
        variety: b.variety,
        sowingDate: sowing.toISOString().slice(0, 10),
        growthStage: 'vegetative',
        observationDate: today,
        condition: 'normal',
        notes: `Kaggle Benchmark (${b.kaggleSource}) · NPK ${b.nitrogenKgHa}:${b.phosphorusKgHa}:${b.potassiumKgHa} · Target ${b.expectedYieldQHa[0]}–${b.expectedYieldQHa[1]} q/ha`,
      });
      notify(
        isBn
          ? `${b.cropNameBn} (${targetField.code}) ডায়েরিতে সংরক্ষিত হয়েছে।`
          : `${b.cropNameEn} logged to ${targetField.code} (${targetVillage.name}).`
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : t.common.errorGeneric, 'error');
    } finally {
      setImportingId(null);
    }
  };

  return (
    <section
      aria-label={isBn ? 'Kaggle কৃষি বেঞ্চমার্ক ডেটাবেস' : 'Kaggle Crop Benchmark Database'}
      className="rounded-2xl border border-[#C6E3CC] dark:border-[#244032] bg-gradient-to-br from-[#F4FBF6] via-[#FFFFFF] to-[#F0F9FF]/60 dark:from-[#12221B] dark:via-[#16221D] dark:to-[#102029] p-4 sm:p-6 space-y-5 shadow-xs"
    >
      {/* Header + Live Gap Summary (Always visible, never collapsed) */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#146B3A] to-[#46A535] text-white flex items-center justify-center shrink-0">
              <Database className="w-4 h-4" />
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#103824] dark:text-[#F6F2E7]">
              {isBn
                ? 'Kaggle ফসল পর্যবেক্ষণ বেঞ্চমার্ক ডেটাবেস'
                : 'Kaggle Agricultural Crop Benchmark Database'}
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[#4E6056] dark:text-[#A3B5AC]">
            {isBn
              ? 'Kaggle Crop Recommendation ও পশ্চিমবঙ্গ ফসল-উৎপাদন ডেটাসেটের সাথে আপনার স্থানীয় জমির বৃষ্টিপাত ও মাটির তুলনামূলক বিশ্লেষণ।'
              : 'Calibrated from Kaggle Crop Recommendation & India Crop Yield datasets (West Bengal / Dakshin Dinajpur), scored live against your diary rainfall & soil state.'}
          </p>
        </div>

        {/* Live Telemetry Summary Strip */}
        <div className="grid grid-cols-3 gap-2 shrink-0">
          <div className="rounded-xl border border-[#DCECE0] dark:border-[#2A3D35] bg-white dark:bg-[#1A2B23] px-3 py-2">
            <div className="text-[10px] font-medium text-[#4E6056] dark:text-[#A3B5AC]">
              {isBn ? '১৪ দিনের বৃষ্টি' : '14d Diary Rain'}
            </div>
            <div className="font-mono-num text-sm font-bold text-[#0284C7] dark:text-[#38BDF8]">
              {recent14dRainMm} mm
            </div>
          </div>
          <div className="rounded-xl border border-[#DCECE0] dark:border-[#2A3D35] bg-white dark:bg-[#1A2B23] px-3 py-2">
            <div className="text-[10px] font-medium text-[#4E6056] dark:text-[#A3B5AC]">
              {isBn ? 'নথিভুক্ত জমি' : 'Logged Plots'}
            </div>
            <div className="font-mono-num text-sm font-bold text-[#103824] dark:text-white">
              {categoryGapStats.totalLogged}
            </div>
          </div>
          <div className="rounded-xl border border-[#DCECE0] dark:border-[#2A3D35] bg-white dark:bg-[#1A2B23] px-3 py-2">
            <div className="text-[10px] font-medium text-[#4E6056] dark:text-[#A3B5AC]">
              {isBn ? 'সুস্থ হার' : 'Healthy Rate'}
            </div>
            <div className="font-mono-num text-sm font-bold text-[#16A34A] dark:text-[#4ADE80]">
              {categoryGapStats.healthyPct}%
            </div>
          </div>
        </div>
      </div>

      {/* Category Filter + Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              {key: 'all', label: isBn ? 'সব ফসল (৮)' : 'All Crops (8)'},
              {key: 'paddy', label: t.cropCategories.paddy},
              {key: 'jute', label: t.cropCategories.jute},
              {key: 'mustard', label: t.cropCategories.mustard},
              {key: 'wheat', label: t.cropCategories.wheat},
              {key: 'maize', label: t.cropCategories.maize},
              {key: 'vegetables', label: t.cropCategories.vegetables},
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setCategoryFilter(item.key)}
              className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                categoryFilter === item.key
                  ? 'bg-[#146B3A] text-white shadow-xs'
                  : 'bg-white dark:bg-[#1B2C24] border border-[#DCECE0] dark:border-[#2A3D35] text-[#4E6056] dark:text-[#A3B5AC] hover:text-[#103824] dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-64">
          <Search className="w-4 h-4 text-[#4E6056] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isBn ? 'জাত বা ফসল খুঁজুন...' : 'Search variety or crop...'}
            className="w-full min-h-[38px] pl-9 pr-3 rounded-xl border border-[#DCECE0] dark:border-[#2A3D35] bg-white dark:bg-[#1B2C24] text-xs sm:text-sm"
          />
        </div>
      </div>

      {/* Uncollapsed Benchmark Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {filteredBenchmarks.map((b) => {
          const loggedInCat = cropRecords.filter((c) => c.category === b.category);
          const stressedInCat = loggedInCat.filter((c) => c.condition !== 'normal').length;
          const suit = scoreBenchmarkSuitability(b, recent14dRainMm, latestSoil, loggedInCat.length);
          const statusColor =
            suit.status === 'optimal'
              ? 'text-[#15803D] dark:text-[#4ADE80] bg-[#DCFCE7] dark:bg-[#133322]'
              : suit.status === 'watch'
                ? 'text-[#B45309] dark:text-[#FBBF24] bg-[#FEF3C7] dark:bg-[#33270B]'
                : 'text-[#B91C1C] dark:text-[#FCA5A5] bg-[#FEE2E2] dark:bg-[#3A1717]';

          return (
            <div
              key={b.id}
              className="rounded-2xl border border-[#DCECE0] dark:border-[#283F33] bg-white dark:bg-[#16231D] p-4 flex flex-col justify-between space-y-3 shadow-xs hover:border-[#86EFAC] dark:hover:border-[#4ADE80]/40 transition-colors"
            >
              <div className="space-y-2.5">
                {/* Title + Suitability Score */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10.5px] font-semibold text-[#146B3A] dark:text-[#6EE7B7]">
                      {isBn ? b.seasonBn : b.seasonEn}
                    </div>
                    <h3 className="font-display text-sm sm:text-base font-bold text-[#103824] dark:text-white leading-snug">
                      {isBn ? b.cropNameBn : b.cropNameEn}
                    </h3>
                    <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC] truncate">
                      {b.variety}
                    </div>
                  </div>
                  <div
                    className={`px-2 py-1 rounded-lg text-[11px] font-mono-num font-bold shrink-0 ${statusColor}`}
                  >
                    {suit.score}% {isBn ? 'উপযোগী' : 'Fit'}
                  </div>
                </div>

                {/* NPK & Soil pH Row */}
                <div className="grid grid-cols-2 gap-1.5 text-[11px] bg-[#F7FBF8] dark:bg-[#1B2B23] rounded-xl p-2 border border-[#E6F1E9] dark:border-[#243B30]">
                  <div className="flex items-center gap-1 text-[#103824] dark:text-[#E2EFE6]">
                    <FlaskConical className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
                    <span className="font-mono-num font-semibold">
                      N{b.nitrogenKgHa}:P{b.phosphorusKgHa}:K{b.potassiumKgHa}
                    </span>
                  </div>
                  <div className="flex items-center justify-end gap-1 font-mono-num text-[#4E6056] dark:text-[#A3B5AC]">
                    <span>pH</span>
                    <strong className="text-[#103824] dark:text-white">
                      {b.optimalPh[0]}–{b.optimalPh[1]}
                    </strong>
                  </div>
                  <div className="flex items-center gap-1 text-[#4E6056] dark:text-[#A3B5AC]">
                    <Thermometer className="w-3.5 h-3.5 text-[#EA580C] shrink-0" />
                    <span className="font-mono-num">
                      {b.optimalTempMinC}–{b.optimalTempMaxC}°C
                    </span>
                  </div>
                  <div className="flex items-center justify-end gap-1 text-[#4E6056] dark:text-[#A3B5AC]">
                    <Droplets className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
                    <span className="font-mono-num">
                      {b.optimalSeasonRainMm[0]}–{b.optimalSeasonRainMm[1]}mm
                    </span>
                  </div>
                </div>

                {/* Expected Yield & Diary Gap */}
                <div className="flex items-center justify-between text-xs pt-0.5">
                  <span className="inline-flex items-center gap-1 text-[#4E6056] dark:text-[#A3B5AC]">
                    <TrendingUp className="w-3.5 h-3.5 text-[#16A34A]" />
                    <span>{isBn ? 'গড় ফলন:' : 'Ref Yield:'}</span>
                    <strong className="font-mono-num text-[#103824] dark:text-white">
                      {b.expectedYieldQHa[0]}–{b.expectedYieldQHa[1]} q/ha
                    </strong>
                  </span>
                  <span className="font-mono-num text-[11px] text-[#4E6056] dark:text-[#A3B5AC]">
                    {loggedInCat.length} {isBn ? 'জমি' : 'plots'}
                    {stressedInCat > 0 ? ` (${stressedInCat}!)` : ''}
                  </span>
                </div>

                <p className="text-[11px] leading-relaxed text-[#4E6056] dark:text-[#A3B5AC]">
                  <CheckCircle2 className="w-3 h-3 text-[#16A34A] inline mr-1 -mt-0.5" />
                  {isBn ? suit.reasonBn : suit.reasonEn} — {isBn ? b.agronomyTipBn : b.agronomyTipEn}
                </p>
              </div>

              <div className="pt-2 border-t border-[#E6F1E9] dark:border-[#243B30] flex items-center justify-between gap-2">
                <span className="text-[10px] text-[#5B7A69] dark:text-[#8CA899] truncate">
                  {b.kaggleSource}
                </span>
                <button
                  type="button"
                  disabled={importingId === b.id}
                  onClick={() => handleImportBenchmark(b)}
                  className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60 shrink-0"
                >
                  {importingId === b.id ? (
                    <Sprout className="w-3 h-3 animate-pulse" />
                  ) : (
                    <Plus className="w-3 h-3" />
                  )}
                  <span>{isBn ? 'জমিতে যোগ' : 'Track Plot'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
