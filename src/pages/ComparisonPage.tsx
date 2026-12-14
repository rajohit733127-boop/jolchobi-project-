import React, {useEffect, useMemo, useState} from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {AlertTriangle, ShieldCheck} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {useAgriculturalData} from '../hooks/useAgriculturalData';
import {formatRainfallValue} from '../i18n';

export const ComparisonPage: React.FC = () => {
  const {t, lang, rainfallUnit, theme} = useApp();
  const {villages, rainfallRecords, cropRecords, fieldObservations} = useAgriculturalData();

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  useEffect(() => {
    if (villages.length > 0 && selectedIds.length === 0) {
      setSelectedIds(villages.slice(0, 4).map((v) => v.id));
    }
  }, [villages, selectedIds.length]);

  const toggleVillage = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const rows = useMemo(() => {
    return selectedIds
      .map((vid) => {
        const village = villages.find((v) => v.id === vid);
        if (!village) return null;

        const rain = rainfallRecords.filter((r) => {
          if (r.villageId !== vid) return false;
          if (fromDate && r.date < fromDate) return false;
          if (toDate && r.date > toDate) return false;
          return true;
        });

        const crops = cropRecords.filter((c) => {
          if (c.villageId !== vid) return false;
          if (fromDate && c.observationDate < fromDate) return false;
          if (toDate && c.observationDate > toDate) return false;
          return true;
        });

        const soil = fieldObservations.filter((s) => {
          if (s.villageId !== vid) return false;
          if (fromDate && s.date < fromDate) return false;
          if (toDate && s.date > toDate) return false;
          return true;
        });

        const totalMm = Math.round(rain.reduce((s, r) => s + r.amountMm, 0) * 10) / 10;
        const gaugeCount = rain.filter((r) => r.source === 'rain_gauge').length;
        const estCount = rain.filter((r) => r.source === 'farmer_estimated').length;
        const repCount = rain.filter((r) => r.source === 'reported_other').length;
        const gaugePct = rain.length > 0 ? Math.round((gaugeCount / rain.length) * 100) : 0;
        const stressCrops = crops.filter((c) => c.condition !== 'normal').length;

        return {
          village,
          totalMm,
          rainCount: rain.length,
          gaugeCount,
          estCount,
          repCount,
          gaugePct,
          cropCount: crops.length,
          stressCrops,
          soilCount: soil.length,
          insufficient: rain.length < 3,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [selectedIds, villages, rainfallRecords, cropRecords, fieldObservations, fromDate, toDate]);

  const chartData = useMemo(
    () =>
      rows.map((r) => ({
        name: r.village.name,
        totalMm: r.totalMm,
        entries: r.rainCount,
      })),
    [rows]
  );

  const gridStroke = theme === 'dark' ? '#2A3D35' : '#E8DFC8';
  const axisTick = theme === 'dark' ? '#A3B5AC' : '#4E6056';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1B2A22] dark:text-[#F6F2E7]">
          {t.comparison.title}
        </h1>
        <p className="text-sm text-[#4E6056] dark:text-[#A3B5AC] mt-1">{t.comparison.subtitle}</p>
      </div>

      {/* Privacy Notice */}
      <div className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FAF6EA] dark:bg-[#16221D] px-4 py-3 flex items-center gap-2.5 text-xs text-[#4E6056] dark:text-[#A3B5AC]">
        <ShieldCheck className="w-4 h-4 text-[#1E6B45] dark:text-[#4ADE80] shrink-0" />
        <span>{t.comparison.privacyBanner}</span>
      </div>

      {/* Village Multi-Select & Date Filter */}
      <div className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-5 space-y-4">
        <div className="text-xs font-semibold text-[#4E6056] dark:text-[#A3B5AC]">
          {t.comparison.selectVillages}
        </div>
        {villages.length === 0 ? (
          <p className="text-sm text-[#4E6056] dark:text-[#A3B5AC]">{t.common.noData}</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {villages.map((v) => {
              const active = selectedIds.includes(v.id);
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => toggleVillage(v.id)}
                  className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#E0F2FE] dark:bg-[#0C2D42] border-[#0284C7] text-[#0369A1] dark:text-[#38BDF8]'
                      : 'bg-[#FDFBF4] dark:bg-[#1D2C26] border-[#E5DCC4] dark:border-[#2A3D35] text-[#4E6056] dark:text-[#A3B5AC]'
                  }`}
                >
                  {v.name} {v.isSample ? `(${t.common.sampleTag})` : ''}
                </button>
              );
            })}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 max-w-md">
          <div>
            <label className="block text-xs text-[#4E6056] dark:text-[#A3B5AC] mb-1">
              {t.common.fromDate}
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FDFBF4] dark:bg-[#1D2C26] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-[#4E6056] dark:text-[#A3B5AC] mb-1">
              {t.common.toDate}
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FDFBF4] dark:bg-[#1D2C26] px-3 text-sm"
            />
          </div>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-10 text-center text-sm text-[#4E6056] dark:text-[#A3B5AC]">
          {t.comparison.selectAtLeastOne}
        </div>
      ) : (
        <>
          {/* Rainfall Bar Chart Comparison */}
          <div className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-5 space-y-4">
            <h2 className="font-display text-lg font-semibold">
              {t.comparison.totalRainfall} ({t.common.mm})
            </h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%" debounce={50}>
                <BarChart data={chartData} margin={{top: 8, right: 12, left: -10, bottom: 0}}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="name" tick={{fontSize: 12, fill: axisTick}} />
                  <YAxis tick={{fontSize: 11, fill: axisTick}} unit="mm" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: theme === 'dark' ? '#16221D' : '#FFFFFF',
                      borderColor: theme === 'dark' ? '#2A3D35' : '#E5DCC4',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="totalMm" name={t.comparison.totalRainfall} fill="#0284C7" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Comparison Table */}
          <div className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FAF6EA] dark:bg-[#1D2C26] text-xs font-semibold text-[#4E6056] dark:text-[#A3B5AC]">
                    <th className="py-3 px-4">{t.common.village}</th>
                    <th className="py-3 px-4 text-right">{t.comparison.totalRainfall}</th>
                    <th className="py-3 px-4 text-right">{t.comparison.entryCount}</th>
                    <th className="py-3 px-4 text-right">{t.comparison.gaugeShare}</th>
                    <th className="py-3 px-4 text-right">{t.comparison.cropObsCount}</th>
                    <th className="py-3 px-4 text-right">{t.comparison.soilObsCount}</th>
                    <th className="py-3 px-4">{t.dashboard.sourceBreakdown}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE8D5] dark:divide-[#24352E]">
                  {rows.map((r) => (
                    <tr key={r.village.id}>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[#1B2A22] dark:text-[#F6F2E7]">
                          {r.village.name}
                        </div>
                        <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">
                          {r.village.block}, {r.village.district}
                          {r.village.isSample ? ` · ${t.common.sampleTag}` : ''}
                        </div>
                        {r.insufficient && (
                          <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#B47B09] dark:text-[#F0B93E]">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>{t.common.insufficientData}</span>
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-num font-semibold text-[#0369A1] dark:text-[#38BDF8]">
                        {formatRainfallValue(r.totalMm, rainfallUnit, lang)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-num">{r.rainCount}</td>
                      <td className="py-3.5 px-4 text-right font-mono-num">{r.gaugePct}%</td>
                      <td className="py-3.5 px-4 text-right font-mono-num">
                        {r.cropCount}
                        {r.stressCrops > 0 && (
                          <span className="text-xs text-[#B47B09] dark:text-[#F0B93E]">
                            {' '}
                            ({r.stressCrops})
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-num">{r.soilCount}</td>
                      <td className="py-3.5 px-4 text-xs text-[#4E6056] dark:text-[#A3B5AC] font-mono-num">
                        G:{r.gaugeCount} · E:{r.estCount} · R:{r.repCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-3 bg-[#FAF6EA]/60 dark:bg-[#1D2C26]/60 border-t border-[#E5DCC4] dark:border-[#2A3D35] text-xs text-[#4E6056] dark:text-[#A3B5AC]">
              {t.comparison.insufficientNote}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
