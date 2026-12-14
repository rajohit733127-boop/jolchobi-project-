import React, {useState} from 'react';
import {Link} from 'react-router-dom';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  CloudLightning,
  CloudRain,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {formatLocalizedDate, formatRainfallValue} from '../i18n';
import type {HeavyRainfallWarningReport} from '../utils/aggregations';

interface HeavyRainfallWarningBannerProps {
  report: HeavyRainfallWarningReport;
}

export const HeavyRainfallWarningBanner: React.FC<HeavyRainfallWarningBannerProps> = ({report}) => {
  const {t, lang, rainfallUnit} = useApp();
  const [expanded, setExpanded] = useState<boolean>(report.severity === 'severe');

  if (report.severity === 'none' || !report.peakEntry) {
    return null;
  }

  const w = t.dashboard.warning;
  const isSevere = report.severity === 'severe';
  const isAdvisory = report.severity === 'advisory';

  const toneClasses = isSevere
    ? {
        wrapper:
          'border-[#FCA5A5] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2A1416]',
        iconWrap:
          'bg-[#FEE2E2] dark:bg-[#451A1E] text-[#B91C1C] dark:text-[#FCA5A5]',
        title: 'text-[#7F1D1D] dark:text-[#FECACA]',
        accentText: 'text-[#991B1B] dark:text-[#FCA5A5]',
        subText: 'text-[#6E2A2A] dark:text-[#E5B8B8]',
        divider: 'border-[#FECACA] dark:border-[#5C1F24]',
        btn: 'border-[#FCA5A5] dark:border-[#7F1D1D] bg-white/80 dark:bg-[#1E1012] text-[#7F1D1D] dark:text-[#FECACA] hover:bg-white dark:hover:bg-[#3A1B1F]',
      }
    : isAdvisory
      ? {
          wrapper:
            'border-[#FCD34D] dark:border-[#784A0E] bg-[#FFFBEB] dark:bg-[#261D0D]',
          iconWrap:
            'bg-[#FEF3C7] dark:bg-[#3F2E0E] text-[#B45309] dark:text-[#FCD34D]',
          title: 'text-[#78350F] dark:text-[#FDE68A]',
          accentText: 'text-[#92400E] dark:text-[#FBBF24]',
          subText: 'text-[#6B4E1B] dark:text-[#DEC99A]',
          divider: 'border-[#FDE68A] dark:border-[#4D3410]',
          btn: 'border-[#F5C148] dark:border-[#784A0E] bg-white/85 dark:bg-[#1B150A] text-[#78350F] dark:text-[#FDE68A] hover:bg-white dark:hover:bg-[#35260F]',
        }
      : {
          wrapper:
            'border-[#BAE6FD] dark:border-[#1E4B68] bg-[#F0F9FF] dark:bg-[#0D2332]',
          iconWrap:
            'bg-[#E0F2FE] dark:bg-[#13344A] text-[#0369A1] dark:text-[#38BDF8]',
          title: 'text-[#0C4A6E] dark:text-[#BAE6FD]',
          accentText: 'text-[#0369A1] dark:text-[#38BDF8]',
          subText: 'text-[#355A70] dark:text-[#98BFD6]',
          divider: 'border-[#BAE6FD] dark:border-[#1B3E54]',
          btn: 'border-[#7DD3FC] dark:border-[#1E4B68] bg-white/85 dark:bg-[#10293B] text-[#0C4A6E] dark:text-[#BAE6FD] hover:bg-white dark:hover:bg-[#173951]',
        };

  const StatusIcon = isSevere ? CloudLightning : isAdvisory ? AlertTriangle : ShieldCheck;
  const heading = isSevere ? w.severeTitle : isAdvisory ? w.advisoryTitle : w.normalTitle;

  return (
    <section
      role={isSevere || isAdvisory ? 'alert' : 'status'}
      aria-live="polite"
      className={`rounded-2xl border p-4 sm:p-5 transition-colors ${toneClasses.wrapper}`}
    >
      {/* Top Row: Icon + Heading + Key Computed Metrics + Expand Toggle */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${toneClasses.iconWrap}`}
          >
            <StatusIcon className="w-5 h-5" />
          </div>

          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <h2 className={`font-display text-base sm:text-lg font-bold leading-snug ${toneClasses.title}`}>
                {heading}
              </h2>
              <span className={`font-mono-num text-xs font-medium ${toneClasses.subText}`}>
                {w.windowLabel}: {formatLocalizedDate(report.windowStart, lang)} –{' '}
                {formatLocalizedDate(report.windowEnd, lang)}
              </span>
            </div>

            {/* Key live telemetry computed directly from IndexedDB diary entries */}
            <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm ${toneClasses.subText}`}>
              <span>
                {w.peakRecorded}:{' '}
                <strong className={`font-mono-num font-semibold ${toneClasses.title}`}>
                  {formatRainfallValue(report.peakEntry.amountMm, rainfallUnit, lang)}
                </strong>{' '}
                ({report.peakEntry.villageName}, {formatLocalizedDate(report.peakEntry.date, lang)} ·{' '}
                {t.sources[report.peakEntry.source]})
              </span>
              <span aria-hidden="true" className="opacity-45">
                ·
              </span>
              <span>
                {w.cum3Day}:{' '}
                <strong className={`font-mono-num font-semibold ${toneClasses.title}`}>
                  {formatRainfallValue(report.max3DayMm, rainfallUnit, lang)}
                </strong>{' '}
                ({report.max3DayVillage})
              </span>
              <span aria-hidden="true" className="opacity-45">
                ·
              </span>
              <span>
                {w.cum7Day}:{' '}
                <strong className={`font-mono-num font-semibold ${toneClasses.title}`}>
                  {formatRainfallValue(report.max7DayMm, rainfallUnit, lang)}
                </strong>{' '}
                ({report.max7DayVillage})
              </span>
              {report.waterloggedRecentCount > 0 && (
                <>
                  <span aria-hidden="true" className="opacity-45">
                    ·
                  </span>
                  <span className={`font-semibold ${toneClasses.accentText}`}>
                    {w.waterloggedObs}:{' '}
                    <span className="font-mono-num">{report.waterloggedRecentCount}</span>
                  </span>
                </>
              )}
            </div>

            {(isSevere || isAdvisory) && (
              <p className={`text-xs leading-relaxed ${toneClasses.subText}`}>
                {w.checkDrainage}
              </p>
            )}
          </div>
        </div>

        {/* Action & Details Toggle */}
        <div className="flex flex-wrap items-center gap-2 shrink-0 lg:pt-0.5">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${toneClasses.btn}`}
          >
            <span>{expanded ? w.detailsHide : w.detailsShow}</span>
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {(isSevere || isAdvisory) && (
            <Link
              to="/add?tab=soil"
              className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${toneClasses.btn}`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{w.logSoilCheck}</span>
            </Link>
          )}
        </div>
      </div>

      {/* Expandable Village-Level Breakdown & Observational Scientific Footnote */}
      {expanded && (
        <div className={`mt-4 pt-4 border-t space-y-3 ${toneClasses.divider}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className={`border-b ${toneClasses.divider} ${toneClasses.subText}`}>
                  <th className="py-2 pr-3 font-semibold">{w.villageCol}</th>
                  <th className="py-2 px-3 font-semibold">{w.peakCol}</th>
                  <th className="py-2 px-3 font-semibold">{w.cum3Day}</th>
                  <th className="py-2 px-3 font-semibold">{w.total7dCol}</th>
                  <th className="py-2 px-3 font-semibold">{w.sourceCol}</th>
                  <th className="py-2 pl-3 font-semibold text-right">{w.statusCol}</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${toneClasses.divider}`}>
                {report.affectedVillages.map((v) => {
                  const statusLabel =
                    v.level === 'severe'
                      ? w.statusSevere
                      : v.level === 'advisory'
                        ? w.statusAdvisory
                        : w.statusNormal;
                  const statusColor =
                    v.level === 'severe'
                      ? 'text-[#B91C1C] dark:text-[#FCA5A5]'
                      : v.level === 'advisory'
                        ? 'text-[#B45309] dark:text-[#FCD34D]'
                        : 'text-[#0369A1] dark:text-[#38BDF8]';

                  return (
                    <tr key={v.villageId}>
                      <td className={`py-2 pr-3 font-semibold ${toneClasses.title}`}>
                        {v.villageName}
                        {v.isSample ? (
                          <span className="ml-1.5 text-[11px] font-normal opacity-75">
                            ({t.common.sampleTag})
                          </span>
                        ) : null}
                      </td>
                      <td className={`py-2 px-3 font-mono-num ${toneClasses.title}`}>
                        {formatRainfallValue(v.peakDayMm, rainfallUnit, lang)}{' '}
                        <span className="opacity-70 text-[11px]">
                          ({formatLocalizedDate(v.peakDayDate, lang)})
                        </span>
                      </td>
                      <td className={`py-2 px-3 font-mono-num ${toneClasses.subText}`}>
                        {formatRainfallValue(v.total3DayMm, rainfallUnit, lang)}
                      </td>
                      <td className={`py-2 px-3 font-mono-num ${toneClasses.subText}`}>
                        {formatRainfallValue(v.total7DayMm, rainfallUnit, lang)}
                      </td>
                      <td className={`py-2 px-3 font-mono-num ${toneClasses.subText}`}>
                        {v.gaugeCount} / {v.estimatedCount + v.reportedCount}
                      </td>
                      <td className={`py-2 pl-3 text-right font-semibold ${statusColor}`}>
                        {statusLabel}
                        {v.waterloggedCount > 0 ? ` · ${t.soilConditions.waterlogged} (${v.waterloggedCount})` : ''}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 text-[11px]">
            <p className={`${toneClasses.subText} leading-relaxed`}>
              {w.disclaimer}
              {report.includesSampleData ? ` · ${w.sampleIncluded}.` : ''}
            </p>
            <Link
              to="/rainfall"
              className={`inline-flex items-center gap-1 font-semibold hover:underline whitespace-nowrap shrink-0 ${toneClasses.accentText}`}
            >
              <CloudRain className="w-3.5 h-3.5" />
              <span>{w.reviewRainfall}</span>
            </Link>
          </div>
        </div>
      )}
    </section>
  );
};
