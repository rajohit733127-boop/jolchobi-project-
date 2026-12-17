import React, {useEffect, useMemo, useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {
  Camera,
  CloudRain,
  Edit3,
  History,
  Layers,
  MapPin,
  Plus,
  Sprout,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {useAgriculturalData} from '../hooks/useAgriculturalData';
import {
  deleteFarmer,
  deleteField,
  deleteVillage,
  saveCropRecord,
  saveFarmer,
  saveField,
  saveFieldObservation,
  saveRainfallRecord,
  saveVillage,
  todayIsoDate,
} from '../db/services';
import {formatLocalizedDate, formatRainfallValue} from '../i18n';
import {ConfirmDialog} from '../components/CommonUI';
import {RecordMaintainerCard} from '../components/RecordMaintainerCard';
import type {
  AreaUnit,
  CropCategory,
  CropCondition,
  Farmer,
  FieldPlot,
  GrowthStage,
  RainfallSource,
  SoilCondition,
} from '../types/models';
import {
  CROP_CONDITIONS_ORDER,
  GROWTH_STAGES_ORDER,
  SOIL_CONDITIONS_ORDER,
} from '../utils/aggregations';

type TabKey = 'rainfall' | 'crop' | 'soil' | 'directory';

const CROP_CATEGORIES: CropCategory[] = [
  'paddy',
  'wheat',
  'jute',
  'maize',
  'mustard',
  'vegetables',
  'other',
];

export const AddRecordPage: React.FC = () => {
  const {t, lang, rainfallUnit, notify} = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as TabKey) || 'rainfall';
  const [activeTab, setActiveTab] = useState<TabKey>(
    ['rainfall', 'crop', 'soil', 'directory'].includes(initialTab) ? initialTab : 'rainfall'
  );

  const {
    villages,
    farmers,
    fields,
    rainfallRecords,
    cropRecords,
    fieldObservations,
    villagesMap,
    farmersMap,
  } = useAgriculturalData();

  useEffect(() => {
    const param = searchParams.get('tab') as TabKey | null;
    if (param && ['rainfall', 'crop', 'soil', 'directory'].includes(param)) {
      setActiveTab(param);
    }
  }, [searchParams]);

  const switchTab = (tab: TabKey) => {
    setActiveTab(tab);
    setSearchParams({tab});
  };

  // --- Rainfall Form State ---
  const [rainDate, setRainDate] = useState(todayIsoDate());
  const [rainVillageId, setRainVillageId] = useState('');
  const [rainFieldId, setRainFieldId] = useState('');
  const [rainAmount, setRainAmount] = useState('');
  const [rainSource, setRainSource] = useState<RainfallSource>('rain_gauge');
  const [rainNotes, setRainNotes] = useState('');
  const [savingRain, setSavingRain] = useState(false);

  // --- Crop Form State ---
  const [cropVillageId, setCropVillageId] = useState('');
  const [cropFieldId, setCropFieldId] = useState('');
  const [cropCategory, setCropCategory] = useState<CropCategory>('paddy');
  const [cropName, setCropName] = useState('');
  const [cropVariety, setCropVariety] = useState('');
  const [sowingDate, setSowingDate] = useState(todayIsoDate());
  const [growthStage, setGrowthStage] = useState<GrowthStage>('vegetative');
  const [cropObsDate, setCropObsDate] = useState(todayIsoDate());
  const [cropCondition, setCropCondition] = useState<CropCondition>('normal');
  const [cropNotes, setCropNotes] = useState('');
  const [savingCrop, setSavingCrop] = useState(false);

  // --- Soil + Photo Form State ---
  const [soilVillageId, setSoilVillageId] = useState('');
  const [soilFieldId, setSoilFieldId] = useState('');
  const [soilDate, setSoilDate] = useState(todayIsoDate());
  const [soilCondition, setSoilCondition] = useState<SoilCondition>('moist');
  const [soilNotes, setSoilNotes] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string>('');
  const [photoCaption, setPhotoCaption] = useState('');
  const [savingSoil, setSavingSoil] = useState(false);

  // --- Directory Form State ---
  const [newVillageName, setNewVillageName] = useState('');
  const [newVillageBlock, setNewVillageBlock] = useState('Tapan');
  const [newVillageDistrict, setNewVillageDistrict] = useState('Dakshin Dinajpur');

  const [editingFarmerId, setEditingFarmerId] = useState<string | null>(null);
  const [farmerName, setFarmerName] = useState('');
  const [farmerVillageId, setFarmerVillageId] = useState('');
  const [farmerContact, setFarmerContact] = useState('');

  const [fieldVillageId, setFieldVillageId] = useState('');
  const [fieldFarmerId, setFieldFarmerId] = useState('');
  const [fieldCode, setFieldCode] = useState('');
  const [fieldName, setFieldName] = useState('');
  const [fieldArea, setFieldArea] = useState('');
  const [fieldUnit, setFieldUnit] = useState<AreaUnit>('bigha');

  const [historyField, setHistoryField] = useState<FieldPlot | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'village' | 'farmer' | 'field';
    id: string;
    label: string;
  } | null>(null);

  // Auto-select first village if empty
  useEffect(() => {
    if (villages.length > 0) {
      if (!rainVillageId) setRainVillageId(villages[0].id);
      if (!cropVillageId) setCropVillageId(villages[0].id);
      if (!soilVillageId) setSoilVillageId(villages[0].id);
      if (!farmerVillageId) setFarmerVillageId(villages[0].id);
      if (!fieldVillageId) setFieldVillageId(villages[0].id);
    }
  }, [villages, rainVillageId, cropVillageId, soilVillageId, farmerVillageId, fieldVillageId]);

  const fieldsForRain = useMemo(
    () => fields.filter((f) => !rainVillageId || f.villageId === rainVillageId),
    [fields, rainVillageId]
  );
  const fieldsForCrop = useMemo(
    () => fields.filter((f) => !cropVillageId || f.villageId === cropVillageId),
    [fields, cropVillageId]
  );
  const fieldsForSoil = useMemo(
    () => fields.filter((f) => !soilVillageId || f.villageId === soilVillageId),
    [fields, soilVillageId]
  );

  // Auto-select matching field for Crop & Soil tabs
  useEffect(() => {
    if (fieldsForCrop.length > 0 && !fieldsForCrop.some((f) => f.id === cropFieldId)) {
      setCropFieldId(fieldsForCrop[0].id);
    }
  }, [fieldsForCrop, cropFieldId]);

  useEffect(() => {
    if (fieldsForSoil.length > 0 && !fieldsForSoil.some((f) => f.id === soilFieldId)) {
      setSoilFieldId(fieldsForSoil[0].id);
    }
  }, [fieldsForSoil, soilFieldId]);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(file);
    setPhotoPreview(file ? URL.createObjectURL(file) : '');
  };

  // --- Submit Handlers ---
  const submitRainfall = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(rainAmount);
    if (!rainVillageId) {
      notify(t.rainfall.validationVillage, 'error');
      return;
    }
    if (rainAmount.trim() === '' || Number.isNaN(numeric) || numeric < 0) {
      notify(t.rainfall.validationAmount, 'error');
      return;
    }
    setSavingRain(true);
    try {
      await saveRainfallRecord({
        date: rainDate,
        villageId: rainVillageId,
        fieldId: rainFieldId || undefined,
        amountMm: numeric,
        source: rainSource,
        notes: rainNotes,
      });
      setRainAmount('');
      setRainNotes('');
      notify(t.common.savedSuccess);
    } catch (err) {
      notify(err instanceof Error ? err.message : t.common.errorGeneric, 'error');
    } finally {
      setSavingRain(false);
    }
  };

  const submitCrop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cropVillageId || !cropFieldId) {
      notify(t.common.selectField, 'error');
      return;
    }
    const finalName = cropName.trim() || t.cropCategories[cropCategory];
    setSavingCrop(true);
    try {
      await saveCropRecord({
        villageId: cropVillageId,
        fieldId: cropFieldId,
        category: cropCategory,
        cropName: finalName,
        variety: cropVariety,
        sowingDate,
        growthStage,
        observationDate: cropObsDate,
        condition: cropCondition,
        notes: cropNotes,
      });
      setCropNotes('');
      notify(t.common.savedSuccess);
    } catch (err) {
      notify(err instanceof Error ? err.message : t.common.errorGeneric, 'error');
    } finally {
      setSavingCrop(false);
    }
  };

  const submitSoil = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!soilVillageId || !soilFieldId) {
      notify(t.common.selectField, 'error');
      return;
    }
    setSavingSoil(true);
    try {
      await saveFieldObservation({
        date: soilDate,
        villageId: soilVillageId,
        fieldId: soilFieldId,
        soilCondition,
        notes: soilNotes,
        photoFile,
        photoCaption,
      });
      setSoilNotes('');
      setPhotoCaption('');
      setPhotoFile(null);
      if (photoPreview) URL.revokeObjectURL(photoPreview);
      setPhotoPreview('');
      notify(t.common.savedSuccess);
    } catch (err) {
      notify(err instanceof Error ? err.message : t.common.errorGeneric, 'error');
    } finally {
      setSavingSoil(false);
    }
  };

  const submitVillage = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const v = await saveVillage({
        name: newVillageName,
        block: newVillageBlock,
        district: newVillageDistrict,
      });
      setNewVillageName('');
      setRainVillageId(v.id);
      setCropVillageId(v.id);
      setSoilVillageId(v.id);
      setFarmerVillageId(v.id);
      setFieldVillageId(v.id);
      notify(t.common.savedSuccess);
    } catch (err) {
      notify(err instanceof Error ? err.message : t.common.errorGeneric, 'error');
    }
  };

  const submitFarmer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveFarmer({
        id: editingFarmerId ?? undefined,
        name: farmerName,
        villageId: farmerVillageId,
        contactNote: farmerContact,
      });
      setEditingFarmerId(null);
      setFarmerName('');
      setFarmerContact('');
      notify(editingFarmerId ? t.common.updatedSuccess : t.common.savedSuccess);
    } catch (err) {
      notify(err instanceof Error ? err.message : t.common.errorGeneric, 'error');
    }
  };

  const startEditFarmer = (f: Farmer) => {
    setEditingFarmerId(f.id);
    setFarmerName(f.name);
    setFarmerVillageId(f.villageId);
    setFarmerContact(f.contactNote ?? '');
  };

  const submitField = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const parsedArea = fieldArea.trim() ? Number(fieldArea) : undefined;
      await saveField({
        villageId: fieldVillageId,
        farmerId: fieldFarmerId || undefined,
        code: fieldCode,
        name: fieldName,
        area: parsedArea,
        areaUnit: fieldUnit,
      });
      setFieldCode('');
      setFieldName('');
      setFieldArea('');
      notify(t.common.savedSuccess);
    } catch (err) {
      notify(err instanceof Error ? err.message : t.common.errorGeneric, 'error');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.type === 'village') await deleteVillage(deleteTarget.id);
      if (deleteTarget.type === 'farmer') await deleteFarmer(deleteTarget.id);
      if (deleteTarget.type === 'field') await deleteField(deleteTarget.id);
      notify(t.common.deletedSuccess);
    } catch {
      notify(t.common.errorGeneric, 'error');
    } finally {
      setDeleteTarget(null);
    }
  };

  const tabs: Array<{key: TabKey; label: string; icon: React.ComponentType<{className?: string}>}> = [
    {key: 'rainfall', label: t.addRecord.tabRainfall, icon: CloudRain},
    {key: 'crop', label: t.addRecord.tabCrop, icon: Sprout},
    {key: 'soil', label: t.addRecord.tabSoil, icon: Layers},
    {key: 'directory', label: t.addRecord.tabDirectory, icon: Users},
  ];

  const inputClass =
    'w-full min-h-[44px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FDFBF4] dark:bg-[#1D2C26] px-3.5 py-2 text-sm text-[#1B2A22] dark:text-[#F6F2E7] placeholder:text-[#7A8C82]';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1B2A22] dark:text-[#F6F2E7]">
          {t.addRecord.title}
        </h1>
        <p className="text-sm text-[#4E6056] dark:text-[#A3B5AC] mt-1">{t.addRecord.subtitle}</p>
      </div>

      {/* Segmented Tab Controls */}
      <div className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-[#F6F0DF] dark:bg-[#16221D] border border-[#E5DCC4] dark:border-[#2A3D35]">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => switchTab(tab.key)}
              className={`flex-1 min-w-[130px] min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#FFFFFF] dark:bg-[#24332C] text-[#0369A1] dark:text-[#38BDF8] shadow-xs'
                  : 'text-[#4E6056] dark:text-[#A3B5AC] hover:text-[#1B2A22] dark:hover:text-[#F6F2E7]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Helper prompt if no village or field exists yet */}
      {activeTab !== 'directory' && villages.length === 0 && (
        <div className="rounded-2xl border border-[#D49B1A]/50 bg-[#FEF3C7]/70 dark:bg-[#33270B] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-sm text-[#784A06] dark:text-[#FDE68A]">
            {lang === 'bn'
              ? 'প্রথমে অন্তত একটি গ্রাম ও জমি যোগ করুন, তারপর বৃষ্টিপাত, ফসল বা মাটির তথ্য লিখতে পারবেন।'
              : 'Register at least one village and agricultural field first before recording observations.'}
          </div>
          <button
            type="button"
            onClick={() => switchTab('directory')}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#B47B09] hover:bg-[#966507] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            {t.directory.addVillage}
          </button>
        </div>
      )}

      {/* TAB 1: RAINFALL ENTRY */}
      {activeTab === 'rainfall' && (
        <form
          onSubmit={submitRainfall}
          className="max-w-3xl rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-6 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#4E6056] dark:text-[#A3B5AC] mb-1.5">
                {t.common.date} *
              </label>
              <input
                type="date"
                required
                value={rainDate}
                onChange={(e) => setRainDate(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4E6056] dark:text-[#A3B5AC] mb-1.5">
                {t.rainfall.amountLabel} *
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="1500"
                required
                placeholder="e.g. 14.5"
                value={rainAmount}
                onChange={(e) => setRainAmount(e.target.value)}
                className={`${inputClass} font-mono-num`}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4E6056] dark:text-[#A3B5AC] mb-1.5">
                {t.common.village} *
              </label>
              <select
                required
                value={rainVillageId}
                onChange={(e) => {
                  setRainVillageId(e.target.value);
                  setRainFieldId('');
                }}
                className={inputClass}
              >
                <option value="">{t.common.selectVillage}</option>
                {villages.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} {v.isSample ? `(${t.common.sampleTag})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4E6056] dark:text-[#A3B5AC] mb-1.5">
                {t.common.field} ({t.common.optional})
              </label>
              <select
                value={rainFieldId}
                onChange={(e) => setRainFieldId(e.target.value)}
                className={inputClass}
              >
                <option value="">{t.common.selectField}</option>
                {fieldsForRain.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.code} — {f.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4E6056] dark:text-[#A3B5AC] mb-2">
              {t.rainfall.sourceLabel} *
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(['rain_gauge', 'farmer_estimated', 'reported_other'] as RainfallSource[]).map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setRainSource(src)}
                  className={`min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left text-xs font-semibold transition-colors cursor-pointer ${
                    rainSource === src
                      ? 'bg-[#E0F2FE] dark:bg-[#0C2D42] border-[#0284C7] text-[#0369A1] dark:text-[#38BDF8]'
                      : 'bg-[#FDFBF4] dark:bg-[#1D2C26] border-[#E5DCC4] dark:border-[#2A3D35] text-[#4E6056] dark:text-[#A3B5AC]'
                  }`}
                >
                  {t.sources[src]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4E6056] dark:text-[#A3B5AC] mb-1.5">
              {t.common.notes} ({t.common.optional})
            </label>
            <textarea
              rows={2}
              value={rainNotes}
              onChange={(e) => setRainNotes(e.target.value)}
              className={inputClass}
              placeholder={lang === 'bn' ? 'যেমন: সকাল ৮টায় বৃষ্টিমাপক যন্ত্র দেখা হয়েছে' : 'e.g., Gauge checked at 8:00 AM after overnight shower'}
            />
          </div>

          <p className="text-xs text-[#4E6056] dark:text-[#A3B5AC] bg-[#FAF6EA] dark:bg-[#1D2C26] rounded-xl p-3">
            {t.addRecord.missingNotZeroNote}
          </p>

          <button
            type="submit"
            disabled={savingRain || villages.length === 0}
            className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            {savingRain ? t.common.saving : t.rainfall.addEntry}
          </button>
        </form>
      )}

      {/* TAB 2: CROP ENTRY */}
      {activeTab === 'crop' && (
        <form
          onSubmit={submitCrop}
          className="max-w-3xl rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-6 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#4E6056] dark:text-[#A3B5AC] mb-1.5">
                {t.common.village} *
              </label>
              <select
                required
                value={cropVillageId}
                onChange={(e) => setCropVillageId(e.target.value)}
                className={inputClass}
              >
                <option value="">{t.common.selectVillage}</option>
                {villages.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4E6056] dark:text-[#A3B5AC] mb-1.5">
                {t.common.field} *
              </label>
              <select
                required
                value={cropFieldId}
                onChange={(e) => setCropFieldId(e.target.value)}
                className={inputClass}
              >
                <option value="">{t.common.selectField}</option>
                {fieldsForCrop.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.code} — {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4E6056] dark:text-[#A3B5AC] mb-1.5">
                {t.crops.category} *
              </label>
              <select
                value={cropCategory}
                onChange={(e) => setCropCategory(e.target.value as CropCategory)}
                className={inputClass}
              >
                {CROP_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {t.cropCategories[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4E6056] dark:text-[#A3B5AC] mb-1.5">
                {t.crops.cropName} *
              </label>
              <input
                type="text"
                value={cropName}
                onChange={(e) => setCropName(e.target.value)}
                placeholder={t.cropCategories[cropCategory]}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4E6056] dark:text-[#A3B5AC] mb-1.5">
                {t.crops.variety}
              </label>
              <input
                type="text"
                value={cropVariety}
                onChange={(e) => setCropVariety(e.target.value)}
                placeholder={lang === 'bn' ? 'যেমন: স্বর্ণা (MTU-7029)' : 'e.g., Swarna (MTU-7029)'}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4E6056] dark:text-[#A3B5AC] mb-1.5">
                {t.crops.sowingDate} *
              </label>
              <input
                type="date"
                required
                value={sowingDate}
                onChange={(e) => setSowingDate(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4E6056] dark:text-[#A3B5AC] mb-1.5">
                {t.crops.growthStage} *
              </label>
              <select
                value={growthStage}
                onChange={(e) => setGrowthStage(e.target.value as GrowthStage)}
                className={inputClass}
              >
                {GROWTH_STAGES_ORDER.map((st) => (
                  <option key={st} value={st}>
                    {t.growthStages[st]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4E6056] dark:text-[#A3B5AC] mb-1.5">
                {t.crops.observationDate} *
              </label>
              <input
                type="date"
                required
                value={cropObsDate}
                onChange={(e) => setCropObsDate(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4E6056] dark:text-[#A3B5AC] mb-2">
              {t.crops.visibleCondition} *
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {CROP_CONDITIONS_ORDER.map((cond) => (
                <button
                  key={cond}
                  type="button"
                  onClick={() => setCropCondition(cond)}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    cropCondition === cond
                      ? 'bg-[#E0F2FE] dark:bg-[#0C2D42] border-[#0284C7] text-[#0369A1] dark:text-[#38BDF8]'
                      : 'bg-[#FDFBF4] dark:bg-[#1D2C26] border-[#E5DCC4] dark:border-[#2A3D35] text-[#4E6056] dark:text-[#A3B5AC]'
                  }`}
                >
                  {t.cropConditions[cond]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4E6056] dark:text-[#A3B5AC] mb-1.5">
              {t.common.notes}
            </label>
            <textarea
              rows={2}
              value={cropNotes}
              onChange={(e) => setCropNotes(e.target.value)}
              className={inputClass}
            />
          </div>

          <p className="text-xs text-[#4E6056] dark:text-[#A3B5AC] bg-[#FAF6EA] dark:bg-[#1D2C26] rounded-xl p-3">
            {t.addRecord.noDiagnosisNote}
          </p>

          <button
            type="submit"
            disabled={savingCrop || fieldsForCrop.length === 0}
            className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            {savingCrop ? t.common.saving : t.crops.addEntry}
          </button>
        </form>
      )}

      {/* TAB 3: SOIL & PHOTO ENTRY */}
      {activeTab === 'soil' && (
        <form
          onSubmit={submitSoil}
          className="max-w-3xl rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-6 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#4E6056] dark:text-[#A3B5AC] mb-1.5">
                {t.common.village} *
              </label>
              <select
                required
                value={soilVillageId}
                onChange={(e) => setSoilVillageId(e.target.value)}
                className={inputClass}
              >
                <option value="">{t.common.selectVillage}</option>
                {villages.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4E6056] dark:text-[#A3B5AC] mb-1.5">
                {t.common.field} *
              </label>
              <select
                required
                value={soilFieldId}
                onChange={(e) => setSoilFieldId(e.target.value)}
                className={inputClass}
              >
                <option value="">{t.common.selectField}</option>
                {fieldsForSoil.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.code} — {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4E6056] dark:text-[#A3B5AC] mb-1.5">
                {t.common.date} *
              </label>
              <input
                type="date"
                required
                value={soilDate}
                onChange={(e) => setSoilDate(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4E6056] dark:text-[#A3B5AC] mb-2">
              {t.soil.conditionLabel} *
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {SOIL_CONDITIONS_ORDER.map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setSoilCondition(sc)}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    soilCondition === sc
                      ? 'bg-[#E0F2FE] dark:bg-[#0C2D42] border-[#0284C7] text-[#0369A1] dark:text-[#38BDF8]'
                      : 'bg-[#FDFBF4] dark:bg-[#1D2C26] border-[#E5DCC4] dark:border-[#2A3D35] text-[#4E6056] dark:text-[#A3B5AC]'
                  }`}
                >
                  {t.soilConditions[sc]}
                </button>
              ))}
            </div>
          </div>

          {/* Photo Attachment */}
          <div className="space-y-3 rounded-xl border border-dashed border-[#D49B1A]/60 bg-[#FAF6EA]/60 dark:bg-[#1D2C26]/70 p-4">
            <div className="text-xs font-semibold text-[#1B2A22] dark:text-[#F6F2E7]">
              {t.soil.attachPhoto} ({t.common.optional})
            </div>
            <div className="flex flex-wrap gap-2.5">
              <label className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#16221D] border border-[#E5DCC4] dark:border-[#2A3D35] text-xs font-semibold cursor-pointer hover:bg-[#FAF3DE] dark:hover:bg-[#24332C]">
                <Upload className="w-4 h-4 text-[#0284C7]" />
                <span>{t.soil.uploadPhoto}</span>
                <input type="file" accept="image/*" onChange={handlePhotoChange} className="hidden" />
              </label>

              <label className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#16221D] border border-[#E5DCC4] dark:border-[#2A3D35] text-xs font-semibold cursor-pointer hover:bg-[#FAF3DE] dark:hover:bg-[#24332C]">
                <Camera className="w-4 h-4 text-[#B47B09]" />
                <span>{t.soil.takePhoto}</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
              </label>
            </div>

            {photoPreview && (
              <div className="space-y-2 pt-2">
                <div className="relative inline-block">
                  <img
                    src={photoPreview}
                    alt="Field preview"
                    className="h-36 w-auto rounded-xl object-cover border border-[#E5DCC4] dark:border-[#2A3D35]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      URL.revokeObjectURL(photoPreview);
                      setPhotoPreview('');
                      setPhotoFile(null);
                    }}
                    aria-label={t.soil.deletePhoto}
                    className="absolute -top-2 -right-2 p-1 rounded-full bg-[#DC2626] text-white shadow cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <input
                  type="text"
                  value={photoCaption}
                  onChange={(e) => setPhotoCaption(e.target.value)}
                  placeholder={lang === 'bn' ? 'ছবির বিবরণ (ঐচ্ছিক)' : 'Photo caption (optional)'}
                  className={inputClass}
                />
              </div>
            )}

            <p className="text-[11px] text-[#4E6056] dark:text-[#A3B5AC]">{t.soil.photoHint}</p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4E6056] dark:text-[#A3B5AC] mb-1.5">
              {t.common.notes}
            </label>
            <textarea
              rows={2}
              value={soilNotes}
              onChange={(e) => setSoilNotes(e.target.value)}
              className={inputClass}
            />
          </div>

          <p className="text-xs text-[#4E6056] dark:text-[#A3B5AC] bg-[#FAF6EA] dark:bg-[#1D2C26] rounded-xl p-3">
            {t.addRecord.noLabNote}
          </p>

          <button
            type="submit"
            disabled={savingSoil || fieldsForSoil.length === 0}
            className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            {savingSoil ? t.common.saving : t.soil.addEntry}
          </button>
        </form>
      )}

      {/* TAB 4: FARMER, VILLAGE & FIELD DIRECTORY MANAGEMENT */}
      {activeTab === 'directory' && (
        <div className="space-y-8">
          {/* 3 Creation Forms */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Add Village */}
            <form
              onSubmit={submitVillage}
              className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-5 space-y-3.5"
            >
              <div className="flex items-center gap-2 font-display text-base font-semibold text-[#1B2A22] dark:text-[#F6F2E7]">
                <MapPin className="w-4 h-4 text-[#0284C7]" />
                <span>{t.directory.addVillage}</span>
              </div>
              <input
                type="text"
                required
                placeholder={t.directory.villageName}
                value={newVillageName}
                onChange={(e) => setNewVillageName(e.target.value)}
                className={inputClass}
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  placeholder={t.directory.blockName}
                  value={newVillageBlock}
                  onChange={(e) => setNewVillageBlock(e.target.value)}
                  className={inputClass}
                />
                <input
                  type="text"
                  placeholder={t.directory.districtName}
                  value={newVillageDistrict}
                  onChange={(e) => setNewVillageDistrict(e.target.value)}
                  className={inputClass}
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{t.directory.addVillage}</span>
              </button>
            </form>

            {/* Add / Edit Farmer */}
            <form
              onSubmit={submitFarmer}
              className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-5 space-y-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-display text-base font-semibold text-[#1B2A22] dark:text-[#F6F2E7]">
                  <Users className="w-4 h-4 text-[#B47B09]" />
                  <span>{editingFarmerId ? t.directory.editFarmer : t.directory.addFarmer}</span>
                </div>
                {editingFarmerId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingFarmerId(null);
                      setFarmerName('');
                      setFarmerContact('');
                    }}
                    className="text-xs text-[#4E6056] hover:underline cursor-pointer"
                  >
                    {t.common.cancel}
                  </button>
                )}
              </div>
              <select
                required
                value={farmerVillageId}
                onChange={(e) => setFarmerVillageId(e.target.value)}
                className={inputClass}
              >
                <option value="">{t.common.selectVillage}</option>
                {villages.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                placeholder={t.directory.farmerName}
                value={farmerName}
                onChange={(e) => setFarmerName(e.target.value)}
                className={inputClass}
              />
              <input
                type="text"
                placeholder={t.directory.farmerPhone}
                value={farmerContact}
                onChange={(e) => setFarmerContact(e.target.value)}
                className={inputClass}
              />
              <p className="text-[11px] text-[#4E6056] dark:text-[#A3B5AC]">
                {t.directory.farmerPrivacyNotice}
              </p>
              <button
                type="submit"
                disabled={villages.length === 0}
                className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#B47B09] hover:bg-[#966507] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                <span>{editingFarmerId ? t.common.save : t.directory.addFarmer}</span>
              </button>
            </form>

            {/* Add Agricultural Field */}
            <form
              onSubmit={submitField}
              className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-5 space-y-3.5"
            >
              <div className="flex items-center gap-2 font-display text-base font-semibold text-[#1B2A22] dark:text-[#F6F2E7]">
                <Sprout className="w-4 h-4 text-[#1E6B45]" />
                <span>{t.directory.addField}</span>
              </div>
              <select
                required
                value={fieldVillageId}
                onChange={(e) => setFieldVillageId(e.target.value)}
                className={inputClass}
              >
                <option value="">{t.common.selectVillage}</option>
                {villages.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  placeholder={t.directory.fieldCode}
                  value={fieldCode}
                  onChange={(e) => setFieldCode(e.target.value)}
                  className={inputClass}
                />
                <input
                  type="text"
                  placeholder={t.directory.fieldName}
                  value={fieldName}
                  onChange={(e) => setFieldName(e.target.value)}
                  className={inputClass}
                />
              </div>
              <select
                value={fieldFarmerId}
                onChange={(e) => setFieldFarmerId(e.target.value)}
                className={inputClass}
              >
                <option value="">{t.common.selectFarmer}</option>
                {farmers
                  .filter((f) => !fieldVillageId || f.villageId === fieldVillageId)
                  .map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
              </select>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  placeholder={t.directory.fieldArea}
                  value={fieldArea}
                  onChange={(e) => setFieldArea(e.target.value)}
                  className={`${inputClass} font-mono-num`}
                />
                <select
                  value={fieldUnit}
                  onChange={(e) => setFieldUnit(e.target.value as AreaUnit)}
                  className={inputClass}
                >
                  <option value="bigha">{t.common.bigha}</option>
                  <option value="acres">{t.common.acres}</option>
                  <option value="hectares">{t.common.hectares}</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={villages.length === 0}
                className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1E6B45] hover:bg-[#14532D] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                <span>{t.directory.addField}</span>
              </button>
            </form>
          </div>

          {/* Existing Lists: Villages, Farmers, Fields */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Villages List */}
            <div className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-5 space-y-3">
              <h3 className="font-display text-base font-semibold text-[#1B2A22] dark:text-[#F6F2E7]">
                {t.directory.villages} ({villages.length})
              </h3>
              {villages.length === 0 ? (
                <p className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">{t.common.noData}</p>
              ) : (
                <div className="divide-y divide-[#EFE8D5] dark:divide-[#24352E]">
                  {villages.map((v) => (
                    <div key={v.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">{v.name}</div>
                        <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">
                          {v.block}, {v.district}
                          {v.isSample ? ` · ${t.common.sampleTag}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({type: 'village', id: v.id, label: v.name})}
                        aria-label={t.common.delete}
                        className="p-2 rounded-lg text-[#4E6056] hover:text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-[#3A1717] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Farmers List */}
            <div className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-5 space-y-3">
              <h3 className="font-display text-base font-semibold text-[#1B2A22] dark:text-[#F6F2E7]">
                {t.directory.farmers} ({farmers.length})
              </h3>
              {farmers.length === 0 ? (
                <p className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">{t.common.noData}</p>
              ) : (
                <div className="divide-y divide-[#EFE8D5] dark:divide-[#24352E]">
                  {farmers.map((f) => (
                    <div key={f.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">{f.name}</div>
                        <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">
                          {villagesMap.get(f.villageId)?.name ?? t.common.unknown}
                          {f.contactNote ? ` · ${f.contactNote}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditFarmer(f)}
                          aria-label={t.common.edit}
                          className="p-2 rounded-lg text-[#4E6056] hover:text-[#0284C7] hover:bg-[#E0F2FE]/60 dark:hover:bg-[#0C2D42] cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({type: 'farmer', id: f.id, label: f.name})}
                          aria-label={t.common.delete}
                          className="p-2 rounded-lg text-[#4E6056] hover:text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-[#3A1717] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Fields List */}
            <div className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-5 space-y-3">
              <h3 className="font-display text-base font-semibold text-[#1B2A22] dark:text-[#F6F2E7]">
                {t.directory.fields} ({fields.length})
              </h3>
              {fields.length === 0 ? (
                <p className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">{t.common.noData}</p>
              ) : (
                <div className="divide-y divide-[#EFE8D5] dark:divide-[#24352E]">
                  {fields.map((fld) => (
                    <div key={fld.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">
                          <span className="font-mono-num text-[#0369A1] dark:text-[#38BDF8]">
                            {fld.code}
                          </span>{' '}
                          · {fld.name}
                        </div>
                        <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">
                          {villagesMap.get(fld.villageId)?.name ?? t.common.unknown}
                          {fld.area ? ` · ${fld.area} ${fld.areaUnit ? t.common[fld.areaUnit] : ''}` : ''}
                          {fld.farmerId && farmersMap.get(fld.farmerId)
                            ? ` · ${farmersMap.get(fld.farmerId)?.name}`
                            : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setHistoryField(fld)}
                          aria-label={t.directory.viewHistory}
                          title={t.directory.viewHistory}
                          className="p-2 rounded-lg text-[#0284C7] hover:bg-[#E0F2FE]/70 dark:hover:bg-[#0C2D42] cursor-pointer"
                        >
                          <History className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({type: 'field', id: fld.id, label: `${fld.code} ${fld.name}`})
                          }
                          aria-label={t.common.delete}
                          className="p-2 rounded-lg text-[#4E6056] hover:text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-[#3A1717] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Field History Modal */}
      {historyField && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl bg-[#FFFFFF] dark:bg-[#16221D] border border-[#E5DCC4] dark:border-[#2A3D35] p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-xl font-bold text-[#1B2A22] dark:text-[#F6F2E7]">
                  {t.directory.historyTitle}: {historyField.code}
                </h3>
                <p className="text-xs text-[#4E6056] dark:text-[#A3B5AC] mt-0.5">
                  {historyField.name} · {villagesMap.get(historyField.villageId)?.name ?? ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryField(null)}
                className="p-2 rounded-lg text-[#4E6056] hover:bg-[#F6F0DF] dark:hover:bg-[#24332C] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {(() => {
              const fRain = rainfallRecords.filter((r) => r.fieldId === historyField.id);
              const fCrop = cropRecords.filter((c) => c.fieldId === historyField.id);
              const fSoil = fieldObservations.filter((s) => s.fieldId === historyField.id);
              if (fRain.length + fCrop.length + fSoil.length === 0) {
                return (
                  <p className="text-sm text-[#4E6056] dark:text-[#A3B5AC] py-6 text-center">
                    {t.directory.noHistory}
                  </p>
                );
              }
              return (
                <div className="space-y-4">
                  {fRain.length > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold text-[#0284C7] dark:text-[#38BDF8] mb-2">
                        {t.nav.rainfall} ({fRain.length})
                      </h4>
                      <div className="divide-y divide-[#EFE8D5] dark:divide-[#24352E] text-sm">
                        {fRain.map((r) => (
                          <div key={r.id} className="py-2 flex justify-between gap-3">
                            <span>
                              <strong className="font-mono-num">
                                {formatRainfallValue(r.amountMm, rainfallUnit, lang)}
                              </strong>{' '}
                              · {t.sources[r.source]}
                            </span>
                            <span className="font-mono-num text-xs text-[#4E6056] dark:text-[#A3B5AC]">
                              {formatLocalizedDate(r.date, lang)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {fCrop.length > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold text-[#1E6B45] dark:text-[#4ADE80] mb-2">
                        {t.nav.crops} ({fCrop.length})
                      </h4>
                      <div className="divide-y divide-[#EFE8D5] dark:divide-[#24352E] text-sm">
                        {fCrop.map((c) => (
                          <div key={c.id} className="py-2 flex justify-between gap-3">
                            <span>
                              {c.cropName} · {t.growthStages[c.growthStage]} · {t.cropConditions[c.condition]}
                            </span>
                            <span className="font-mono-num text-xs text-[#4E6056] dark:text-[#A3B5AC]">
                              {formatLocalizedDate(c.observationDate, lang)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {fSoil.length > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold text-[#B47B09] dark:text-[#F0B93E] mb-2">
                        {t.nav.soil} ({fSoil.length})
                      </h4>
                      <div className="divide-y divide-[#EFE8D5] dark:divide-[#24352E] text-sm">
                        {fSoil.map((s) => (
                          <div key={s.id} className="py-2 flex justify-between gap-3">
                            <span>
                              {t.soilConditions[s.soilCondition]}
                              {s.notes ? ` — ${s.notes}` : ''}
                            </span>
                            <span className="font-mono-num text-xs text-[#4E6056] dark:text-[#A3B5AC]">
                              {formatLocalizedDate(s.date, lang)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      )}

      <RecordMaintainerCard />

      <ConfirmDialog
        open={!!deleteTarget}
        title={t.common.confirmDeleteTitle}
        body={`${t.common.confirmDeleteBody} (${deleteTarget?.label ?? ''})`}
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
