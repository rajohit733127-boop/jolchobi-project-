import React, {createContext, useContext, useMemo} from 'react';
import {useLiveQuery} from 'dexie-react-hooks';
import {db} from '../db/database';
import {useApp} from '../context/AppContext';
import type {
  CropRecord,
  Farmer,
  FieldObservation,
  FieldPlot,
  FieldPhoto,
  RainfallRecord,
  Village,
} from '../types/models';

export interface AgriculturalDataState {
  loading: boolean;
  villages: Village[];
  farmers: Farmer[];
  fields: FieldPlot[];
  rainfallRecords: RainfallRecord[];
  cropRecords: CropRecord[];
  fieldObservations: FieldObservation[];
  photos: FieldPhoto[];
  villagesMap: Map<string, Village>;
  farmersMap: Map<string, Farmer>;
  fieldsMap: Map<string, FieldPlot>;
  hasSampleInDb: boolean;
  hasRealInDb: boolean;
}

const AgriculturalDataContext = createContext<AgriculturalDataState | null>(null);

function useAgriculturalDataSource(): AgriculturalDataState {
  const {showSampleData} = useApp();

  const raw = useLiveQuery(async () => {
    const [villages, farmers, fields, rainfallRecords, cropRecords, fieldObservations, photos] =
      await Promise.all([
        db.villages.orderBy('name').toArray(),
        db.farmers.orderBy('name').toArray(),
        db.fields.orderBy('code').toArray(),
        db.rainfallRecords.orderBy('date').reverse().toArray(),
        db.cropRecords.orderBy('observationDate').reverse().toArray(),
        db.fieldObservations.orderBy('date').reverse().toArray(),
        db.photos.orderBy('date').reverse().toArray(),
      ]);
    return {villages, farmers, fields, rainfallRecords, cropRecords, fieldObservations, photos};
  }, []);

  return useMemo(() => {
    const loading = !raw;
    const filterFn = <T extends {isSample: boolean}>(items: T[]) =>
      showSampleData ? items : items.filter((item) => !item.isSample);

    const villages = filterFn(raw?.villages ?? []);
    const farmers = filterFn(raw?.farmers ?? []);
    const fields = filterFn(raw?.fields ?? []);
    const rainfallRecords = filterFn(raw?.rainfallRecords ?? []);
    const cropRecords = filterFn(raw?.cropRecords ?? []);
    const fieldObservations = filterFn(raw?.fieldObservations ?? []);
    const photos = filterFn(raw?.photos ?? []);

    const hasSampleInDb = (raw?.villages ?? []).some((v) => v.isSample);
    const hasRealInDb =
      (raw?.rainfallRecords ?? []).some((r) => !r.isSample) ||
      (raw?.cropRecords ?? []).some((r) => !r.isSample) ||
      (raw?.fieldObservations ?? []).some((r) => !r.isSample) ||
      (raw?.villages ?? []).some((v) => !v.isSample);

    const villagesMap = new Map<string, Village>(villages.map((v) => [v.id, v]));
    const farmersMap = new Map<string, Farmer>(farmers.map((f) => [f.id, f]));
    const fieldsMap = new Map<string, FieldPlot>(fields.map((f) => [f.id, f]));

    return {
      loading,
      villages,
      farmers,
      fields,
      rainfallRecords,
      cropRecords,
      fieldObservations,
      photos,
      villagesMap,
      farmersMap,
      fieldsMap,
      hasSampleInDb,
      hasRealInDb,
    };
  }, [raw, showSampleData]);
}

export const AgriculturalDataProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const value = useAgriculturalDataSource();
  return React.createElement(AgriculturalDataContext.Provider, {value}, children);
};

export function useAgriculturalData(): AgriculturalDataState {
  const ctx = useContext(AgriculturalDataContext);
  if (!ctx) {
    throw new Error('useAgriculturalData must be used inside AgriculturalDataProvider');
  }
  return ctx;
}
