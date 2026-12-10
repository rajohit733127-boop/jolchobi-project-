import {db} from './database';
import {setSetting} from './services';
import type {
  CropRecord,
  Farmer,
  FieldObservation,
  FieldPhoto,
  FieldPlot,
  RainfallRecord,
  Village,
} from '../types/models';

const SAMPLE_IMG_SOIL = '/src/assets/images/sample_paddy_soil_1796887829389.jpg';
const SAMPLE_IMG_GAUGE = '/src/assets/images/field_rain_gauge_1796887815144.jpg';

function daysAgoIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

async function fetchImageAsBlob(url: string): Promise<Blob | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await res.blob();
  } catch {
    return null;
  }
}

export async function clearSampleData(): Promise<void> {
  await db.transaction(
    'rw',
    [db.villages, db.farmers, db.fields, db.rainfallRecords, db.cropRecords, db.fieldObservations, db.photos, db.auditLogs, db.settings],
    async () => {
      await db.villages.filter((r) => r.isSample).delete();
      await db.farmers.filter((r) => r.isSample).delete();
      await db.fields.filter((r) => r.isSample).delete();
      await db.rainfallRecords.filter((r) => r.isSample).delete();
      await db.cropRecords.filter((r) => r.isSample).delete();
      await db.fieldObservations.filter((r) => r.isSample).delete();
      await db.photos.filter((r) => r.isSample).delete();
      await setSetting('showSampleData', 'false');
    }
  );
}

export async function seedSampleData(): Promise<void> {
  const ts = new Date().toISOString();

  const villages: Village[] = [
    {id: 'smp_vil_tapan', name: 'Tapan', block: 'Tapan', district: 'Dakshin Dinajpur', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_vil_malancha', name: 'Malancha', block: 'Tapan', district: 'Dakshin Dinajpur', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_vil_gophanagar', name: 'Gophanagar', block: 'Tapan', district: 'Dakshin Dinajpur', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_vil_rampara', name: 'Rampara Chenchra', block: 'Tapan', district: 'Dakshin Dinajpur', isSample: true, createdAt: ts, updatedAt: ts},
  ];

  const farmers: Farmer[] = [
    {id: 'smp_frm_1', name: 'S. Barman (Sample)', villageId: 'smp_vil_tapan', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_frm_2', name: 'R. Mahato (Sample)', villageId: 'smp_vil_malancha', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_frm_3', name: 'M. Sarkar (Sample)', villageId: 'smp_vil_gophanagar', isSample: true, createdAt: ts, updatedAt: ts},
  ];

  const fields: FieldPlot[] = [
    {id: 'smp_fld_1', villageId: 'smp_vil_tapan', farmerId: 'smp_frm_1', code: 'TPN-A1', name: 'East Canal Lowland (Sample)', area: 2.5, areaUnit: 'bigha', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_fld_2', villageId: 'smp_vil_tapan', farmerId: 'smp_frm_1', code: 'TPN-B3', name: 'North Bund Plot (Sample)', area: 1.8, areaUnit: 'bigha', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_fld_3', villageId: 'smp_vil_malancha', farmerId: 'smp_frm_2', code: 'MLN-02', name: 'School Road Upland (Sample)', area: 3.0, areaUnit: 'bigha', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_fld_4', villageId: 'smp_vil_gophanagar', farmerId: 'smp_frm_3', code: 'GPN-05', name: 'Beel Edge Plot (Sample)', area: 2.2, areaUnit: 'bigha', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_fld_5', villageId: 'smp_vil_rampara', code: 'RMP-01', name: 'South Tank Plot (Sample)', area: 1.5, areaUnit: 'bigha', isSample: true, createdAt: ts, updatedAt: ts},
  ];

  // Realistic multi-week rainfall records with intentional unrecorded days (missing != zero)
  const rainfallRecords: RainfallRecord[] = [
    {id: 'smp_rn_01', date: daysAgoIso(45), villageId: 'smp_vil_tapan', fieldId: 'smp_fld_1', amountMm: 22.4, source: 'rain_gauge', notes: 'Morning rain gauge reading (Sample)', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_rn_02', date: daysAgoIso(41), villageId: 'smp_vil_malancha', fieldId: 'smp_fld_3', amountMm: 18.0, source: 'farmer_estimated', notes: 'Steady afternoon shower (Sample)', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_rn_03', date: daysAgoIso(36), villageId: 'smp_vil_tapan', fieldId: 'smp_fld_1', amountMm: 46.5, source: 'rain_gauge', notes: 'Heavy overnight monsoon spell (Sample)', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_rn_04', date: daysAgoIso(36), villageId: 'smp_vil_gophanagar', fieldId: 'smp_fld_4', amountMm: 52.0, source: 'rain_gauge', notes: 'Standing water near bund (Sample)', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_rn_05', date: daysAgoIso(30), villageId: 'smp_vil_tapan', fieldId: 'smp_fld_2', amountMm: 11.2, source: 'rain_gauge', notes: 'Light evening drizzle (Sample)', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_rn_06', date: daysAgoIso(26), villageId: 'smp_vil_malancha', fieldId: 'smp_fld_3', amountMm: 6.5, source: 'reported_other', notes: 'Reported by village volunteer (Sample)', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_rn_07', date: daysAgoIso(21), villageId: 'smp_vil_tapan', fieldId: 'smp_fld_1', amountMm: 0.0, source: 'rain_gauge', notes: 'Verified dry day — empty gauge (Sample)', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_rn_08', date: daysAgoIso(18), villageId: 'smp_vil_gophanagar', fieldId: 'smp_fld_4', amountMm: 31.8, source: 'rain_gauge', notes: 'Two-hour squall (Sample)', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_rn_09', date: daysAgoIso(15), villageId: 'smp_vil_tapan', fieldId: 'smp_fld_1', amountMm: 28.6, source: 'rain_gauge', notes: 'Clear gauge reading at 8:00 AM (Sample)', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_rn_10', date: daysAgoIso(14), villageId: 'smp_vil_malancha', fieldId: 'smp_fld_3', amountMm: 24.0, source: 'farmer_estimated', notes: 'Moderate rain across upland (Sample)', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_rn_11', date: daysAgoIso(11), villageId: 'smp_vil_tapan', fieldId: 'smp_fld_2', amountMm: 14.5, source: 'rain_gauge', notes: 'Passing showers (Sample)', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_rn_12', date: daysAgoIso(9), villageId: 'smp_vil_rampara', fieldId: 'smp_fld_5', amountMm: 19.0, source: 'reported_other', notes: 'Single village report (Sample)', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_rn_13', date: daysAgoIso(7), villageId: 'smp_vil_gophanagar', fieldId: 'smp_fld_4', amountMm: 42.2, source: 'rain_gauge', notes: 'Heavy rainfall; drainage channel full (Sample)', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_rn_14', date: daysAgoIso(5), villageId: 'smp_vil_tapan', fieldId: 'smp_fld_1', amountMm: 16.8, source: 'rain_gauge', notes: 'Gauge verified after rain (Sample)', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_rn_15', date: daysAgoIso(4), villageId: 'smp_vil_malancha', fieldId: 'smp_fld_3', amountMm: 9.0, source: 'farmer_estimated', notes: 'Brief afternoon rain (Sample)', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_rn_16', date: daysAgoIso(2), villageId: 'smp_vil_tapan', fieldId: 'smp_fld_1', amountMm: 12.4, source: 'rain_gauge', notes: 'Morning rain gauge log (Sample)', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_rn_17', date: daysAgoIso(1), villageId: 'smp_vil_gophanagar', fieldId: 'smp_fld_4', amountMm: 8.5, source: 'farmer_estimated', notes: 'Light drizzle (Sample)', isSample: true, createdAt: ts, updatedAt: ts},
  ];

  const cropRecords: CropRecord[] = [
    {id: 'smp_cr_01', villageId: 'smp_vil_tapan', fieldId: 'smp_fld_1', category: 'paddy', cropName: 'Aman Paddy', variety: 'Swarna (MTU-7029)', sowingDate: daysAgoIso(55), growthStage: 'seedling', observationDate: daysAgoIso(35), condition: 'normal', notes: 'Uniform transplanting height (Sample)', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_cr_02', villageId: 'smp_vil_tapan', fieldId: 'smp_fld_1', category: 'paddy', cropName: 'Aman Paddy', variety: 'Swarna (MTU-7029)', sowingDate: daysAgoIso(55), growthStage: 'vegetative', observationDate: daysAgoIso(15), condition: 'normal', notes: 'Active tillering observed (Sample)', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_cr_03', villageId: 'smp_vil_tapan', fieldId: 'smp_fld_1', category: 'paddy', cropName: 'Aman Paddy', variety: 'Swarna (MTU-7029)', sowingDate: daysAgoIso(55), growthStage: 'flowering', observationDate: daysAgoIso(2), condition: 'normal', notes: 'Panicle emergence steady (Sample)', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_cr_04', villageId: 'smp_vil_malancha', fieldId: 'smp_fld_3', category: 'paddy', cropName: 'Aman Paddy', variety: 'Ranjit', sowingDate: daysAgoIso(48), growthStage: 'vegetative', observationDate: daysAgoIso(12), condition: 'yellowing', notes: 'Mild leaf yellowing on northern edge (Sample)', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_cr_05', villageId: 'smp_vil_malancha', fieldId: 'smp_fld_3', category: 'paddy', cropName: 'Aman Paddy', variety: 'Ranjit', sowingDate: daysAgoIso(48), growthStage: 'vegetative', observationDate: daysAgoIso(4), condition: 'slow_growth', notes: 'Slightly shorter canopy after dry spell (Sample)', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_cr_06', villageId: 'smp_vil_gophanagar', fieldId: 'smp_fld_4', category: 'paddy', cropName: 'Aman Paddy', variety: 'Swarna Sub-1', sowingDate: daysAgoIso(52), growthStage: 'vegetative', observationDate: daysAgoIso(7), condition: 'waterlogging', notes: 'Standing water depth above bund corner (Sample)', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_cr_07', villageId: 'smp_vil_tapan', fieldId: 'smp_fld_2', category: 'vegetables', cropName: 'Brinjal & Ridge Gourd', variety: 'Local', sowingDate: daysAgoIso(40), growthStage: 'flowering', observationDate: daysAgoIso(6), condition: 'wilting', notes: 'Midday leaf droop on raised beds (Sample)', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_cr_08', villageId: 'smp_vil_rampara', fieldId: 'smp_fld_5', category: 'jute', cropName: 'Tossa Jute', variety: 'JRO-524', sowingDate: daysAgoIso(65), growthStage: 'harvesting', observationDate: daysAgoIso(3), condition: 'normal', notes: 'Ready for cutting (Sample)', isSample: true, createdAt: ts, updatedAt: ts},
  ];

  const soilBlob = await fetchImageAsBlob(SAMPLE_IMG_SOIL);
  const gaugeBlob = await fetchImageAsBlob(SAMPLE_IMG_GAUGE);

  const photos: FieldPhoto[] = [];
  if (soilBlob) {
    photos.push({
      id: 'smp_pho_1',
      observationId: 'smp_obs_01',
      fieldId: 'smp_fld_1',
      villageId: 'smp_vil_tapan',
      date: daysAgoIso(2),
      caption: 'Sample photo: Moist alluvial soil after morning rain in Tapan plot',
      mimeType: soilBlob.type || 'image/jpeg',
      sizeBytes: soilBlob.size,
      blob: soilBlob,
      isSample: true,
      createdAt: ts,
    });
  }
  if (gaugeBlob) {
    photos.push({
      id: 'smp_pho_2',
      observationId: 'smp_obs_03',
      fieldId: 'smp_fld_4',
      villageId: 'smp_vil_gophanagar',
      date: daysAgoIso(7),
      caption: 'Sample photo: Rain gauge check beside paddy bund in Gophanagar',
      mimeType: gaugeBlob.type || 'image/jpeg',
      sizeBytes: gaugeBlob.size,
      blob: gaugeBlob,
      isSample: true,
      createdAt: ts,
    });
  }

  const fieldObservations: FieldObservation[] = [
    {id: 'smp_obs_01', date: daysAgoIso(2), villageId: 'smp_vil_tapan', fieldId: 'smp_fld_1', soilCondition: 'moist', notes: 'Even moisture across paddy plot (Sample)', photoIds: soilBlob ? ['smp_pho_1'] : [], isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_obs_02', date: daysAgoIso(4), villageId: 'smp_vil_malancha', fieldId: 'smp_fld_3', soilCondition: 'dry', notes: 'Surface cracks forming on upland corner (Sample)', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_obs_03', date: daysAgoIso(7), villageId: 'smp_vil_gophanagar', fieldId: 'smp_fld_4', soilCondition: 'waterlogged', notes: 'Excess water after 42.2 mm shower (Sample)', photoIds: gaugeBlob ? ['smp_pho_2'] : [], isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_obs_04', date: daysAgoIso(11), villageId: 'smp_vil_tapan', fieldId: 'smp_fld_2', soilCondition: 'slightly_moist', notes: 'Topsoil drying between showers (Sample)', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_obs_05', date: daysAgoIso(15), villageId: 'smp_vil_tapan', fieldId: 'smp_fld_1', soilCondition: 'wet', notes: 'Saturated topsoil after 28.6 mm rain (Sample)', isSample: true, createdAt: ts, updatedAt: ts},
    {id: 'smp_obs_06', date: daysAgoIso(21), villageId: 'smp_vil_malancha', fieldId: 'smp_fld_3', soilCondition: 'dry', notes: 'Dry topsoil during rain gap (Sample)', isSample: true, createdAt: ts, updatedAt: ts},
  ];

  await db.transaction(
    'rw',
    [db.villages, db.farmers, db.fields, db.rainfallRecords, db.cropRecords, db.fieldObservations, db.photos, db.settings, db.auditLogs],
    async () => {
      await db.villages.bulkPut(villages);
      await db.farmers.bulkPut(farmers);
      await db.fields.bulkPut(fields);
      await db.rainfallRecords.bulkPut(rainfallRecords);
      await db.cropRecords.bulkPut(cropRecords);
      await db.fieldObservations.bulkPut(fieldObservations);
      if (photos.length > 0) {
        await db.photos.bulkPut(photos);
      }
      await setSetting('showSampleData', 'true');
      await db.auditLogs.put({
        id: `log_seed_${Date.now()}`,
        entityType: 'system',
        entityId: 'sample_data',
        action: 'seed',
        summary: 'Loaded Tapan Block sample demonstration dataset',
        timestamp: ts,
      });
    }
  );
}

export async function resetSampleData(): Promise<void> {
  await clearSampleData();
  await seedSampleData();
}
