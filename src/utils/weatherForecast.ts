import type {FieldObservation, RainfallRecord} from '../types/models';

export type WeatherConditionCode =
  | 'clear_sunny'
  | 'partly_cloudy'
  | 'humid_breeze'
  | 'light_shower'
  | 'moderate_rain'
  | 'heavy_rain'
  | 'cool_mist';

export type ForecastScenario = 'baseline' | 'monsoon_pulse' | 'dry_spell';

export type FieldOperationWindow =
  | 'spray_ok'
  | 'drainage_alert'
  | 'irrigation_window'
  | 'harvest_dry';

export interface DailyForecastPoint {
  date: string;
  dayIndex: number;
  condition: WeatherConditionCode;
  tempMinC: number;
  tempMaxC: number;
  humidityPct: number;
  windKmh: number;
  rainProbPct: number;
  rainMm: number;
  et0Mm: number;
  netMoistureMm: number;
  operationWindow: FieldOperationWindow;
  advisoryEn: string;
  advisoryBn: string;
}

export interface SevenDayWeatherSimulation {
  locationLabel: string;
  coordinates: string;
  generatedDate: string;
  scenario: ForecastScenario;
  seasonNameEn: string;
  seasonNameBn: string;
  total7dRainMm: number;
  total7dEt0Mm: number;
  net7dBalanceMm: number;
  avgTempMaxC: number;
  avgTempMinC: number;
  rainyDaysCount: number;
  peakRainDay: DailyForecastPoint;
  anchoredToDiaryRainMm: number;
  days: DailyForecastPoint[];
}

interface MonthlyClimateNormal {
  tMin: number;
  tMax: number;
  humidity: number;
  windKmh: number;
  rainProb: number;
  wetDayMm: number;
  raMmDay: number; // Extraterrestrial solar radiation equivalent (mm/day) at 25.3°N
  seasonEn: string;
  seasonBn: string;
}

// Monthly climatological normals calibrated for Tapan Block, Dakshin Dinajpur (25.29°N, 88.56°E)
const TAPAN_CLIMATOLOGY: MonthlyClimateNormal[] = [
  {tMin: 10.2, tMax: 23.4, humidity: 74, windKmh: 7.5, rainProb: 10, wetDayMm: 4.5, raMmDay: 10.6, seasonEn: 'Winter (Rabi)', seasonBn: 'শীত / রবি মৌসুম'},
  {tMin: 13.0, tMax: 26.8, humidity: 66, windKmh: 8.8, rainProb: 12, wetDayMm: 6.0, raMmDay: 12.4, seasonEn: 'Late Winter', seasonBn: 'বসন্ত / রবি শেষ'},
  {tMin: 17.8, tMax: 31.6, humidity: 58, windKmh: 10.5, rainProb: 16, wetDayMm: 8.5, raMmDay: 14.3, seasonEn: 'Pre-Monsoon', seasonBn: 'প্রাক-বর্ষা'},
  {tMin: 22.4, tMax: 34.4, humidity: 65, windKmh: 12.6, rainProb: 32, wetDayMm: 14.0, raMmDay: 15.8, seasonEn: 'Pre-Monsoon (Nor’wester)', seasonBn: 'কালবৈশাখী / প্রাক-বর্ষা'},
  {tMin: 24.5, tMax: 33.8, humidity: 76, windKmh: 12.0, rainProb: 52, wetDayMm: 21.0, raMmDay: 16.5, seasonEn: 'Early Monsoon', seasonBn: 'প্রাথমিক বর্ষা'},
  {tMin: 25.8, tMax: 32.8, humidity: 85, windKmh: 11.4, rainProb: 74, wetDayMm: 28.0, raMmDay: 16.6, seasonEn: 'Southwest Monsoon (Kharif)', seasonBn: 'বর্ষা / আমন খরিফ'},
  {tMin: 26.1, tMax: 31.9, humidity: 88, windKmh: 11.0, rainProb: 80, wetDayMm: 31.5, raMmDay: 16.4, seasonEn: 'Peak Monsoon (Kharif)', seasonBn: 'ভরা বর্ষা / খরিফ'},
  {tMin: 26.0, tMax: 32.1, humidity: 87, windKmh: 10.2, rainProb: 76, wetDayMm: 26.5, raMmDay: 15.6, seasonEn: 'Monsoon (Kharif)', seasonBn: 'বর্ষা / খরিফ'},
  {tMin: 25.0, tMax: 31.8, humidity: 85, windKmh: 9.0, rainProb: 64, wetDayMm: 23.0, raMmDay: 14.2, seasonEn: 'Late Monsoon', seasonBn: 'ভাদ্র-আশ্বিন বর্ষা'},
  {tMin: 21.8, tMax: 30.8, humidity: 78, windKmh: 7.4, rainProb: 32, wetDayMm: 15.5, raMmDay: 12.5, seasonEn: 'Post-Monsoon', seasonBn: 'শরৎ-হেমন্ত'},
  {tMin: 16.2, tMax: 28.0, humidity: 72, windKmh: 6.4, rainProb: 10, wetDayMm: 5.0, raMmDay: 10.9, seasonEn: 'Early Winter', seasonBn: 'হেমন্ত / রবি বপন'},
  {tMin: 11.6, tMax: 24.6, humidity: 75, windKmh: 6.8, rainProb: 8, wetDayMm: 4.0, raMmDay: 10.0, seasonEn: 'Winter (Rabi)', seasonBn: 'শীত / রবি মৌসুম'},
];

// Deterministic pseudo-random generator for reproducible daily meteorological fluctuations
function seededUnit(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function addDaysIso(baseDate: Date, offset: number): string {
  const d = new Date(baseDate.getTime());
  d.setDate(d.getDate() + offset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Generates a 7-day agricultural weather simulation for Tapan Block,
 * combining Barind/Old Alluvial Zone monthly climatology, Hargreaves ET0 water balance,
 * and recent local IndexedDB diary momentum.
 */
export function simulateSevenDayTapanWeather(
  rainfallRecords: RainfallRecord[],
  fieldObservations: FieldObservation[],
  options?: {
    villageName?: string;
    scenario?: ForecastScenario;
    baseDate?: Date;
    seedOffset?: number;
  }
): SevenDayWeatherSimulation {
  const now = options?.baseDate ?? new Date();
  const scenario: ForecastScenario = options?.scenario ?? 'baseline';
  const seedOffset = options?.seedOffset ?? 0;

  const monthIdx = now.getMonth();
  const normal = TAPAN_CLIMATOLOGY[monthIdx] ?? TAPAN_CLIMATOLOGY[6];

  // Recent diary momentum: examine latest 7 recorded days in IndexedDB
  let latestRainDate = '';
  for (const r of rainfallRecords) {
    if (r.date > latestRainDate) latestRainDate = r.date;
  }
  const anchoredToDiaryRainMm = latestRainDate
    ? Math.round(
        rainfallRecords
          .filter((r) => {
            const diffMs =
              new Date(`${latestRainDate}T00:00:00Z`).getTime() -
              new Date(`${r.date}T00:00:00Z`).getTime();
            return diffMs >= 0 && diffMs <= 6 * 86400000;
          })
          .reduce((sum, r) => sum + r.amountMm, 0) * 10
      ) / 10
    : 0;

  const recentWetSoil = fieldObservations
    .slice(0, 5)
    .some((s) => s.soilCondition === 'waterlogged' || s.soilCondition === 'wet');
  const recentDrySoil = fieldObservations
    .slice(0, 5)
    .some((s) => s.soilCondition === 'dry');

  const diaryMoistureBias =
    anchoredToDiaryRainMm >= 45 || recentWetSoil
      ? 12
      : recentDrySoil && anchoredToDiaryRainMm < 12
        ? -10
        : 0;

  const dateSeedBase =
    now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate() + seedOffset * 37;

  const days: DailyForecastPoint[] = [];

  for (let i = 0; i < 7; i++) {
    const dayDate = addDaysIso(now, i);
    const u1 = seededUnit(dateSeedBase + i * 3 + 1);
    const u2 = seededUnit(dateSeedBase + i * 3 + 2);
    const u3 = seededUnit(dateSeedBase + i * 3 + 3);

    // Synoptic wave creates smooth 3-4 day weather transitions rather than erratic jumps
    const synopticWave = Math.sin(((i + seedOffset) / 6) * Math.PI * 1.65);

    let probShift = diaryMoistureBias * Math.max(0, 1 - i * 0.22) + synopticWave * 16;
    let rainMult = 1;
    let tempShift = 0;
    let humidityShift = recentWetSoil ? 4 : recentDrySoil ? -5 : 0;

    if (scenario === 'monsoon_pulse') {
      probShift += 32;
      rainMult = 1.65;
      tempShift = -1.6;
      humidityShift += 9;
    } else if (scenario === 'dry_spell') {
      probShift -= 28;
      rainMult = 0.25;
      tempShift = 2.1;
      humidityShift -= 11;
    }

    const rainProbPct = Math.round(
      Math.max(4, Math.min(95, normal.rainProb + probShift + (u1 - 0.5) * 14))
    );

    const humidityPct = Math.round(
      Math.max(
        38,
        Math.min(
          97,
          normal.humidity + humidityShift + (rainProbPct - normal.rainProb) * 0.28 + (u2 - 0.5) * 6
        )
      )
    );

    const cloudCooling = rainProbPct > 55 ? -1.4 : rainProbPct < 20 ? 1.0 : 0;
    const tempMaxC =
      Math.round((normal.tMax + tempShift + cloudCooling + (u2 - 0.5) * 2.2) * 10) / 10;
    const tempMinC =
      Math.round((normal.tMin + tempShift * 0.4 + (u3 - 0.5) * 1.8) * 10) / 10;
    const safeMaxC = Math.max(tempMinC + 4.5, tempMaxC);

    const windKmh =
      Math.round(
        Math.max(3.5, normal.windKmh + (rainProbPct > 65 ? 3.5 : 0) + (u3 - 0.5) * 3.8) * 10
      ) / 10;

    // Simulated daily rainfall (mm) calibrated to rain probability
    let rainMm = 0;
    if (rainProbPct >= 34 || (scenario === 'monsoon_pulse' && rainProbPct >= 25)) {
      const intensityFactor = Math.max(0.15, (rainProbPct - 25) / 55);
      rainMm = Math.round(normal.wetDayMm * intensityFactor * rainMult * (0.55 + u1 * 0.95) * 10) / 10;
      if (rainMm < 0.8) rainMm = 0;
    }

    // Hargreaves reference crop evapotranspiration (ET0, mm/day)
    const tMean = (safeMaxC + tempMinC) / 2;
    const tRange = Math.max(2, safeMaxC - tempMinC);
    const cloudSuppression = 1 - Math.min(0.32, (rainProbPct / 100) * 0.3);
    const et0Mm =
      Math.round(
        Math.max(1.4, 0.0023 * (tMean + 17.8) * Math.sqrt(tRange) * normal.raMmDay * cloudSuppression) *
          10
      ) / 10;

    const netMoistureMm = Math.round((rainMm - et0Mm) * 10) / 10;

    let condition: WeatherConditionCode = 'clear_sunny';
    if (rainMm >= 35) condition = 'heavy_rain';
    else if (rainMm >= 12) condition = 'moderate_rain';
    else if (rainMm > 0.5) condition = 'light_shower';
    else if (tempMinC <= 13 && humidityPct >= 72) condition = 'cool_mist';
    else if (humidityPct >= 78) condition = 'humid_breeze';
    else if (rainProbPct >= 28) condition = 'partly_cloudy';

    let operationWindow: FieldOperationWindow = 'spray_ok';
    let advisoryEn = 'Clear window for routine weeding, nutrient top-dressing, or morning field checks.';
    let advisoryBn = 'আগাছা পরিষ্কার, সার প্রয়োগ ও সকালের নিয়মিত জমি পরিদর্শনের জন্য অনুকূল আবহাওয়া।';

    if (rainMm >= 22) {
      operationWindow = 'drainage_alert';
      advisoryEn =
        'Expect heavy showers: hold spraying/fertilizer application and keep paddy bund drainage outlets open.';
      advisoryBn =
        'ভারী বৃষ্টির সম্ভাবনা: স্প্রে ও সার প্রয়োগ স্থগিত রাখুন এবং ধানের আইলের জল নিকাশি নালা খোলা রাখুন।';
    } else if (rainMm >= 2) {
      operationWindow = 'spray_ok';
      advisoryEn =
        'Passing showers expected; avoid foliar spraying within 4 hours of rain and verify gauge reading.';
      advisoryBn =
        'হালকা বৃষ্টির সম্ভাবনা; বৃষ্টির ৪ ঘণ্টা আগে স্প্রে এড়িয়ে চলুন এবং বৃষ্টিমাপক যন্ত্র পরীক্ষা করুন।';
    } else if (netMoistureMm <= -3.4 && (recentDrySoil || scenario === 'dry_spell')) {
      operationWindow = 'irrigation_window';
      advisoryEn =
        'High evaporative demand (ET₀ > rain): schedule light morning/evening irrigation on upland & vegetable plots.';
      advisoryBn =
        'বাষ্পীভবনের চাপ বেশি: উঁচু জমি ও সবজির ক্ষেতে সকালে বা বিকেলে হালকা সেচের ব্যবস্থা নিন।';
    } else if (rainProbPct <= 22 && humidityPct <= 72) {
      operationWindow = 'harvest_dry';
      advisoryEn =
        'Dry, low-rain window ideal for harvesting mature crops, sun-drying grain, or foliar spraying.';
      advisoryBn =
        'শুষ্ক ও বৃষ্টিহীন দিন — পাকা ফসল কাটা, শস্য রোদে শুকানো ও নিরাপদ স্প্রের জন্য আদর্শ সময়।';
    }

    days.push({
      date: dayDate,
      dayIndex: i,
      condition,
      tempMinC,
      tempMaxC: safeMaxC,
      humidityPct,
      windKmh,
      rainProbPct,
      rainMm,
      et0Mm,
      netMoistureMm,
      operationWindow,
      advisoryEn,
      advisoryBn,
    });
  }

  const total7dRainMm = Math.round(days.reduce((s, d) => s + d.rainMm, 0) * 10) / 10;
  const total7dEt0Mm = Math.round(days.reduce((s, d) => s + d.et0Mm, 0) * 10) / 10;
  const net7dBalanceMm = Math.round((total7dRainMm - total7dEt0Mm) * 10) / 10;
  const avgTempMaxC = Math.round((days.reduce((s, d) => s + d.tempMaxC, 0) / 7) * 10) / 10;
  const avgTempMinC = Math.round((days.reduce((s, d) => s + d.tempMinC, 0) / 7) * 10) / 10;
  const rainyDaysCount = days.filter((d) => d.rainMm >= 1).length;
  const peakRainDay = days.reduce((best, cur) => (cur.rainMm > best.rainMm ? cur : best), days[0]);

  return {
    locationLabel: options?.villageName ? `${options.villageName} · Tapan Block` : 'Tapan Block',
    coordinates: '25.29°N, 88.56°E · Dakshin Dinajpur',
    generatedDate: addDaysIso(now, 0),
    scenario,
    seasonNameEn: normal.seasonEn,
    seasonNameBn: normal.seasonBn,
    total7dRainMm,
    total7dEt0Mm,
    net7dBalanceMm,
    avgTempMaxC,
    avgTempMinC,
    rainyDaysCount,
    peakRainDay,
    anchoredToDiaryRainMm,
    days,
  };
}
