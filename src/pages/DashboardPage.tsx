import React, {useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Calendar,
  CloudRain,
  Database,
  Layers,
  MapPin,
  PlusCircle,
  Sprout,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {useAgriculturalData} from '../hooks/useAgriculturalData';
import {formatLocalizedDate, formatRainfallValue} from '../i18n';
import {seedSampleData} from '../db/sampleData';
import {
  aggregateDailyRainfall,
  aggregateMonthlyRainfall,
  aggregateWeeklyRainfall,
  calculateHeavyRainfallWarnings,
  GROWTH_STAGES_ORDER,
  SOIL_CONDITIONS_ORDER,
} from '../utils/aggregations';
import {HeavyRainfallWarningBanner} from '../components/HeavyRainfallWarningBanner';
import {CropWaterStressBanner} from '../components/CropWaterStressBanner';
import {CropYieldPredictorCard} from '../components/CropYieldPredictorCard';
import {VillageFieldMap} from '../components/VillageFieldMap';
import {WeatherForecastCard} from '../components/WeatherForecastCard';
import {DashboardVisualOverview} from '../components/DashboardVisualOverview';
import {RecordMaintainerCard} from '../components/RecordMaintainerCard';
import {calculateCropWaterStress} from '../utils/waterStress';

const SOIL_COLORS: Record<string, string> = {
  dry: '#D97706',
  slightly_moist: '#EAB308',
  moist: '#16A34A',
  wet: '#0284C7',
  waterlogged: '#1E40AF',
  not_observed: '#94A3B8',
};

export const DashboardPage: React.FC = () => {
  const {t, lang, rainfallUnit, theme, notify, showSampleData} = useApp();
  const {
    loading,
    villages,
    fields,
    fieldsMap,
    villagesMap,
    rainfallRecords,
    cropRecords,
    fieldObservations,
  } = useAgriculturalData();

  const [selectedVillage, setSelectedVillage] = useState<string>('all');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [seeding, setSeeding] = useState(false);

  const filteredRain = useMemo(
    () =>
      rainfallRecords.filter((r) => {
        if (selectedVillage !== 'all' && r.villageId !== selectedVillage) return false;
        if (fromDate && r.date < fromDate) return false;
        if (toDate && r.date > toDate) return false;
        return true;
      }),
    [rainfallRecords, selectedVillage, fromDate, toDate]
  );

  const filteredCrops = useMemo(
    () =>
      cropRecords.filter((c) => {
        if (selectedVillage !== 'all' && c.villageId !== selectedVillage) return false;
        if (fromDate && c.observationDate < fromDate) return false;
        if (toDate && c.observationDate > toDate) return false;
        return true;
      }),
    [cropRecords, selectedVillage, fromDate, toDate]
  );

  const filteredSoil = useMemo(
    () =>
      fieldObservations.filter((s) => {
        if (selectedVillage !== 'all' && s.villageId !== selectedVillage) return false;
        if (fromDate && s.date < fromDate) return false;
        if (toDate && s.date > toDate) return false;
        return true;
      }),
    [fieldObservations, selectedVillage, fromDate, toDate]
  );

  const totalMm = useMemo(
    () => filteredRain.reduce((sum, r) => sum + r.amountMm, 0),
    [filteredRain]
  );

  const representedVillageCount = useMemo(() => {
    const ids = new Set<string>();
    filteredRain.forEach((r) => ids.add(r.villageId));
    filteredCrops.forEach((c) => ids.add(c.villageId));
    filteredSoil.forEach((s) => ids.add(s.villageId));
    return ids.size;
  }, [filteredRain, filteredCrops, filteredSoil]);

  const lastObservationDate = useMemo(() => {
    const dates = [
      ...filteredRain.map((r) => r.date),
      ...filteredCrops.map((c) => c.observationDate),
      ...filteredSoil.map((s) => s.date),
    ].sort();
    return dates.length > 0 ? dates[dates.length - 1] : '';
  }, [filteredRain, filteredCrops, filteredSoil]);

  const dailyData = useMemo(() => aggregateDailyRainfall(filteredRain), [filteredRain]);
  const weeklyData = useMemo(() => aggregateWeeklyRainfall(filteredRain), [filteredRain]);
  const monthlyData = useMemo(() => aggregateMonthlyRainfall(filteredRain), [filteredRain]);

  const rainfallWarningReport = useMemo(
    () => calculateHeavyRainfallWarnings(filteredRain, filteredSoil, villagesMap),
    [filteredRain, filteredSoil, villagesMap]
  );

  const waterStressReport = useMemo(
    () =>
      calculateCropWaterStress(filteredRain, filteredSoil, filteredCrops, fields, villagesMap),
    [filteredRain, filteredSoil, filteredCrops, fields, villagesMap]
  );

  const soilDistData = useMemo(() => {
    const counts = new Map<string, number>();
    filteredSoil.forEach((s) => {
      counts.set(s.soilCondition, (counts.get(s.soilCondition) ?? 0) + 1);
    });
    return SOIL_CONDITIONS_ORDER.map((key) => ({
      key,
      name: t.soilConditions[key],
      value: counts.get(key) ?? 0,
      color: SOIL_COLORS[key],
    })).filter((d) => d.value > 0);
  }, [filteredSoil, t]);

  const cropStageData = useMemo(() => {
    return GROWTH_STAGES_ORDER.map((stage) => {
      const subset = filteredCrops.filter((c) => c.growthStage === stage);
      const normal = subset.filter((c) => c.condition === 'normal').length;
      const stressed = subset.length - normal;
      return {
        stage: t.growthStages[stage],
        normal,
        stressed,
        total: subset.length,
      };
    }).filter((row) => row.total > 0);
  }, [filteredCrops, t]);

  const sourceBreakdown = useMemo(() => {
    return {
      rain_gauge: filteredRain.filter((r) => r.source === 'rain_gauge').length,
      farmer_estimated: filteredRain.filter((r) => r.source === 'farmer_estimated').length,
      reported_other: filteredRain.filter((r) => r.source === 'reported_other').length,
    };
  }, [filteredRain]);

  const recentFeed = useMemo(() => {
    const items: Array<{
      id: string;
      type: 'rainfall' | 'crop' | 'soil';
      date: string;
      title: string;
      meta: string;
      isSample: boolean;
    }> = [];

    filteredRain.slice(0, 6).forEach((r) => {
      items.push({
        id: r.id,
        type: 'rainfall',
        date: r.date,
        title: `${formatRainfallValue(r.amountMm, rainfallUnit, lang)} · ${villagesMap.get(r.villageId)?.name ?? t.common.unknown}`,
        meta: t.sources[r.source],
        isSample: r.isSample,
      });
    });

    filteredCrops.slice(0, 6).forEach((c) => {
      items.push({
        id: c.id,
        type: 'crop',
        date: c.observationDate,
        title: `${c.cropName} (${t.growthStages[c.growthStage]})`,
        meta: `${t.cropConditions[c.condition]} · ${fieldsMap.get(c.fieldId)?.code ?? ''}`,
        isSample: c.isSample,
      });
    });

    filteredSoil.slice(0, 6).forEach((s) => {
      items.push({
        id: s.id,
        type: 'soil',
        date: s.date,
        title: `${t.soilConditions[s.soilCondition]} · ${fieldsMap.get(s.fieldId)?.code ?? ''}`,
        meta: villagesMap.get(s.villageId)?.name ?? t.common.unknown,
        isSample: s.isSample,
      });
    });

    return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  }, [filteredRain, filteredCrops, filteredSoil, rainfallUnit, lang, villagesMap, fieldsMap, t]);

  const handleLoadSample = async () => {
    setSeeding(true);
    try {
      await seedSampleData();
      notify(t.status.sampleModeBanner, 'info');
    } catch {
      notify(t.common.errorGeneric, 'error');
    } finally {
      setSeeding(false);
    }
  };

  const gridStroke = theme === 'dark' ? '#2A3D35' : '#E8DFC8';
  const axisTick = theme === 'dark' ? '#A3B5AC' : '#4E6056';
  const tooltipStyle = {
    backgroundColor: theme === 'dark' ? '#16221D' : '#FFFFFF',
    borderColor: theme === 'dark' ? '#2A3D35' : '#E5DCC4',
    borderRadius: '12px',
    fontSize: '12px',
    color: theme === 'dark' ? '#F6F2E7' : '#1B2A22',
  };

  const isEmptyOverall =
    !loading &&
    rainfallRecords.length === 0 &&
    cropRecords.length === 0 &&
    fieldObservations.length === 0;

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-56 rounded-lg bg-[#EFE7D1] dark:bg-[#1D2C26] animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
          {Array.from({length: 6}).map((_, i) => (
            <div key={i} className="h-24 rounded-2xl bg-[#EFE7D1] dark:bg-[#1D2C26] animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (isEmptyOverall) {
    return (
      <div className="space-y-4 sm:space-y-5">
        <DashboardVisualOverview
          isPreviewOnly
          rainfallRecords={[]}
          cropRecords={[]}
          fieldObservations={[]}
          villagesMap={villagesMap}
          fieldsMap={fieldsMap}
          representedVillageCount={0}
          lastObservationDate=""
          onLoadSample={handleLoadSample}
          seeding={seeding}
        />

        <WeatherForecastCard
          rainfallRecords={[]}
          fieldObservations={[]}
          villages={villages}
        />
      </div>
    );
  }

  const kpiCards = [
    {
      label: t.dashboard.totalRainfall,
      value: formatRainfallValue(totalMm, rainfallUnit, lang),
      icon: CloudRain,
      grad: 'from-[#0284C7] to-[#38BDF8]',
      tint: 'from-[#F0F9FF]/80 to-[#FFFFFF] dark:from-[#0C2636] dark:to-[#16221D]',
    },
    {
      label: t.dashboard.rainfallEntries,
      value: String(filteredRain.length),
      icon: Database,
      grad: 'from-[#0D9488] to-[#2DD4BF]',
      tint: 'from-[#F0FDFA]/80 to-[#FFFFFF] dark:from-[#0E2925] dark:to-[#16221D]',
    },
    {
      label: t.dashboard.cropRecords,
      value: String(filteredCrops.length),
      icon: Sprout,
      grad: 'from-[#16A34A] to-[#4ADE80]',
      tint: 'from-[#F0FDF4]/80 to-[#FFFFFF] dark:from-[#10291B] dark:to-[#16221D]',
    },
    {
      label: t.dashboard.fieldObservations,
      value: String(filteredSoil.length),
      icon: Layers,
      grad: 'from-[#D97706] to-[#FBBF24]',
      tint: 'from-[#FFFBEB]/80 to-[#FFFFFF] dark:from-[#29200C] dark:to-[#16221D]',
    },
    {
      label: t.dashboard.villagesRepresented,
      value: String(representedVillageCount),
      icon: MapPin,
      grad: 'from-[#4F46E5] to-[#818CF8]',
      tint: 'from-[#EEF2FF]/80 to-[#FFFFFF] dark:from-[#1A1C36] dark:to-[#16221D]',
    },
    {
      label: t.dashboard.lastObservation,
      value: lastObservationDate ? formatLocalizedDate(lastObservationDate, lang) : t.dashboard.noObservationsYet,
      icon: Calendar,
      grad: 'from-[#E11D48] to-[#FB7185]',
      tint: 'from-[#FFF1F2]/80 to-[#FFFFFF] dark:from-[#2D141C] dark:to-[#16221D]',
    },
  ];

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Sample Mode Visual Dashboard Showcase (matches JolChhobi Visual Design) */}
      {showSampleData && (
        <DashboardVisualOverview
          isPreviewOnly={false}
          rainfallRecords={filteredRain}
          cropRecords={filteredCrops}
          fieldObservations={filteredSoil}
          villagesMap={villagesMap}
          fieldsMap={fieldsMap}
          representedVillageCount={representedVillageCount}
          lastObservationDate={lastObservationDate}
        />
      )}

      {/* Header & Quick Actions */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#1B2A22] dark:text-[#F6F2E7]">
            {t.dashboard.title}
          </h1>
          <p className="text-xs sm:text-sm font-light text-[#4E6056] dark:text-[#A3B5AC] mt-0.5">{t.dashboard.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/add?tab=rainfall"
            className="min-h-[40px] px-3.5 py-2 rounded-2xl bg-gradient-to-r from-[#0284C7] to-[#0D9488] hover:from-[#0369A1] hover:to-[#0F766E] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shadow-xs"
          >
            <CloudRain className="w-3.5 h-3.5" />
            <span>{t.dashboard.logRainfall}</span>
          </Link>
          <Link
            to="/add?tab=crop"
            className="min-h-[40px] px-3.5 py-2 rounded-2xl border border-[#BBF7D0] dark:border-[#1E4732] bg-[#F0FDF4] dark:bg-[#12291E] hover:bg-[#DCFCE7] text-[#15803D] dark:text-[#4ADE80] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Sprout className="w-3.5 h-3.5" />
            <span>{t.dashboard.logCrop}</span>
          </Link>
          <Link
            to="/add?tab=soil"
            className="min-h-[40px] px-3.5 py-2 rounded-2xl border border-[#FDE68A] dark:border-[#4D3B12] bg-[#FFFBEB] dark:bg-[#29200C] hover:bg-[#FEF3C7] text-[#B45309] dark:text-[#FBBF24] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{t.dashboard.logSoil}</span>
          </Link>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="rounded-[22px] border border-black/[0.07] dark:border-white/[0.09] bg-white/95 dark:bg-[#121E18]/95 p-4 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-3 items-end shadow-[0_2px_12px_-6px_rgba(16,56,36,0.06)]">
        <div>
          <label className="block text-xs font-medium text-[#51665B] dark:text-[#9CB1A6] mb-1">
            {t.common.village}
          </label>
          <select
            value={selectedVillage}
            onChange={(e) => setSelectedVillage(e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-[#F5F8F6] dark:bg-[#182720] px-3 text-sm text-[#102B1D] dark:text-[#F4F8F5]"
          >
            <option value="all">{t.common.allVillages}</option>
            {villages.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name} {v.isSample ? `(${t.common.sampleTag})` : ''}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-[#51665B] dark:text-[#9CB1A6] mb-1">
            {t.common.fromDate}
          </label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-[#F5F8F6] dark:bg-[#182720] px-3 text-sm text-[#102B1D] dark:text-[#F4F8F5]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#51665B] dark:text-[#9CB1A6] mb-1">
            {t.common.toDate}
          </label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-[#F5F8F6] dark:bg-[#182720] px-3 text-sm text-[#102B1D] dark:text-[#F4F8F5]"
          />
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs text-[#51665B] dark:text-[#9CB1A6] leading-snug">
            <span className="font-medium text-[#102B1D] dark:text-[#F4F8F5]">
              {t.dashboard.sourceBreakdown}:
            </span>{' '}
            <span className="font-mono-num">
              {sourceBreakdown.rain_gauge} / {sourceBreakdown.farmer_estimated} / {sourceBreakdown.reported_other}
            </span>
          </div>
          {(selectedVillage !== 'all' || fromDate || toDate) && (
            <button
              type="button"
              onClick={() => {
                setSelectedVillage('all');
                setFromDate('');
                setToDate('');
              }}
              className="text-xs font-semibold text-[#0284C7] dark:text-[#38BDF8] hover:underline whitespace-nowrap cursor-pointer"
            >
              {t.common.reset}
            </button>
          )}
        </div>
      </div>

      {/* Real-Time Crop Water-Stress Indicator & Warning Banner */}
      <CropWaterStressBanner report={waterStressReport} />

      {/* Dynamic Heavy Rainfall Warning Banner (Computed from Recent Diary Entries) */}
      <HeavyRainfallWarningBanner report={rainfallWarningReport} />

      {/* 6 Dynamic iOS-Style Colourful Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className={`rounded-[22px] border border-black/[0.06] dark:border-white/[0.09] bg-gradient-to-b ${card.tint} p-3.5 sm:p-4 flex flex-col justify-between space-y-2.5 shadow-[0_2px_10px_rgba(16,56,36,0.03)]`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-[#51665B] dark:text-[#9CB1A6] leading-tight">
                  {card.label}
                </span>
                <div
                  className={`w-7 h-7 rounded-xl bg-gradient-to-br ${card.grad} text-white flex items-center justify-center shrink-0`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="font-mono-num text-base sm:text-xl font-bold text-[#102B1D] dark:text-[#F4F8F5] truncate">
                {card.value}
              </div>
            </div>
          );
        })}
      </div>

      {/* 7-Day Village Rainfall & Temperature Forecast Widget (Gemini + Weather Intelligence) */}
      <WeatherForecastCard
        rainfallRecords={filteredRain}
        fieldObservations={filteredSoil}
        villages={villages}
        villageName={selectedVillage !== 'all' ? villagesMap.get(selectedVillage)?.name : undefined}
      />

      {/* Compact Crop Yield Prediction Summary */}
      <CropYieldPredictorCard
        rainfallRecords={filteredRain}
        fieldObservations={filteredSoil}
        cropRecords={filteredCrops}
        fields={fields}
        villagesMap={villagesMap}
        variant="compact"
      />

      {/* Interactive Tapan Block Village Water-Stress & Rainfall Google Map */}
      <VillageFieldMap
        villages={villages}
        rainfallRecords={rainfallRecords}
        fieldObservations={fieldObservations}
        cropRecords={cropRecords}
        waterStressReport={waterStressReport}
        selectedVillageId={selectedVillage !== 'all' ? selectedVillage : undefined}
        onSelectVillage={(vId) => setSelectedVillage(vId)}
      />

      {/* Charts Grid A, B, C — Daily, Weekly, Monthly Rainfall */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-black/[0.07] dark:border-white/[0.09] bg-white dark:bg-[#121E18] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="font-display text-lg font-semibold text-[#1B2A22] dark:text-[#F6F2E7]">
              {t.dashboard.dailyChart}
            </h2>
            <span className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">
              {t.rainfall.measuredCount}: <strong className="font-mono-num">{sourceBreakdown.rain_gauge}</strong> ·{' '}
              {t.rainfall.estimatedCount}: <strong className="font-mono-num">{sourceBreakdown.farmer_estimated}</strong> ·{' '}
              {t.rainfall.reportedCount}: <strong className="font-mono-num">{sourceBreakdown.reported_other}</strong>
            </span>
          </div>
          {dailyData.length === 0 ? (
            <p className="text-sm text-[#4E6056] dark:text-[#A3B5AC] py-12 text-center">
              {t.common.noData}
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%" debounce={50}>
                <BarChart data={dailyData} margin={{top: 8, right: 8, left: -12, bottom: 0}}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="date" tick={{fontSize: 11, fill: axisTick}} tickFormatter={(v) => v.slice(5)} />
                  <YAxis tick={{fontSize: 11, fill: axisTick}} unit="mm" />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{fontSize: '12px'}} />
                  <Bar dataKey="gaugeMm" name={t.rainfall.measuredCount} stackId="a" fill="#0284C7" radius={[3, 3, 0, 0]} animationDuration={220} />
                  <Bar dataKey="estimatedMm" name={t.rainfall.estimatedCount} stackId="a" fill="#D49B1A" radius={[3, 3, 0, 0]} animationDuration={220} />
                  <Bar dataKey="reportedMm" name={t.rainfall.reportedCount} stackId="a" fill="#64748B" radius={[3, 3, 0, 0]} animationDuration={220} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-black/[0.07] dark:border-white/[0.09] bg-white dark:bg-[#121E18] p-5 space-y-4">
          <h2 className="font-display text-lg font-semibold text-[#1B2A22] dark:text-[#F6F2E7]">
            {t.dashboard.weeklyChart}
          </h2>
          {weeklyData.length === 0 ? (
            <p className="text-sm text-[#4E6056] dark:text-[#A3B5AC] py-12 text-center">
              {t.common.noData}
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%" debounce={50}>
                <BarChart data={weeklyData} margin={{top: 8, right: 8, left: -12, bottom: 0}}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="week" tick={{fontSize: 11, fill: axisTick}} />
                  <YAxis tick={{fontSize: 11, fill: axisTick}} unit="mm" />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="totalMm" name={t.common.mm} fill="#0EA5E9" radius={[6, 6, 0, 0]} animationDuration={220} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Charts Grid C, D, F — Monthly Rainfall, Soil Distribution, Crop-Stage Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.09] bg-white dark:bg-[#121E18] p-5 space-y-4">
          <h2 className="font-display text-lg font-semibold text-[#1B2A22] dark:text-[#F6F2E7]">
            {t.dashboard.monthlyChart}
          </h2>
          {monthlyData.length === 0 ? (
            <p className="text-sm text-[#4E6056] dark:text-[#A3B5AC] py-10 text-center">
              {t.common.noData}
            </p>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%" debounce={50}>
                <AreaChart data={monthlyData} margin={{top: 8, right: 8, left: -12, bottom: 0}}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="month" tick={{fontSize: 11, fill: axisTick}} />
                  <YAxis tick={{fontSize: 11, fill: axisTick}} unit="mm" />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area
                    type="monotone"
                    dataKey="totalMm"
                    name={t.common.mm}
                    stroke="#0284C7"
                    fill="#BAE6FD"
                    fillOpacity={theme === 'dark' ? 0.25 : 0.6}
                    strokeWidth={2}
                    animationDuration={220}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.09] bg-white dark:bg-[#121E18] p-5 space-y-4">
          <h2 className="font-display text-lg font-semibold text-[#1B2A22] dark:text-[#F6F2E7]">
            {t.dashboard.soilDistribution}
          </h2>
          {soilDistData.length === 0 ? (
            <p className="text-sm text-[#4E6056] dark:text-[#A3B5AC] py-10 text-center">
              {t.common.noData}
            </p>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%" debounce={50}>
                <PieChart>
                  <Pie
                    data={soilDistData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={42}
                    outerRadius={74}
                    paddingAngle={2}
                    animationDuration={220}
                  >
                    {soilDistData.map((entry) => (
                      <Cell key={entry.key} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{fontSize: '11px'}} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.09] bg-white dark:bg-[#121E18] p-5 space-y-4">
          <h2 className="font-display text-lg font-semibold text-[#1B2A22] dark:text-[#F6F2E7]">
            {t.dashboard.cropStageComparison}
          </h2>
          {cropStageData.length === 0 ? (
            <p className="text-sm text-[#4E6056] dark:text-[#A3B5AC] py-10 text-center">
              {t.common.noData}
            </p>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%" debounce={50}>
                <BarChart data={cropStageData} margin={{top: 8, right: 8, left: -16, bottom: 0}}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="stage" tick={{fontSize: 10, fill: axisTick}} />
                  <YAxis allowDecimals={false} tick={{fontSize: 11, fill: axisTick}} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{fontSize: '11px'}} />
                  <Bar dataKey="normal" name={t.cropConditions.normal} stackId="c" fill="#2E8B57" animationDuration={220} />
                  <Bar dataKey="stressed" name={lang === 'bn' ? 'দৃশ্যমান চাপ' : 'Visible stress'} stackId="c" fill="#D49B1A" animationDuration={220} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* E. Crop Observation Timeline & Recent Records */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-2xl border border-black/[0.07] dark:border-white/[0.09] bg-white dark:bg-[#121E18] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#1B2A22] dark:text-[#F6F2E7]">
              {t.dashboard.cropTimeline}
            </h2>
            <Link to="/crops" className="text-xs font-semibold text-[#0284C7] dark:text-[#38BDF8] hover:underline">
              {t.common.viewAll}
            </Link>
          </div>
          {filteredCrops.length === 0 ? (
            <p className="text-sm text-[#4E6056] dark:text-[#A3B5AC] py-6">{t.common.noData}</p>
          ) : (
            <div className="divide-y divide-[#EFE8D5] dark:divide-[#24352E]">
              {filteredCrops.slice(0, 6).map((c) => (
                <div key={c.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#1B2A22] dark:text-[#F6F2E7] truncate">
                      {c.cropName} {c.variety ? `(${c.variety})` : ''}
                    </div>
                    <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC] mt-0.5">
                      {t.growthStages[c.growthStage]} · {t.cropConditions[c.condition]} ·{' '}
                      {fieldsMap.get(c.fieldId)?.code ?? t.common.unknown}
                      {c.isSample ? ` · ${t.common.sampleTag}` : ''}
                    </div>
                  </div>
                  <div className="font-mono-num text-xs text-[#4E6056] dark:text-[#A3B5AC] whitespace-nowrap">
                    {formatLocalizedDate(c.observationDate, lang)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 rounded-2xl border border-black/[0.07] dark:border-white/[0.09] bg-white dark:bg-[#121E18] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#1B2A22] dark:text-[#F6F2E7]">
              {t.dashboard.recentRecords}
            </h2>
            <Link to="/add?tab=directory" className="text-xs font-semibold text-[#B47B09] dark:text-[#F0B93E] hover:underline">
              {t.dashboard.manageFields}
            </Link>
          </div>
          <div className="divide-y divide-[#EFE8D5] dark:divide-[#24352E]">
            {recentFeed.map((item) => (
              <div key={item.id} className="py-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#1B2A22] dark:text-[#F6F2E7] truncate">
                    {item.title}
                  </div>
                  <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC] mt-0.5">
                    {item.meta}
                    {item.isSample ? ` · ${t.common.sampleTag}` : ''}
                  </div>
                </div>
                <div className="font-mono-num text-xs text-[#4E6056] dark:text-[#A3B5AC] whitespace-nowrap">
                  {formatLocalizedDate(item.date, lang)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      {/* SHA-256 Tamper-Evident Record Maintainer & Plausibility Auditor */}
      <RecordMaintainerCard />
    </div>
  );
};
