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
import {CropYieldPredictorCard} from '../components/CropYieldPredictorCard';

const SOIL_COLORS: Record<string, string> = {
  dry: '#D97706',
  slightly_moist: '#EAB308',
  moist: '#16A34A',
  wet: '#0284C7',
  waterlogged: '#1E40AF',
  not_observed: '#94A3B8',
};

export const DashboardPage: React.FC = () => {
  const {t, lang, rainfallUnit, theme, notify} = useApp();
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
      <div className="max-w-2xl mx-auto my-8 rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-8 sm:p-10 text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#E0F2FE] dark:bg-[#0C2D42] text-[#0284C7] dark:text-[#38BDF8] flex items-center justify-center">
          <CloudRain className="w-7 h-7" />
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1B2A22] dark:text-[#F6F2E7]">
          {t.dashboard.emptyTitle}
        </h1>
        <p className="text-sm sm:text-base text-[#4E6056] dark:text-[#A3B5AC] leading-relaxed">
          {t.dashboard.emptyDesc}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            to="/add"
            className="inline-flex items-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <PlusCircle className="w-4 h-4" />
            <span>{t.dashboard.addFirstRecord}</span>
          </Link>
          <button
            type="button"
            onClick={handleLoadSample}
            disabled={seeding}
            className="inline-flex items-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl border border-[#D49B1A]/60 bg-[#FAF3DE] dark:bg-[#24332C] hover:bg-[#F5E6BE] dark:hover:bg-[#2E4139] text-[#1B2A22] dark:text-[#F6F2E7] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <Database className="w-4 h-4 text-[#B47B09] dark:text-[#F0B93E]" />
            <span>{seeding ? t.common.loading : t.dashboard.loadDemoData}</span>
          </button>
        </div>
      </div>
    );
  }

  const kpiCards = [
    {
      label: t.dashboard.totalRainfall,
      value: formatRainfallValue(totalMm, rainfallUnit, lang),
      icon: CloudRain,
      tone: 'text-[#0284C7] dark:text-[#38BDF8]',
    },
    {
      label: t.dashboard.rainfallEntries,
      value: String(filteredRain.length),
      icon: Database,
      tone: 'text-[#0369A1] dark:text-[#7DD3FC]',
    },
    {
      label: t.dashboard.cropRecords,
      value: String(filteredCrops.length),
      icon: Sprout,
      tone: 'text-[#1E6B45] dark:text-[#4ADE80]',
    },
    {
      label: t.dashboard.fieldObservations,
      value: String(filteredSoil.length),
      icon: Layers,
      tone: 'text-[#B47B09] dark:text-[#F0B93E]',
    },
    {
      label: t.dashboard.villagesRepresented,
      value: String(representedVillageCount),
      icon: MapPin,
      tone: 'text-[#0284C7] dark:text-[#38BDF8]',
    },
    {
      label: t.dashboard.lastObservation,
      value: lastObservationDate ? formatLocalizedDate(lastObservationDate, lang) : t.dashboard.noObservationsYet,
      icon: Calendar,
      tone: 'text-[#B47B09] dark:text-[#F0B93E]',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header & Quick Actions */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1B2A22] dark:text-[#F6F2E7]">
            {t.dashboard.title}
          </h1>
          <p className="text-sm text-[#4E6056] dark:text-[#A3B5AC] mt-1">{t.dashboard.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/add?tab=rainfall"
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <CloudRain className="w-3.5 h-3.5" />
            <span>{t.dashboard.logRainfall}</span>
          </Link>
          <Link
            to="/add?tab=crop"
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] hover:bg-[#FAF3DE] dark:hover:bg-[#1D2C26] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Sprout className="w-3.5 h-3.5 text-[#1E6B45] dark:text-[#4ADE80]" />
            <span>{t.dashboard.logCrop}</span>
          </Link>
          <Link
            to="/add?tab=soil"
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] hover:bg-[#FAF3DE] dark:hover:bg-[#1D2C26] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Layers className="w-3.5 h-3.5 text-[#B47B09] dark:text-[#F0B93E]" />
            <span>{t.dashboard.logSoil}</span>
          </Link>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FAF6EA] dark:bg-[#16221D] p-4 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-3 items-end">
        <div>
          <label className="block text-xs font-medium text-[#4E6056] dark:text-[#A3B5AC] mb-1">
            {t.common.village}
          </label>
          <select
            value={selectedVillage}
            onChange={(e) => setSelectedVillage(e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#1D2C26] px-3 text-sm text-[#1B2A22] dark:text-[#F6F2E7]"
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
          <label className="block text-xs font-medium text-[#4E6056] dark:text-[#A3B5AC] mb-1">
            {t.common.fromDate}
          </label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#1D2C26] px-3 text-sm text-[#1B2A22] dark:text-[#F6F2E7]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#4E6056] dark:text-[#A3B5AC] mb-1">
            {t.common.toDate}
          </label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#1D2C26] px-3 text-sm text-[#1B2A22] dark:text-[#F6F2E7]"
          />
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC] leading-snug">
            <span className="font-medium text-[#1B2A22] dark:text-[#F6F2E7]">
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

      {/* Dynamic Heavy Rainfall Warning Banner (Computed from Recent Diary Entries) */}
      <HeavyRainfallWarningBanner report={rainfallWarningReport} />

      {/* 6 Dynamic Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-4 flex flex-col justify-between space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[#4E6056] dark:text-[#A3B5AC] leading-tight">
                  {card.label}
                </span>
                <Icon className={`w-4 h-4 shrink-0 ${card.tone}`} />
              </div>
              <div className="font-mono-num text-lg sm:text-xl font-bold text-[#1B2A22] dark:text-[#F6F2E7] truncate">
                {card.value}
              </div>
            </div>
          );
        })}
      </div>

      {/* Compact Crop Yield Prediction Summary */}
      <CropYieldPredictorCard
        rainfallRecords={filteredRain}
        fieldObservations={filteredSoil}
        cropRecords={filteredCrops}
        fields={fields}
        villagesMap={villagesMap}
        variant="compact"
      />

      {/* Charts Grid A, B, C — Daily, Weekly, Monthly Rainfall */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-5 space-y-4">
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

        <div className="lg:col-span-5 rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-5 space-y-4">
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
        <div className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-5 space-y-4">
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

        <div className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-5 space-y-4">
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

        <div className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-5 space-y-4">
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
        <div className="lg:col-span-6 rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-5 space-y-4">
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

        <div className="lg:col-span-6 rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-5 space-y-4">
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
    </div>
  );
};
