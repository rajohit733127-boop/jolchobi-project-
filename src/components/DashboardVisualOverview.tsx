import React, {useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  BarChart3,
  Calendar,
  Camera,
  Clock,
  CloudRain,
  Database,
  Droplets,
  Info,
  Layers,
  MapPin,
  PlusCircle,
  Sprout,
  Zap,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {formatLocalizedDate, formatRainfallValue} from '../i18n';
import type {
  CropRecord,
  FieldObservation,
  FieldPlot,
  RainfallRecord,
  SoilCondition,
  Village,
} from '../types/models';
import heroBannerImg from '../assets/images/hero_tapan_paddy_sky_1796887814478.jpg';
import cropCardImg from '../assets/images/field_rain_gauge_1796887815144.jpg';
import soilTextureImg from '../assets/images/sample_paddy_soil_1796887829389.jpg';

type TrendRange = '7D' | '30D' | '90D' | '1Y';

interface DashboardVisualOverviewProps {
  isPreviewOnly: boolean;
  rainfallRecords: RainfallRecord[];
  cropRecords: CropRecord[];
  fieldObservations: FieldObservation[];
  villagesMap: Map<string, Village>;
  fieldsMap: Map<string, FieldPlot>;
  representedVillageCount: number;
  lastObservationDate: string;
  onLoadSample?: () => void;
  seeding?: boolean;
}

const PREVIEW_SERIES: Record<TrendRange, Array<{label: string; mm: number}>> = {
  '7D': [
    {label: 'Mon', mm: 34},
    {label: 'Tue', mm: 48},
    {label: 'Wed', mm: 72},
    {label: 'Thu', mm: 50},
    {label: 'Fri', mm: 42},
    {label: 'Sat', mm: 60},
    {label: 'Sun', mm: 79},
  ],
  '30D': [
    {label: 'Wk 1', mm: 52},
    {label: 'Wk 2', mm: 68},
    {label: 'Wk 3', mm: 44},
    {label: 'Wk 4', mm: 81},
  ],
  '90D': [
    {label: 'Jun', mm: 186},
    {label: 'Jul', mm: 274},
    {label: 'Aug', mm: 245},
  ],
  '1Y': [
    {label: 'Pre', mm: 112},
    {label: 'Monsoon', mm: 825},
    {label: 'Post', mm: 148},
    {label: 'Winter', mm: 32},
  ],
};

function getSoilSpectrumPosition(soil: SoilCondition): number {
  switch (soil) {
    case 'dry':
      return 12;
    case 'slightly_moist':
      return 32;
    case 'moist':
      return 52;
    case 'wet':
      return 74;
    case 'waterlogged':
      return 90;
    default:
      return 52;
  }
}

export const DashboardVisualOverview: React.FC<DashboardVisualOverviewProps> = ({
  isPreviewOnly,
  rainfallRecords,
  cropRecords,
  fieldObservations,
  villagesMap,
  fieldsMap,
  representedVillageCount,
  lastObservationDate,
  onLoadSample,
  seeding = false,
}) => {
  const {t, lang, rainfallUnit, theme} = useApp();
  const [range, setRange] = useState<TrendRange>('7D');
  const isBn = lang === 'bn';

  const totalMm = useMemo(() => {
    if (isPreviewOnly) return 245;
    return rainfallRecords.reduce((sum, r) => sum + r.amountMm, 0);
  }, [isPreviewOnly, rainfallRecords]);

  const kpiCards = useMemo(() => {
    const rainDisplay = formatRainfallValue(totalMm, rainfallUnit, lang);
    const rainCount = isPreviewOnly ? 18 : rainfallRecords.length;
    const cropCount = isPreviewOnly ? 7 : cropRecords.length;
    const soilCount = isPreviewOnly ? 10 : fieldObservations.length;
    const villageCount = isPreviewOnly ? 5 : representedVillageCount;
    const latestDateText = isPreviewOnly
      ? formatLocalizedDate(new Date().toISOString().slice(0, 10), lang)
      : lastObservationDate
        ? formatLocalizedDate(lastObservationDate, lang)
        : t.dashboard.noObservationsYet;

    return [
      {
        label: isBn ? 'মোট বৃষ্টিপাত' : 'Total Rainfall',
        sub: isPreviewOnly ? (isBn ? 'প্রিভিউ নমুনা' : 'Preview sample') : t.common.sampleTag,
        value: rainDisplay,
        icon: CloudRain,
        bg: 'bg-[#EAF5FF] dark:bg-[#0D2536] border-[#CCE6FF] dark:border-[#1B425E]',
        iconBg: 'bg-[#D5ECFF] dark:bg-[#133A54] text-[#0B84F3] dark:text-[#38BDF8]',
      },
      {
        label: t.dashboard.rainfallEntries,
        sub: isBn ? 'নথিভুক্ত এন্ট্রি' : 'Logged entries',
        value: String(rainCount),
        icon: Calendar,
        bg: 'bg-[#EBFAEE] dark:bg-[#10291B] border-[#CBEFD3] dark:border-[#1E4A31]',
        iconBg: 'bg-[#D6F5DD] dark:bg-[#163D27] text-[#16A34A] dark:text-[#4ADE80]',
      },
      {
        label: t.dashboard.cropRecords,
        sub: isBn ? 'ফসলের ধাপ' : 'Growth stages',
        value: String(cropCount),
        icon: Sprout,
        bg: 'bg-[#FEF7E6] dark:bg-[#2A220D] border-[#FAE6B5] dark:border-[#4F3D13]',
        iconBg: 'bg-[#FCECC5] dark:bg-[#3F3111] text-[#D97706] dark:text-[#FBBF24]',
      },
      {
        label: t.dashboard.fieldObservations,
        sub: isBn ? 'মাটির পর্যবেক্ষণ' : 'Soil checks',
        value: String(soilCount),
        icon: Layers,
        bg: 'bg-[#FDF4E7] dark:bg-[#291E10] border-[#F6DFC0] dark:border-[#4D381B]',
        iconBg: 'bg-[#F8E5C8] dark:bg-[#3E2C15] text-[#9A6324] dark:text-[#F5B971]',
      },
      {
        label: t.dashboard.villagesRepresented,
        sub: isBn ? 'তপন ব্লক' : 'Tapan Block',
        value: String(villageCount),
        icon: MapPin,
        bg: 'bg-[#F3EEFF] dark:bg-[#211736] border-[#DFD2FF] dark:border-[#39285E]',
        iconBg: 'bg-[#E5DBFF] dark:bg-[#312152] text-[#7C3AED] dark:text-[#A78BFA]',
      },
      {
        label: isBn ? 'সর্বশেষ হালনাগাদ' : 'Last Updated',
        sub: isPreviewOnly ? (isBn ? 'নমুনা তারিখ' : 'Preview mode') : t.status.locallySaved,
        value: latestDateText,
        icon: Calendar,
        bg: 'bg-[#EEFAF2] dark:bg-[#10281F] border-[#CFEFD9] dark:border-[#1D4838]',
        iconBg: 'bg-[#D7F4E1] dark:bg-[#163C2E] text-[#15803D] dark:text-[#34D399]',
      },
    ];
  }, [
    totalMm,
    rainfallUnit,
    lang,
    isPreviewOnly,
    rainfallRecords.length,
    cropRecords.length,
    fieldObservations.length,
    representedVillageCount,
    lastObservationDate,
    t,
    isBn,
  ]);

  const trendSeries = useMemo(() => {
    if (isPreviewOnly || rainfallRecords.length === 0) {
      return PREVIEW_SERIES[range];
    }

    const sorted = [...rainfallRecords].sort((a, b) => a.date.localeCompare(b.date));
    const daysCount = range === '7D' ? 7 : range === '30D' ? 30 : range === '90D' ? 90 : 365;
    const latest = new Date(sorted[sorted.length - 1].date + 'T00:00:00');
    const cutoff = new Date(latest);
    cutoff.setDate(cutoff.getDate() - daysCount + 1);
    const cutoffIso = cutoff.toISOString().slice(0, 10);

    const byDate = new Map<string, number>();
    sorted.forEach((r) => {
      if (r.date >= cutoffIso) {
        byDate.set(r.date, (byDate.get(r.date) ?? 0) + r.amountMm);
      }
    });

    const points = Array.from(byDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-10)
      .map(([date, mm]) => ({
        label: date.slice(5),
        mm: Math.round(mm * 10) / 10,
      }));

    return points.length > 0 ? points : PREVIEW_SERIES[range];
  }, [isPreviewOnly, rainfallRecords, range]);

  const peakPoint = useMemo(() => {
    if (trendSeries.length === 0) return null;
    return trendSeries.reduce((best, cur) => (cur.mm > best.mm ? cur : best), trendSeries[0]);
  }, [trendSeries]);

  const cropDonut = useMemo(() => {
    if (isPreviewOnly || cropRecords.length === 0) {
      return {
        healthyPct: 70,
        data: [
          {name: isBn ? 'সুস্থ' : 'Healthy', value: 70, color: '#39A935'},
          {name: isBn ? 'মাঝারি' : 'Moderate', value: 20, color: '#F5B700'},
          {name: isBn ? 'চাপগ্রস্ত' : 'Stressed', value: 10, color: '#E53935'},
        ],
      };
    }

    let healthy = 0;
    let moderate = 0;
    let stressed = 0;
    cropRecords.forEach((c) => {
      if (c.condition === 'normal') healthy += 1;
      else if (c.condition === 'slow_growth' || c.condition === 'other') moderate += 1;
      else stressed += 1;
    });
    const total = Math.max(1, healthy + moderate + stressed);
    const healthyPct = Math.round((healthy / total) * 100);
    return {
      healthyPct,
      data: [
        {name: isBn ? 'সুস্থ' : 'Healthy', value: healthy || 0, color: '#39A935'},
        {name: isBn ? 'মাঝারি' : 'Moderate', value: moderate || 0, color: '#F5B700'},
        {name: isBn ? 'চাপগ্রস্ত' : 'Stressed', value: stressed || 0, color: '#E53935'},
      ].filter((d) => d.value > 0),
    };
  }, [isPreviewOnly, cropRecords, isBn]);

  const latestSoilCondition: SoilCondition = useMemo(() => {
    if (isPreviewOnly || fieldObservations.length === 0) return 'moist';
    return fieldObservations[0].soilCondition;
  }, [isPreviewOnly, fieldObservations]);

  const latestSoilDate = useMemo(() => {
    if (isPreviewOnly || fieldObservations.length === 0) {
      return isBn ? 'আজ (প্রিভিউ)' : 'Today (Preview)';
    }
    return formatLocalizedDate(fieldObservations[0].date, lang);
  }, [isPreviewOnly, fieldObservations, isBn, lang]);

  const recentActivity = useMemo(() => {
    if (isPreviewOnly) {
      return [
        {
          id: 'prev-rain',
          title: isBn ? 'বৃষ্টিপাত নথিভুক্ত' : 'Rainfall recorded',
          detail: isBn ? '৭২ মিমি · তপন গ্রাম (প্রিভিউ)' : '72 mm · Tapan Village (Preview)',
          icon: CloudRain,
          tone: 'bg-[#E6F3FF] dark:bg-[#0E2B40] text-[#0B84F3] dark:text-[#38BDF8]',
        },
        {
          id: 'prev-crop',
          title: isBn ? 'ফসল পর্যবেক্ষণ' : 'Crop observation',
          detail: isBn ? 'ধান – ফুল আসা · প্লট N-04' : 'Paddy – Flowering · Plot N-04',
          icon: Sprout,
          tone: 'bg-[#E8F8EC] dark:bg-[#112E1E] text-[#16A34A] dark:text-[#4ADE80]',
        },
        {
          id: 'prev-soil',
          title: isBn ? 'মাটির অবস্থা' : 'Soil condition',
          detail: isBn ? 'আর্দ্র / ভেজা · প্রিভিউ' : 'Moist · Preview check',
          icon: Layers,
          tone: 'bg-[#FDF3E3] dark:bg-[#2E2110] text-[#B4691E] dark:text-[#F5B971]',
        },
        {
          id: 'prev-photo',
          title: isBn ? 'জমির ছবি যুক্ত' : 'Photo added',
          detail: isBn ? 'ধানের জমি ও বৃষ্টিমাপক' : 'Field view · Rain gauge',
          icon: Camera,
          tone: 'bg-[#EEF2FF] dark:bg-[#1B1D3B] text-[#2563EB] dark:text-[#60A5FA]',
        },
      ];
    }

    const items: Array<{
      id: string;
      title: string;
      detail: string;
      icon: typeof CloudRain;
      tone: string;
      date: string;
    }> = [];

    rainfallRecords.slice(0, 2).forEach((r) => {
      items.push({
        id: r.id,
        date: r.date,
        title: isBn ? 'বৃষ্টিপাত নথিভুক্ত' : 'Rainfall recorded',
        detail: `${formatRainfallValue(r.amountMm, rainfallUnit, lang)} · ${villagesMap.get(r.villageId)?.name ?? ''}`,
        icon: CloudRain,
        tone: 'bg-[#E6F3FF] dark:bg-[#0E2B40] text-[#0B84F3] dark:text-[#38BDF8]',
      });
    });

    cropRecords.slice(0, 1).forEach((c) => {
      items.push({
        id: c.id,
        date: c.observationDate,
        title: isBn ? 'ফসল পর্যবেক্ষণ' : 'Crop observation',
        detail: `${c.cropName} – ${t.growthStages[c.growthStage]}`,
        icon: Sprout,
        tone: 'bg-[#E8F8EC] dark:bg-[#112E1E] text-[#16A34A] dark:text-[#4ADE80]',
      });
    });

    fieldObservations.slice(0, 1).forEach((s) => {
      items.push({
        id: s.id,
        date: s.date,
        title: isBn ? 'মাটির অবস্থা' : 'Soil condition',
        detail: `${t.soilConditions[s.soilCondition]} · ${fieldsMap.get(s.fieldId)?.code ?? ''}`,
        icon: Layers,
        tone: 'bg-[#FDF3E3] dark:bg-[#2E2110] text-[#B4691E] dark:text-[#F5B971]',
      });
    });

    return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
  }, [
    isPreviewOnly,
    rainfallRecords,
    cropRecords,
    fieldObservations,
    rainfallUnit,
    lang,
    villagesMap,
    fieldsMap,
    t,
    isBn,
  ]);

  const gridStroke = theme === 'dark' ? '#243B30' : '#E3ECE5';
  const axisTick = theme === 'dark' ? '#9BB2A5' : '#4E6056';
  const tooltipStyle = {
    backgroundColor: theme === 'dark' ? '#13221B' : '#FFFFFF',
    borderColor: theme === 'dark' ? '#274234' : '#D4E6D8',
    borderRadius: '14px',
    fontSize: '12px',
    color: theme === 'dark' ? '#F4F8F5' : '#103824',
  };

  return (
    <div className="space-y-4">
      {/* Compact Panoramic Sunlit Paddy Hero Banner */}
      <section className="relative rounded-[22px] overflow-hidden border border-[#CDE3D2] dark:border-[#244132] min-h-[145px] sm:min-h-[168px] shadow-[0_10px_26px_-18px_rgba(14,77,47,0.3)] flex items-center">
        <img
          src={heroBannerImg}
          alt="Sunlit green paddy fields in Tapan Block, Dakshin Dinajpur"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#F4FBF6]/96 via-[#F2FAF4]/84 to-[#EBF7EF]/15 dark:from-[#0C2117]/95 dark:via-[#0E281B]/84 dark:to-[#0E281B]/25"
        />

        <div className="relative z-10 w-full p-4 sm:p-5 lg:p-6 flex flex-col lg:flex-row lg:items-end justify-between gap-3">
          <div className="max-w-xl space-y-1">
            <div className="text-[10.5px] font-semibold tracking-wide text-[#146B3A] dark:text-[#6EE7B7]">
              {isPreviewOnly
                ? isBn
                  ? 'প্রিভিউ ড্যাশবোর্ড · নমুনা প্রদর্শন'
                  : 'Dashboard Preview · Sample Showcase Only'
                : isBn
                  ? 'নমুনা ডেটা মোড সক্রিয় · তপন ব্লক'
                  : 'Sample Data Mode · Tapan Block'}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl lg:text-[2.25rem] font-bold tracking-tight text-[#0E4D2F] dark:text-white leading-tight">
              {t.brand.name}
            </h1>
            <p className="text-xs sm:text-sm font-semibold text-[#153A26] dark:text-[#E1F4E7]">
              {t.brand.subtitle}
            </p>
            <p className="text-[11px] sm:text-xs italic text-[#2D573F] dark:text-[#B8DEC6] leading-snug">
              {t.brand.tagline}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/add"
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#146B3A] to-[#47A534] hover:from-[#0F552E] hover:to-[#3A8E29] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm transition-all whitespace-nowrap"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>{isPreviewOnly ? t.dashboard.addFirstRecord : t.nav.addRecord}</span>
            </Link>
            {isPreviewOnly && onLoadSample && (
              <button
                type="button"
                onClick={onLoadSample}
                disabled={seeding}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#146B3A]/30 bg-white/90 dark:bg-[#13261C]/90 hover:bg-white text-[#0E4D2F] dark:text-[#86EFAC] text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                <Database className="w-3.5 h-3.5" />
                <span>{seeding ? t.common.loading : t.dashboard.loadDemoData}</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Compact 6 Pastel KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className={`rounded-[16px] border p-2.5 sm:p-3 flex items-center gap-2.5 shadow-[0_2px_10px_-6px_rgba(14,77,47,0.12)] ${card.bg}`}
            >
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${card.iconBg}`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="font-mono-num text-sm sm:text-base font-bold text-[#103824] dark:text-white leading-tight truncate">
                  {card.value}
                </div>
                <div className="text-[10.5px] font-medium text-[#3A5948] dark:text-[#B5CEC0] truncate">
                  {card.label}
                </div>
                <div className="text-[9.5px] text-[#5B7A69] dark:text-[#89A896] truncate">
                  {card.sub}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Compact Main 3-Card Row: Rainfall Trend + Crop Growth Overview + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Rainfall Trend Smooth Area Chart */}
        <div className="lg:col-span-5 rounded-[20px] border border-[#DCECE0] dark:border-[#243D30] bg-white dark:bg-[#14231C] p-4 flex flex-col justify-between space-y-3 shadow-[0_4px_16px_-10px_rgba(14,77,47,0.12)]">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#146B3A] dark:text-[#4ADE80]" />
              <h2 className="font-display text-base sm:text-lg font-bold text-[#103824] dark:text-white">
                {isBn ? 'বৃষ্টিপাতের প্রবণতা' : 'Rainfall Trend'}
              </h2>
            </div>

            <div className="inline-flex items-center gap-1 p-0.5 rounded-xl bg-[#EEF6F0] dark:bg-[#1B2F25]">
              {(['7D', '30D', '90D', '1Y'] as TrendRange[]).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setRange(item)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                    range === item
                      ? 'bg-[#146B3A] text-white shadow-xs'
                      : 'text-[#4E6056] dark:text-[#A3B5AC] hover:text-[#103824] dark:hover:text-white'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          {peakPoint && (
            <div className="flex items-center justify-between text-xs text-[#4E6056] dark:text-[#A3B5AC]">
              <span>{isPreviewOnly ? (isBn ? 'নমুনা প্রিভিউ ধারা' : 'Sample preview curve') : t.dashboard.dailyChart}</span>
              <span className="font-mono-num font-semibold text-[#0B84F3] dark:text-[#38BDF8]">
                {isBn ? 'সর্বোচ্চ' : 'Peak'}: {formatRainfallValue(peakPoint.mm, rainfallUnit, lang)} ({peakPoint.label})
              </span>
            </div>
          )}

          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%" debounce={50}>
              <AreaChart data={trendSeries} margin={{top: 6, right: 10, left: -18, bottom: 0}}>
                <defs>
                  <linearGradient id="jcBlueRainFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0B84F3" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#0B84F3" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="label" tick={{fontSize: 11, fill: axisTick}} />
                <YAxis tick={{fontSize: 11, fill: axisTick}} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area
                  type="monotone"
                  dataKey="mm"
                  name={t.common.mm}
                  stroke="#0B84F3"
                  strokeWidth={2.5}
                  fill="url(#jcBlueRainFill)"
                  dot={{r: 4, fill: '#0B84F3', stroke: '#FFFFFF', strokeWidth: 2}}
                  activeDot={{r: 6}}
                  animationDuration={260}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Crop Growth Overview Donut + Field Paddy Photo */}
        <div className="lg:col-span-4 rounded-[20px] border border-[#DCECE0] dark:border-[#243D30] bg-white dark:bg-[#14231C] p-4 flex flex-col justify-between space-y-3 shadow-[0_4px_16px_-10px_rgba(14,77,47,0.12)]">
          <div className="flex items-center gap-2">
            <Sprout className="w-4 h-4 text-[#16A34A] dark:text-[#4ADE80]" />
            <h2 className="font-display text-base font-bold text-[#103824] dark:text-white">
              {isBn ? 'ফসলের বৃদ্ধির সারসংক্ষেপ' : 'Crop Growth Overview'}
            </h2>
          </div>

          <div className="grid grid-cols-12 gap-2.5 items-center flex-1">
            <div className="col-span-7 flex flex-col items-center">
              <div className="relative w-full h-36">
                <ResponsiveContainer width="100%" height="100%" debounce={50}>
                  <PieChart>
                    <Pie
                      data={cropDonut.data}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={38}
                      outerRadius={58}
                      paddingAngle={2}
                      animationDuration={240}
                    >
                      {cropDonut.data.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono-num text-lg font-bold text-[#103824] dark:text-white leading-none">
                    {cropDonut.healthyPct}%
                  </span>
                  <span className="text-[10.5px] font-medium text-[#4E6056] dark:text-[#A3B5AC] mt-0.5">
                    {isBn ? 'সুস্থ' : 'Healthy'}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[10.5px] text-[#3A5948] dark:text-[#B5CEC0]">
                {cropDonut.data.map((item) => (
                  <span key={item.name} className="inline-flex items-center gap-1">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{backgroundColor: item.color}}
                    />
                    <span>{item.name}</span>
                  </span>
                ))}
              </div>
            </div>

            <div className="col-span-5 h-36 rounded-xl overflow-hidden border border-[#DCECE0] dark:border-[#243D30]">
              <img
                src={cropCardImg}
                alt="Healthy green paddy field in Tapan Block"
                referrerPolicy="no-referrer"
                loading="lazy"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Recent Activity Feed */}
        <div className="lg:col-span-3 rounded-[20px] border border-[#DCECE0] dark:border-[#243D30] bg-white dark:bg-[#14231C] p-4 flex flex-col justify-between space-y-2.5 shadow-[0_4px_16px_-10px_rgba(14,77,47,0.12)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Clock className="w-4 h-4 text-[#146B3A] dark:text-[#4ADE80] shrink-0" />
              <h2 className="font-display text-sm sm:text-base font-bold text-[#103824] dark:text-white truncate">
                {isBn ? 'সাম্প্রতিক কার্যক্রম' : 'Recent Activity'}
              </h2>
            </div>
            <Link
              to="/rainfall"
              className="text-[11px] font-semibold text-[#146B3A] dark:text-[#4ADE80] hover:underline whitespace-nowrap"
            >
              {t.common.viewAll} →
            </Link>
          </div>

          <div className="space-y-2.5 flex-1">
            {recentActivity.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.id} className="flex items-start gap-2">
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${item.tone}`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0 leading-snug">
                    <div className="text-xs font-semibold text-[#103824] dark:text-white truncate">
                      {item.title}
                    </div>
                    <div className="text-[10.5px] text-[#4E6056] dark:text-[#A3B5AC] truncate">
                      {item.detail}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Compact Bottom Visual Row: Soil Condition Spectrum + Quick Actions + About JolChhobi */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Soil Condition Visual Spectrum Card */}
        <div className="lg:col-span-5 rounded-[20px] border border-[#DCECE0] dark:border-[#243D30] bg-white dark:bg-[#14231C] p-4 space-y-3 shadow-[0_4px_16px_-10px_rgba(14,77,47,0.12)]">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#9A6324] dark:text-[#F5B971]" />
            <h2 className="font-display text-base sm:text-lg font-bold text-[#103824] dark:text-white">
              {isBn ? 'মাটির অবস্থা' : 'Soil Condition'}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            <div className="sm:col-span-6 flex items-center gap-3.5 sm:border-r border-[#E4EFE6] dark:border-[#243D30] sm:pr-4">
              <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-[#E2EDE4] dark:border-[#2C4738] shrink-0 shadow-xs">
                <img
                  src={soilTextureImg}
                  alt="Observed paddy soil texture"
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <div className="font-display text-lg font-bold text-[#103824] dark:text-white leading-tight">
                  {t.soilConditions[latestSoilCondition]}
                </div>
                <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC] mt-0.5">
                  {isBn ? 'সর্বশেষ যাচাই:' : 'Last Checked:'} {latestSoilDate}
                </div>
              </div>
            </div>

            <div className="sm:col-span-6 space-y-2">
              <div className="relative h-6">
                <div
                  className="absolute -translate-x-1/2 top-0 flex flex-col items-center transition-all duration-300"
                  style={{left: `${getSoilSpectrumPosition(latestSoilCondition)}%`}}
                >
                  <Droplets className="w-4 h-4 text-[#0B84F3] dark:text-[#38BDF8]" />
                </div>
              </div>
              <div className="h-3.5 rounded-full bg-gradient-to-r from-[#EA580C] via-[#EAB308] via-[#22C55E] to-[#0284C7] shadow-inner" />
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#3A5948] dark:text-[#B5CEC0]">
                <span>{t.soilConditions.dry}</span>
                <span>{t.soilConditions.moist}</span>
                <span>{t.soilConditions.wet}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Actions Pastel Tiles */}
        <div className="lg:col-span-4 rounded-[20px] border border-[#DCECE0] dark:border-[#243D30] bg-white dark:bg-[#14231C] p-4 space-y-3 shadow-[0_4px_16px_-10px_rgba(14,77,47,0.12)]">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-[#EAB308]" />
            <h2 className="font-display text-base font-bold text-[#103824] dark:text-white">
              {t.dashboard.quickActions}
            </h2>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <Link
              to="/add?tab=rainfall"
              className="rounded-xl bg-[#DFF0FF] dark:bg-[#0E2B40] hover:bg-[#CDE7FF] dark:hover:bg-[#133852] p-2.5 flex flex-col items-center justify-center text-center gap-1.5 transition-colors min-h-[82px]"
            >
              <Droplets className="w-5 h-5 text-[#0B84F3] dark:text-[#38BDF8]" />
              <span className="text-[11px] font-semibold text-[#103824] dark:text-white leading-tight">
                {isBn ? 'বৃষ্টিপাত যোগ' : 'Add Rainfall'}
              </span>
            </Link>

            <Link
              to="/add?tab=crop"
              className="rounded-xl bg-[#E5F7E7] dark:bg-[#112E1E] hover:bg-[#D4F2D8] dark:hover:bg-[#163D27] p-2.5 flex flex-col items-center justify-center text-center gap-1.5 transition-colors min-h-[82px]"
            >
              <Sprout className="w-5 h-5 text-[#16A34A] dark:text-[#4ADE80]" />
              <span className="text-[11px] font-semibold text-[#103824] dark:text-white leading-tight">
                {isBn ? 'ফসল যোগ' : 'Add Crop Record'}
              </span>
            </Link>

            <Link
              to="/add?tab=soil"
              className="rounded-xl bg-[#EFE8FF] dark:bg-[#22173B] hover:bg-[#E3D7FF] dark:hover:bg-[#2D1F4D] p-2.5 flex flex-col items-center justify-center text-center gap-1.5 transition-colors min-h-[82px]"
            >
              <Camera className="w-5 h-5 text-[#7C3AED] dark:text-[#A78BFA]" />
              <span className="text-[11px] font-semibold text-[#103824] dark:text-white leading-tight">
                {isBn ? 'ছবি ও মাটি' : 'Add Photo'}
              </span>
            </Link>
          </div>
        </div>

        {/* About JolChhobi Sage Card */}
        <div className="lg:col-span-3 rounded-[20px] border border-[#C6E6CC] dark:border-[#234532] bg-gradient-to-br from-[#E6F5E8] via-[#DCF0DF] to-[#CCE8D0] dark:from-[#122C1F] dark:to-[#0E2218] p-4 flex flex-col justify-between space-y-3 shadow-[0_4px_16px_-10px_rgba(14,77,47,0.16)]">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 text-[#146B3A] dark:text-[#6EE7B7]" />
              <h2 className="font-display text-base font-bold text-[#0E4D2F] dark:text-white">
                {isBn ? 'জলছবি সম্পর্কে' : 'About JolChhobi'}
              </h2>
            </div>
            <p className="text-xs text-[#244E36] dark:text-[#C5E4D0] leading-relaxed">
              {isBn
                ? 'বৃষ্টিপাত নথিভুক্তকরণ, ফসল পর্যবেক্ষণ এবং স্থানীয় কৃষি জ্ঞান সংরক্ষণের অফলাইন-ফার্স্ট প্ল্যাটফর্ম।'
                : 'An offline-first platform to record rainfall, monitor crops and preserve agricultural knowledge.'}
            </p>
          </div>

          <Link
            to="/"
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-full bg-[#0E4D2F] hover:bg-[#093A22] text-white text-xs font-semibold transition-colors w-fit whitespace-nowrap"
          >
            <span>{isBn ? 'আরও জানুন' : 'Learn More'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
};
