import React, {useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  ArrowRight,
  RotateCcw,
  Sliders,
  Sprout,
  TrendingUp,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {formatRainfallValue} from '../i18n';
import type {
  CropCategory,
  CropRecord,
  FieldObservation,
  FieldPlot,
  RainfallRecord,
  SoilCondition,
  Village,
} from '../types/models';
import {predictCropYieldFromLogs} from '../utils/yieldModel';

interface CropYieldPredictorCardProps {
  rainfallRecords: RainfallRecord[];
  fieldObservations: FieldObservation[];
  cropRecords: CropRecord[];
  fields: FieldPlot[];
  villagesMap: Map<string, Village>;
  variant?: 'full' | 'compact';
}

const CROP_CATEGORIES: CropCategory[] = [
  'paddy',
  'wheat',
  'jute',
  'maize',
  'mustard',
  'vegetables',
  'other',
];

const SIM_SOIL_OPTIONS: Array<SoilCondition | 'observed'> = [
  'observed',
  'dry',
  'slightly_moist',
  'moist',
  'wet',
  'waterlogged',
];

export const CropYieldPredictorCard: React.FC<CropYieldPredictorCardProps> = ({
  rainfallRecords,
  fieldObservations,
  cropRecords,
  fields,
  villagesMap,
  variant = 'full',
}) => {
  const {t, lang, rainfallUnit, theme} = useApp();
  const ym = t.analytics.yieldModel;

  // Pick most frequently logged crop category as smart default
  const defaultCrop = useMemo<CropCategory>(() => {
    if (cropRecords.length === 0) return 'paddy';
    const counts = new Map<CropCategory, number>();
    cropRecords.forEach((c) => counts.set(c.category, (counts.get(c.category) ?? 0) + 1));
    let best: CropCategory = 'paddy';
    let bestN = -1;
    for (const [k, n] of counts.entries()) {
      if (n > bestN) {
        bestN = n;
        best = k;
      }
    }
    return best;
  }, [cropRecords]);

  const [selectedFieldId, setSelectedFieldId] = useState<string>('all');
  const [selectedCrop, setSelectedCrop] = useState<CropCategory | 'auto'>('auto');
  const [extraRainMm, setExtraRainMm] = useState<number>(0);
  const [simSoil, setSimSoil] = useState<SoilCondition | 'observed'>('observed');

  const activeField = useMemo(
    () => (selectedFieldId === 'all' ? undefined : fields.find((f) => f.id === selectedFieldId)),
    [selectedFieldId, fields]
  );

  // Scoped records (when a specific field is chosen, prefer field logs + fallback to village rainfall if field has no dedicated gauge)
  const scopedLogs = useMemo(() => {
    if (!activeField) {
      return {
        rain: rainfallRecords,
        soil: fieldObservations,
        crops: cropRecords,
      };
    }
    const fieldRain = rainfallRecords.filter((r) => r.fieldId === activeField.id);
    const villageRain = rainfallRecords.filter((r) => r.villageId === activeField.villageId);
    const fieldSoil = fieldObservations.filter((s) => s.fieldId === activeField.id);
    const villageSoil = fieldObservations.filter((s) => s.villageId === activeField.villageId);
    const fieldCrops = cropRecords.filter((c) => c.fieldId === activeField.id);

    return {
      rain: fieldRain.length > 0 ? fieldRain : villageRain,
      soil: fieldSoil.length > 0 ? fieldSoil : villageSoil,
      crops: fieldCrops,
    };
  }, [activeField, rainfallRecords, fieldObservations, cropRecords]);

  const effectiveCropCategory: CropCategory = useMemo(() => {
    if (selectedCrop !== 'auto') return selectedCrop;
    if (scopedLogs.crops.length > 0) return scopedLogs.crops[0].category;
    return defaultCrop;
  }, [selectedCrop, scopedLogs.crops, defaultCrop]);

  const prediction = useMemo(() => {
    const villageName = activeField
      ? villagesMap.get(activeField.villageId)?.name
      : undefined;

    return predictCropYieldFromLogs({
      cropCategory: effectiveCropCategory,
      cropLabel: t.cropCategories[effectiveCropCategory],
      rainfallRecords: scopedLogs.rain,
      fieldObservations: scopedLogs.soil,
      cropRecords: scopedLogs.crops.filter((c) => c.category === effectiveCropCategory),
      field: activeField,
      villageName,
      scenario:
        extraRainMm !== 0 || simSoil !== 'observed'
          ? {extraRainfallMm: extraRainMm, overrideSoilCondition: simSoil}
          : undefined,
    });
  }, [
    effectiveCropCategory,
    t.cropCategories,
    scopedLogs,
    activeField,
    villagesMap,
    extraRainMm,
    simSoil,
  ]);

  const factorChartData = useMemo(
    () =>
      prediction.factors.map((f) => ({
        key: f.key,
        name: ym.factorNames[f.key],
        impactPct: f.impactPct,
        score: f.score,
      })),
    [prediction.factors, ym.factorNames]
  );

  const outlookColor =
    prediction.outlook === 'above_average'
      ? 'text-[#1E6B45] dark:text-[#4ADE80]'
      : prediction.outlook === 'near_normal'
        ? 'text-[#0284C7] dark:text-[#38BDF8]'
        : prediction.outlook === 'moderate_risk'
          ? 'text-[#B47B09] dark:text-[#FBBF24]'
          : 'text-[#B91C1C] dark:text-[#FCA5A5]';

  const confidenceLabel =
    prediction.confidenceGrade === 'high'
      ? ym.confidenceHigh
      : prediction.confidenceGrade === 'moderate'
        ? ym.confidenceModerate
        : ym.confidenceLow;

  const isSimulated = extraRainMm !== 0 || simSoil !== 'observed';

  // Compact Dashboard Outlook Card
  if (variant === 'compact') {
    return (
      <section className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-[#123325] text-[#1E6B45] dark:text-[#4ADE80] flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-[#1B2A22] dark:text-[#F6F2E7]">
                {ym.title} · {prediction.cropLabel}
              </h2>
              <p className="text-xs text-[#4E6056] dark:text-[#A3B5AC] mt-0.5">
                {ym.subtitle}
              </p>
            </div>
          </div>

          <Link
            to="/analytics#yield-predictor"
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FAF6EA] dark:bg-[#1D2C26] hover:bg-[#F3EBD3] dark:hover:bg-[#24362F] text-xs font-semibold text-[#0369A1] dark:text-[#38BDF8] transition-colors whitespace-nowrap shrink-0"
          >
            <span>{ym.openPredictor}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl bg-[#FAF6EA] dark:bg-[#1D2C26] p-3.5">
            <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">{ym.predictedYield}</div>
            <div className="font-mono-num text-xl font-bold text-[#1B2A22] dark:text-[#F6F2E7] mt-1">
              {prediction.predictedQHa}{' '}
              <span className="text-xs font-medium text-[#4E6056] dark:text-[#A3B5AC]">
                {ym.qHaUnit}
              </span>
            </div>
            <div className="font-mono-num text-[11px] text-[#4E6056] dark:text-[#A3B5AC] mt-0.5">
              ≈ {prediction.predictedKgPerBigha} {ym.localBighaUnit}
            </div>
          </div>

          <div className="rounded-xl bg-[#FAF6EA] dark:bg-[#1D2C26] p-3.5">
            <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">{ym.expectedRange}</div>
            <div className="font-mono-num text-lg font-bold text-[#1B2A22] dark:text-[#F6F2E7] mt-1">
              {prediction.minQHa}–{prediction.maxQHa}{' '}
              <span className="text-xs font-medium text-[#4E6056] dark:text-[#A3B5AC]">
                {ym.qHaUnit}
              </span>
            </div>
            <div className={`text-xs font-semibold mt-0.5 ${outlookColor}`}>
              {ym.outlookLabels[prediction.outlook]} ({prediction.percentOfBaseline}%)
            </div>
          </div>

          <div className="rounded-xl bg-[#FAF6EA] dark:bg-[#1D2C26] p-3.5">
            <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">{ym.confidence}</div>
            <div className="font-mono-num text-xl font-bold text-[#0284C7] dark:text-[#38BDF8] mt-1">
              {prediction.confidenceScore}%
            </div>
            <div className="text-[11px] text-[#4E6056] dark:text-[#A3B5AC] mt-0.5">
              {confidenceLabel} · {prediction.gaugeVerifiedSharePct}% {ym.gaugeVerified}
            </div>
          </div>

          <div className="rounded-xl bg-[#FAF6EA] dark:bg-[#1D2C26] p-3.5">
            <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">{ym.inputsSummary}</div>
            <div className="text-xs font-medium text-[#1B2A22] dark:text-[#F6F2E7] mt-1.5 space-y-0.5">
              <div className="font-mono-num">
                {prediction.rainRecordsUsed} {ym.rainLogs} · {prediction.soilLogsUsed} {ym.soilLogs}
              </div>
              <div className="text-[#4E6056] dark:text-[#A3B5AC] truncate">
                {prediction.dominantSoil
                  ? `${t.soil.conditionLabel}: ${t.soilConditions[prediction.dominantSoil]}`
                  : `${prediction.cropLogsUsed} ${ym.cropLogs}`}
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const gridStroke = theme === 'dark' ? '#2A3D35' : '#E8DFC8';
  const axisTick = theme === 'dark' ? '#A3B5AC' : '#4E6056';
  const tooltipStyle = {
    backgroundColor: theme === 'dark' ? '#16221D' : '#FFFFFF',
    borderColor: theme === 'dark' ? '#2A3D35' : '#E5DCC4',
    borderRadius: '12px',
    fontSize: '12px',
    color: theme === 'dark' ? '#F6F2E7' : '#1B2A22',
  };

  return (
    <section
      id="yield-predictor"
      className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-5 sm:p-6 space-y-6"
    >
      {/* Header & Field/Crop Scope Selectors */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#ECFDF5] dark:bg-[#123325] text-[#1E6B45] dark:text-[#4ADE80] flex items-center justify-center shrink-0">
            <Sprout className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold text-[#1B2A22] dark:text-[#F6F2E7]">
              {ym.title}
            </h2>
            <p className="text-xs sm:text-sm text-[#4E6056] dark:text-[#A3B5AC] max-w-2xl leading-relaxed">
              {ym.subtitle}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 shrink-0 lg:w-[400px]">
          <div>
            <label className="block text-[11px] font-medium text-[#4E6056] dark:text-[#A3B5AC] mb-1">
              {ym.selectScope}
            </label>
            <select
              value={selectedFieldId}
              onChange={(e) => setSelectedFieldId(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FAF6EA] dark:bg-[#1D2C26] px-3 text-xs font-medium text-[#1B2A22] dark:text-[#F6F2E7]"
            >
              <option value="all">{ym.allFieldsScope}</option>
              {fields.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.code} — {f.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#4E6056] dark:text-[#A3B5AC] mb-1">
              {ym.selectCrop}
            </label>
            <select
              value={selectedCrop === 'auto' ? effectiveCropCategory : selectedCrop}
              onChange={(e) => setSelectedCrop(e.target.value as CropCategory)}
              className="w-full min-h-[40px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FAF6EA] dark:bg-[#1D2C26] px-3 text-xs font-medium text-[#1B2A22] dark:text-[#F6F2E7]"
            >
              {CROP_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {t.cropCategories[cat]}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Primary Prediction KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FAF6EA] dark:bg-[#1D2C26] p-4 space-y-1">
          <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">{ym.predictedYield}</div>
          <div className="font-mono-num text-2xl font-bold text-[#1B2A22] dark:text-[#F6F2E7]">
            {prediction.predictedQHa}{' '}
            <span className="text-xs font-normal text-[#4E6056] dark:text-[#A3B5AC]">
              {ym.qHaUnit}
            </span>
          </div>
          <div className="font-mono-num text-xs text-[#0369A1] dark:text-[#38BDF8] font-medium">
            ≈ {prediction.predictedKgPerBigha} {ym.localBighaUnit}
          </div>
        </div>

        <div className="rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FAF6EA] dark:bg-[#1D2C26] p-4 space-y-1">
          <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">{ym.expectedRange}</div>
          <div className="font-mono-num text-xl font-bold text-[#1B2A22] dark:text-[#F6F2E7]">
            {prediction.minQHa} – {prediction.maxQHa}{' '}
            <span className="text-xs font-normal text-[#4E6056] dark:text-[#A3B5AC]">
              {ym.qHaUnit}
            </span>
          </div>
          <div className={`text-xs font-semibold ${outlookColor}`}>
            {ym.outlookLabels[prediction.outlook]} · {prediction.percentOfBaseline}% {ym.vsBaseline}
          </div>
        </div>

        <div className="rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FAF6EA] dark:bg-[#1D2C26] p-4 space-y-1">
          <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">{ym.confidence}</div>
          <div className="font-mono-num text-2xl font-bold text-[#0284C7] dark:text-[#38BDF8]">
            {prediction.confidenceScore}%
          </div>
          <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">
            {confidenceLabel} ·{' '}
            <span className="font-mono-num">{prediction.gaugeVerifiedSharePct}%</span>{' '}
            {ym.gaugeVerified}
          </div>
        </div>

        <div className="rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FAF6EA] dark:bg-[#1D2C26] p-4 space-y-1">
          <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">
            {prediction.estimatedFieldQuintals !== null ? ym.fieldHarvestEst : ym.inputsSummary}
          </div>
          {prediction.estimatedFieldQuintals !== null ? (
            <>
              <div className="font-mono-num text-2xl font-bold text-[#1E6B45] dark:text-[#4ADE80]">
                {prediction.estimatedFieldQuintals}{' '}
                <span className="text-xs font-normal text-[#4E6056] dark:text-[#A3B5AC]">
                  {ym.quintals}
                </span>
              </div>
              <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC] truncate">
                {activeField?.code} ({activeField?.area} {activeField?.areaUnit})
              </div>
            </>
          ) : (
            <>
              <div className="font-mono-num text-base font-bold text-[#1B2A22] dark:text-[#F6F2E7] pt-0.5">
                {formatRainfallValue(prediction.observedRainMm, rainfallUnit, lang)}
              </div>
              <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">
                <span className="font-mono-num">{prediction.rainRecordsUsed}</span> {ym.rainLogs} ·{' '}
                <span className="font-mono-num">{prediction.soilLogsUsed}</span> {ym.soilLogs} ·{' '}
                <span className="font-mono-num">{prediction.cropLogsUsed}</span> {ym.cropLogs}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Explainable Feature Impacts Chart + Interactive What-If Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-1">
        {/* Left: Feature Contribution Bar Chart */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-semibold text-[#1B2A22] dark:text-[#F6F2E7]">
              {ym.factorsTitle}
            </h3>
            <span className="font-mono-num text-xs text-[#4E6056] dark:text-[#A3B5AC]">
              {lang === 'bn' ? 'বেসলাইন' : 'Baseline'}: {prediction.baselineQHa} {ym.qHaUnit}
            </span>
          </div>

          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%" debounce={50}>
              <BarChart
                data={factorChartData}
                layout="vertical"
                margin={{top: 6, right: 24, left: 10, bottom: 6}}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                <XAxis
                  type="number"
                  domain={[-20, 20]}
                  tick={{fontSize: 11, fill: axisTick}}
                  tickFormatter={(v) => `${v > 0 ? '+' : ''}${v}%`}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={132}
                  tick={{fontSize: 11, fill: axisTick}}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: unknown) => {
                    const num = Number(value ?? 0);
                    return [`${num > 0 ? '+' : ''}${num.toFixed(1)}%`, lang === 'bn' ? 'ফলনে প্রভাব' : 'Yield impact'];
                  }}
                />
                <ReferenceLine x={0} stroke={axisTick} strokeOpacity={0.5} />
                <Bar dataKey="impactPct" radius={[4, 4, 4, 4]} barSize={20} isAnimationActive={false}>
                  {factorChartData.map((entry) => (
                    <Cell
                      key={entry.key}
                      fill={
                        entry.impactPct >= 0
                          ? '#1E6B45'
                          : entry.impactPct <= -10
                            ? '#DC2626'
                            : '#D49B1A'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right: Interactive What-If Rainfall & Soil Moisture Simulator */}
        <div className="lg:col-span-5 rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FAF6EA] dark:bg-[#1D2C26] p-4 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-[#1B2A22] dark:text-[#F6F2E7] flex items-center gap-1.5">
                <Sliders className="w-4 h-4 text-[#0284C7] dark:text-[#38BDF8]" />
                <span>{ym.simulatorTitle}</span>
              </h3>
              <p className="text-[11px] text-[#4E6056] dark:text-[#A3B5AC] mt-0.5 leading-snug">
                {ym.simulatorDesc}
              </p>
            </div>
            {isSimulated && (
              <button
                type="button"
                onClick={() => {
                  setExtraRainMm(0);
                  setSimSoil('observed');
                }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0284C7] dark:text-[#38BDF8] hover:underline cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{ym.resetSim}</span>
              </button>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="sim-extra-rain" className="font-medium text-[#1B2A22] dark:text-[#F6F2E7]">
                {ym.extraRainLabel}
              </label>
              <span className="font-mono-num font-semibold text-[#0284C7] dark:text-[#38BDF8]">
                +{formatRainfallValue(extraRainMm, rainfallUnit, lang)}
              </span>
            </div>
            <input
              id="sim-extra-rain"
              type="range"
              min={0}
              max={180}
              step={5}
              value={extraRainMm}
              onChange={(e) => setExtraRainMm(Number(e.target.value))}
              className="w-full accent-[#0284C7] cursor-pointer"
            />
            <div className="flex justify-between font-mono-num text-[10px] text-[#4E6056] dark:text-[#A3B5AC]">
              <span>0 mm</span>
              <span>+90 mm</span>
              <span>+180 mm</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="sim-soil-select"
              className="block text-xs font-medium text-[#1B2A22] dark:text-[#F6F2E7]"
            >
              {ym.soilOverrideLabel}
            </label>
            <select
              id="sim-soil-select"
              value={simSoil}
              onChange={(e) => setSimSoil(e.target.value as SoilCondition | 'observed')}
              className="w-full min-h-[38px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] px-3 text-xs text-[#1B2A22] dark:text-[#F6F2E7]"
            >
              {SIM_SOIL_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt === 'observed' ? ym.useObservedSoil : t.soilConditions[opt]}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Scientific Transparency Footnote */}
      <div className="pt-3 border-t border-[#EFE8D5] dark:border-[#24352E] flex items-start gap-2 text-[11px] text-[#4E6056] dark:text-[#A3B5AC] leading-relaxed">
        <AlertCircle className="w-4 h-4 text-[#B47B09] dark:text-[#F0B93E] shrink-0 mt-0.5" />
        <span>
          {ym.disclaimer}
          {prediction.includesSampleData ? ` · ${t.dashboard.warning.sampleIncluded}.` : ''}
        </span>
      </div>
    </section>
  );
};
