import {db} from '../db/database';
import {setSetting} from '../db/services';
import type {
  CropRecord,
  Farmer,
  FieldObservation,
  FieldPhoto,
  FieldPlot,
  RainfallRecord,
  Village,
} from '../types/models';

export interface SerializedPhoto extends Omit<FieldPhoto, 'blob'> {
  base64DataUrl: string;
}

export interface JolChhobiBackupPayload {
  app: 'JolChhobi';
  schemaVersion: number;
  exportedAt: string;
  includeSampleData: boolean;
  data: {
    villages: Village[];
    farmers: Farmer[];
    fields: FieldPlot[];
    rainfallRecords: RainfallRecord[];
    cropRecords: CropRecord[];
    fieldObservations: FieldObservation[];
    photos: SerializedPhoto[];
  };
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function dataUrlToBlob(dataUrl: string, fallbackMime = 'image/jpeg'): Blob {
  const parts = dataUrl.split(',');
  const mimeMatch = parts[0]?.match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : fallbackMime;
  const binStr = atob(parts[1] || '');
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return new Blob([bytes], {type: mime});
}

export async function exportDatabaseToJson(includeSampleData = false): Promise<{
  filename: string;
  exportedAt: string;
  totalRecords: number;
}> {
  const filterFn = <T extends {isSample: boolean}>(arr: T[]) =>
    includeSampleData ? arr : arr.filter((item) => !item.isSample);

  const [villages, farmers, fields, rainfallRecords, cropRecords, fieldObservations, photosRaw] =
    await Promise.all([
      db.villages.toArray().then(filterFn),
      db.farmers.toArray().then(filterFn),
      db.fields.toArray().then(filterFn),
      db.rainfallRecords.toArray().then(filterFn),
      db.cropRecords.toArray().then(filterFn),
      db.fieldObservations.toArray().then(filterFn),
      db.photos.toArray().then(filterFn),
    ]);

  const photos: SerializedPhoto[] = [];
  for (const p of photosRaw) {
    const {blob, ...rest} = p;
    const base64DataUrl = await blobToDataUrl(blob);
    photos.push({...rest, base64DataUrl});
  }

  const exportedAt = new Date().toISOString();
  const payload: JolChhobiBackupPayload = {
    app: 'JolChhobi',
    schemaVersion: 1,
    exportedAt,
    includeSampleData,
    data: {
      villages,
      farmers,
      fields,
      rainfallRecords,
      cropRecords,
      fieldObservations,
      photos,
    },
  };

  const jsonBlob = new Blob([JSON.stringify(payload, null, 2)], {type: 'application/json'});
  const datePart = exportedAt.slice(0, 10);
  const filename = `jolchhobi-backup-${datePart}.json`;
  triggerBlobDownload(jsonBlob, filename);

  await setSetting('lastBackupAt', exportedAt);
  await db.auditLogs.put({
    id: `log_bkp_${Date.now()}`,
    entityType: 'backup',
    entityId: filename,
    action: 'export',
    summary: `Exported JSON backup (${villages.length} villages, ${rainfallRecords.length} rainfall)`,
    timestamp: exportedAt,
  });

  const totalRecords =
    villages.length +
    farmers.length +
    fields.length +
    rainfallRecords.length +
    cropRecords.length +
    fieldObservations.length +
    photos.length;

  return {filename, exportedAt, totalRecords};
}

export interface BackupValidationResult {
  valid: boolean;
  error?: string;
  payload?: JolChhobiBackupPayload;
  counts?: {
    villages: number;
    farmers: number;
    fields: number;
    rainfallRecords: number;
    cropRecords: number;
    fieldObservations: number;
    photos: number;
  };
  duplicateIdsCount?: number;
}

export async function validateBackupFile(file: File): Promise<BackupValidationResult> {
  try {
    const text = await file.text();
    const parsed = JSON.parse(text) as Partial<JolChhobiBackupPayload>;
    if (parsed.app !== 'JolChhobi' || !parsed.data || typeof parsed.data !== 'object') {
      return {valid: false, error: 'Missing JolChhobi backup header.'};
    }

    const d = parsed.data;
    const arraysValid =
      Array.isArray(d.villages) &&
      Array.isArray(d.farmers) &&
      Array.isArray(d.fields) &&
      Array.isArray(d.rainfallRecords) &&
      Array.isArray(d.cropRecords) &&
      Array.isArray(d.fieldObservations) &&
      Array.isArray(d.photos);

    if (!arraysValid) {
      return {valid: false, error: 'Backup dataset structure is incomplete.'};
    }

    // Check duplicates against current DB
    const [ev, ef, efl, er, ec, eo, ep] = await Promise.all([
      db.villages.toCollection().primaryKeys(),
      db.farmers.toCollection().primaryKeys(),
      db.fields.toCollection().primaryKeys(),
      db.rainfallRecords.toCollection().primaryKeys(),
      db.cropRecords.toCollection().primaryKeys(),
      db.fieldObservations.toCollection().primaryKeys(),
      db.photos.toCollection().primaryKeys(),
    ]);
    const existingSet = new Set<string>([...ev, ...ef, ...efl, ...er, ...ec, ...eo, ...ep]);
    const incomingIds = [
      ...d.villages.map((x) => x.id),
      ...d.farmers.map((x) => x.id),
      ...d.fields.map((x) => x.id),
      ...d.rainfallRecords.map((x) => x.id),
      ...d.cropRecords.map((x) => x.id),
      ...d.fieldObservations.map((x) => x.id),
      ...d.photos.map((x) => x.id),
    ];
    const duplicateIdsCount = incomingIds.filter((id) => existingSet.has(id)).length;

    return {
      valid: true,
      payload: parsed as JolChhobiBackupPayload,
      counts: {
        villages: d.villages.length,
        farmers: d.farmers.length,
        fields: d.fields.length,
        rainfallRecords: d.rainfallRecords.length,
        cropRecords: d.cropRecords.length,
        fieldObservations: d.fieldObservations.length,
        photos: d.photos.length,
      },
      duplicateIdsCount,
    };
  } catch {
    return {valid: false, error: 'File could not be parsed as valid JSON.'};
  }
}

export async function restoreBackupPayload(
  payload: JolChhobiBackupPayload,
  mode: 'skip' | 'replace_matching' | 'replace_all'
): Promise<number> {
  const {data} = payload;
  const restoredPhotos: FieldPhoto[] = data.photos.map(({base64DataUrl, ...rest}) => ({
    ...rest,
    blob: dataUrlToBlob(base64DataUrl, rest.mimeType),
  }));

  let imported = 0;

  await db.transaction(
    'rw',
    [db.villages, db.farmers, db.fields, db.rainfallRecords, db.cropRecords, db.fieldObservations, db.photos, db.auditLogs, db.settings],
    async () => {
      if (mode === 'replace_all') {
        await Promise.all([
          db.villages.clear(),
          db.farmers.clear(),
          db.fields.clear(),
          db.rainfallRecords.clear(),
          db.cropRecords.clear(),
          db.fieldObservations.clear(),
          db.photos.clear(),
        ]);
      }

      const upsertTable = async <T extends {id: string}>(
        table: {get: (id: string) => Promise<T | undefined>; put: (item: T) => Promise<unknown>},
        items: T[]
      ) => {
        for (const item of items) {
          if (!item?.id) continue;
          if (mode === 'skip') {
            const exists = await table.get(item.id);
            if (exists) continue;
          }
          await table.put(item);
          imported++;
        }
      };

      await upsertTable(db.villages, data.villages);
      await upsertTable(db.farmers, data.farmers);
      await upsertTable(db.fields, data.fields);
      await upsertTable(db.rainfallRecords, data.rainfallRecords);
      await upsertTable(db.cropRecords, data.cropRecords);
      await upsertTable(db.fieldObservations, data.fieldObservations);
      await upsertTable(db.photos, restoredPhotos);

      const ts = new Date().toISOString();
      await db.auditLogs.put({
        id: `log_imp_${Date.now()}`,
        entityType: 'backup',
        entityId: mode,
        action: 'import',
        summary: `Restored ${imported} records (${mode})`,
        timestamp: ts,
      });
    }
  );

  return imported;
}

// ---------- CSV EXPORTS (with UTF-8 BOM for Bengali Excel support) ----------
function escapeCsvCell(val: unknown): string {
  const str = val === null || val === undefined ? '' : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportRowsToCsv(filename: string, headers: string[], rows: unknown[][]): void {
  const csvLines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  // UTF-8 BOM ensures Microsoft Excel renders Bengali Unicode cleanly
  const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], {type: 'text/csv;charset=utf-8;'});
  triggerBlobDownload(blob, filename);
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
