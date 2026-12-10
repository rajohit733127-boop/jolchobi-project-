import Dexie, {type Table} from 'dexie';
import type {
  AppSetting,
  AuditLog,
  CropRecord,
  Farmer,
  FieldObservation,
  FieldPhoto,
  FieldPlot,
  RainfallRecord,
  Village,
} from '../types/models';

export class JolChhobiDB extends Dexie {
  villages!: Table<Village, string>;
  farmers!: Table<Farmer, string>;
  fields!: Table<FieldPlot, string>;
  rainfallRecords!: Table<RainfallRecord, string>;
  cropRecords!: Table<CropRecord, string>;
  fieldObservations!: Table<FieldObservation, string>;
  photos!: Table<FieldPhoto, string>;
  settings!: Table<AppSetting, string>;
  auditLogs!: Table<AuditLog, string>;

  constructor() {
    super('JolChhobiDatabase');

    // Version 1: Complete 9-store local-first schema with indexed relationships
    this.version(1).stores({
      villages: 'id, name, block, district, isSample, createdAt',
      farmers: 'id, name, villageId, isSample, createdAt',
      fields: 'id, villageId, farmerId, code, name, isSample, createdAt',
      rainfallRecords: 'id, date, villageId, fieldId, source, isSample, createdAt',
      cropRecords: 'id, observationDate, villageId, fieldId, category, growthStage, condition, isSample, createdAt',
      fieldObservations: 'id, date, villageId, fieldId, soilCondition, isSample, createdAt',
      photos: 'id, observationId, fieldId, villageId, date, isSample, createdAt',
      settings: 'key, updatedAt',
      auditLogs: 'id, entityType, entityId, action, timestamp',
    });
  }
}

export const db = new JolChhobiDB();
