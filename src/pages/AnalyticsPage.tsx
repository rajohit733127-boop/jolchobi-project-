import React, {useMemo, useState} from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {AlertCircle, BarChart3, CheckCircle2, Info} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {useAgriculturalData} from '../hooks/useAgriculturalData';
import {formatLocalizedDate, formatRainfallValue} from '../i18n';
import {
  aggregateDailyRainfall,
  aggregateMonthlyRainfall,
  aggregateSeasonalRainfall,
  aggregateWeeklyRainfall,
  countMissingDatesInRange,
  generateDescriptiveInsights,
  GROWTH_STAGES_ORDER,
  SOIL_CONDITIONS_ORDER,
} from '../utils/aggregations';
import {CropYieldPredictorCard} from '../components/CropYieldPredictorCard';
import {MonthlyRainfallTrendChart} from '../components/MonthlyRainfallTrendChart';

const SOIL_BAR_COLORS: Record<string, string> = {
  dry: '#D97706',
  slightly_moist: '#EAB308',
  moist: '#16A34A',
  wet: '#0284C7',
  waterlogged: '#1E40AF',
  not_observed: '#94A3B8',
};

export const AnalyticsPage: React.FC = () => {
  const {t, lang, rainfallUnit, theme} = useApp();
  const {villages, villagesMap, fields, fieldsMap, rainfallRecords, cropRecords, fieldObservations} =
    useAgriculturalData();

  const [trendMode, setTrendMode] = useState<'daily' | 'weekly' | 'monthly' | 'seasonal'>('daily');
  const [villageFilter, setVillageFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Period Comparison state
  const [periodAStart, setPeriodAStart] = useState('');
  const [periodAEnd, setPeriodAEnd] = useState('');
  const [periodBStart, setPeriodBStart] = useState('');
  const [periodBEnd, setPeriodBEnd] = useState('');

  // Field Comparison state
  const [fieldAId, setFieldAId] = useState('');
  const [fieldBId, setFieldBId] = useState('');

  const filteredRain = useMemo(
    () =>
      rainfallRecords.filter((r) => {
        if (villageFilter !== 'all' && r.villageId !== villageFilter) return false;
        if (fromDate && r.date < fromDate) return false;
        if (toDate && r.date > toDate) return false;
        return true;
      }),
    [rainfallRecords, villageFilter, fromDate, toDate]
  );

  const filteredCrops = useMemo(
    () =>
      cropRecords.filter((c) => {
        if (villageFilter !== 'all' && c.villageId !== villageFilter) return false;
        if (fromDate && c.observationDate < fromDate) return false;
        if (toDate && c.observationDate > toDate) return false;
        return true;
      }),
    [cropRecords, villageFilter, fromDate, toDate]
  );

  const filteredSoil = useMemo(
    () =>
      fieldObservations.filter((s) => {
        if (villageFilter !== 'all' && s.villageId !== villageFilter) return false;
        if (fromDate && s.date < fromDate) return false;
        if (toDate && s.date > toDate) return false;
        return true;
      }),
    [fieldObservations, villageFilter, fromDate, toDate]
  );

  const trendData = useMemo(() => {
    if (trendMode === 'weekly') {
      return aggregateWeeklyRainfall(filteredRain).map((x) => ({label: x.week, totalMm: x.totalMm}));
    }
    if (trendMode === 'monthly') {
      return aggregateMonthlyRainfall(filteredRain).map((x) => ({label: x.month, totalMm: x.totalMm}));
    }
    if (trendMode === 'seasonal') {
      return aggregateSeasonalRainfall(filteredRain, lang).map((x) => ({
        label: x.season,
        totalMm: x.totalMm,
      }));
    }
    return aggregateDailyRainfall(filteredRain).map((x) => ({
      label: x.date.slice(5),
      totalMm: x.totalMm,
    }));
  }, [filteredRain, trendMode, lang]);

  const cropStageData = useMemo(() => {
    return GROWTH_STAGES_ORDER.map((stage) => {
      const sub = filteredCrops.filter((c) => c.growthStage === stage);
      return {
        stage: t.growthStages[stage],
        normal: sub.filter((c) => c.condition === 'normal').length,
        wilting: sub.filter((c) => c.condition === 'wilting').length,
        yellowing: sub.filter((c) => c.condition === 'yellowing').length,
        slow_growth: sub.filter((c) => c.condition === 'slow_growth').length,
        waterlogging: sub.filter((c) => c.condition === 'waterlogging').length,
        total: sub.length,
      };
    }).filter((row) => row.total > 0);
  }, [filteredCrops, t]);

  const soilData = useMemo(() => {
    return SOIL_CONDITIONS_ORDER.map((cond) => ({
      key: cond,
      label: t.soilConditions[cond],
      count: filteredSoil.filter((s) => s.soilCondition === cond).length,
      color: SOIL_BAR_COLORS[cond],
    })).filter((row) => row.count > 0);
  }, [filteredSoil, t]);

  const missingDatesCount = useMemo(
    () => countMissingDatesInRange(filteredRain, fromDate || undefined, toDate || undefined),
    [filteredRain, fromDate, toDate]
  );

  const qualityCounts = useMemo(
    () => ({
      measured: filteredRain.filter((r) => r.source === 'rain_gauge').length,
      estimated: filteredRain.filter((r) => r.source === 'farmer_estimated').length,
      reported: filteredRain.filter((r) => r.source === 'reported_other').length,
    }),
    [filteredRain]
  );

  const insights = useMemo(
    () => generateDescriptiveInsights(filteredRain, filteredCrops, filteredSoil, lang),
    [filteredRain, filteredCrops, filteredSoil, lang]
  );

  const periodComparison = useMemo(() => {
    const calc = (start: string, end: string) => {
      const rn = rainfallRecords.filter(
        (r) => (!start || r.date >= start) && (!end || r.date <= end)
      );
      const cr = cropRecords.filter(
        (c) => (!start || c.observationDate >= start) && (!end || c.observationDate <= end)
      );
      return {
        totalMm: rn.reduce((s, r) => s + r.amountMm, 0),
        rainCount: rn.length,
        stressCount: cr.filter((c) => c.condition !== 'normal').length,
      };
    };
    return {
      a: calc(periodAStart, periodAEnd),
      b: calc(periodBStart, periodBEnd),
    };
  }, [rainfallRecords, cropRecords, periodAStart, periodAEnd, periodBStart, periodBEnd]);

  const fieldComparison = useMemo(() => {
    const summarize = (fid: string) => {
      if (!fid) return null;
      const rn = rainfallRecords.filter((r) => r.fieldId === fid);
      const cr = cropRecords.filter((c) => c.fieldId === fid);
      const so = fieldObservations.filter((s) => s.fieldId === fid);
      return {
        field: fieldsMap.get(fid),
        totalMm: rn.reduce((s, r) => s + r.amountMm, 0),
        rainCount: rn.length,
        cropCount: cr.length,
        soilCount: so.length,
        latestStage: cr[0] ? t.growthStages[cr[0].growthStage] : '—',
        latestSoil: so[0] ? t.soilConditions[so[0].soilCondition] : '—',
      };
    };
    return {a: summarize(fieldAId), b: summarize(fieldBId)};
  }, [fieldAId, fieldBId, rainfallRecords, cropRecords, fieldObservations, fieldsMap, t]);

  const gridStroke = theme === 'dark' ? '#2A3D35' : '#E8DFC8';
  const axisTick = theme === 'dark' ? '#A3B5AC' : '#4E6056';
  const tooltipStyle = {
    backgroundColor: theme === 'dark' ? '#16221D' : '#FFFFFF',
    borderColor: theme === 'dark' ? '#2A3D35' : '#E5DCC4',
    borderRadius: '12px',
    fontSize: '12px',
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1B2A22] dark:text-[#F6F2E7]">
          {t.analytics.title}
        </h1>
        <p className="text-sm text-[#4E6056] dark:text-[#A3B5AC] mt-1">{t.analytics.subtitle}</p>
      </div>

      {/* Global Scope Filters */}
      <div className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FAF6EA] dark:bg-[#16221D] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <select
          value={villageFilter}
          onChange={(e) => setVillageFilter(e.target.value)}
          className="min-h-[42px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#1D2C26] px-3 text-sm"
        >
          <option value="all">{t.common.allVillages}</option>
          {villages.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          aria-label={t.common.fromDate}
          className="min-h-[42px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#1D2C26] px-3 text-sm"
        />
        <input
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          aria-label={t.common.toDate}
          className="min-h-[42px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#1D2C26] px-3 text-sm"
        />
      </div>

      {/* Dedicated Interactive Monthly Rainfall Trend Chart (Recharts) */}
      <MonthlyRainfallTrendChart records={filteredRain} villagesMap={villagesMap} />

      {/* Crop Yield Prediction Model (Hybrid Agronomy & Weighted Regression on Local Logs) */}
      <CropYieldPredictorCard
        rainfallRecords={filteredRain}
        fieldObservations={filteredSoil}
        cropRecords={filteredCrops}
        fields={fields}
        villagesMap={villagesMap}
        variant="full"
      />

      {/* E. Data Quality & Descriptive Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-5 space-y-4">
          <h2 className="font-display text-lg font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-[#1E6B45] dark:text-[#4ADE80]" />
            <span>{t.analytics.dataQuality}</span>
          </h2>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl bg-[#FAF6EA] dark:bg-[#1D2C26] p-3">
              <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">{t.analytics.measuredRecords}</div>
              <div className="font-mono-num text-xl font-bold text-[#0284C7] dark:text-[#38BDF8] mt-1">
                {qualityCounts.measured}
              </div>
            </div>
            <div className="rounded-xl bg-[#FAF6EA] dark:bg-[#1D2C26] p-3">
              <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">{t.analytics.estimatedRecords}</div>
              <div className="font-mono-num text-xl font-bold text-[#B47B09] dark:text-[#F0B93E] mt-1">
                {qualityCounts.estimated}
              </div>
            </div>
            <div className="rounded-xl bg-[#FAF6EA] dark:bg-[#1D2C26] p-3">
              <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">{t.analytics.reportedRecords}</div>
              <div className="font-mono-num text-xl font-bold mt-1">{qualityCounts.reported}</div>
            </div>
            <div className="rounded-xl bg-[#FAF6EA] dark:bg-[#1D2C26] p-3">
              <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">{t.analytics.missingDates}</div>
              <div className="font-mono-num text-xl font-bold mt-1">{missingDatesCount}</div>
            </div>
          </div>
          <p className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">{t.addRecord.missingNotZeroNote}</p>
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-5 space-y-4">
          <h2 className="font-display text-lg font-semibold flex items-center gap-2">
            <Info className="w-5 h-5 text-[#0284C7] dark:text-[#38BDF8]" />
            <span>{t.analytics.descriptiveInsights}</span>
          </h2>
          {insights.length === 0 ? (
            <p className="text-sm text-[#4E6056] dark:text-[#A3B5AC]">{t.common.noData}</p>
          ) : (
            <ul className="space-y-2.5 text-sm text-[#1B2A22] dark:text-[#F6F2E7] list-disc list-inside">
              {insights.map((line, i) => (
                <li key={i} className="leading-relaxed">
                  {line}
                </li>
              ))}
            </ul>
          )}
          <div className="pt-3 border-t border-[#EFE8D5] dark:border-[#24352E] flex items-start gap-2 text-xs text-[#4E6056] dark:text-[#A3B5AC]">
            <AlertCircle className="w-4 h-4 text-[#B47B09] dark:text-[#F0B93E] shrink-0 mt-0.5" />
            <span>{t.analytics.noCausationDisclaimer}</span>
          </div>
        </div>
      </div>

      {/* A. Rainfall Trends: Daily / Weekly / Monthly / Seasonal */}
      <div className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h2 className="font-display text-lg font-semibold flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#0284C7]" />
            <span>{t.analytics.rainfallTrends}</span>
          </h2>
          <div className="inline-flex p-1 rounded-xl bg-[#FAF6EA] dark:bg-[#1D2C26] border border-[#E5DCC4] dark:border-[#2A3D35]">
            {(['daily', 'weekly', 'monthly', 'seasonal'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setTrendMode(m)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  trendMode === m
                    ? 'bg-[#FFFFFF] dark:bg-[#24332C] text-[#0369A1] dark:text-[#38BDF8] shadow-xs'
                    : 'text-[#4E6056] dark:text-[#A3B5AC]'
                }`}
              >
                {t.analytics[m]}
              </button>
            ))}
          </div>
        </div>

        {trendData.length === 0 ? (
          <p className="text-sm text-[#4E6056] dark:text-[#A3B5AC] py-12 text-center">
            {t.common.noData}
          </p>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%" debounce={50}>
              <AreaChart data={trendData} margin={{top: 10, right: 12, left: -10, bottom: 0}}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="label" tick={{fontSize: 11, fill: axisTick}} />
                <YAxis tick={{fontSize: 11, fill: axisTick}} unit="mm" />
                <Tooltip contentStyle={tooltipStyle} />
                <Area
                  type="monotone"
                  dataKey="totalMm"
                  name={t.common.mm}
                  stroke="#0284C7"
                  fill="#7DD3FC"
                  fillOpacity={theme === 'dark' ? 0.25 : 0.45}
                  strokeWidth={2.2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* B & C: Crop-Stage Condition Breakdown & Soil Condition Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-5 space-y-4">
          <h2 className="font-display text-lg font-semibold">{t.analytics.cropStageAnalysis}</h2>
          {cropStageData.length === 0 ? (
            <p className="text-sm text-[#4E6056] dark:text-[#A3B5AC] py-12 text-center">
              {t.common.noData}
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%" debounce={50}>
                <BarChart data={cropStageData} margin={{top: 8, right: 8, left: -14, bottom: 0}}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="stage" tick={{fontSize: 10, fill: axisTick}} />
                  <YAxis allowDecimals={false} tick={{fontSize: 11, fill: axisTick}} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{fontSize: '11px'}} />
                  <Bar dataKey="normal" name={t.cropConditions.normal} stackId="s" fill="#2E8B57" />
                  <Bar dataKey="yellowing" name={t.cropConditions.yellowing} stackId="s" fill="#EAB308" />
                  <Bar dataKey="wilting" name={t.cropConditions.wilting} stackId="s" fill="#EA580C" />
                  <Bar dataKey="slow_growth" name={t.cropConditions.slow_growth} stackId="s" fill="#B47B09" />
                  <Bar dataKey="waterlogging" name={t.cropConditions.waterlogging} stackId="s" fill="#0284C7" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-5 space-y-4">
          <h2 className="font-display text-lg font-semibold">{t.analytics.soilOverTime}</h2>
          {soilData.length === 0 ? (
            <p className="text-sm text-[#4E6056] dark:text-[#A3B5AC] py-12 text-center">
              {t.common.noData}
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%" debounce={50}>
                <BarChart data={soilData} margin={{top: 8, right: 8, left: -14, bottom: 0}}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="label" tick={{fontSize: 10, fill: axisTick}} />
                  <YAxis allowDecimals={false} tick={{fontSize: 11, fill: axisTick}} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" name={t.common.records} radius={[5, 5, 0, 0]}>
                    {soilData.map((entry) => (
                      <Cell key={entry.key} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* D. Historical Period & Field Comparison */}
      <div className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-6 space-y-6">
        <h2 className="font-display text-xl font-semibold">{t.analytics.historicalComparison}</h2>

        {/* Period A vs Period B */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FAF6EA] dark:bg-[#1D2C26] p-4 space-y-3">
            <div className="text-xs font-semibold text-[#0369A1] dark:text-[#38BDF8]">
              {t.analytics.periodA}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={periodAStart}
                onChange={(e) => setPeriodAStart(e.target.value)}
                className="min-h-[38px] rounded-lg border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] px-2.5 text-xs"
              />
              <input
                type="date"
                value={periodAEnd}
                onChange={(e) => setPeriodAEnd(e.target.value)}
                className="min-h-[38px] rounded-lg border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] px-2.5 text-xs"
              />
            </div>
            <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC] space-y-1 pt-1">
              <div>
                {t.dashboard.totalRainfall}:{' '}
                <strong className="font-mono-num text-[#1B2A22] dark:text-[#F6F2E7]">
                  {formatRainfallValue(periodComparison.a.totalMm, rainfallUnit, lang)}
                </strong>
              </div>
              <div>
                {t.dashboard.rainfallEntries}:{' '}
                <strong className="font-mono-num">{periodComparison.a.rainCount}</strong> ·{' '}
                {lang === 'bn' ? 'দৃশ্যমান চাপের ফসল' : 'Visible stress logs'}:{' '}
                <strong className="font-mono-num">{periodComparison.a.stressCount}</strong>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FAF6EA] dark:bg-[#1D2C26] p-4 space-y-3">
            <div className="text-xs font-semibold text-[#B47B09] dark:text-[#F0B93E]">
              {t.analytics.periodB}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={periodBStart}
                onChange={(e) => setPeriodBStart(e.target.value)}
                className="min-h-[38px] rounded-lg border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] px-2.5 text-xs"
              />
              <input
                type="date"
                value={periodBEnd}
                onChange={(e) => setPeriodBEnd(e.target.value)}
                className="min-h-[38px] rounded-lg border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] px-2.5 text-xs"
              />
            </div>
            <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC] space-y-1 pt-1">
              <div>
                {t.dashboard.totalRainfall}:{' '}
                <strong className="font-mono-num text-[#1B2A22] dark:text-[#F6F2E7]">
                  {formatRainfallValue(periodComparison.b.totalMm, rainfallUnit, lang)}
                </strong>
              </div>
              <div>
                {t.dashboard.rainfallEntries}:{' '}
                <strong className="font-mono-num">{periodComparison.b.rainCount}</strong> ·{' '}
                {lang === 'bn' ? 'দৃশ্যমান চাপের ফসল' : 'Visible stress logs'}:{' '}
                <strong className="font-mono-num">{periodComparison.b.stressCount}</strong>
              </div>
            </div>
          </div>
        </div>

        {/* Compare Two Fields */}
        <div className="pt-4 border-t border-[#EFE8D5] dark:border-[#24352E] space-y-3">
          <div className="text-sm font-semibold">{t.analytics.compareFields}</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              {id: fieldAId, set: setFieldAId, data: fieldComparison.a},
              {id: fieldBId, set: setFieldBId, data: fieldComparison.b},
            ].map((slot, idx) => (
              <div key={idx} className="space-y-3">
                <select
                  value={slot.id}
                  onChange={(e) => slot.set(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FDFBF4] dark:bg-[#1D2C26] px-3 text-sm"
                >
                  <option value="">{t.common.selectField}</option>
                  {fields.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.code} — {f.name}
                    </option>
                  ))}
                </select>
                {slot.data && (
                  <div className="rounded-xl bg-[#FAF6EA] dark:bg-[#1D2C26] p-4 text-xs space-y-1.5">
                    <div className="font-semibold text-sm text-[#1B2A22] dark:text-[#F6F2E7]">
                      {slot.data.field?.code} · {slot.data.field?.name}
                    </div>
                    <div>
                      {t.dashboard.totalRainfall}:{' '}
                      <strong className="font-mono-num">
                        {formatRainfallValue(slot.data.totalMm, rainfallUnit, lang)}
                      </strong>{' '}
                      ({slot.data.rainCount} {t.common.records})
                    </div>
                    <div>
                      {t.crops.growthStage}: <strong>{slot.data.latestStage}</strong> ({slot.data.cropCount})
                    </div>
                    <div>
                      {t.soil.conditionLabel}: <strong>{slot.data.latestSoil}</strong> ({slot.data.soilCount})
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Soil Chronological Change Log */}
      {filteredSoil.length > 0 && (
        <div className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-5 space-y-3">
          <h3 className="font-display text-base font-semibold">{t.soil.timeline}</h3>
          <div className="divide-y divide-[#EFE8D5] dark:divide-[#24352E] text-xs">
            {filteredSoil.slice(0, 8).map((s) => (
              <div key={s.id} className="py-2.5 flex items-center justify-between gap-3">
                <span>
                  <strong>{t.soilConditions[s.soilCondition]}</strong> ·{' '}
                  {fieldsMap.get(s.fieldId)?.code ?? '—'}
                  {s.notes ? ` — ${s.notes}` : ''}
                </span>
                <span className="font-mono-num text-[#4E6056] dark:text-[#A3B5AC] whitespace-nowrap">
                  {formatLocalizedDate(s.date, lang)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
