import React, {useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {Camera, Droplets, PlusCircle, Trash2, X} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {useAgriculturalData} from '../hooks/useAgriculturalData';
import {deleteFieldObservation, deletePhoto} from '../db/services';
import {formatLocalizedDate} from '../i18n';
import {ConfirmDialog, PhotoBlobImage} from '../components/CommonUI';
import {SOIL_CONDITIONS_ORDER} from '../utils/aggregations';
import type {FieldPhoto, SoilCondition} from '../types/models';

const SOIL_BAR_LEVEL: Record<SoilCondition, {level: number; color: string}> = {
  dry: {level: 1, color: 'bg-[#D97706]'},
  slightly_moist: {level: 2, color: 'bg-[#EAB308]'},
  moist: {level: 3, color: 'bg-[#16A34A]'},
  wet: {level: 4, color: 'bg-[#0284C7]'},
  waterlogged: {level: 5, color: 'bg-[#1E40AF]'},
  not_observed: {level: 0, color: 'bg-[#94A3B8]'},
};

export const SoilPage: React.FC = () => {
  const {t, lang, notify} = useApp();
  const {villages, villagesMap, fieldsMap, fieldObservations, photos} = useAgriculturalData();

  const [villageFilter, setVillageFilter] = useState('all');
  const [conditionFilter, setConditionFilter] = useState('all');
  const [lightboxPhoto, setLightboxPhoto] = useState<FieldPhoto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{type: 'obs' | 'photo'; id: string} | null>(null);

  const filteredObs = useMemo(
    () =>
      fieldObservations.filter((s) => {
        if (villageFilter !== 'all' && s.villageId !== villageFilter) return false;
        if (conditionFilter !== 'all' && s.soilCondition !== conditionFilter) return false;
        return true;
      }),
    [fieldObservations, villageFilter, conditionFilter]
  );

  const filteredPhotos = useMemo(
    () =>
      photos.filter((p) => {
        if (villageFilter !== 'all' && p.villageId !== villageFilter) return false;
        return true;
      }),
    [photos, villageFilter]
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.type === 'obs') await deleteFieldObservation(deleteTarget.id);
      if (deleteTarget.type === 'photo') {
        await deletePhoto(deleteTarget.id);
        if (lightboxPhoto?.id === deleteTarget.id) setLightboxPhoto(null);
      }
      notify(t.common.deletedSuccess);
    } catch {
      notify(t.common.errorGeneric, 'error');
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1B2A22] dark:text-[#F6F2E7]">
            {t.soil.title}
          </h1>
          <p className="text-sm text-[#4E6056] dark:text-[#A3B5AC] mt-1">{t.soil.subtitle}</p>
        </div>
        <Link
          to="/add?tab=soil"
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold transition-colors whitespace-nowrap"
        >
          <PlusCircle className="w-4 h-4" />
          <span>{t.soil.addEntry}</span>
        </Link>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 items-center">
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
          value={conditionFilter}
          onChange={(e) => setConditionFilter(e.target.value)}
          className="min-h-[42px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] px-3 text-sm"
        >
          <option value="all">{t.soil.conditionLabel}: {t.common.all}</option>
          {SOIL_CONDITIONS_ORDER.map((sc) => (
            <option key={sc} value={sc}>
              {t.soilConditions[sc]}
            </option>
          ))}
        </select>

        <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">{t.addRecord.noLabNote}</div>
      </div>

      {/* Soil Historical Timeline */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-semibold text-[#1B2A22] dark:text-[#F6F2E7] flex items-center gap-2">
          <Droplets className="w-5 h-5 text-[#0284C7] dark:text-[#38BDF8]" />
          <span>{t.soil.timeline}</span>
        </h2>

        {filteredObs.length === 0 ? (
          <div className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-8 text-center text-sm text-[#4E6056] dark:text-[#A3B5AC]">
            {t.common.noData}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredObs.map((obs) => {
              const visual = SOIL_BAR_LEVEL[obs.soilCondition];
              const attachedPhotos = photos.filter((p) => p.observationId === obs.id);
              return (
                <div
                  key={obs.id}
                  className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">
                        <span className="font-mono-num">{formatLocalizedDate(obs.date, lang)}</span> ·{' '}
                        {villagesMap.get(obs.villageId)?.name ?? t.common.unknown} ·{' '}
                        <span className="font-mono-num">{fieldsMap.get(obs.fieldId)?.code ?? '—'}</span>
                        {obs.isSample ? ` · ${t.common.sampleTag}` : ''}
                      </div>
                      <div className="font-display text-lg font-semibold text-[#1B2A22] dark:text-[#F6F2E7] mt-0.5">
                        {t.soilConditions[obs.soilCondition]}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({type: 'obs', id: obs.id})}
                      aria-label={t.common.delete}
                      className="p-2 rounded-lg text-[#4E6056] hover:text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-[#3A1717] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Visual 5-segment observational moisture meter */}
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    {[1, 2, 3, 4, 5].map((step) => (
                      <div
                        key={step}
                        className={`h-2 flex-1 rounded-full ${
                          step <= visual.level
                            ? visual.color
                            : 'bg-[#EFE8D5] dark:bg-[#24352E]'
                        }`}
                      />
                    ))}
                  </div>

                  {obs.notes && (
                    <p className="text-xs text-[#4E6056] dark:text-[#A3B5AC] leading-relaxed">
                      {obs.notes}
                    </p>
                  )}

                  {attachedPhotos.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {attachedPhotos.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setLightboxPhoto(p)}
                          className="rounded-xl overflow-hidden border border-[#E5DCC4] dark:border-[#2A3D35] hover:opacity-90 transition-opacity cursor-pointer"
                        >
                          <PhotoBlobImage
                            blob={p.blob}
                            alt={p.caption ?? 'Field observation photo'}
                            className="w-20 h-16 object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Field Photo Diary Gallery */}
      <section className="space-y-4 border-t border-[#E5DCC4] dark:border-[#2A3D35] pt-8">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="font-display text-xl font-semibold text-[#1B2A22] dark:text-[#F6F2E7] flex items-center gap-2">
            <Camera className="w-5 h-5 text-[#B47B09] dark:text-[#F0B93E]" />
            <span>
              {t.soil.photoGallery} ({filteredPhotos.length})
            </span>
          </h2>
          <span className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">{t.soil.photoHint}</span>
        </div>

        {filteredPhotos.length === 0 ? (
          <div className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-8 text-center text-sm text-[#4E6056] dark:text-[#A3B5AC]">
            {t.soil.noPhotos}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredPhotos.map((photo) => (
              <div
                key={photo.id}
                className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] overflow-hidden flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => setLightboxPhoto(photo)}
                  className="aspect-4/3 w-full overflow-hidden bg-[#F6F0DF] dark:bg-[#1D2C26] cursor-pointer"
                >
                  <PhotoBlobImage
                    blob={photo.blob}
                    alt={photo.caption ?? 'Field photograph'}
                    className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-200"
                  />
                </button>
                <div className="p-4 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">
                      <span className="font-mono-num">{formatLocalizedDate(photo.date, lang)}</span> ·{' '}
                      {villagesMap.get(photo.villageId)?.name ?? t.common.unknown} ·{' '}
                      <span className="font-mono-num">{fieldsMap.get(photo.fieldId)?.code ?? ''}</span>
                    </div>
                    <p className="text-sm font-medium text-[#1B2A22] dark:text-[#F6F2E7] mt-1 line-clamp-2">
                      {photo.caption || (photo.isSample ? t.common.sampleTag : t.soil.photoGallery)}
                    </p>
                    <div className="text-[11px] font-mono-num text-[#4E6056] dark:text-[#A3B5AC] mt-1">
                      {Math.max(1, Math.round(photo.sizeBytes / 1024))} KB
                      {photo.isSample ? ` · ${t.common.sampleTag}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget({type: 'photo', id: photo.id})}
                    aria-label={t.soil.deletePhoto}
                    className="p-2 rounded-lg text-[#4E6056] hover:text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-[#3A1717] cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Photo Lightbox Modal */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
          onClick={() => setLightboxPhoto(null)}
        >
          <div
            className="max-w-3xl w-full rounded-2xl overflow-hidden bg-[#FFFFFF] dark:bg-[#16221D] border border-[#E5DCC4] dark:border-[#2A3D35] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#E5DCC4] dark:border-[#2A3D35]">
              <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">
                <span className="font-mono-num">{formatLocalizedDate(lightboxPhoto.date, lang)}</span> ·{' '}
                {villagesMap.get(lightboxPhoto.villageId)?.name ?? ''} ·{' '}
                {fieldsMap.get(lightboxPhoto.fieldId)?.code ?? ''}
              </div>
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                className="p-1.5 rounded-lg text-[#4E6056] hover:bg-[#FAF3DE] dark:hover:bg-[#1D2C26] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-black flex items-center justify-center max-h-[68vh]">
              <PhotoBlobImage
                blob={lightboxPhoto.blob}
                alt={lightboxPhoto.caption ?? 'Field photo'}
                className="max-h-[68vh] w-auto object-contain"
              />
            </div>
            {lightboxPhoto.caption && (
              <div className="p-4 text-sm text-[#1B2A22] dark:text-[#F6F2E7]">
                {lightboxPhoto.caption}
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title={t.common.confirmDeleteTitle}
        body={t.common.confirmDeleteBody}
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
