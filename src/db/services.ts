import {db} from './database';
import type {
  AreaUnit,
  AuditLog,
  CropCategory,
  CropCondition,
  CropRecord,
  Farmer,
  FieldObservation,
  FieldPhoto,
  FieldPlot,
  GrowthStage,
  RainfallRecord,
  RainfallSource,
  SoilCondition,
  Village,
} from '../types/models';

export function createId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 12)
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}_${rand}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

export function todayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function assertIsoDate(date: string, fieldName: string): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error(`Invalid date format for ${fieldName}. Expected YYYY-MM-DD.`);
  }
}

async function logAudit(
  entityType: AuditLog['entityType'],
  entityId: string,
  action: AuditLog['action'],
  summary?: string
): Promise<void> {
  const ts = nowIso();
  await db.auditLogs.put({
    id: createId('log'),
    entityType,
    entityId,
    action,
    summary,
    timestamp: ts,
  });
  if (action !== 'export' && entityType !== 'system') {
    await setSetting('lastModifiedAt', ts);
  }
}

export async function getSetting(key: string): Promise<string | undefined> {
  const row = await db.settings.get(key);
  return row?.value;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await db.settings.put({
    key,
    value,
    updatedAt: nowIso(),
  });
}

// ---------- VILLAGES ----------
export async function saveVillage(input: {
  id?: string;
  name: string;
  block?: string;
  district?: string;
  isSample?: boolean;
}): Promise<Village> {
  const trimmed = input.name.trim();
  if (!trimmed) throw new Error('Village name is required.');
  const ts = nowIso();
  const existing = input.id ? await db.villages.get(input.id) : undefined;
  const record: Village = {
    id: existing?.id ?? input.id ?? createId('vil'),
    name: trimmed,
    block: (input.block ?? 'Tapan').trim() || 'Tapan',
    district: (input.district ?? 'Dakshin Dinajpur').trim() || 'Dakshin Dinajpur',
    isSample: existing?.isSample ?? input.isSample ?? false,
    createdAt: existing?.createdAt ?? ts,
    updatedAt: ts,
  };
  await db.villages.put(record);
  await logAudit('village', record.id, existing ? 'update' : 'create', record.name);
  return record;
}

export async function deleteVillage(id: string): Promise<void> {
  await db.transaction(
    'rw',
    [db.villages, db.farmers, db.fields, db.rainfallRecords, db.cropRecords, db.fieldObservations, db.photos, db.auditLogs, db.settings],
    async () => {
      await db.villages.delete(id);
      await db.farmers.where('villageId').equals(id).delete();
      await db.fields.where('villageId').equals(id).delete();
      await db.rainfallRecords.where('villageId').equals(id).delete();
      await db.cropRecords.where('villageId').equals(id).delete();
      await db.fieldObservations.where('villageId').equals(id).delete();
      await db.photos.where('villageId').equals(id).delete();
      await logAudit('village', id, 'delete');
    }
  );
}

// ---------- FARMERS ----------
export async function saveFarmer(input: {
  id?: string;
  name: string;
  villageId: string;
  contactNote?: string;
  isSample?: boolean;
}): Promise<Farmer> {
  const trimmed = input.name.trim();
  if (!trimmed) throw new Error('Farmer name or initials are required.');
  if (!input.villageId) throw new Error('Village selection is required.');
  const ts = nowIso();
  const existing = input.id ? await db.farmers.get(input.id) : undefined;
  const record: Farmer = {
    id: existing?.id ?? input.id ?? createId('frm'),
    name: trimmed,
    villageId: input.villageId,
    contactNote: input.contactNote?.trim() || undefined,
    isSample: existing?.isSample ?? input.isSample ?? false,
    createdAt: existing?.createdAt ?? ts,
    updatedAt: ts,
  };
  await db.farmers.put(record);
  await logAudit('farmer', record.id, existing ? 'update' : 'create', record.name);
  return record;
}

export async function deleteFarmer(id: string): Promise<void> {
  await db.transaction('rw', [db.farmers, db.fields, db.auditLogs, db.settings], async () => {
    await db.farmers.delete(id);
    // Unlink farmer from fields rather than deleting field history
    const linkedFields = await db.fields.where('farmerId').equals(id).toArray();
    for (const field of linkedFields) {
      await db.fields.update(field.id, {farmerId: undefined, updatedAt: nowIso()});
    }
    await logAudit('farmer', id, 'delete');
  });
}

// ---------- FIELDS ----------
export async function saveField(input: {
  id?: string;
  villageId: string;
  farmerId?: string;
  code: string;
  name: string;
  area?: number;
  areaUnit?: AreaUnit;
  isSample?: boolean;
}): Promise<FieldPlot> {
  if (!input.villageId) throw new Error('Village selection is required.');
  if (!input.code.trim()) throw new Error('Field identifier is required.');
  if (input.area !== undefined && (Number.isNaN(input.area) || input.area < 0)) {
    throw new Error('Field area must be a positive number.');
  }
  const ts = nowIso();
  const existing = input.id ? await db.fields.get(input.id) : undefined;
  const record: FieldPlot = {
    id: existing?.id ?? input.id ?? createId('fld'),
    villageId: input.villageId,
    farmerId: input.farmerId || undefined,
    code: input.code.trim(),
    name: input.name.trim() || input.code.trim(),
    area: input.area,
    areaUnit: input.area !== undefined ? input.areaUnit ?? 'bigha' : undefined,
    isSample: existing?.isSample ?? input.isSample ?? false,
    createdAt: existing?.createdAt ?? ts,
    updatedAt: ts,
  };
  await db.fields.put(record);
  await logAudit('field', record.id, existing ? 'update' : 'create', `${record.code} ${record.name}`);
  return record;
}

export async function deleteField(id: string): Promise<void> {
  await db.transaction(
    'rw',
    [db.fields, db.cropRecords, db.fieldObservations, db.photos, db.rainfallRecords, db.auditLogs, db.settings],
    async () => {
      await db.fields.delete(id);
      await db.cropRecords.where('fieldId').equals(id).delete();
      await db.fieldObservations.where('fieldId').equals(id).delete();
      await db.photos.where('fieldId').equals(id).delete();
      const linkedRain = await db.rainfallRecords.where('fieldId').equals(id).toArray();
      for (const r of linkedRain) {
        await db.rainfallRecords.update(r.id, {fieldId: undefined});
      }
      await logAudit('field', id, 'delete');
    }
  );
}

// ---------- RAINFALL ----------
export async function saveRainfallRecord(input: {
  id?: string;
  date: string;
  villageId: string;
  fieldId?: string;
  amountMm: number;
  source: RainfallSource;
  notes?: string;
  isSample?: boolean;
}): Promise<RainfallRecord> {
  assertIsoDate(input.date, 'observation date');
  if (!input.villageId) throw new Error('Village selection is required.');
  if (typeof input.amountMm !== 'number' || Number.isNaN(input.amountMm) || input.amountMm < 0 || input.amountMm > 1500) {
    throw new Error('Rainfall amount must be between 0 and 1500 mm.');
  }
  const ts = nowIso();
  const existing = input.id ? await db.rainfallRecords.get(input.id) : undefined;
  const record: RainfallRecord = {
    id: existing?.id ?? input.id ?? createId('rain'),
    date: input.date,
    villageId: input.villageId,
    fieldId: input.fieldId || undefined,
    amountMm: Math.round(input.amountMm * 10) / 10,
    source: input.source,
    notes: input.notes?.trim() || undefined,
    isSample: existing?.isSample ?? input.isSample ?? false,
    createdAt: existing?.createdAt ?? ts,
    updatedAt: ts,
  };
  await db.rainfallRecords.put(record);
  await logAudit('rainfall', record.id, existing ? 'update' : 'create', `${record.date}: ${record.amountMm}mm`);
  return record;
}

export async function deleteRainfallRecord(id: string): Promise<void> {
  await db.rainfallRecords.delete(id);
  await logAudit('rainfall', id, 'delete');
}

// ---------- CROPS ----------
export async function saveCropRecord(input: {
  id?: string;
  villageId: string;
  fieldId: string;
  category: CropCategory;
  cropName: string;
  variety?: string;
  sowingDate: string;
  growthStage: GrowthStage;
  observationDate: string;
  condition: CropCondition;
  notes?: string;
  isSample?: boolean;
}): Promise<CropRecord> {
  if (!input.villageId || !input.fieldId) throw new Error('Village and field are required.');
  if (!input.cropName.trim()) throw new Error('Crop name is required.');
  assertIsoDate(input.sowingDate, 'sowing date');
  assertIsoDate(input.observationDate, 'observation date');

  const ts = nowIso();
  const existing = input.id ? await db.cropRecords.get(input.id) : undefined;
  const record: CropRecord = {
    id: existing?.id ?? input.id ?? createId('crop'),
    villageId: input.villageId,
    fieldId: input.fieldId,
    category: input.category,
    cropName: input.cropName.trim(),
    variety: input.variety?.trim() || undefined,
    sowingDate: input.sowingDate,
    growthStage: input.growthStage,
    observationDate: input.observationDate,
    condition: input.condition,
    notes: input.notes?.trim() || undefined,
    isSample: existing?.isSample ?? input.isSample ?? false,
    createdAt: existing?.createdAt ?? ts,
    updatedAt: ts,
  };
  await db.cropRecords.put(record);
  await logAudit('crop', record.id, existing ? 'update' : 'create', `${record.cropName} (${record.growthStage})`);
  return record;
}

export async function deleteCropRecord(id: string): Promise<void> {
  await db.cropRecords.delete(id);
  await logAudit('crop', id, 'delete');
}

// ---------- SOIL OBSERVATIONS & PHOTOS ----------
export async function compressImageToBlob(
  file: File,
  maxDimension = 1280,
  quality = 0.76
): Promise<{blob: Blob; width: number; height: number; mimeType: string}> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let {width, height} = img;
      if (width > maxDimension || height > maxDimension) {
        if (width >= height) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Failed to optimize photograph'));
            return;
          }
          resolve({blob, width, height, mimeType: 'image/jpeg'});
        },
        'image/jpeg',
        quality
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Unable to read image file'));
    };
    img.src = url;
  });
}

export async function saveFieldObservation(input: {
  id?: string;
  date: string;
  villageId: string;
  fieldId: string;
  soilCondition: SoilCondition;
  notes?: string;
  photoFile?: File | null;
  photoCaption?: string;
  isSample?: boolean;
}): Promise<{observation: FieldObservation; photo?: FieldPhoto}> {
  assertIsoDate(input.date, 'observation date');
  if (!input.villageId || !input.fieldId) throw new Error('Village and field are required.');

  const ts = nowIso();
  const existing = input.id ? await db.fieldObservations.get(input.id) : undefined;
  const obsId = existing?.id ?? input.id ?? createId('obs');
  let savedPhoto: FieldPhoto | undefined;
  const photoIds = [...(existing?.photoIds ?? [])];

  if (input.photoFile) {
    const compressed = await compressImageToBlob(input.photoFile);
    savedPhoto = {
      id: createId('pho'),
      observationId: obsId,
      fieldId: input.fieldId,
      villageId: input.villageId,
      date: input.date,
      caption: input.photoCaption?.trim() || undefined,
      mimeType: compressed.mimeType,
      sizeBytes: compressed.blob.size,
      width: compressed.width,
      height: compressed.height,
      blob: compressed.blob,
      isSample: existing?.isSample ?? input.isSample ?? false,
      createdAt: ts,
    };
    await db.photos.put(savedPhoto);
    photoIds.push(savedPhoto.id);
    await logAudit('photo', savedPhoto.id, 'create', `${Math.round(savedPhoto.sizeBytes / 1024)}KB`);
  }

  const observation: FieldObservation = {
    id: obsId,
    date: input.date,
    villageId: input.villageId,
    fieldId: input.fieldId,
    soilCondition: input.soilCondition,
    notes: input.notes?.trim() || undefined,
    photoIds,
    isSample: existing?.isSample ?? input.isSample ?? false,
    createdAt: existing?.createdAt ?? ts,
    updatedAt: ts,
  };
  await db.fieldObservations.put(observation);
  await logAudit('observation', observation.id, existing ? 'update' : 'create', observation.soilCondition);
  return {observation, photo: savedPhoto};
}

export async function deleteFieldObservation(id: string): Promise<void> {
  await db.transaction('rw', [db.fieldObservations, db.photos, db.auditLogs, db.settings], async () => {
    await db.fieldObservations.delete(id);
    await db.photos.where('observationId').equals(id).delete();
    await logAudit('observation', id, 'delete');
  });
}

export async function deletePhoto(id: string): Promise<void> {
  const photo = await db.photos.get(id);
  await db.photos.delete(id);
  if (photo?.observationId) {
    const obs = await db.fieldObservations.get(photo.observationId);
    if (obs && obs.photoIds) {
      await db.fieldObservations.update(obs.id, {
        photoIds: obs.photoIds.filter((pid) => pid !== id),
      });
    }
  }
  await logAudit('photo', id, 'delete');
}

export async function clearAllRealData(): Promise<void> {
  await db.transaction(
    'rw',
    [db.villages, db.farmers, db.fields, db.rainfallRecords, db.cropRecords, db.fieldObservations, db.photos, db.auditLogs, db.settings],
    async () => {
      await db.villages.filter((r) => !r.isSample).delete();
      await db.farmers.filter((r) => !r.isSample).delete();
      await db.fields.filter((r) => !r.isSample).delete();
      await db.rainfallRecords.filter((r) => !r.isSample).delete();
      await db.cropRecords.filter((r) => !r.isSample).delete();
      await db.fieldObservations.filter((r) => !r.isSample).delete();
      await db.photos.filter((r) => !r.isSample).delete();
      await logAudit('system', 'all_real', 'clear', 'Cleared all local user records');
    }
  );
}
