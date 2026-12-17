import React, {useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {Edit3, PlusCircle, Search, ShieldAlert, Trash2, X} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {useAgriculturalData} from '../hooks/useAgriculturalData';
import {deleteCropRecord, saveCropRecord} from '../db/services';
import {formatLocalizedDate} from '../i18n';
import {ConfirmDialog} from '../components/CommonUI';
import {KaggleCropMonitorPanel} from '../components/KaggleCropMonitorPanel';
import {CROP_CONDITIONS_ORDER, GROWTH_STAGES_ORDER} from '../utils/aggregations';
import type {CropCondition, CropRecord, GrowthStage} from '../types/models';

export const CropPage: React.FC = () => {
  const {t, lang, notify} = useApp();
  const {villages, fields, villagesMap, fieldsMap, cropRecords, rainfallRecords, fieldObservations} =
    useAgriculturalData();

  const [search, setSearch] = useState('');
  const [villageFilter, setVillageFilter] = useState('all');
  const [stageFilter, setStageFilter] = useState('all');
  const [conditionFilter, setConditionFilter] = useState('all');
  const [editing, setEditing] = useState<CropRecord | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cropRecords.filter((c) => {
      if (villageFilter !== 'all' && c.villageId !== villageFilter) return false;
      if (stageFilter !== 'all' && c.growthStage !== stageFilter) return false;
      if (conditionFilter !== 'all' && c.condition !== conditionFilter) return false;
      if (q) {
        const match =
          c.cropName.toLowerCase().includes(q) ||
          (c.variety ?? '').toLowerCase().includes(q) ||
          (c.notes ?? '').toLowerCase().includes(q) ||
          (fieldsMap.get(c.fieldId)?.code ?? '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [cropRecords, villageFilter, stageFilter, conditionFilter, search, fieldsMap]);

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      await saveCropRecord(editing);
      setEditing(null);
      notify(t.common.updatedSuccess);
    } catch (err) {
      notify(err instanceof Error ? err.message : t.common.errorGeneric, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteCropRecord(deleteId);
      notify(t.common.deletedSuccess);
    } catch {
      notify(t.common.errorGeneric, 'error');
    } finally {
      setDeleteId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1B2A22] dark:text-[#F6F2E7]">
            {t.crops.title}
          </h1>
          <p className="text-sm text-[#4E6056] dark:text-[#A3B5AC] mt-1">{t.crops.subtitle}</p>
        </div>
        <Link
          to="/add?tab=crop"
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold transition-colors whitespace-nowrap"
        >
          <PlusCircle className="w-4 h-4" />
          <span>{t.crops.addEntry}</span>
        </Link>
      </div>

      {/* Observational Disclaimer */}
      <div className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FAF6EA] dark:bg-[#16221D] px-4 py-3 flex items-start gap-3 text-xs text-[#4E6056] dark:text-[#A3B5AC]">
        <ShieldAlert className="w-4 h-4 text-[#B47B09] dark:text-[#F0B93E] shrink-0 mt-0.5" />
        <span>{t.crops.disclaimer}</span>
      </div>

      {/* Kaggle Crop Monitor Benchmark Database */}
      <KaggleCropMonitorPanel
        cropRecords={cropRecords}
        rainfallRecords={rainfallRecords}
        fieldObservations={fieldObservations}
        villages={villages}
        fields={fields}
      />

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#4E6056] absolute left-3 top-3.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.common.search}
            className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] text-sm"
          />
        </div>
        <select
          value={villageFilter}
          onChange={(e) => setVillageFilter(e.target.value)}
          className="min-h-[42px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] px-3 text-sm"
        >
          <option value="all">{t.common.allVillages}</option>
          {villages.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
        <select
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
          className="min-h-[42px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] px-3 text-sm"
        >
          <option value="all">{t.crops.stageFilter}: {t.common.all}</option>
          {GROWTH_STAGES_ORDER.map((s) => (
            <option key={s} value={s}>
              {t.growthStages[s]}
            </option>
          ))}
        </select>
        <select
          value={conditionFilter}
          onChange={(e) => setConditionFilter(e.target.value)}
          className="min-h-[42px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] px-3 text-sm"
        >
          <option value="all">{t.crops.conditionFilter}: {t.common.all}</option>
          {CROP_CONDITIONS_ORDER.map((cond) => (
            <option key={cond} value={cond}>
              {t.cropConditions[cond]}
            </option>
          ))}
        </select>
      </div>

      {/* Crop Records Cards / List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-10 text-center text-sm text-[#4E6056] dark:text-[#A3B5AC]">
          {t.common.noData}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((c) => {
            const isNormal = c.condition === 'normal';
            return (
              <div
                key={c.id}
                className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">
                      {t.cropCategories[c.category]} · {villagesMap.get(c.villageId)?.name ?? t.common.unknown} ·{' '}
                      <span className="font-mono-num">{fieldsMap.get(c.fieldId)?.code ?? '—'}</span>
                      {c.isSample ? ` · ${t.common.sampleTag}` : ''}
                    </div>
                    <h3 className="font-display text-lg font-semibold text-[#1B2A22] dark:text-[#F6F2E7] mt-0.5">
                      {c.cropName} {c.variety ? `— ${c.variety}` : ''}
                    </h3>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setEditing(c)}
                      aria-label={t.common.edit}
                      className="p-2 rounded-lg text-[#4E6056] hover:text-[#0284C7] hover:bg-[#E0F2FE]/60 dark:hover:bg-[#0C2D42] cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteId(c.id)}
                      aria-label={t.common.delete}
                      className="p-2 rounded-lg text-[#4E6056] hover:text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-[#3A1717] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#EFE8D5] dark:divide-[#24352E] dark:border-[#24352E] text-xs">
                  <div>
                    <span className="text-[#4E6056] dark:text-[#A3B5AC] block">{t.crops.growthStage}</span>
                    <span className="font-semibold text-[#1B2A22] dark:text-[#F6F2E7]">
                      {t.growthStages[c.growthStage]}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#4E6056] dark:text-[#A3B5AC] block">{t.crops.visibleCondition}</span>
                    <span
                      className={`font-semibold ${
                        isNormal
                          ? 'text-[#1E6B45] dark:text-[#4ADE80]'
                          : 'text-[#B47B09] dark:text-[#F0B93E]'
                      }`}
                    >
                      {t.cropConditions[c.condition]}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#4E6056] dark:text-[#A3B5AC] block">{t.crops.sowingDate}</span>
                    <span className="font-mono-num">{formatLocalizedDate(c.sowingDate, lang)}</span>
                  </div>
                  <div>
                    <span className="text-[#4E6056] dark:text-[#A3B5AC] block">{t.crops.observationDate}</span>
                    <span className="font-mono-num">{formatLocalizedDate(c.observationDate, lang)}</span>
                  </div>
                </div>

                {c.notes && (
                  <p className="text-xs text-[#4E6056] dark:text-[#A3B5AC] pt-2 border-t border-[#EFE8D5] dark:border-[#24352E]">
                    {c.notes}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg rounded-2xl bg-[#FFFFFF] dark:bg-[#16221D] border border-[#E5DCC4] dark:border-[#2A3D35] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">{t.crops.editEntry}</h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1.5 rounded-lg text-[#4E6056] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">{t.crops.cropName}</label>
                <input
                  type="text"
                  required
                  value={editing.cropName}
                  onChange={(e) => setEditing({...editing, cropName: e.target.value})}
                  className="w-full min-h-[42px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FDFBF4] dark:bg-[#1D2C26] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{t.crops.variety}</label>
                <input
                  type="text"
                  value={editing.variety ?? ''}
                  onChange={(e) => setEditing({...editing, variety: e.target.value})}
                  className="w-full min-h-[42px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FDFBF4] dark:bg-[#1D2C26] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{t.crops.growthStage}</label>
                <select
                  value={editing.growthStage}
                  onChange={(e) => setEditing({...editing, growthStage: e.target.value as GrowthStage})}
                  className="w-full min-h-[42px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FDFBF4] dark:bg-[#1D2C26] px-3 text-sm"
                >
                  {GROWTH_STAGES_ORDER.map((s) => (
                    <option key={s} value={s}>
                      {t.growthStages[s]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{t.crops.visibleCondition}</label>
                <select
                  value={editing.condition}
                  onChange={(e) => setEditing({...editing, condition: e.target.value as CropCondition})}
                  className="w-full min-h-[42px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FDFBF4] dark:bg-[#1D2C26] px-3 text-sm"
                >
                  {CROP_CONDITIONS_ORDER.map((cond) => (
                    <option key={cond} value={cond}>
                      {t.cropConditions[cond]}
                    </option>
                  ))}
                </select>
              </div>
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
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="min-h-[42px] px-4 rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] text-sm cursor-pointer"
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
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
