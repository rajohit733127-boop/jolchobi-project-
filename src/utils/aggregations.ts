import type {
  CropCondition,
  CropRecord,
  FieldObservation,
  GrowthStage,
  RainfallRecord,
  SoilCondition,
} from '../types/models';
import type {Language} from '../i18n';

export const GROWTH_STAGES_ORDER: GrowthStage[] = [
  'sowing',
  'germination',
  'seedling',
  'vegetative',
  'flowering',
  'grain_formation',
  'harvesting',
];

export const SOIL_CONDITIONS_ORDER: SoilCondition[] = [
  'dry',
  'slightly_moist',
  'moist',
  'wet',
  'waterlogged',
  'not_observed',
];

export const CROP_CONDITIONS_ORDER: CropCondition[] = [
  'normal',
  'wilting',
  'yellowing',
  'slow_growth',
  'waterlogging',
  'other',
];

export function aggregateDailyRainfall(records: RainfallRecord[]) {
  const map = new Map<string, {date: string; totalMm: number; gaugeMm: number; estimatedMm: number; reportedMm: number; count: number}>();
  for (const r of records) {
    const cur = map.get(r.date) ?? {
      date: r.date,
      totalMm: 0,
      gaugeMm: 0,
      estimatedMm: 0,
      reportedMm: 0,
      count: 0,
    };
    cur.totalMm = Math.round((cur.totalMm + r.amountMm) * 10) / 10;
    if (r.source === 'rain_gauge') cur.gaugeMm = Math.round((cur.gaugeMm + r.amountMm) * 10) / 10;
    else if (r.source === 'farmer_estimated') cur.estimatedMm = Math.round((cur.estimatedMm + r.amountMm) * 10) / 10;
    else cur.reportedMm = Math.round((cur.reportedMm + r.amountMm) * 10) / 10;
    cur.count += 1;
    map.set(r.date, cur);
  }
  return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
}

function getIsoWeekKey(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function aggregateWeeklyRainfall(records: RainfallRecord[]) {
  const map = new Map<string, {week: string; totalMm: number; count: number}>();
  for (const r of records) {
    const key = getIsoWeekKey(r.date);
    const cur = map.get(key) ?? {week: key, totalMm: 0, count: 0};
    cur.totalMm = Math.round((cur.totalMm + r.amountMm) * 10) / 10;
    cur.count += 1;
    map.set(key, cur);
  }
  return Array.from(map.values()).sort((a, b) => a.week.localeCompare(b.week));
}

export function aggregateMonthlyRainfall(records: RainfallRecord[]) {
  const map = new Map<string, {month: string; totalMm: number; count: number}>();
  for (const r of records) {
    const key = r.date.slice(0, 7);
    const cur = map.get(key) ?? {month: key, totalMm: 0, count: 0};
    cur.totalMm = Math.round((cur.totalMm + r.amountMm) * 10) / 10;
    cur.count += 1;
    map.set(key, cur);
  }
  return Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month));
}

export function getBengalAgriSeason(isoDate: string, lang: Language): string {
  const month = Number(isoDate.slice(5, 7));
  const year = isoDate.slice(0, 4);
  if (month >= 6 && month <= 9) {
    return lang === 'bn' ? `বর্ষা / খরিফ ${year}` : `Monsoon (Kharif) ${year}`;
  }
  if (month >= 10 && month <= 11) {
    return lang === 'bn' ? `শরৎ-হেমন্ত ${year}` : `Post-Monsoon ${year}`;
  }
  if (month >= 3 && month <= 5) {
    return lang === 'bn' ? `প্রাক-বর্ষা ${year}` : `Pre-Monsoon ${year}`;
  }
  return lang === 'bn' ? `শীত / রবি ${year}` : `Winter (Rabi) ${year}`;
}

export function aggregateSeasonalRainfall(records: RainfallRecord[], lang: Language) {
  const map = new Map<string, {season: string; totalMm: number; count: number}>();
  for (const r of records) {
    const key = getBengalAgriSeason(r.date, lang);
    const cur = map.get(key) ?? {season: key, totalMm: 0, count: 0};
    cur.totalMm = Math.round((cur.totalMm + r.amountMm) * 10) / 10;
    cur.count += 1;
    map.set(key, cur);
  }
  return Array.from(map.values());
}

export function countMissingDatesInRange(records: RainfallRecord[], from?: string, to?: string): number {
  if (records.length === 0) return 0;
  const dates = records.map((r) => r.date).sort();
  const startStr = from || dates[0];
  const endStr = to || dates[dates.length - 1];
  const start = new Date(`${startStr}T00:00:00Z`);
  const end = new Date(`${endStr}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return 0;
  const totalDays = Math.floor((end.getTime() - start.getTime()) / 86400000) + 1;
  const uniqueObserved = new Set(
    records.filter((r) => r.date >= startStr && r.date <= endStr).map((r) => r.date)
  );
  return Math.max(0, totalDays - uniqueObserved.size);
}

export function generateDescriptiveInsights(
  rainfall: RainfallRecord[],
  crops: CropRecord[],
  soil: FieldObservation[],
  lang: Language
): string[] {
  const insights: string[] = [];

  if (rainfall.length > 0) {
    const total = rainfall.reduce((acc, r) => acc + r.amountMm, 0);
    const gauge = rainfall.filter((r) => r.source === 'rain_gauge').length;
    const est = rainfall.filter((r) => r.source === 'farmer_estimated').length;
    const rep = rainfall.filter((r) => r.source === 'reported_other').length;
    const maxRec = rainfall.reduce((best, r) => (r.amountMm > best.amountMm ? r : best), rainfall[0]);

    if (lang === 'bn') {
      insights.push(
        `নির্বাচিত সময়ে মোট ${rainfall.length}টি বৃষ্টিপাতের রেকর্ডে ${total.toFixed(1)} মিমি বৃষ্টিপাত নথিভুক্ত হয়েছে (সর্বোচ্চ একক রেকর্ড ${maxRec.amountMm.toFixed(1)} মিমি, তারিখ ${maxRec.date})।`
      );
      insights.push(
        `উৎস বিভাজন: ${gauge}টি বৃষ্টিমাপক যন্ত্রে মাপা, ${est}টি কৃষকের অনুমান এবং ${rep}টি অন্যের থেকে প্রাপ্ত।`
      );
    } else {
      insights.push(
        `${rainfall.length} rainfall entries recorded a combined ${total.toFixed(1)} mm during the selected period (highest single record: ${maxRec.amountMm.toFixed(1)} mm on ${maxRec.date}).`
      );
      insights.push(
        `Source breakdown: ${gauge} rain-gauge measured, ${est} farmer estimated, and ${rep} reported by another person.`
      );
    }
  }

  if (soil.length > 0) {
    const dryCount = soil.filter((s) => s.soilCondition === 'dry').length;
    const waterloggedCount = soil.filter((s) => s.soilCondition === 'waterlogged').length;
    if (dryCount > 0) {
      insights.push(
        lang === 'bn'
          ? `নির্বাচিত সময়ে ${dryCount}টি পর্যবেক্ষণে শুষ্ক মাটির অবস্থা নথিভুক্ত হয়েছে।`
          : `${dryCount} observation${dryCount === 1 ? '' : 's'} during the selected period recorded dry soil conditions.`
      );
    }
    if (waterloggedCount > 0) {
      insights.push(
        lang === 'bn'
          ? `নির্বাচিত সময়ে ${waterloggedCount}টি পর্যবেক্ষণে জলাবদ্ধ মাটির অবস্থা নথিভুক্ত হয়েছে।`
          : `${waterloggedCount} observation${waterloggedCount === 1 ? '' : 's'} during the selected period recorded waterlogged soil conditions.`
      );
    }
  }

  if (crops.length > 0) {
    const stressCount = crops.filter((c) => c.condition !== 'normal').length;
    const normalCount = crops.length - stressCount;
    insights.push(
      lang === 'bn'
        ? `মোট ${crops.length}টি ফসল পর্যবেক্ষণের মধ্যে ${normalCount}টিতে স্বাভাবিক অবস্থা এবং ${stressCount}টিতে দৃশ্যমান চাপের লক্ষণ (নেতিয়ে পড়া, হলুদ হওয়া, ধীর বৃদ্ধি বা জলাবদ্ধতা) নথিভুক্ত হয়েছে।`
        : `Across ${crops.length} crop observations, ${normalCount} noted normal appearance and ${stressCount} noted visible stress conditions (wilting, yellowing, slow growth, waterlogging, or other).`
    );
  }

  return insights;
}
