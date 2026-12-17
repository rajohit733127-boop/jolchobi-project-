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

export interface MonthlyRainfallPoint {
  month: string;
  totalMm: number;
  gaugeMm: number;
  estimatedMm: number;
  reportedMm: number;
  count: number;
  rainyDays: number;
  maxDayMm: number;
  avgPerEventMm: number;
  movingAvgMm: number;
  villagesCount: number;
}

export function aggregateMonthlyRainfall(records: RainfallRecord[]): MonthlyRainfallPoint[] {
  const map = new Map<
    string,
    {
      month: string;
      totalMm: number;
      gaugeMm: number;
      estimatedMm: number;
      reportedMm: number;
      count: number;
      perDay: Map<string, number>;
      villages: Set<string>;
    }
  >();

  for (const r of records) {
    const key = r.date.slice(0, 7);
    const cur = map.get(key) ?? {
      month: key,
      totalMm: 0,
      gaugeMm: 0,
      estimatedMm: 0,
      reportedMm: 0,
      count: 0,
      perDay: new Map<string, number>(),
      villages: new Set<string>(),
    };
    cur.totalMm = Math.round((cur.totalMm + r.amountMm) * 10) / 10;
    if (r.source === 'rain_gauge') cur.gaugeMm = Math.round((cur.gaugeMm + r.amountMm) * 10) / 10;
    else if (r.source === 'farmer_estimated')
      cur.estimatedMm = Math.round((cur.estimatedMm + r.amountMm) * 10) / 10;
    else cur.reportedMm = Math.round((cur.reportedMm + r.amountMm) * 10) / 10;
    cur.count += 1;
    cur.perDay.set(r.date, Math.round(((cur.perDay.get(r.date) ?? 0) + r.amountMm) * 10) / 10);
    if (r.villageId) cur.villages.add(r.villageId);
    map.set(key, cur);
  }

  const sorted = Array.from(map.values())
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((m) => {
      let rainyDays = 0;
      let maxDayMm = 0;
      for (const mm of m.perDay.values()) {
        if (mm > 0) rainyDays += 1;
        if (mm > maxDayMm) maxDayMm = mm;
      }
      const avgPerEventMm = m.count > 0 ? Math.round((m.totalMm / m.count) * 10) / 10 : 0;
      return {
        month: m.month,
        totalMm: m.totalMm,
        gaugeMm: m.gaugeMm,
        estimatedMm: m.estimatedMm,
        reportedMm: m.reportedMm,
        count: m.count,
        rainyDays,
        maxDayMm: Math.round(maxDayMm * 10) / 10,
        avgPerEventMm,
        movingAvgMm: m.totalMm,
        villagesCount: m.villages.size,
      };
    });

  // 3-month trailing moving average for smooth trendline overlay
  for (let i = 0; i < sorted.length; i++) {
    const start = Math.max(0, i - 2);
    let sum = 0;
    for (let j = start; j <= i; j++) sum += sorted[j].totalMm;
    sorted[i].movingAvgMm = Math.round((sum / (i - start + 1)) * 10) / 10;
  }

  return sorted;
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

export type RainfallWarningSeverity = 'none' | 'normal' | 'advisory' | 'severe';

export interface VillageRainfallAlertSummary {
  villageId: string;
  villageName: string;
  peakDayMm: number;
  peakDayDate: string;
  total3DayMm: number;
  total7DayMm: number;
  waterloggedCount: number;
  gaugeCount: number;
  estimatedCount: number;
  reportedCount: number;
  isSample: boolean;
  level: 'normal' | 'advisory' | 'severe';
}

export interface HeavyRainfallWarningReport {
  severity: RainfallWarningSeverity;
  windowStart: string;
  windowEnd: string;
  recentRecordCount: number;
  peakEntry: {
    amountMm: number;
    date: string;
    villageId: string;
    villageName: string;
    source: RainfallRecord['source'];
    isSample: boolean;
  } | null;
  max3DayMm: number;
  max3DayVillage: string;
  max7DayMm: number;
  max7DayVillage: string;
  waterloggedRecentCount: number;
  sourceBreakdown: {
    rain_gauge: number;
    farmer_estimated: number;
    reported_other: number;
  };
  includesSampleData: boolean;
  affectedVillages: VillageRainfallAlertSummary[];
  thresholds: {
    advisorySingleDayMm: number;
    severeSingleDayMm: number;
    advisory3DayMm: number;
    severe3DayMm: number;
    advisory7DayMm: number;
    severe7DayMm: number;
  };
}

export const RAINFALL_WARNING_THRESHOLDS = {
  advisorySingleDayMm: 35.0,
  severeSingleDayMm: 64.5, // IMD Heavy Rain 24-hour threshold
  advisory3DayMm: 60.0,
  severe3DayMm: 100.0,
  advisory7DayMm: 75.0,
  severe7DayMm: 140.0,
};

function subtractIsoDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

/**
 * Calculates observation-based heavy rainfall warnings from recent diary entries.
 * Anchors a 7-day window to the most recent recorded rainfall date in the dataset
 * so farmers and students immediately see heavy rainfall & waterlogging alerts
 * derived strictly from real stored diary records (never forecasts).
 */
export function calculateHeavyRainfallWarnings(
  rainfallRecords: RainfallRecord[],
  fieldObservations: FieldObservation[],
  villagesMap: Map<string, {name: string}>
): HeavyRainfallWarningReport {
  if (rainfallRecords.length === 0) {
    return {
      severity: 'none',
      windowStart: '',
      windowEnd: '',
      recentRecordCount: 0,
      peakEntry: null,
      max3DayMm: 0,
      max3DayVillage: '',
      max7DayMm: 0,
      max7DayVillage: '',
      waterloggedRecentCount: 0,
      sourceBreakdown: {rain_gauge: 0, farmer_estimated: 0, reported_other: 0},
      includesSampleData: false,
      affectedVillages: [],
      thresholds: RAINFALL_WARNING_THRESHOLDS,
    };
  }

  // Anchor 7-day and 3-day recent windows to the most recent recorded rainfall entry
  let latestDate = rainfallRecords[0].date;
  for (const r of rainfallRecords) {
    if (r.date > latestDate) latestDate = r.date;
  }

  const windowStart7d = subtractIsoDays(latestDate, 6);
  const windowStart3d = subtractIsoDays(latestDate, 2);

  const recentRain = rainfallRecords.filter((r) => r.date >= windowStart7d && r.date <= latestDate);
  const recentSoil = fieldObservations.filter((s) => s.date >= windowStart7d && s.date <= latestDate);

  const sourceBreakdown = {
    rain_gauge: recentRain.filter((r) => r.source === 'rain_gauge').length,
    farmer_estimated: recentRain.filter((r) => r.source === 'farmer_estimated').length,
    reported_other: recentRain.filter((r) => r.source === 'reported_other').length,
  };

  const includesSampleData =
    recentRain.some((r) => r.isSample) || recentSoil.some((s) => s.isSample);

  const waterloggedRecentCount = recentSoil.filter((s) => s.soilCondition === 'waterlogged').length;

  // Group recent records by village
  const byVillage = new Map<string, RainfallRecord[]>();
  for (const r of recentRain) {
    const arr = byVillage.get(r.villageId) ?? [];
    arr.push(r);
    byVillage.set(r.villageId, arr);
  }

  let globalPeak: HeavyRainfallWarningReport['peakEntry'] = null;
  let max3DayMm = 0;
  let max3DayVillage = '';
  let max7DayMm = 0;
  let max7DayVillage = '';

  const affectedVillages: VillageRainfallAlertSummary[] = [];

  for (const [villageId, recs] of byVillage.entries()) {
    const villageName = villagesMap.get(villageId)?.name ?? 'Unspecified';

    // Aggregate per day within this village so multiple readings on same day combine accurately
    const perDay = new Map<string, number>();
    let peakRecord = recs[0];
    for (const r of recs) {
      perDay.set(r.date, Math.round(((perDay.get(r.date) ?? 0) + r.amountMm) * 10) / 10);
      if (r.amountMm > peakRecord.amountMm) peakRecord = r;
    }

    let peakDayMm = 0;
    let peakDayDate = peakRecord.date;
    for (const [date, mm] of perDay.entries()) {
      if (mm > peakDayMm) {
        peakDayMm = mm;
        peakDayDate = date;
      }
    }

    const total7DayMm = Math.round(recs.reduce((s, r) => s + r.amountMm, 0) * 10) / 10;
    const total3DayMm =
      Math.round(
        recs.filter((r) => r.date >= windowStart3d).reduce((s, r) => s + r.amountMm, 0) * 10
      ) / 10;

    const vWaterlogged = recentSoil.filter(
      (s) => s.villageId === villageId && s.soilCondition === 'waterlogged'
    ).length;

    if (!globalPeak || peakRecord.amountMm > globalPeak.amountMm) {
      globalPeak = {
        amountMm: peakRecord.amountMm,
        date: peakRecord.date,
        villageId,
        villageName,
        source: peakRecord.source,
        isSample: peakRecord.isSample,
      };
    }

    if (total3DayMm > max3DayMm) {
      max3DayMm = total3DayMm;
      max3DayVillage = villageName;
    }
    if (total7DayMm > max7DayMm) {
      max7DayMm = total7DayMm;
      max7DayVillage = villageName;
    }

    let level: 'normal' | 'advisory' | 'severe' = 'normal';
    if (
      peakDayMm >= RAINFALL_WARNING_THRESHOLDS.severeSingleDayMm ||
      total3DayMm >= RAINFALL_WARNING_THRESHOLDS.severe3DayMm ||
      total7DayMm >= RAINFALL_WARNING_THRESHOLDS.severe7DayMm
    ) {
      level = 'severe';
    } else if (
      peakDayMm >= RAINFALL_WARNING_THRESHOLDS.advisorySingleDayMm ||
      total3DayMm >= RAINFALL_WARNING_THRESHOLDS.advisory3DayMm ||
      total7DayMm >= RAINFALL_WARNING_THRESHOLDS.advisory7DayMm ||
      (vWaterlogged > 0 && peakDayMm >= 25.0)
    ) {
      level = 'advisory';
    }

    affectedVillages.push({
      villageId,
      villageName,
      peakDayMm,
      peakDayDate,
      total3DayMm,
      total7DayMm,
      waterloggedCount: vWaterlogged,
      gaugeCount: recs.filter((r) => r.source === 'rain_gauge').length,
      estimatedCount: recs.filter((r) => r.source === 'farmer_estimated').length,
      reportedCount: recs.filter((r) => r.source === 'reported_other').length,
      isSample: recs.some((r) => r.isSample),
      level,
    });
  }

  affectedVillages.sort((a, b) => {
    const rank = {severe: 2, advisory: 1, normal: 0};
    if (rank[b.level] !== rank[a.level]) return rank[b.level] - rank[a.level];
    return b.peakDayMm - a.peakDayMm;
  });

  const severity: RainfallWarningSeverity = affectedVillages.some((v) => v.level === 'severe')
    ? 'severe'
    : affectedVillages.some((v) => v.level === 'advisory')
      ? 'advisory'
      : 'normal';

  return {
    severity,
    windowStart: windowStart7d,
    windowEnd: latestDate,
    recentRecordCount: recentRain.length,
    peakEntry: globalPeak,
    max3DayMm,
    max3DayVillage,
    max7DayMm,
    max7DayVillage,
    waterloggedRecentCount,
    sourceBreakdown,
    includesSampleData,
    affectedVillages,
    thresholds: RAINFALL_WARNING_THRESHOLDS,
  };
}

