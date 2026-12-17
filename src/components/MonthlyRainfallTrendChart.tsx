import React, {useMemo, useState} from 'react';
import {
  Bar,
  Brush,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {Calendar, CloudRain, Droplets, Layers, TrendingUp} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {formatRainfallValue} from '../i18n';
import type {RainfallRecord} from '../types/models';
import {aggregateMonthlyRainfall, type MonthlyRainfallPoint} from '../utils/aggregations';

interface MonthlyRainfallTrendChartProps {
  records: RainfallRecord[];
  villagesMap: Map<string, {name: string}>;
}

type ChartViewMode = 'trend' | 'source' | 'intensity';

function formatMonthLabel(ym: string, lang: 'en' | 'bn'): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  const d = new Date(Date.UTC(y, m - 1, 1));
  return new Intl.DateTimeFormat(lang === 'bn' ? 'bn-IN' : 'en-IN', {
    month: 'short',
    year: '2-digit',
    timeZone: 'UTC',
  }).format(d);
}

export const MonthlyRainfallTrendChart: React.FC<MonthlyRainfallTrendChartProps> = ({
  records,
  villagesMap,
}) => {
  const {t, lang, rainfallUnit, theme} = useApp();
  const [viewMode, setViewMode] = useState<ChartViewMode>('trend');
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [selectedMonthKey, setSelectedMonthKey] = useState<string | null>(null);

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    records.forEach((r) => years.add(r.date.slice(0, 4)));
    return Array.from(years).sort();
  }, [records]);

  const yearFiltered = useMemo(
    () =>
      selectedYear === 'all'
        ? records
        : records.filter((r) => r.date.startsWith(selectedYear)),
    [records, selectedYear]
  );

  const monthlyData = useMemo(
    () =>
      aggregateMonthlyRainfall(yearFiltered).map((row) => ({
        ...row,
        label: formatMonthLabel(row.month, lang),
      })),
    [yearFiltered, lang]
  );

  const stats = useMemo(() => {
    if (monthlyData.length === 0) {
      return {totalMm: 0, meanMonthlyMm: 0, peakMonth: null as (MonthlyRainfallPoint & {label: string}) | null};
    }
    const totalMm = Math.round(monthlyData.reduce((s, m) => s + m.totalMm, 0) * 10) / 10;
    const meanMonthlyMm = Math.round((totalMm / monthlyData.length) * 10) / 10;
    const peakMonth = monthlyData.reduce(
      (best, cur) => (cur.totalMm > best.totalMm ? cur : best),
      monthlyData[0]
    );
    return {totalMm, meanMonthlyMm, peakMonth};
  }, [monthlyData]);

  const activeMonth = useMemo(() => {
    if (monthlyData.length === 0) return null;
    if (selectedMonthKey) {
      const found = monthlyData.find((m) => m.month === selectedMonthKey);
      if (found) return found;
    }
    return monthlyData[monthlyData.length - 1];
  }, [monthlyData, selectedMonthKey]);

  const activeMonthVillages = useMemo(() => {
    if (!activeMonth) return [];
    const byVillage = new Map<string, number>();
    for (const r of yearFiltered) {
      if (r.date.startsWith(activeMonth.month)) {
        const name = villagesMap.get(r.villageId)?.name ?? t.common.unknown;
        byVillage.set(name, Math.round(((byVillage.get(name) ?? 0) + r.amountMm) * 10) / 10);
      }
    }
    return Array.from(byVillage.entries())
      .map(([name, mm]) => ({name, mm}))
      .sort((a, b) => b.mm - a.mm);
  }, [activeMonth, yearFiltered, villagesMap, t.common.unknown]);

  const gridStroke = theme === 'dark' ? '#2A3D35' : '#E8DFC8';
  const axisTick = theme === 'dark' ? '#A3B5AC' : '#4E6056';

  return (
    <section className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-5 sm:p-6 space-y-5">
      {/* Header + Interactive Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-[#0284C7] dark:text-[#38BDF8]" />
            <h2 className="font-display text-xl font-bold text-[#1B2A22] dark:text-[#F6F2E7]">
              {lang === 'bn'
                ? 'ইন্টারেক্টিভ মাসিক বৃষ্টিপাত প্রবণতা চার্ট'
                : 'Interactive Monthly Rainfall Trend Chart'}
            </h2>
          </div>
          <p className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">
            {lang === 'bn'
              ? 'যেকোনো মাসের স্তম্ভে ক্লিক করে সেই মাসের বিস্তারিত বৃষ্টিপাত, উৎস ও গ্রামভিত্তিক বিভাজন দেখুন।'
              : 'Click any month bar to inspect its source breakdown, peak single-day event, and village rainfall totals.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {availableYears.length > 1 && (
            <select
              value={selectedYear}
              onChange={(e) => {
                setSelectedYear(e.target.value);
                setSelectedMonthKey(null);
              }}
              aria-label={lang === 'bn' ? 'বছর নির্বাচন' : 'Filter by year'}
              className="min-h-[36px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FAF6EA] dark:bg-[#1D2C26] px-3 text-xs font-semibold"
            >
              <option value="all">{lang === 'bn' ? 'সব বছর' : 'All Years'}</option>
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          )}

          <div className="inline-flex p-1 rounded-xl bg-[#FAF6EA] dark:bg-[#1D2C26] border border-[#E5DCC4] dark:border-[#2A3D35]">
            {(
              [
                {id: 'trend', labelEn: 'Total & Trend', labelBn: 'মোট ও ধারা'},
                {id: 'source', labelEn: 'By Source', labelBn: 'উৎস অনুযায়ী'},
                {id: 'intensity', labelEn: 'Peak & Days', labelBn: 'সর্বোচ্চ ও দিন'},
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  viewMode === tab.id
                    ? 'bg-[#FFFFFF] dark:bg-[#24332C] text-[#0369A1] dark:text-[#38BDF8] shadow-xs'
                    : 'text-[#4E6056] dark:text-[#A3B5AC] hover:text-[#1B2A22] dark:hover:text-[#F6F2E7]'
                }`}
              >
                {lang === 'bn' ? tab.labelBn : tab.labelEn}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      {monthlyData.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl bg-[#FAF6EA] dark:bg-[#1D2C26] px-4 py-3 flex items-center justify-between">
            <div>
              <div className="text-[11px] text-[#4E6056] dark:text-[#A3B5AC]">
                {lang === 'bn' ? 'মাসিক গড় বৃষ্টিপাত' : 'Monthly Mean Rainfall'}
              </div>
              <div className="font-mono-num text-lg font-bold text-[#1B2A22] dark:text-[#F6F2E7]">
                {formatRainfallValue(stats.meanMonthlyMm, rainfallUnit, lang)}
              </div>
            </div>
            <Droplets className="w-5 h-5 text-[#0284C7]" />
          </div>
          <div className="rounded-xl bg-[#FAF6EA] dark:bg-[#1D2C26] px-4 py-3 flex items-center justify-between">
            <div>
              <div className="text-[11px] text-[#4E6056] dark:text-[#A3B5AC]">
                {lang === 'bn' ? 'সর্বাধিক বৃষ্টিবহুল মাস' : 'Wettest Recorded Month'}
              </div>
              <div className="font-mono-num text-lg font-bold text-[#0369A1] dark:text-[#38BDF8]">
                {stats.peakMonth
                  ? `${stats.peakMonth.label} (${formatRainfallValue(stats.peakMonth.totalMm, rainfallUnit, lang)})`
                  : '—'}
              </div>
            </div>
            <CloudRain className="w-5 h-5 text-[#0369A1] dark:text-[#38BDF8]" />
          </div>
          <div className="rounded-xl bg-[#FAF6EA] dark:bg-[#1D2C26] px-4 py-3 flex items-center justify-between">
            <div>
              <div className="text-[11px] text-[#4E6056] dark:text-[#A3B5AC]">
                {lang === 'bn' ? 'মোট নথিভুক্ত মাস' : 'Months Tracked'}
              </div>
              <div className="font-mono-num text-lg font-bold text-[#1B2A22] dark:text-[#F6F2E7]">
                {monthlyData.length}
              </div>
            </div>
            <Calendar className="w-5 h-5 text-[#B47B09] dark:text-[#F0B93E]" />
          </div>
        </div>
      )}

      {/* Main Interactive Recharts ComposedChart */}
      {monthlyData.length === 0 ? (
        <p className="text-sm text-[#4E6056] dark:text-[#A3B5AC] py-12 text-center">
          {t.common.noData}
        </p>
      ) : (
        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%" debounce={50}>
            <ComposedChart
              data={monthlyData}
              margin={{top: 14, right: 16, left: -8, bottom: 8}}
              onClick={(state) => {
                const payload = (state as {activePayload?: Array<{payload?: MonthlyRainfallPoint}>})
                  ?.activePayload?.[0]?.payload;
                if (payload?.month) {
                  setSelectedMonthKey(payload.month);
                }
              }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
              <XAxis dataKey="label" tick={{fontSize: 11, fill: axisTick}} />
              <YAxis
                yAxisId="mm"
                tick={{fontSize: 11, fill: axisTick}}
                unit="mm"
              />
              {viewMode === 'intensity' && (
                <YAxis
                  yAxisId="days"
                  orientation="right"
                  allowDecimals={false}
                  tick={{fontSize: 11, fill: axisTick}}
                  unit="d"
                />
              )}
              <Tooltip
                cursor={{fill: theme === 'dark' ? 'rgba(56,189,248,0.08)' : 'rgba(2,132,199,0.08)'}}
                content={({active, payload}) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const row = payload[0].payload as MonthlyRainfallPoint & {label: string};
                  const deltaPct =
                    stats.meanMonthlyMm > 0
                      ? Math.round(((row.totalMm - stats.meanMonthlyMm) / stats.meanMonthlyMm) * 100)
                      : 0;
                  return (
                    <div className="rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-3 shadow-lg text-xs space-y-1.5 min-w-[190px]">
                      <div className="font-display font-bold text-sm text-[#1B2A22] dark:text-[#F6F2E7] flex items-center justify-between gap-3">
                        <span>{row.label}</span>
                        <span className="font-mono-num text-[#0284C7] dark:text-[#38BDF8]">
                          {formatRainfallValue(row.totalMm, rainfallUnit, lang)}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-[#4E6056] dark:text-[#A3B5AC]">
                        <span>{lang === 'bn' ? 'যন্ত্রে মাপা:' : 'Rain gauge:'}</span>
                        <span className="font-mono-num text-right text-[#1B2A22] dark:text-[#F6F2E7]">
                          {row.gaugeMm.toFixed(1)} mm
                        </span>
                        <span>{lang === 'bn' ? 'অনুমান:' : 'Estimated:'}</span>
                        <span className="font-mono-num text-right text-[#1B2A22] dark:text-[#F6F2E7]">
                          {row.estimatedMm.toFixed(1)} mm
                        </span>
                        <span>{lang === 'bn' ? 'বৃষ্টির দিন:' : 'Rainy days:'}</span>
                        <span className="font-mono-num text-right text-[#1B2A22] dark:text-[#F6F2E7]">
                          {row.rainyDays}
                        </span>
                        <span>{lang === 'bn' ? 'সর্বোচ্চ দিন:' : 'Peak day:'}</span>
                        <span className="font-mono-num text-right text-[#1B2A22] dark:text-[#F6F2E7]">
                          {row.maxDayMm.toFixed(1)} mm
                        </span>
                        <span>{lang === 'bn' ? 'গড়ের তুলনায়:' : 'vs Mean:'}</span>
                        <span
                          className={`font-mono-num text-right font-semibold ${
                            deltaPct >= 0
                              ? 'text-[#0284C7] dark:text-[#38BDF8]'
                              : 'text-[#D97706] dark:text-[#FBBF24]'
                          }`}
                        >
                          {deltaPct >= 0 ? `+${deltaPct}%` : `${deltaPct}%`}
                        </span>
                      </div>
                    </div>
                  );
                }}
              />
              <Legend wrapperStyle={{fontSize: '12px'}} />

              {viewMode === 'trend' && (
                <>
                  <ReferenceLine
                    yAxisId="mm"
                    y={stats.meanMonthlyMm}
                    stroke="#D49B1A"
                    strokeDasharray="5 4"
                    label={{
                      value: `${lang === 'bn' ? 'গড়' : 'Mean'}: ${stats.meanMonthlyMm} mm`,
                      position: 'insideTopRight',
                      fill: theme === 'dark' ? '#F0B93E' : '#B47B09',
                      fontSize: 11,
                    }}
                  />
                  <Bar
                    yAxisId="mm"
                    dataKey="totalMm"
                    name={lang === 'bn' ? 'মাসিক মোট (মিমি)' : 'Monthly Total (mm)'}
                    radius={[7, 7, 0, 0]}
                    maxBarSize={48}
                    className="cursor-pointer"
                  >
                    {monthlyData.map((entry) => {
                      const isSelected = activeMonth?.month === entry.month;
                      return (
                        <Cell
                          key={entry.month}
                          fill={isSelected ? '#0369A1' : '#38BDF8'}
                          fillOpacity={isSelected ? 1 : 0.78}
                        />
                      );
                    })}
                  </Bar>
                  <Line
                    yAxisId="mm"
                    type="monotone"
                    dataKey="movingAvgMm"
                    name={lang === 'bn' ? '৩-মাসের চলমান গড়' : '3-Month Trend Avg'}
                    stroke="#1E6B45"
                    strokeWidth={2.5}
                    dot={{r: 3.5, fill: '#1E6B45'}}
                    activeDot={{r: 6}}
                  />
                </>
              )}

              {viewMode === 'source' && (
                <>
                  <Bar
                    yAxisId="mm"
                    dataKey="gaugeMm"
                    stackId="src"
                    name={t.rainfall.measuredCount}
                    fill="#0284C7"
                    maxBarSize={48}
                  />
                  <Bar
                    yAxisId="mm"
                    dataKey="estimatedMm"
                    stackId="src"
                    name={t.rainfall.estimatedCount}
                    fill="#D49B1A"
                    maxBarSize={48}
                  />
                  <Bar
                    yAxisId="mm"
                    dataKey="reportedMm"
                    stackId="src"
                    name={t.rainfall.reportedCount}
                    fill="#64748B"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={48}
                  />
                </>
              )}

              {viewMode === 'intensity' && (
                <>
                  <Bar
                    yAxisId="mm"
                    dataKey="maxDayMm"
                    name={lang === 'bn' ? 'সর্বোচ্চ দৈনিক বৃষ্টি (মিমি)' : 'Peak Single Day (mm)'}
                    fill="#0284C7"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={42}
                  />
                  <Line
                    yAxisId="days"
                    type="monotone"
                    dataKey="rainyDays"
                    name={lang === 'bn' ? 'বৃষ্টির দিন সংখ্যা' : 'Rainy Days'}
                    stroke="#D97706"
                    strokeWidth={2.5}
                    dot={{r: 4, fill: '#D97706'}}
                  />
                </>
              )}

              {monthlyData.length >= 6 && (
                <Brush
                  dataKey="label"
                  height={22}
                  stroke="#0284C7"
                  fill={theme === 'dark' ? '#1D2C26' : '#FAF6EA'}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Interactive Clicked-Month Drill-Down Card */}
      {activeMonth && (
        <div className="rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FAF6EA] dark:bg-[#1D2C26] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#0284C7] dark:text-[#38BDF8]" />
              <h3 className="font-display text-sm sm:text-base font-bold text-[#1B2A22] dark:text-[#F6F2E7]">
                {lang === 'bn'
                  ? `নির্বাচিত মাসের বিবরণ: ${activeMonth.label}`
                  : `Selected Month Drill-Down: ${activeMonth.label}`}
              </h3>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {monthlyData.map((m) => (
                <button
                  key={m.month}
                  type="button"
                  onClick={() => setSelectedMonthKey(m.month)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                    activeMonth.month === m.month
                      ? 'bg-[#0284C7] text-white'
                      : 'bg-[#FFFFFF] dark:bg-[#16221D] text-[#4E6056] dark:text-[#A3B5AC] border border-[#E5DCC4] dark:border-[#2A3D35]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-lg bg-[#FFFFFF] dark:bg-[#16221D] p-2.5">
              <div className="text-[11px] text-[#4E6056] dark:text-[#A3B5AC]">
                {lang === 'bn' ? 'মাসিক মোট' : 'Monthly Total'}
              </div>
              <div className="font-mono-num text-sm font-bold text-[#0284C7] dark:text-[#38BDF8] mt-0.5">
                {formatRainfallValue(activeMonth.totalMm, rainfallUnit, lang)}
              </div>
            </div>
            <div className="rounded-lg bg-[#FFFFFF] dark:bg-[#16221D] p-2.5">
              <div className="text-[11px] text-[#4E6056] dark:text-[#A3B5AC]">
                {lang === 'bn' ? 'বৃষ্টিমাপক যন্ত্রের অংশ' : 'Rain-Gauge Share'}
              </div>
              <div className="font-mono-num text-sm font-bold text-[#1B2A22] dark:text-[#F6F2E7] mt-0.5">
                {activeMonth.totalMm > 0
                  ? `${Math.round((activeMonth.gaugeMm / activeMonth.totalMm) * 100)}%`
                  : '0%'}
              </div>
            </div>
            <div className="rounded-lg bg-[#FFFFFF] dark:bg-[#16221D] p-2.5">
              <div className="text-[11px] text-[#4E6056] dark:text-[#A3B5AC]">
                {lang === 'bn' ? 'বৃষ্টির দিন / এন্ট্রি' : 'Rainy Days / Logs'}
              </div>
              <div className="font-mono-num text-sm font-bold text-[#1B2A22] dark:text-[#F6F2E7] mt-0.5">
                {activeMonth.rainyDays} / {activeMonth.count}
              </div>
            </div>
            <div className="rounded-lg bg-[#FFFFFF] dark:bg-[#16221D] p-2.5">
              <div className="text-[11px] text-[#4E6056] dark:text-[#A3B5AC]">
                {lang === 'bn' ? 'একদিনে সর্বোচ্চ' : 'Peak Day Event'}
              </div>
              <div className="font-mono-num text-sm font-bold text-[#B47B09] dark:text-[#F0B93E] mt-0.5">
                {formatRainfallValue(activeMonth.maxDayMm, rainfallUnit, lang)}
              </div>
            </div>
          </div>

          {activeMonthVillages.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
              <span className="font-semibold text-[#4E6056] dark:text-[#A3B5AC]">
                {lang === 'bn' ? 'গ্রামভিত্তিক বৃষ্টি:' : 'Villages in month:'}
              </span>
              {activeMonthVillages.map((v) => (
                <span
                  key={v.name}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FFFFFF] dark:bg-[#16221D] border border-[#E5DCC4] dark:border-[#2A3D35] text-[#1B2A22] dark:text-[#F6F2E7]"
                >
                  <span>{v.name}</span>
                  <strong className="font-mono-num text-[#0284C7] dark:text-[#38BDF8]">
                    {formatRainfallValue(v.mm, rainfallUnit, lang)}
                  </strong>
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
