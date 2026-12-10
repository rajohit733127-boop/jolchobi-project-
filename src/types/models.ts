export type RainfallSource = 'rain_gauge' | 'farmer_estimated' | 'reported_other';

export type CropCategory =
  | 'paddy'
  | 'wheat'
  | 'jute'
  | 'maize'
  | 'mustard'
  | 'vegetables'
  | 'other';

export type GrowthStage =
  | 'sowing'
  | 'germination'
  | 'seedling'
  | 'vegetative'
  | 'flowering'
  | 'grain_formation'
  | 'harvesting';

export type CropCondition =
  | 'normal'
  | 'wilting'
  | 'yellowing'
  | 'slow_growth'
  | 'waterlogging'
  | 'other';

export type SoilCondition =
  | 'dry'
  | 'slightly_moist'
  | 'moist'
  | 'wet'
  | 'waterlogged'
  | 'not_observed';

export type AreaUnit = 'bigha' | 'acres' | 'hectares';
export type RainfallUnit = 'mm' | 'in';

export interface Village {
  id: string;
  name: string;
  block: string;
  district: string;
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Farmer {
  id: string;
  name: string;
  villageId: string;
  contactNote?: string;
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FieldPlot {
  id: string;
  villageId: string;
  farmerId?: string;
  code: string;
  name: string;
  area?: number;
  areaUnit?: AreaUnit;
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RainfallRecord {
  id: string;
  date: string; // YYYY-MM-DD
  villageId: string;
  fieldId?: string;
  amountMm: number;
  source: RainfallSource;
  notes?: string;
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CropRecord {
  id: string;
  villageId: string;
  fieldId: string;
  category: CropCategory;
  cropName: string;
  variety?: string;
  sowingDate: string; // YYYY-MM-DD
  growthStage: GrowthStage;
  observationDate: string; // YYYY-MM-DD
  condition: CropCondition;
  notes?: string;
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FieldObservation {
  id: string;
  date: string; // YYYY-MM-DD
  villageId: string;
  fieldId: string;
  soilCondition: SoilCondition;
  notes?: string;
  photoIds?: string[];
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FieldPhoto {
  id: string;
  observationId?: string;
  fieldId: string;
  villageId: string;
  date: string; // YYYY-MM-DD
  caption?: string;
  mimeType: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  blob: Blob;
  isSample: boolean;
  createdAt: string;
}

export interface AppSetting {
  key: string;
  value: string;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  entityType:
    | 'village'
    | 'farmer'
    | 'field'
    | 'rainfall'
    | 'crop'
    | 'observation'
    | 'photo'
    | 'backup'
    | 'system';
  entityId: string;
  action: 'create' | 'update' | 'delete' | 'import' | 'export' | 'seed' | 'clear';
  summary?: string;
  timestamp: string;
}
