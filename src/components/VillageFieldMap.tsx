import React, {useMemo, useState} from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import {AlertCircle, Droplets, Layers, MapPin, Sprout} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {formatRainfallValue} from '../i18n';
import type {CropRecord, FieldObservation, RainfallRecord, Village} from '../types/models';
import type {CropWaterStressReport, WaterStressStatus} from '../utils/waterStress';

interface VillageFieldMapProps {
  villages: Village[];
  rainfallRecords: RainfallRecord[];
  fieldObservations: FieldObservation[];
  cropRecords: CropRecord[];
  waterStressReport: CropWaterStressReport;
  selectedVillageId?: string;
  onSelectVillage?: (villageId: string) => void;
}

interface VillageMapNode {
  villageId: string;
  name: string;
  position: {lat: number; lng: number};
  totalRainfallMm: number;
  recentRainEntries: number;
  cropCount: number;
  latestSoilLabel: string;
  stressScore: number;
  status: WaterStressStatus;
  isSample: boolean;
}

const TAPAN_BLOCK_CENTER = {lat: 25.2917, lng: 88.5567};

// Village-level centroids in Tapan Block, Dakshin Dinajpur (privacy-preserving — never individual farmer plots)
const KNOWN_TAPAN_CENTROIDS: Record<string, {lat: number; lng: number}> = {
  tapan: {lat: 25.2917, lng: 88.5567},
  malancha: {lat: 25.3182, lng: 88.5314},
  gophanagar: {lat: 25.2684, lng: 88.5842},
  'rampara chenchra': {lat: 25.259, lng: 88.5235},
  rampara: {lat: 25.259, lng: 88.5235},
  gurail: {lat: 25.331, lng: 88.574},
  dipkhanda: {lat: 25.247, lng: 88.569},
  chandratal: {lat: 25.302, lng: 88.504},
};

function resolveVillageCentroid(name: string, index: number): {lat: number; lng: number} {
  const key = name.trim().toLowerCase();
  if (KNOWN_TAPAN_CENTROIDS[key]) {
    return KNOWN_TAPAN_CENTROIDS[key];
  }
  for (const [k, coords] of Object.entries(KNOWN_TAPAN_CENTROIDS)) {
    if (key.includes(k)) return coords;
  }
  const angle = (index * 137.5 * Math.PI) / 180;
  const radius = 0.025 + (index % 3) * 0.012;
  return {
    lat: Number((TAPAN_BLOCK_CENTER.lat + Math.sin(angle) * radius).toFixed(5)),
    lng: Number((TAPAN_BLOCK_CENTER.lng + Math.cos(angle) * radius).toFixed(5)),
  };
}

function getPinColors(status: WaterStressStatus): {
  background: string;
  borderColor: string;
  glyphColor: string;
} {
  switch (status) {
    case 'critical':
      return {background: '#DC2626', borderColor: '#7F1D1D', glyphColor: '#FFFFFF'};
    case 'drought_stress':
      return {background: '#EA580C', borderColor: '#7C2D12', glyphColor: '#FFFFFF'};
    case 'excess_water':
      return {background: '#0284C7', borderColor: '#075985', glyphColor: '#FFFFFF'};
    case 'watch':
      return {background: '#D97706', borderColor: '#78350F', glyphColor: '#FFFFFF'};
    case 'optimal':
      return {background: '#16A34A', borderColor: '#14532D', glyphColor: '#FFFFFF'};
    default:
      return {background: '#475569', borderColor: '#1E293B', glyphColor: '#FFFFFF'};
  }
}

interface VillageMarkerItemProps {
  node: VillageMapNode;
  isSelected: boolean;
  onSelect: (id: string | null) => void;
  onFilterVillage?: (villageId: string) => void;
}

const VillageMarkerItem: React.FC<VillageMarkerItemProps> = ({
  node,
  isSelected,
  onSelect,
  onFilterVillage,
}) => {
  const {lang, rainfallUnit} = useApp();
  const [markerRef, marker] = useAdvancedMarkerRef();
  const pin = getPinColors(node.status);

  const statusText =
    lang === 'bn'
      ? node.status === 'critical'
        ? 'জরুরি চাপ'
        : node.status === 'drought_stress'
          ? 'শুষ্ক চাপ'
          : node.status === 'excess_water'
            ? 'জলাবদ্ধতা'
            : node.status === 'watch'
              ? 'নজরদারি'
              : 'অনুকূল'
      : node.status === 'critical'
        ? 'Critical Stress'
        : node.status === 'drought_stress'
          ? 'Moisture Deficit'
          : node.status === 'excess_water'
            ? 'Waterlogging'
            : node.status === 'watch'
              ? 'Watch'
              : 'Optimal';

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={node.position}
        title={`${node.name} — ${statusText}`}
        onClick={() => onSelect(isSelected ? null : node.villageId)}
      >
        <Pin
          background={pin.background}
          borderColor={pin.borderColor}
          glyphColor={pin.glyphColor}
          scale={isSelected ? 1.25 : 1.05}
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={270}
          onCloseClick={() => onSelect(null)}
        >
          <div className="p-1 text-[#1B2A22] space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-bold text-sm leading-tight">{node.name}</div>
                <div className="text-[11px] text-[#4E6056]">
                  Tapan Block, Dakshin Dinajpur
                </div>
              </div>
              <span
                className="px-2 py-0.5 rounded text-[10px] font-bold text-white shrink-0"
                style={{backgroundColor: pin.background}}
              >
                {statusText}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-[11px] bg-[#FAF6EA] rounded-lg p-2">
              <div>
                <div className="text-[#4E6056]">{lang === 'bn' ? 'মোট বৃষ্টি' : 'Rainfall'}</div>
                <div className="font-bold">
                  {formatRainfallValue(node.totalRainfallMm, rainfallUnit, lang)}
                </div>
              </div>
              <div>
                <div className="text-[#4E6056]">{lang === 'bn' ? 'জল-চাপ' : 'Stress Index'}</div>
                <div className="font-bold">{node.stressScore}/100</div>
              </div>
              <div>
                <div className="text-[#4E6056]">{lang === 'bn' ? 'সর্বশেষ মাটি' : 'Latest Soil'}</div>
                <div className="font-bold">{node.latestSoilLabel}</div>
              </div>
              <div>
                <div className="text-[#4E6056]">{lang === 'bn' ? 'ফসল লগ' : 'Crop Logs'}</div>
                <div className="font-bold">{node.cropCount}</div>
              </div>
            </div>

            {onFilterVillage && (
              <button
                type="button"
                onClick={() => onFilterVillage(node.villageId)}
                className="w-full py-1.5 px-2.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold cursor-pointer transition-colors"
              >
                {lang === 'bn' ? 'এই গ্রামের তথ্য ফিল্টার করুন' : 'Filter Dashboard by Village'}
              </button>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
};

export const VillageFieldMap: React.FC<VillageFieldMapProps> = ({
  villages,
  rainfallRecords,
  fieldObservations,
  cropRecords,
  waterStressReport,
  selectedVillageId,
  onSelectVillage,
}) => {
  const {t, lang} = useApp();
  const [openMarkerId, setOpenMarkerId] = useState<string | null>(null);
  const [mapTypeId, setMapTypeId] = useState<'terrain' | 'hybrid' | 'roadmap'>('terrain');

  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  const nodes = useMemo<VillageMapNode[]>(() => {
    const list = villages.length > 0 ? villages : [];
    return list.map((v, idx) => {
      const vRain = rainfallRecords.filter((r) => r.villageId === v.id);
      const totalRainfallMm = Math.round(vRain.reduce((s, r) => s + r.amountMm, 0) * 10) / 10;

      const vSoil = [...fieldObservations]
        .filter((s) => s.villageId === v.id)
        .sort((a, b) => b.date.localeCompare(a.date));
      const latestSoilLabel = vSoil[0]
        ? t.soilConditions[vSoil[0].soilCondition]
        : t.common.unknown;

      const vCrops = cropRecords.filter((c) => c.villageId === v.id);

      const vPlots = waterStressReport.plotAssessments.filter((p) => p.villageId === v.id);
      const worstPlot = vPlots[0];

      return {
        villageId: v.id,
        name: v.name,
        position: resolveVillageCentroid(v.name, idx),
        totalRainfallMm,
        recentRainEntries: vRain.length,
        cropCount: vCrops.length,
        latestSoilLabel,
        stressScore: worstPlot?.stressScore ?? 0,
        status: worstPlot?.status ?? (vRain.length > 0 ? 'optimal' : 'none'),
        isSample: v.isSample,
      };
    });
  }, [villages, rainfallRecords, fieldObservations, cropRecords, waterStressReport, t]);

  return (
    <section className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#1B2A22] dark:text-[#F6F2E7] flex items-center gap-2">
            <MapPin className="w-5 h-5 text-[#0284C7] dark:text-[#38BDF8]" />
            <span>
              {lang === 'bn'
                ? 'তপন ব্লক গ্রামভিত্তিক জল-চাপ ও বৃষ্টিপাত মানচিত্র'
                : 'Tapan Block Live Village Water-Stress & Rainfall Map'}
            </span>
          </h2>
          <p className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">
            {lang === 'bn'
              ? 'কৃষকের গোপনীয়তা রক্ষায় গ্রাম-স্তরের আনুমানিক কেন্দ্রবিন্দু দেখানো হয়েছে। প্রতিটি পিনে ক্লিক করে বিস্তারিত দেখুন।'
              : 'Displays privacy-safe village centroids color-coded by live water-stress score. Click any pin to inspect rainfall and soil status.'}
          </p>
        </div>

        {/* Map Layer Toggle */}
        <div className="inline-flex p-1 rounded-xl bg-[#FAF6EA] dark:bg-[#1D2C26] border border-[#E5DCC4] dark:border-[#2A3D35] self-start">
          {(
            [
              {id: 'terrain', labelEn: 'Terrain', labelBn: 'ভূপ্রকৃতি'},
              {id: 'hybrid', labelEn: 'Satellite', labelBn: 'স্যাটেলাইট'},
              {id: 'roadmap', labelEn: 'Road', labelBn: 'সড়ক'},
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setMapTypeId(mode.id)}
              className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                mapTypeId === mode.id
                  ? 'bg-[#FFFFFF] dark:bg-[#24332C] text-[#0369A1] dark:text-[#38BDF8] shadow-xs'
                  : 'text-[#4E6056] dark:text-[#A3B5AC]'
              }`}
            >
              {lang === 'bn' ? mode.labelBn : mode.labelEn}
            </button>
          ))}
        </div>
      </div>

      {/* Legend Bar */}
      <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#4E6056] dark:text-[#A3B5AC]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A]" />
          {lang === 'bn' ? 'অনুকূল' : 'Optimal'}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#D97706]" />
          {lang === 'bn' ? 'নজরদারি' : 'Watch'}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#EA580C]" />
          {lang === 'bn' ? 'শুষ্ক চাপ' : 'Drought Stress'}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7]" />
          {lang === 'bn' ? 'জলাবদ্ধতা' : 'Waterlogged'}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]" />
          {lang === 'bn' ? 'জরুরি চাপ' : 'Critical'}
        </span>
      </div>

      {/* Map Canvas Container — explicit CSS height */}
      {!apiKey ? (
        <div className="h-[340px] rounded-xl border border-dashed border-[#D49B1A]/60 bg-[#FAF6EA] dark:bg-[#1D2C26] flex flex-col items-center justify-center p-6 text-center space-y-2">
          <AlertCircle className="w-7 h-7 text-[#B47B09] dark:text-[#F0B93E]" />
          <p className="text-sm font-semibold text-[#1B2A22] dark:text-[#F6F2E7]">
            {lang === 'bn'
              ? 'Google Maps API কী অনুপস্থিত'
              : 'Google Maps API Key Not Found'}
          </p>
          <p className="text-xs text-[#4E6056] dark:text-[#A3B5AC] max-w-md">
            {lang === 'bn'
              ? 'মানচিত্র প্রদর্শনের জন্য VITE_GOOGLE_MAPS_API_KEY কনফিগার করা প্রয়োজন।'
              : 'Ensure VITE_GOOGLE_MAPS_API_KEY is configured in your environment to load the interactive Tapan Block map.'}
          </p>
        </div>
      ) : (
        <div className="h-[300px] sm:h-[400px] lg:h-[430px] w-full rounded-xl overflow-hidden border border-[#E5DCC4] dark:border-[#2A3D35]">
          <APIProvider apiKey={apiKey} language={lang} region="IN">
            <GoogleMap
              defaultCenter={TAPAN_BLOCK_CENTER}
              defaultZoom={12}
              mapId="DEMO_MAP_ID"
              mapTypeId={mapTypeId}
              gestureHandling="cooperative"
              streetViewControl={false}
              fullscreenControl={true}
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            >
              {nodes.map((node) => (
                <VillageMarkerItem
                  key={node.villageId}
                  node={node}
                  isSelected={
                    openMarkerId === node.villageId ||
                    (!openMarkerId && selectedVillageId === node.villageId)
                  }
                  onSelect={(id) => setOpenMarkerId(id)}
                  onFilterVillage={onSelectVillage}
                />
              ))}
            </GoogleMap>
          </APIProvider>
        </div>
      )}

      {/* Quick Village Selection Strip below Map */}
      {nodes.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
          {nodes.map((node) => {
            const active = selectedVillageId === node.villageId || openMarkerId === node.villageId;
            return (
              <button
                key={node.villageId}
                type="button"
                onClick={() => setOpenMarkerId(node.villageId)}
                className={`text-left rounded-xl border p-2.5 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#0284C7] bg-[#E0F2FE]/60 dark:bg-[#0C2D42]'
                    : 'border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FAF6EA] dark:bg-[#1D2C26] hover:border-[#0284C7]/60'
                }`}
              >
                <div className="text-xs font-bold text-[#1B2A22] dark:text-[#F6F2E7] truncate">
                  {node.name}
                </div>
                <div className="mt-1 flex items-center gap-2 text-[11px] text-[#4E6056] dark:text-[#A3B5AC]">
                  <span className="inline-flex items-center gap-0.5 font-mono-num">
                    <Droplets className="w-3 h-3 text-[#0284C7]" />
                    {node.totalRainfallMm}mm
                  </span>
                  <span className="inline-flex items-center gap-0.5 font-mono-num">
                    <Layers className="w-3 h-3 text-[#B47B09]" />
                    {node.stressScore}
                  </span>
                  <span className="inline-flex items-center gap-0.5 font-mono-num">
                    <Sprout className="w-3 h-3 text-[#16A34A]" />
                    {node.cropCount}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};
