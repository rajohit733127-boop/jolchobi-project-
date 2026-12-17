import React, {useState} from 'react';
import {Link} from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Droplet,
  Droplets,
  Flame,
  Info,
  Layers,
  Search,
  Sprout,
  Waves,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {formatLocalizedDate, formatRainfallValue} from '../i18n';
import type {CropWaterStressReport, WaterStressStatus} from '../utils/waterStress';

interface CropWaterStressBannerProps {
  report: CropWaterStressReport;
}

const STATUS_THEMES: Record<
  WaterStressStatus,
  {
    border: string;
    bg: string;
    iconBg: string;
    iconColor: string;
    badgeBg: string;
    badgeText: string;
    accentHex: string;
    barColor: string;
  }
> = {
  none: {
    border: 'border-[#E5DCC4] dark:border-[#2A3D35]',
    bg: 'bg-[#FAF6EA] dark:bg-[#16221D]',
    iconBg: 'bg-[#E5DCC4]/50 dark:bg-[#24332C]',
    iconColor: 'text-[#4E6056] dark:text-[#A3B5AC]',
    badgeBg: 'bg-[#EFE8D5] dark:bg-[#24332C]',
    badgeText: 'text-[#4E6056] dark:text-[#A3B5AC]',
    accentHex: '#64748B',
    barColor: 'bg-[#64748B]',
  },
  optimal: {
    border: 'border-[#BBF7D0] dark:border-[#1B4D35]',
    bg: 'bg-[#F0FDF4] dark:bg-[#11261C]',
    iconBg: 'bg-[#DCFCE7] dark:bg-[#193D2B]',
    iconColor: 'text-[#15803D] dark:text-[#4ADE80]',
    badgeBg: 'bg-[#DCFCE7] dark:bg-[#193D2B]',
    badgeText: 'text-[#166534] dark:text-[#86EFAC]',
    accentHex: '#16A34A',
    barColor: 'bg-[#16A34A]',
  },
  watch: {
    border: 'border-[#FDE68A] dark:border-[#6B4E0E]',
    bg: 'bg-[#FFFBEB] dark:bg-[#251D0A]',
    iconBg: 'bg-[#FEF3C7] dark:bg-[#3F2E0B]',
    iconColor: 'text-[#B45309] dark:text-[#FBBF24]',
    badgeBg: 'bg-[#FEF3C7] dark:bg-[#3F2E0B]',
    badgeText: 'text-[#92400E] dark:text-[#FDE68A]',
    accentHex: '#D97706',
    barColor: 'bg-[#D97706]',
  },
  drought_stress: {
    border: 'border-[#FDBA74] dark:border-[#7C2D12]',
    bg: 'bg-[#FFF7ED] dark:bg-[#2A160B]',
    iconBg: 'bg-[#FFEDD5] dark:bg-[#431407]',
    iconColor: 'text-[#C2410C] dark:text-[#FB923C]',
    badgeBg: 'bg-[#FFEDD5] dark:bg-[#431407]',
    badgeText: 'text-[#9A3412] dark:text-[#FDBA74]',
    accentHex: '#EA580C',
    barColor: 'bg-[#EA580C]',
  },
  excess_water: {
    border: 'border-[#7DD3FC] dark:border-[#075985]',
    bg: 'bg-[#F0F9FF] dark:bg-[#0D2231]',
    iconBg: 'bg-[#E0F2FE] dark:bg-[#0C3752]',
    iconColor: 'text-[#0369A1] dark:text-[#38BDF8]',
    badgeBg: 'bg-[#E0F2FE] dark:bg-[#0C3752]',
    badgeText: 'text-[#075985] dark:text-[#BAE6FD]',
    accentHex: '#0284C7',
    barColor: 'bg-[#0284C7]',
  },
  critical: {
    border: 'border-[#FCA5A5] dark:border-[#7F1D1D]',
    bg: 'bg-[#FEF2F2] dark:bg-[#2A1215]',
    iconBg: 'bg-[#FEE2E2] dark:bg-[#45141A]',
    iconColor: 'text-[#B91C1C] dark:text-[#F87171]',
    badgeBg: 'bg-[#FEE2E2] dark:bg-[#45141A]',
    badgeText: 'text-[#991B1B] dark:text-[#FCA5A5]',
    accentHex: '#DC2626',
    barColor: 'bg-[#DC2626]',
  },
};

export const CropWaterStressBanner: React.FC<CropWaterStressBannerProps> = ({report}) => {
  const {t, lang, rainfallUnit} = useApp();
  const [expanded, setExpanded] = useState(
    report.status === 'critical' ||
      report.status === 'drought_stress' ||
      report.status === 'excess_water'
  );

  if (report.status === 'none') return null;

  const theme = STATUS_THEMES[report.status];

  const getStatusTitle = (status: WaterStressStatus): string => {
    if (lang === 'bn') {
      switch (status) {
        case 'critical':
          return 'জরুরি ফসলের জল-চাপ সতর্কতা (তাৎক্ষণিক মাঠ পরিদর্শন প্রয়োজন)';
        case 'drought_stress':
          return 'ফসলে জলের ঘাটতি ও শুষ্ক চাপ সতর্কতা';
        case 'excess_water':
          return 'অতিরিক্ত জল ও জলাবদ্ধতা চাপ সতর্কতা';
        case 'watch':
          return 'ফসলের আর্দ্রতা পর্যবেক্ষণ সতর্কতা (মাঝারি চাপ)';
        default:
          return 'ফসলের জল-ভারসাম্য অনুকূল অবস্থায় রয়েছে';
      }
    }
    switch (status) {
      case 'critical':
        return 'Critical Crop Water-Stress Warning — Immediate Field Check';
      case 'drought_stress':
        return 'Crop Moisture-Deficit & Drought Stress Warning';
      case 'excess_water':
        return 'Excess Water & Root Waterlogging Stress Warning';
      case 'watch':
        return 'Crop Water-Stress Watch — Moderate Moisture Imbalance';
      default:
        return 'Real-Time Crop Water Balance Optimal';
    }
  };

  const getShortBadge = (status: WaterStressStatus): string => {
    if (lang === 'bn') {
      switch (status) {
        case 'critical':
          return 'জরুরি চাপ';
        case 'drought_stress':
          return 'শুষ্ক চাপ';
        case 'excess_water':
          return 'জলাবদ্ধতা';
        case 'watch':
          return 'নজরদারি';
        default:
          return 'স্বাভাবিক';
      }
    }
    switch (status) {
      case 'critical':
        return 'Critical Stress';
      case 'drought_stress':
        return 'Moisture Deficit';
      case 'excess_water':
        return 'Waterlogging';
      case 'watch':
        return 'Watch';
      default:
        return 'Optimal';
    }
  };

  const StatusIcon =
    report.status === 'optimal'
      ? CheckCircle2
      : report.status === 'drought_stress'
        ? Flame
        : report.status === 'excess_water'
          ? Waves
          : AlertTriangle;

  // SVG semicircular gauge math
  const radius = 34;
  const circumference = Math.PI * radius;
  const clampedScore = Math.max(0, Math.min(100, report.overallScore));
  const strokeDashoffset = circumference - (clampedScore / 100) * circumference;

  const isWarningState = report.status !== 'optimal';

  return (
    <section
      aria-label={lang === 'bn' ? 'রিয়েল-টাইম ফসলের জল-চাপ সূচক' : 'Real-Time Crop Water-Stress Indicator'}
      className={`rounded-2xl border ${theme.border} ${theme.bg} p-4 sm:p-5 space-y-4 transition-colors`}
    >
      {/* Top Row: Gauge + Headline + Primary Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-4">
          {/* Live SVG Water-Stress Index Gauge */}
          <div className="relative w-24 h-16 shrink-0 flex flex-col items-center justify-end">
            <svg viewBox="0 0 84 48" className="w-24 h-14 overflow-visible" aria-hidden="true">
              <path
                d="M 8 42 A 34 34 0 0 1 76 42"
                fill="none"
                stroke="currentColor"
                strokeWidth="7"
                strokeLinecap="round"
                className="text-black/10 dark:text-white/10"
              />
              <path
                d="M 8 42 A 34 34 0 0 1 76 42"
                fill="none"
                stroke={theme.accentHex}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute bottom-0 text-center leading-none">
              <span className="font-mono-num text-xl font-extrabold text-[#1B2A22] dark:text-[#F6F2E7]">
                {clampedScore}
              </span>
              <span className="text-[10px] font-semibold text-[#4E6056] dark:text-[#A3B5AC]">/100</span>
            </div>
          </div>

          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider ${theme.badgeBg} ${theme.badgeText}`}
              >
                <StatusIcon className="w-3.5 h-3.5" />
                <span>{getShortBadge(report.status)}</span>
              </span>
              <span className="text-[11px] font-medium text-[#4E6056] dark:text-[#A3B5AC]">
                {lang === 'bn' ? 'রিয়েল-টাইম সূচক' : 'Real-Time Water-Stress Index'} ·{' '}
                {formatLocalizedDate(report.windowStart, lang)} –{' '}
                {formatLocalizedDate(report.windowEnd, lang)}
              </span>
            </div>

            <h2 className="font-display text-base sm:text-lg font-bold text-[#1B2A22] dark:text-[#F6F2E7] leading-snug">
              {getStatusTitle(report.status)}
            </h2>

            <p className="text-xs sm:text-sm text-[#3A4D43] dark:text-[#C5D4CC] leading-relaxed">
              {lang === 'bn' ? report.advisoryBn : report.advisoryEn}
            </p>
          </div>
        </div>

        {/* Quick Field Actions */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            to="/add?tab=soil"
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FFFFFF] dark:bg-[#16221D] border border-[#E5DCC4] dark:border-[#2A3D35] hover:bg-[#FAF3DE] dark:hover:bg-[#1D2C26] text-xs font-semibold text-[#1B2A22] dark:text-[#F6F2E7] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Layers className="w-3.5 h-3.5 text-[#B47B09] dark:text-[#F0B93E]" />
            <span>{lang === 'bn' ? 'মাটি যাচাই লিখুন' : 'Log Soil Check'}</span>
          </Link>
          <Link
            to="/intelligence?tab=search"
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Search className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'অনলাইন কৃষি পরামর্শ' : 'Live Search Advisory'}</span>
          </Link>
        </div>
      </div>

      {/* Real-Time Telemetry Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-xl bg-[#FFFFFF]/85 dark:bg-[#16221D]/90 border border-[#E5DCC4]/80 dark:border-[#2A3D35] px-3 py-2.5">
          <div className="text-[11px] text-[#4E6056] dark:text-[#A3B5AC] flex items-center gap-1">
            <Droplets className="w-3.5 h-3.5 text-[#0284C7]" />
            <span>{lang === 'bn' ? '১৪ দিনের মোট বৃষ্টি' : '14-Day Rainfall'}</span>
          </div>
          <div className="font-mono-num text-base font-bold text-[#1B2A22] dark:text-[#F6F2E7] mt-0.5">
            {formatRainfallValue(report.recent14dRainfallMm, rainfallUnit, lang)}
          </div>
        </div>

        <div className="rounded-xl bg-[#FFFFFF]/85 dark:bg-[#16221D]/90 border border-[#E5DCC4]/80 dark:border-[#2A3D35] px-3 py-2.5">
          <div className="text-[11px] text-[#4E6056] dark:text-[#A3B5AC] flex items-center gap-1">
            <Flame className="w-3.5 h-3.5 text-[#EA580C]" />
            <span>{lang === 'bn' ? 'শুষ্ক চাপযুক্ত জমি' : 'Drought-Stressed Plots'}</span>
          </div>
          <div className="font-mono-num text-base font-bold text-[#1B2A22] dark:text-[#F6F2E7] mt-0.5">
            {report.droughtPlotsCount}{' '}
            <span className="text-xs font-normal text-[#4E6056] dark:text-[#A3B5AC]">
              / {report.evaluatedPlotsCount}
            </span>
          </div>
        </div>

        <div className="rounded-xl bg-[#FFFFFF]/85 dark:bg-[#16221D]/90 border border-[#E5DCC4]/80 dark:border-[#2A3D35] px-3 py-2.5">
          <div className="text-[11px] text-[#4E6056] dark:text-[#A3B5AC] flex items-center gap-1">
            <Droplet className="w-3.5 h-3.5 text-[#0284C7]" />
            <span>{lang === 'bn' ? 'জলাবদ্ধ চাপযুক্ত জমি' : 'Waterlogged Plots'}</span>
          </div>
          <div className="font-mono-num text-base font-bold text-[#1B2A22] dark:text-[#F6F2E7] mt-0.5">
            {report.waterloggedPlotsCount}{' '}
            <span className="text-xs font-normal text-[#4E6056] dark:text-[#A3B5AC]">
              / {report.evaluatedPlotsCount}
            </span>
          </div>
        </div>

        <div className="rounded-xl bg-[#FFFFFF]/85 dark:bg-[#16221D]/90 border border-[#E5DCC4]/80 dark:border-[#2A3D35] px-3 py-2.5">
          <div className="text-[11px] text-[#4E6056] dark:text-[#A3B5AC] flex items-center gap-1">
            <Sprout className="w-3.5 h-3.5 text-[#16A34A]" />
            <span>{lang === 'bn' ? 'দৃশ্যমান ফসল চাপ রেকর্ড' : 'Visible Crop Stress Logs'}</span>
          </div>
          <div className="font-mono-num text-base font-bold text-[#1B2A22] dark:text-[#F6F2E7] mt-0.5">
            {report.stressedCropLogsCount}
          </div>
        </div>
      </div>

      {/* Expandable Plot-by-Plot Water-Stress Breakdown */}
      {report.plotAssessments.length > 0 && (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B2A22] dark:text-[#F6F2E7] hover:text-[#0284C7] dark:hover:text-[#38BDF8] cursor-pointer"
          >
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            <span>
              {expanded
                ? lang === 'bn'
                  ? 'জমিভিত্তিক জল-চাপ বিশ্লেষণ লুকান'
                  : 'Hide plot-by-plot water-stress breakdown'
                : lang === 'bn'
                  ? `জমিভিত্তিক জল-চাপ বিশ্লেষণ দেখুন (${report.plotAssessments.length}টি জমি)`
                  : `Inspect plot-by-plot water-stress breakdown (${report.plotAssessments.length} plots)`}
            </span>
          </button>

          {expanded && (
            <div className="mt-3 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {report.plotAssessments.map((plot) => {
                const pTheme = STATUS_THEMES[plot.status];
                return (
                  <div
                    key={plot.fieldId}
                    className="rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#1B2A22] dark:text-[#F6F2E7] truncate">
                          {plot.fieldCode} · {plot.villageName}
                        </div>
                        <div className="text-[11px] text-[#4E6056] dark:text-[#A3B5AC] truncate">
                          {plot.fieldName}
                          {plot.cropName ? ` · ${plot.cropName}` : ''}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 px-2 py-0.5 rounded-md text-[10px] font-bold ${pTheme.badgeBg} ${pTheme.badgeText}`}
                      >
                        {plot.stressScore}/100
                      </span>
                    </div>

                    {/* Stress Progress Bar */}
                    <div className="h-1.5 w-full rounded-full bg-[#EFE8D5] dark:bg-[#24332C] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${pTheme.barColor}`}
                        style={{width: `${Math.max(6, plot.stressScore)}%`}}
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#4E6056] dark:text-[#A3B5AC]">
                      <span>
                        {lang === 'bn' ? '১৪ দিন:' : '14d Rain:'}{' '}
                        <strong className="font-mono-num text-[#1B2A22] dark:text-[#F6F2E7]">
                          {formatRainfallValue(plot.recent14dMm, rainfallUnit, lang)}
                        </strong>
                      </span>
                      {plot.latestSoil && (
                        <span>
                          {lang === 'bn' ? 'মাটি:' : 'Soil:'}{' '}
                          <strong className="text-[#1B2A22] dark:text-[#F6F2E7]">
                            {t.soilConditions[plot.latestSoil]}
                          </strong>
                        </span>
                      )}
                      {plot.latestCropCondition && (
                        <span>
                          {lang === 'bn' ? 'ফসল:' : 'Crop:'}{' '}
                          <strong className="text-[#1B2A22] dark:text-[#F6F2E7]">
                            {t.cropConditions[plot.latestCropCondition]}
                          </strong>
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] leading-snug text-[#3A4D43] dark:text-[#B9C9C0]">
                      {lang === 'bn' ? plot.actionBn : plot.actionEn}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Scientific Observation Disclaimer */}
      <div className="pt-2 border-t border-black/10 dark:border-white/10 flex items-start gap-2 text-[11px] text-[#4E6056] dark:text-[#A3B5AC]">
        <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
        <span>
          {lang === 'bn'
            ? 'এই রিয়েল-টাইম জল-চাপ সূচকটি আপনার ডিভাইসের IndexedDB-তে সংরক্ষিত সাম্প্রতিক ১৪ দিনের বৃষ্টিপাত, মাটির আর্দ্রতা ও ফসলের পর্যবেক্ষণ থেকে সরাসরি গণনা করা হয়েছে। নতুন তথ্য যোগ করলেই এটি সাথে সাথে হালনাগাদ হয়।'
            : 'Computed live from your recent 14-day IndexedDB rainfall, soil moisture, and visible crop stress logs. Updates automatically whenever new field observations are saved.'}
          {isWarningState && report.includesSampleData
            ? ` (${t.dashboard.warning.sampleIncluded})`
            : ''}
        </span>
      </div>
    </section>
  );
};
