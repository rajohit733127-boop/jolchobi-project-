import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  Droplets,
  ExternalLink,
  Loader2,
  MapPin,
  RefreshCw,
  Sparkles,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {formatRainfallValue} from '../i18n';
import type {FieldObservation, RainfallRecord, Village} from '../types/models';
import {
  simulateSevenDayTapanWeather,
  type DailyForecastPoint,
  type WeatherConditionCode,
} from '../utils/weatherForecast';

interface WeatherForecastCardProps {
  rainfallRecords: RainfallRecord[];
  fieldObservations: FieldObservation[];
  villageName?: string;
  villages?: Village[];
}

interface VillageGeoPreset {
  name: string;
  lat: number;
  lng: number;
}

const TAPAN_VILLAGE_PRESETS: VillageGeoPreset[] = [
  {name: 'Tapan', lat: 25.2917, lng: 88.5567},
  {name: 'Malancha', lat: 25.3182, lng: 88.5314},
  {name: 'Gophanagar', lat: 25.2684, lng: 88.5842},
  {name: 'Rampara Chenchra', lat: 25.259, lng: 88.5235},
  {name: 'Gurail', lat: 25.331, lng: 88.574},
  {name: 'Dipkhanda', lat: 25.247, lng: 88.569},
  {name: 'Chandratal', lat: 25.302, lng: 88.504},
];

function resolveVillageCoords(name: string): {lat: number; lng: number} {
  const lower = name.trim().toLowerCase();
  const match = TAPAN_VILLAGE_PRESETS.find(
    (v) => lower === v.name.toLowerCase() || lower.includes(v.name.toLowerCase())
  );
  return match ? {lat: match.lat, lng: match.lng} : {lat: 25.2917, lng: 88.5567};
}

function wmoToConditionCode(wmo: number, rainMm: number, tempMinC: number): WeatherConditionCode {
  if (rainMm >= 30 || wmo >= 95) return 'heavy_rain';
  if (rainMm >= 10 || (wmo >= 63 && wmo <= 67) || wmo >= 81) return 'moderate_rain';
  if (rainMm > 0.4 || (wmo >= 51 && wmo <= 61) || wmo === 80) return 'light_shower';
  if (wmo === 45 || wmo === 48 || tempMinC <= 13) return 'cool_mist';
  if (wmo === 2 || wmo === 3) return 'partly_cloudy';
  return 'clear_sunny';
}

interface LiveVillageDay {
  date: string;
  rainMm: number;
  rainProbPct: number;
  tempMaxC: number;
  tempMinC: number;
  humidityPct: number;
  windKmh: number;
  weatherCode: number;
}

interface LiveVillageForecastResponse {
  villageName: string;
  coordinates: string;
  days: LiveVillageDay[];
  aiAdvisory: string;
  sources: Array<{title: string; uri: string}>;
  provider: 'gemini-weather-intelligence' | 'open-meteo-intelligence';
  fetchedAt: string;
}

function formatDayShort(isoDate: string, dayIndex: number, lang: 'en' | 'bn'): string {
  if (dayIndex === 0) return lang === 'bn' ? 'আজ' : 'Today';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat(lang === 'bn' ? 'bn-IN' : 'en-IN', {
    weekday: 'short',
    timeZone: 'UTC',
  }).format(dt);
}

function formatDateDayMonth(isoDate: string, lang: 'en' | 'bn'): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat(lang === 'bn' ? 'bn-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(dt);
}

function getConditionMeta(
  code: WeatherConditionCode,
  lang: 'en' | 'bn'
): {
  label: string;
  Icon: React.ComponentType<{className?: string}>;
  colorClass: string;
} {
  switch (code) {
    case 'heavy_rain':
      return {
        label: lang === 'bn' ? 'ভারী বৃষ্টি' : 'Heavy Rain',
        Icon: CloudLightning,
        colorClass: 'text-[#1D4ED8] dark:text-[#60A5FA]',
      };
    case 'moderate_rain':
      return {
        label: lang === 'bn' ? 'মাঝারি বৃষ্টি' : 'Moderate Rain',
        Icon: CloudRain,
        colorClass: 'text-[#0284C7] dark:text-[#38BDF8]',
      };
    case 'light_shower':
      return {
        label: lang === 'bn' ? 'হালকা বৃষ্টি' : 'Light Shower',
        Icon: CloudDrizzle,
        colorClass: 'text-[#0EA5E9] dark:text-[#7DD3FC]',
      };
    case 'humid_breeze':
      return {
        label: lang === 'bn' ? 'আর্দ্র বাতাস' : 'Humid Breeze',
        Icon: Wind,
        colorClass: 'text-[#0D9488] dark:text-[#5EEAD4]',
      };
    case 'cool_mist':
      return {
        label: lang === 'bn' ? 'শীতল কুয়াশা' : 'Cool Mist',
        Icon: CloudFog,
        colorClass: 'text-[#64748B] dark:text-[#94A3B8]',
      };
    case 'partly_cloudy':
      return {
        label: lang === 'bn' ? 'আংশিক মেঘলা' : 'Partly Cloudy',
        Icon: Cloud,
        colorClass: 'text-[#64748B] dark:text-[#CBD5E1]',
      };
    default:
      return {
        label: lang === 'bn' ? 'রৌদ্রোজ্জ্বল' : 'Clear & Sunny',
        Icon: Sun,
        colorClass: 'text-[#D97706] dark:text-[#FBBF24]',
      };
  }
}

export const WeatherForecastCard: React.FC<WeatherForecastCardProps> = ({
  rainfallRecords,
  fieldObservations,
  villageName,
  villages = [],
}) => {
  const {lang, rainfallUnit, theme} = useApp();
  const isBn = lang === 'bn';

  const villageChoices = useMemo(() => {
    const names = new Set<string>();
    if (villageName) names.add(villageName);
    villages.forEach((v) => {
      if (v.name?.trim()) names.add(v.name.trim());
    });
    TAPAN_VILLAGE_PRESETS.forEach((p) => names.add(p.name));
    return Array.from(names);
  }, [villageName, villages]);

  const [activeVillage, setActiveVillage] = useState<string>(villageName || villageChoices[0] || 'Tapan');
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const [loadingLive, setLoadingLive] = useState(false);
  const [liveData, setLiveData] = useState<LiveVillageForecastResponse | null>(null);

  useEffect(() => {
    if (villageName) setActiveVillage(villageName);
  }, [villageName]);

  // Offline climatology baseline fallback (instant render)
  const offlineFallback = useMemo(
    () =>
      simulateSevenDayTapanWeather(rainfallRecords, fieldObservations, {
        villageName: activeVillage,
        scenario: 'baseline',
      }),
    [rainfallRecords, fieldObservations, activeVillage]
  );

  const diaryContextSummary = useMemo(() => {
    const total = rainfallRecords.reduce((s, r) => s + r.amountMm, 0);
    const soil = fieldObservations[0]?.soilCondition ?? 'moist';
    return `${rainfallRecords.length} rain logs (${total.toFixed(1)}mm), latest soil=${soil}`;
  }, [rainfallRecords, fieldObservations]);

  const loadVillageForecast = useCallback(async () => {
    setLoadingLive(true);
    try {
      const coords = resolveVillageCoords(activeVillage);
      const res = await fetch('/api/ai/village-forecast', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          villageName: activeVillage,
          lat: coords.lat,
          lng: coords.lng,
          lang,
          diaryContext: diaryContextSummary,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as LiveVillageForecastResponse;
        if (Array.isArray(json.days) && json.days.length > 0) {
          setLiveData(json);
        }
      }
    } catch {
      // Offline / network unavailable: smoothly renders local Tapan climatology model
    } finally {
      setLoadingLive(false);
    }
  }, [activeVillage, lang, diaryContextSummary]);

  useEffect(() => {
    void loadVillageForecast();
  }, [loadVillageForecast]);

  const mergedDays: DailyForecastPoint[] = useMemo(() => {
    if (liveData && liveData.days.length > 0 && liveData.villageName === activeVillage) {
      return liveData.days.map((d, idx) => {
        const condition = wmoToConditionCode(d.weatherCode, d.rainMm, d.tempMinC);
        const et0Mm =
          Math.round(Math.max(1.5, ((d.tempMaxC + d.tempMinC) / 2) * 0.17 - (d.rainProbPct / 100) * 1.1) * 10) /
          10;
        const netMoistureMm = Math.round((d.rainMm - et0Mm) * 10) / 10;
        return {
          date: d.date,
          dayIndex: idx,
          condition,
          tempMinC: d.tempMinC,
          tempMaxC: d.tempMaxC,
          humidityPct: d.humidityPct,
          windKmh: d.windKmh,
          rainProbPct: d.rainProbPct,
          rainMm: d.rainMm,
          et0Mm,
          netMoistureMm,
          operationWindow:
            d.rainMm >= 22
              ? 'drainage_alert'
              : d.rainMm <= 1 && d.tempMaxC >= 28
                ? 'harvest_dry'
                : 'spray_ok',
          advisoryEn:
            d.rainMm >= 15
              ? 'Expect measurable rainfall — inspect paddy drainage outlets and pause spraying.'
              : 'Mild weather window — suitable for field inspection, weeding, or morning irrigation checks.',
          advisoryBn:
            d.rainMm >= 15
              ? 'বৃষ্টির সম্ভাবনা রয়েছে — ধানের আইলের নিকাশি নালা পরিষ্কার রাখুন এবং স্প্রে বিরতি দিন।'
              : 'অনুকূল আবহাওয়া — জমি পরিদর্শন, আগাছা পরিষ্কার ও সকালের সেচের জন্য উপযুক্ত সময়।',
        };
      });
    }
    return offlineFallback.days;
  }, [liveData, activeVillage, offlineFallback.days]);

  const activeDay = mergedDays[selectedDayIdx] ?? mergedDays[0];
  const activeCondition = getConditionMeta(activeDay.condition, lang);
  const ActiveIcon = activeCondition.Icon;

  const total7dRainMm = useMemo(
    () => Math.round(mergedDays.reduce((s, d) => s + d.rainMm, 0) * 10) / 10,
    [mergedDays]
  );
  const minWeekTemp = useMemo(
    () => Math.min(...mergedDays.map((d) => d.tempMinC)),
    [mergedDays]
  );
  const maxWeekTemp = useMemo(
    () => Math.max(...mergedDays.map((d) => d.tempMaxC)),
    [mergedDays]
  );

  const chartData = useMemo(
    () =>
      mergedDays.map((d) => ({
        label: formatDayShort(d.date, d.dayIndex, lang),
        rainMm: d.rainMm,
        tempMaxC: Math.round(d.tempMaxC * 10) / 10,
        tempMinC: Math.round(d.tempMinC * 10) / 10,
      })),
    [mergedDays, lang]
  );

  const gridStroke = theme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(16,56,36,0.08)';
  const axisTick = theme === 'dark' ? '#9EB3A7' : '#53685D';

  return (
    <section
      aria-label={
        isBn
          ? '৭ দিনের গ্রাম বৃষ্টিপাত ও তাপমাত্রা পূর্বাভাস (Gemini আবহাওয়া)'
          : '7-Day Village Rainfall and Temperature Forecast'
      }
      className="rounded-[24px] border border-black/[0.07] dark:border-white/[0.09] bg-white/95 dark:bg-[#121E18]/95 p-4 sm:p-6 space-y-5 shadow-[0_4px_24px_-12px_rgba(16,56,36,0.12)]"
    >
      {/* iOS Header + Village Switcher & Refresh */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#0284C7] to-[#38BDF8] text-white flex items-center justify-center shrink-0">
              <CloudRain className="w-4 h-4" />
            </span>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#103824] dark:text-[#F4F8F5]">
              {isBn
                ? '৭ দিনের গ্রাম বৃষ্টিপাত ও তাপমাত্রা পূর্বাভাস'
                : '7-Day Village Rainfall & Temperature'}
            </h2>
          </div>
          <p className="text-xs text-[#53685D] dark:text-[#9EB3A7] flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>{activeVillage} · Tapan Block</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">
              {liveData?.coordinates ?? offlineFallback.coordinates}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {liveData?.provider === 'gemini-weather-intelligence'
                ? isBn
                  ? 'Gemini ও Weather Intelligence'
                  : 'Gemini + Live Weather Intelligence'
                : liveData
                  ? isBn
                    ? 'লাইভ Open-Meteo স্টেশন'
                    : 'Live Open-Meteo Station'
                  : isBn
                    ? 'স্থানীয় জলবায়ু মডেল'
                    : 'Local Climatology Model'}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative inline-flex items-center">
            <MapPin className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#38BDF8] absolute left-3 pointer-events-none" />
            <select
              aria-label={isBn ? 'গ্রাম নির্বাচন করুন' : 'Select village for forecast'}
              value={activeVillage}
              onChange={(e) => setActiveVillage(e.target.value)}
              className="min-h-[38px] pl-8 pr-7 rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-[#F5F8F6] dark:bg-[#192921] text-xs font-semibold text-[#103824] dark:text-white cursor-pointer"
            >
              {villageChoices.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => void loadVillageForecast()}
            disabled={loadingLive}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 active:scale-[0.98] transition-[transform,background-color] cursor-pointer whitespace-nowrap"
          >
            {loadingLive ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span>{isBn ? 'আবহাওয়া রিফ্রেশ' : 'Refresh AI Weather'}</span>
          </button>
        </div>
      </div>

      {/* Selected Day Apple-Style Summary Hero Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-5 rounded-2xl bg-[#F4F8F6] dark:bg-[#18261F] p-4 flex flex-col justify-between space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-white dark:bg-[#121D18] flex items-center justify-center shrink-0 shadow-xs">
                <ActiveIcon className={`w-6 h-6 ${activeCondition.colorClass}`} />
              </div>
              <div>
                <div className="text-sm font-bold text-[#103824] dark:text-white">
                  {formatDayShort(activeDay.date, activeDay.dayIndex, lang)} ·{' '}
                  {formatDateDayMonth(activeDay.date, lang)}
                </div>
                <div className="text-xs text-[#53685D] dark:text-[#9EB3A7]">
                  {activeCondition.label} · {activeVillage}
                </div>
              </div>
            </div>
            <div className="text-right font-mono-num">
              <div className="text-xl font-bold text-[#103824] dark:text-white">
                {Math.round(activeDay.tempMaxC)}°
                <span className="text-sm font-normal text-[#53685D] dark:text-[#9EB3A7]">
                  /{Math.round(activeDay.tempMinC)}°C
                </span>
              </div>
              <div className="text-[11px] font-semibold text-[#0284C7] dark:text-[#38BDF8]">
                {formatRainfallValue(activeDay.rainMm, rainfallUnit, lang)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-black/[0.06] dark:border-white/[0.07] text-center">
            <div>
              <div className="text-[10px] text-[#53685D] dark:text-[#9EB3A7]">
                {isBn ? 'বৃষ্টির সম্ভাবনা' : 'Rain Prob'}
              </div>
              <div className="font-mono-num text-xs font-bold text-[#0284C7] dark:text-[#38BDF8]">
                {activeDay.rainProbPct}%
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#53685D] dark:text-[#9EB3A7]">
                {isBn ? 'আর্দ্রতা' : 'Humidity'}
              </div>
              <div className="font-mono-num text-xs font-bold text-[#103824] dark:text-white">
                {activeDay.humidityPct}%
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#53685D] dark:text-[#9EB3A7]">
                {isBn ? 'বাতাস' : 'Wind'}
              </div>
              <div className="font-mono-num text-xs font-bold text-[#103824] dark:text-white">
                {activeDay.windKmh} km/h
              </div>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-[#42584D] dark:text-[#BED0C6]">
            {isBn ? activeDay.advisoryBn : activeDay.advisoryEn}
          </p>
        </div>

        {/* Dual-Metric 7-Day Rainfall (mm) & High/Low Temperature (°C) Chart */}
        <div className="lg:col-span-7 rounded-2xl bg-[#F4F8F6] dark:bg-[#18261F] p-4 space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
            <span className="font-bold text-[#103824] dark:text-white">
              {isBn
                ? '৭ দিনের বৃষ্টিপাত (মিমি) ও তাপমাত্রা (°C)'
                : '7-Day Rainfall (mm) & Temperature (°C)'}
            </span>
            <div className="font-mono-num text-[#53685D] dark:text-[#9EB3A7] flex items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[#0284C7] dark:text-[#38BDF8] font-semibold">
                <Droplets className="w-3 h-3" />
                {formatRainfallValue(total7dRainMm, rainfallUnit, lang)}
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1 text-[#EA580C] dark:text-[#FB923C] font-semibold">
                <Thermometer className="w-3 h-3" />
                {Math.round(minWeekTemp)}°–{Math.round(maxWeekTemp)}°C
              </span>
            </div>
          </div>

          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%" debounce={50}>
              <ComposedChart data={chartData} margin={{top: 8, right: 4, left: -16, bottom: 0}}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="label" tick={{fontSize: 10, fill: axisTick}} />
                <YAxis yAxisId="rain" tick={{fontSize: 10, fill: '#0284C7'}} unit="mm" />
                <YAxis
                  yAxisId="temp"
                  orientation="right"
                  tick={{fontSize: 10, fill: '#EA580C'}}
                  unit="°"
                  domain={['auto', 'auto']}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: theme === 'dark' ? '#121E18' : '#FFFFFF',
                    borderColor: theme === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(16,56,36,0.1)',
                    borderRadius: '14px',
                    fontSize: '11px',
                  }}
                />
                <Bar
                  yAxisId="rain"
                  dataKey="rainMm"
                  name={isBn ? 'বৃষ্টি (মিমি)' : 'Rain (mm)'}
                  fill="#0284C7"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                />
                <Line
                  yAxisId="temp"
                  type="monotone"
                  dataKey="tempMaxC"
                  name={isBn ? 'সর্বোচ্চ (°C)' : 'High (°C)'}
                  stroke="#EA580C"
                  strokeWidth={2.2}
                  dot={{r: 3, fill: '#EA580C'}}
                />
                <Line
                  yAxisId="temp"
                  type="monotone"
                  dataKey="tempMinC"
                  name={isBn ? 'সর্বনিম্ন (°C)' : 'Low (°C)'}
                  stroke="#0D9488"
                  strokeWidth={1.8}
                  strokeDasharray="4 3"
                  dot={{r: 2.5, fill: '#0D9488'}}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 7-Day Uncollapsed Day Selector Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
        {mergedDays.map((day) => {
          const meta = getConditionMeta(day.condition, lang);
          const Icon = meta.Icon;
          const isSelected = day.dayIndex === selectedDayIdx;
          return (
            <button
              key={day.date}
              type="button"
              onClick={() => setSelectedDayIdx(day.dayIndex)}
              className={`rounded-2xl border p-2.5 text-left active:scale-[0.98] transition-[transform,background-color,border-color] cursor-pointer flex flex-col justify-between space-y-1.5 ${
                isSelected
                  ? 'border-[#0284C7] bg-[#E0F2FE]/60 dark:bg-[#0D2E43]'
                  : 'border-black/[0.06] dark:border-white/[0.08] bg-[#F7FAF8] dark:bg-[#17251E] hover:border-[#0284C7]/50'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#103824] dark:text-white truncate">
                    {formatDayShort(day.date, day.dayIndex, lang)}
                  </div>
                  <div className="text-[10px] text-[#53685D] dark:text-[#9EB3A7]">
                    {formatDateDayMonth(day.date, lang)}
                  </div>
                </div>
                <Icon className={`w-4 h-4 shrink-0 ${meta.colorClass}`} />
              </div>

              <div className="space-y-0.5 pt-0.5">
                <div className="font-mono-num text-xs font-bold text-[#103824] dark:text-white">
                  {Math.round(day.tempMaxC)}°{' '}
                  <span className="font-normal text-[#53685D] dark:text-[#9EB3A7]">
                    / {Math.round(day.tempMinC)}°
                  </span>
                </div>
                <div className="flex items-center justify-between text-[10.5px] font-mono-num">
                  <span className="text-[#0284C7] dark:text-[#38BDF8] font-semibold">
                    {day.rainProbPct}%
                  </span>
                  <span className="text-[#53685D] dark:text-[#9EB3A7]">
                    {day.rainMm.toFixed(1)}mm
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Gemini Weather Intelligence Briefing Strip */}
      {liveData?.aiAdvisory && (
        <div className="rounded-2xl bg-[#F0F9FF] dark:bg-[#0D2332] border border-[#BAE6FD]/70 dark:border-[#1E445E] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#0369A1] dark:text-[#38BDF8]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {liveData.provider === 'gemini-weather-intelligence'
                  ? isBn
                    ? `Gemini কৃষি-আবহাওয়া বিশ্লেষণ (${activeVillage})`
                    : `Gemini Weather Intelligence (${activeVillage})`
                  : isBn
                    ? `লাইভ আবহাওয়া পরামর্শ (${activeVillage})`
                    : `Live Weather Intelligence (${activeVillage})`}
              </span>
            </div>
            <span className="text-[10.5px] font-mono-num text-[#53685D] dark:text-[#94A3B8]">
              {new Date(liveData.fetchedAt).toLocaleTimeString()}
            </span>
          </div>

          <div className="text-xs sm:text-[13px] leading-relaxed text-[#103824] dark:text-[#E7F3EC] whitespace-pre-wrap">
            {liveData.aiAdvisory}
          </div>

          {liveData.sources.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {liveData.sources.map((src) => (
                <a
                  key={src.uri}
                  href={src.uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-[#162836] border border-[#BAE6FD] dark:border-[#244E6B] px-2.5 py-1 text-[11px] font-medium text-[#0369A1] dark:text-[#38BDF8] hover:underline max-w-[260px]"
                >
                  <span className="truncate">{src.title}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
