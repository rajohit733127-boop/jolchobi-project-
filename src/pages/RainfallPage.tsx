import React, {useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {Edit3, PlusCircle, Search, Trash2, X} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {useAgriculturalData} from '../hooks/useAgriculturalData';
import {deleteRainfallRecord, saveRainfallRecord} from '../db/services';
import {formatLocalizedDate, formatRainfallValue} from '../i18n';
import {
  aggregateDailyRainfall,
  aggregateMonthlyRainfall,
  aggregateWeeklyRainfall,
} from '../utils/aggregations';
import {ConfirmDialog} from '../components/CommonUI';
import {RainfallAiSearchPanel} from '../components/RainfallAiSearchPanel';
import type {RainfallRecord, RainfallSource} from '../types/models';

export const RainfallPage: React.FC = () => {
  const {t, lang, rainfallUnit, theme, notify} = useApp();
  const {villages, fields, villagesMap, fieldsMap, rainfallRecords} = useAgriculturalData();

  const [search, setSearch] = useState('');
  const [villageFilter, setVillageFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [chartMode, setChartMode] = useState<'daily' | 'weekly' | 'monthly'>('daily');

  const [editing, setEditing] = useState<RainfallRecord | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rainfallRecords.filter((r) => {
      if (villageFilter !== 'all' && r.villageId !== villageFilter) return false;
      if (sourceFilter !== 'all' && r.source !== sourceFilter) return false;
      if (fromDate && r.date < fromDate) return false;
      if (toDate && r.date > toDate) return false;
      if (q) {
        const vName = (villagesMap.get(r.villageId)?.name ?? '').toLowerCase();
        const fName = r.fieldId ? (fieldsMap.get(r.fieldId)?.code ?? '').toLowerCase() : '';
        const notes = (r.notes ?? '').toLowerCase();
        if (!vName.includes(q) && !fName.includes(q) && !notes.includes(q) && !r.date.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [rainfallRecords, villageFilter, sourceFilter, fromDate, toDate, search, villagesMap, fieldsMap]);

  const totalMm = useMemo(() => filtered.reduce((s, r) => s + r.amountMm, 0), [filtered]);
  const meanMm = filtered.length > 0 ? totalMm / filtered.length : 0;
  const maxMm = filtered.length > 0 ? Math.max(...filtered.map((r) => r.amountMm)) : 0;

  const chartData = useMemo(() => {
    if (chartMode === 'weekly') {
      return aggregateWeeklyRainfall(filtered).map((w) => ({label: w.week, totalMm: w.totalMm}));
    }
    if (chartMode === 'monthly') {
      return aggregateMonthlyRainfall(filtered).map((m) => ({label: m.month, totalMm: m.totalMm}));
    }
    return aggregateDailyRainfall(filtered).map((d) => ({label: d.date.slice(5), totalMm: d.totalMm}));
  }, [filtered, chartMode]);

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      await saveRainfallRecord({
        id: editing.id,
        date: editing.date,
        villageId: editing.villageId,
        fieldId: editing.fieldId,
        amountMm: Number(editing.amountMm),
        source: editing.source,
        notes: editing.notes,
        isSample: editing.isSample,
      });
      setEditing(null);
      notify(t.common.updatedSuccess);
    } catch (err) {
      notify(err instanceof Error ? err.message : t.common.errorGeneric, 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteRainfallRecord(deleteId);
      notify(t.common.deletedSuccess);
    } catch {
      notify(t.common.errorGeneric, 'error');
    } finally {
      setDeleteId(null);
    }
  };

  const gridStroke = theme === 'dark' ? '#2A3D35' : '#E8DFC8';
  const axisTick = theme === 'dark' ? '#A3B5AC' : '#4E6056';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1B2A22] dark:text-[#F6F2E7]">
            {t.rainfall.title}
          </h1>
          <p className="text-sm text-[#4E6056] dark:text-[#A3B5AC] mt-1">{t.rainfall.subtitle}</p>
        </div>
        <Link
          to="/add?tab=rainfall"
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold transition-colors whitespace-nowrap"
        >
          <PlusCircle className="w-4 h-4" />
          <span>{t.rainfall.addEntry}</span>
        </Link>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-4">
          <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">{t.rainfall.totalSelected}</div>
          <div className="font-mono-num text-xl font-bold mt-1 text-[#0284C7] dark:text-[#38BDF8]">
            {formatRainfallValue(totalMm, rainfallUnit, lang)}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-4">
          <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">{t.rainfall.averageRainyDay}</div>
          <div className="font-mono-num text-xl font-bold mt-1 text-[#1B2A22] dark:text-[#F6F2E7]">
            {formatRainfallValue(meanMm, rainfallUnit, lang)}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-4">
          <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">{t.rainfall.highestEntry}</div>
          <div className="font-mono-num text-xl font-bold mt-1 text-[#B47B09] dark:text-[#F0B93E]">
            {formatRainfallValue(maxMm, rainfallUnit, lang)}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-4">
          <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">{t.dashboard.sourceBreakdown}</div>
          <div className="text-xs font-mono-num font-semibold mt-1.5 text-[#1B2A22] dark:text-[#F6F2E7]">
            {filtered.filter((r) => r.source === 'rain_gauge').length} ·{' '}
            {filtered.filter((r) => r.source === 'farmer_estimated').length} ·{' '}
            {filtered.filter((r) => r.source === 'reported_other').length}
          </div>
          <div className="text-[11px] text-[#4E6056] dark:text-[#A3B5AC] mt-0.5 truncate">
            {t.rainfall.measuredCount} / {t.rainfall.estimatedCount} / {t.rainfall.reportedCount}
          </div>
        </div>
      </div>

      {/* Rainfall AI + Google Search + Live Open-Meteo Weather Panel */}
      <RainfallAiSearchPanel
        rainfallRecords={rainfallRecords}
        activeVillageName={
          villageFilter !== 'all'
            ? villagesMap.get(villageFilter)?.name ?? 'Tapan Block'
            : 'Tapan Block'
        }
      />

      {/* Filters */}
      <div className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FAF6EA] dark:bg-[#16221D] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#4E6056] absolute left-3 top-3.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.rainfall.searchPlaceholder}
            className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#1D2C26] text-sm"
          />
        </div>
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
        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          className="min-h-[42px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#1D2C26] px-3 text-sm"
        >
          <option value="all">{t.common.allSources}</option>
          <option value="rain_gauge">{t.sources.rain_gauge}</option>
          <option value="farmer_estimated">{t.sources.farmer_estimated}</option>
          <option value="reported_other">{t.sources.reported_other}</option>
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

      {/* Rainfall Chart with Daily / Weekly / Monthly Switch */}
      <div className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h2 className="font-display text-lg font-semibold text-[#1B2A22] dark:text-[#F6F2E7]">
            {chartMode === 'daily'
              ? t.dashboard.dailyChart
              : chartMode === 'weekly'
                ? t.dashboard.weeklyChart
                : t.dashboard.monthlyChart}
          </h2>
          <div className="inline-flex p-1 rounded-xl bg-[#FAF6EA] dark:bg-[#1D2C26] border border-[#E5DCC4] dark:border-[#2A3D35]">
            {(['daily', 'weekly', 'monthly'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setChartMode(m)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  chartMode === m
                    ? 'bg-[#FFFFFF] dark:bg-[#24332C] text-[#0369A1] dark:text-[#38BDF8] shadow-xs'
                    : 'text-[#4E6056] dark:text-[#A3B5AC]'
                }`}
              >
                {m === 'daily'
                  ? t.rainfall.dailyView
                  : m === 'weekly'
                    ? t.rainfall.weeklyView
                    : t.rainfall.monthlyView}
              </button>
            ))}
          </div>
        </div>

        {chartData.length === 0 ? (
          <p className="text-sm text-[#4E6056] dark:text-[#A3B5AC] py-10 text-center">
            {t.common.noData}
          </p>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%" debounce={50}>
              <BarChart data={chartData} margin={{top: 8, right: 8, left: -12, bottom: 0}}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="label" tick={{fontSize: 11, fill: axisTick}} />
                <YAxis tick={{fontSize: 11, fill: axisTick}} unit="mm" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: theme === 'dark' ? '#16221D' : '#FFFFFF',
                    borderColor: theme === 'dark' ? '#2A3D35' : '#E5DCC4',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="totalMm" name={t.common.mm} fill="#0284C7" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
        <p className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">{t.addRecord.missingNotZeroNote}</p>
      </div>

      {/* Rainfall Records Table */}
      <div className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FAF6EA] dark:bg-[#1D2C26] text-xs font-semibold text-[#4E6056] dark:text-[#A3B5AC]">
                <th className="py-3 px-4">{t.common.date}</th>
                <th className="py-3 px-4">{t.common.village}</th>
                <th className="py-3 px-4 text-right">{t.rainfall.amountLabel}</th>
                <th className="py-3 px-4">{t.rainfall.sourceLabel}</th>
                <th className="py-3 px-4">{t.common.notes}</th>
                <th className="py-3 px-4 text-right">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE8D5] dark:divide-[#24352E]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#4E6056] dark:text-[#A3B5AC]">
                    {t.common.noData}
                  </td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-[#FDFBF4] dark:hover:bg-[#1A2822] transition-colors">
                    <td className="py-3 px-4 font-mono-num whitespace-nowrap">
                      {formatLocalizedDate(r.date, lang)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#1B2A22] dark:text-[#F6F2E7]">
                        {villagesMap.get(r.villageId)?.name ?? t.common.unknown}
                      </div>
                      <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">
                        {r.fieldId ? fieldsMap.get(r.fieldId)?.code : '—'}
                        {r.isSample ? ` · ${t.common.sampleTag}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-semibold text-[#0369A1] dark:text-[#38BDF8] whitespace-nowrap">
                      {formatRainfallValue(r.amountMm, rainfallUnit, lang)}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#4E6056] dark:text-[#A3B5AC]">
                      {t.sources[r.source]}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#4E6056] dark:text-[#A3B5AC] max-w-xs truncate">
                      {r.notes ?? '—'}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setEditing(r)}
                        aria-label={t.common.edit}
                        className="p-2 rounded-lg text-[#4E6056] hover:text-[#0284C7] hover:bg-[#E0F2FE]/60 dark:hover:bg-[#0C2D42] cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteId(r.id)}
                        aria-label={t.common.delete}
                        className="p-2 rounded-lg text-[#4E6056] hover:text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-[#3A1717] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg rounded-2xl bg-[#FFFFFF] dark:bg-[#16221D] border border-[#E5DCC4] dark:border-[#2A3D35] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">{t.rainfall.editEntry}</h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1.5 rounded-lg text-[#4E6056] hover:bg-[#FAF3DE] dark:hover:bg-[#1D2C26] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">{t.common.date}</label>
                <input
                  type="date"
                  required
                  value={editing.date}
                  onChange={(e) => setEditing({...editing, date: e.target.value})}
                  className="w-full min-h-[42px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FDFBF4] dark:bg-[#1D2C26] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{t.rainfall.amountLabel}</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  required
                  value={editing.amountMm}
                  onChange={(e) => setEditing({...editing, amountMm: Number(e.target.value)})}
                  className="w-full min-h-[42px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FDFBF4] dark:bg-[#1D2C26] px-3 text-sm font-mono-num"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">{t.common.village}</label>
                <select
                  value={editing.villageId}
                  onChange={(e) => setEditing({...editing, villageId: e.target.value})}
                  className="w-full min-h-[42px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FDFBF4] dark:bg-[#1D2C26] px-3 text-sm"
                >
                  {villages.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{t.common.field}</label>
                <select
                  value={editing.fieldId ?? ''}
                  onChange={(e) => setEditing({...editing, fieldId: e.target.value || undefined})}
                  className="w-full min-h-[42px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FDFBF4] dark:bg-[#1D2C26] px-3 text-sm"
                >
                  <option value="">{t.common.optional}</option>
                  {fields
                    .filter((f) => f.villageId === editing.villageId)
                    .map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.code} — {f.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{t.rainfall.sourceLabel}</label>
              <select
                value={editing.source}
                onChange={(e) => setEditing({...editing, source: e.target.value as RainfallSource})}
                className="w-full min-h-[42px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FDFBF4] dark:bg-[#1D2C26] px-3 text-sm"
              >
                <option value="rain_gauge">{t.sources.rain_gauge}</option>
                <option value="farmer_estimated">{t.sources.farmer_estimated}</option>
                <option value="reported_other">{t.sources.reported_other}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{t.common.notes}</label>
              <textarea
                rows={2}
                value={editing.notes ?? ''}
                onChange={(e) => setEditing({...editing, notes: e.target.value})}
                className="w-full rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FDFBF4] dark:bg-[#1D2C26] px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="min-h-[42px] px-4 rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] text-sm font-medium cursor-pointer"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                className="min-h-[42px] px-5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold cursor-pointer"
              >
                {t.common.save}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteId}
        title={t.common.confirmDeleteTitle}
        body={t.common.confirmDeleteBody}
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
