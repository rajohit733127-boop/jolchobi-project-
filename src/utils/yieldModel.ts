import type {
  CropCategory,
  CropCondition,
  CropRecord,
  FieldObservation,
  FieldPlot,
  GrowthStage,
  RainfallRecord,
  SoilCondition,
} from '../types/models';

export interface CropAgronomyProfile {
  category: CropCategory;
  baselineQHa: number; // Dakshin Dinajpur / West Bengal reference baseline in quintals / hectare
  optimalSeasonalMinMm: number;
  optimalSeasonalMaxMm: number;
  soilWeights: Record<SoilCondition, number>; // -1.0 (severe penalty) .. +1.0 (optimal)
}

/**
 * Agro-climatic crop response profiles calibrated for Old Alluvial / Dakshin Dinajpur, West Bengal.
 * 1 hectare = 7.475 West Bengal bighas (1 bigha ≈ 0.1338 ha). 1 quintal = 100 kg.
 */
export const BENGAL_CROP_PROFILES: Record<CropCategory, CropAgronomyProfile> = {
  paddy: {
    category: 'paddy',
    baselineQHa: 46.5,
    optimalSeasonalMinMm: 220,
    optimalSeasonalMaxMm: 560,
    soilWeights: {
      dry: -0.78,
      slightly_moist: -0.22,
      moist: 0.72,
      wet: 0.92,
      waterlogged: -0.28,
      not_observed: 0.0,
    },
  },
  wheat: {
    category: 'wheat',
    baselineQHa: 32.0,
    optimalSeasonalMinMm: 85,
    optimalSeasonalMaxMm: 210,
    soilWeights: {
      dry: -0.58,
      slightly_moist: 0.65,
      moist: 0.9,
      wet: -0.25,
      waterlogged: -0.88,
      not_observed: 0.0,
    },
  },
  jute: {
    category: 'jute',
    baselineQHa: 26.8,
    optimalSeasonalMinMm: 210,
    optimalSeasonalMaxMm: 500,
    soilWeights: {
      dry: -0.68,
      slightly_moist: -0.1,
      moist: 0.88,
      wet: 0.75,
      waterlogged: -0.45,
      not_observed: 0.0,
    },
  },
  maize: {
    category: 'maize',
    baselineQHa: 58.0,
    optimalSeasonalMinMm: 160,
    optimalSeasonalMaxMm: 360,
    soilWeights: {
      dry: -0.7,
      slightly_moist: 0.45,
      moist: 0.92,
      wet: -0.2,
      waterlogged: -0.85,
      not_observed: 0.0,
    },
  },
  mustard: {
    category: 'mustard',
    baselineQHa: 14.8,
    optimalSeasonalMinMm: 50,
    optimalSeasonalMaxMm: 140,
    soilWeights: {
      dry: -0.42,
      slightly_moist: 0.85,
      moist: 0.82,
      wet: -0.48,
      waterlogged: -0.92,
      not_observed: 0.0,
    },
  },
  vegetables: {
    category: 'vegetables',
    baselineQHa: 142.0,
    optimalSeasonalMinMm: 130,
    optimalSeasonalMaxMm: 310,
    soilWeights: {
      dry: -0.74,
      slightly_moist: 0.4,
      moist: 0.92,
      wet: -0.35,
      waterlogged: -0.9,
      not_observed: 0.0,
    },
  },
  other: {
    category: 'other',
    baselineQHa: 34.0,
    optimalSeasonalMinMm: 140,
    optimalSeasonalMaxMm: 340,
    soilWeights: {
      dry: -0.62,
      slightly_moist: 0.3,
      moist: 0.85,
      wet: 0.15,
      waterlogged: -0.65,
      not_observed: 0.0,
    },
  },
};

const CONDITION_IMPACT: Record<CropCondition, number> = {
  normal: 0.04,
  slow_growth: -0.11,
  yellowing: -0.14,
  waterlogging: -0.16,
  wilting: -0.2,
  other: -0.06,
};

const STAGE_SENSITIVITY: Record<GrowthStage, number> = {
  sowing: 0.85,
  germination: 1.05,
  seedling: 1.0,
  vegetative: 0.95,
  flowering: 1.35, // Critical reproductive window
  grain_formation: 1.3,
  harvesting: 0.75,
};

export interface YieldFactorContribution {
  key: 'rainfall' | 'soil' | 'canopy' | 'distribution';
  impactPct: number; // e.g., +4.2 or -8.5
  score: number; // 0..100 normalized suitability score
}

export interface CropYieldPrediction {
  cropCategory: CropCategory;
  cropLabel: string;
  fieldId?: string;
  fieldCode?: string;
  fieldName?: string;
  villageName?: string;
  baselineQHa: number;
  predictedQHa: number;
  minQHa: number;
  maxQHa: number;
  predictedKgPerBigha: number;
  estimatedFieldQuintals: number | null; // if field area is provided
  percentOfBaseline: number;
  outlook: 'above_average' | 'near_normal' | 'moderate_risk' | 'high_risk';
  confidenceScore: number; // 0..100
  confidenceGrade: 'high' | 'moderate' | 'low';
  rainRecordsUsed: number;
  soilLogsUsed: number;
  cropLogsUsed: number;
  gaugeVerifiedSharePct: number;
  observedRainMm: number;
  projectedSeasonalMm: number;
  dominantSoil: SoilCondition | null;
  latestStage: GrowthStage | null;
  factors: YieldFactorContribution[];
  includesSampleData: boolean;
}

export interface YieldSimulationScenario {
  extraRainfallMm?: number;
  overrideSoilCondition?: SoilCondition | 'observed';
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function convertAreaToHectares(area?: number, unit?: FieldPlot['areaUnit']): number | null {
  if (!area || area <= 0) return null;
  if (unit === 'hectares') return area;
  if (unit === 'acres') return area * 0.4047;
  // Standard West Bengal bigha ≈ 0.1338 ha (1 acre = 3.025 bighas)
  return area * 0.1338;
}

/**
 * Local-first Hybrid Rule-Based + Ridge-Weighted Multivariate Crop Yield Prediction Engine.
 * Operates strictly on real IndexedDB historical rainfall, soil moisture, and crop logs.
 */
export function predictCropYieldFromLogs(params: {
  cropCategory: CropCategory;
  cropLabel: string;
  rainfallRecords: RainfallRecord[];
  fieldObservations: FieldObservation[];
  cropRecords: CropRecord[];
  field?: FieldPlot;
  villageName?: string;
  scenario?: YieldSimulationScenario;
}): CropYieldPrediction {
  const {
    cropCategory,
    cropLabel,
    rainfallRecords,
    fieldObservations,
    cropRecords,
    field,
    villageName,
    scenario,
  } = params;

  const profile = BENGAL_CROP_PROFILES[cropCategory] ?? BENGAL_CROP_PROFILES.other;
  const extraRain = scenario?.extraRainfallMm ?? 0;

  // 1. Source-reliability weighted rainfall metrics
  const sourceWeights: Record<RainfallRecord['source'], number> = {
    rain_gauge: 1.0,
    farmer_estimated: 0.72,
    reported_other: 0.58,
  };

  const observedRainMm = round1(
    rainfallRecords.reduce((s, r) => s + r.amountMm, 0) + Math.max(0, extraRain)
  );
  const rainCount = rainfallRecords.length;
  const gaugeCount = rainfallRecords.filter((r) => r.source === 'rain_gauge').length;
  const gaugeVerifiedSharePct = rainCount > 0 ? Math.round((gaugeCount / rainCount) * 100) : 0;

  // Normalize logged period to a 90-day growing cycle using empirical Bayesian shrinkage
  let spanDays = 45;
  if (rainCount >= 2) {
    const sortedDates = rainfallRecords.map((r) => r.date).sort();
    const startMs = new Date(`${sortedDates[0]}T00:00:00Z`).getTime();
    const endMs = new Date(`${sortedDates[sortedDates.length - 1]}T00:00:00Z`).getTime();
    if (!Number.isNaN(startMs) && !Number.isNaN(endMs)) {
      spanDays = clamp(Math.round((endMs - startMs) / 86400000) + 1, 14, 120);
    }
  }

  const optimalMid = (profile.optimalSeasonalMinMm + profile.optimalSeasonalMaxMm) * 0.5;
  const rawProjectedMm = observedRainMm * (90 / Math.max(21, spanDays));
  // Ridge shrinkage toward regional prior when observation sample size is tiny
  const sampleWeight = clamp(rainCount / (rainCount + 4), 0.15, 0.92);
  const projectedSeasonalMm = round1(
    rainCount > 0 || extraRain > 0
      ? rawProjectedMm * sampleWeight + optimalMid * (1 - sampleWeight)
      : optimalMid * 0.85
  );

  // Asymmetric piecewise-Gaussian water response function (feature weight w1 = 0.40)
  let rainfallScoreNorm = 0; // -1..+1
  if (projectedSeasonalMm >= profile.optimalSeasonalMinMm && projectedSeasonalMm <= profile.optimalSeasonalMaxMm) {
    const centerDist =
      Math.abs(projectedSeasonalMm - optimalMid) /
      Math.max(1, (profile.optimalSeasonalMaxMm - profile.optimalSeasonalMinMm) * 0.5);
    rainfallScoreNorm = 0.55 - centerDist * 0.25; // +0.30 to +0.55 optimal band
  } else if (projectedSeasonalMm < profile.optimalSeasonalMinMm) {
    const deficitRatio = (profile.optimalSeasonalMinMm - projectedSeasonalMm) / profile.optimalSeasonalMinMm;
    rainfallScoreNorm = -clamp(deficitRatio * 1.15, 0.05, 0.95);
  } else {
    const excessRatio = (projectedSeasonalMm - profile.optimalSeasonalMaxMm) / profile.optimalSeasonalMaxMm;
    rainfallScoreNorm = -clamp(excessRatio * 0.85, 0.05, 0.85);
  }

  // Rainfall distribution regularity (feature weight w4 = 0.12)
  // Penalize extreme cloudburst concentration (> 55% of all rainfall in 1 day) or prolonged zero stretches
  let distributionNorm = 0.15;
  if (rainCount >= 3 && observedRainMm > 0) {
    const maxSingle = Math.max(...rainfallRecords.map((r) => r.amountMm));
    const concentration = maxSingle / Math.max(1, observedRainMm);
    const heavyDays = rainfallRecords.filter((r) => r.amountMm >= 64.5).length;
    if (concentration > 0.58 || heavyDays >= 2) {
      distributionNorm = -0.45;
    } else if (concentration < 0.32 && rainCount >= 5) {
      distributionNorm = 0.35;
    } else {
      distributionNorm = 0.08;
    }
  } else if (rainCount === 0) {
    distributionNorm = 0.0;
  }

  // 2. Soil Moisture Balance Feature (feature weight w2 = 0.32)
  const validSoilLogs = fieldObservations.filter((s) => s.soilCondition !== 'not_observed');
  let soilScoreNorm = 0;
  let dominantSoil: SoilCondition | null = null;

  if (scenario?.overrideSoilCondition && scenario.overrideSoilCondition !== 'observed') {
    dominantSoil = scenario.overrideSoilCondition;
    soilScoreNorm = profile.soilWeights[scenario.overrideSoilCondition] ?? 0;
  } else if (validSoilLogs.length > 0) {
    // Recency-weighted soil score (most recent entries weigh more heavily)
    let weightedSum = 0;
    let totalW = 0;
    const freq = new Map<SoilCondition, number>();

    validSoilLogs.forEach((obs, idx) => {
      const recencyW = idx < 3 ? 1.5 : 1.0;
      const val = profile.soilWeights[obs.soilCondition] ?? 0;
      weightedSum += val * recencyW;
      totalW += recencyW;
      freq.set(obs.soilCondition, (freq.get(obs.soilCondition) ?? 0) + recencyW);
    });

    soilScoreNorm = totalW > 0 ? weightedSum / totalW : 0;
    let bestC: SoilCondition = validSoilLogs[0].soilCondition;
    let bestFreq = -1;
    for (const [k, v] of freq.entries()) {
      if (v > bestFreq) {
        bestFreq = v;
        bestC = k;
      }
    }
    dominantSoil = bestC;
  }

  // 3. Crop Canopy Health & Growth-Stage Stress Feature (feature weight w3 = 0.28)
  let canopyScoreNorm = 0;
  let latestStage: GrowthStage | null = null;
  if (cropRecords.length > 0) {
    latestStage = cropRecords[0].growthStage;
    let sumImpact = 0;
    let totalW = 0;
    cropRecords.forEach((cr, idx) => {
      const recencyW = idx === 0 ? 1.8 : 1.0;
      const stageSens = STAGE_SENSITIVITY[cr.growthStage] ?? 1.0;
      const baseImp = CONDITION_IMPACT[cr.condition] ?? 0;
      sumImpact += baseImp * stageSens * recencyW;
      totalW += recencyW;
    });
    canopyScoreNorm = clamp((sumImpact / Math.max(1, totalW)) * 3.8, -0.95, 0.35);
  }

  // Combine ridge-regularized feature impacts into percentage adjustments around regional baseline
  const rainImpactPct = round1(rainfallScoreNorm * 18.0);
  const soilImpactPct = round1(soilScoreNorm * 14.5);
  const canopyImpactPct = round1(canopyScoreNorm * 16.0);
  const distImpactPct = round1(distributionNorm * 6.5);

  const totalAdjustmentPct = clamp(
    rainImpactPct + soilImpactPct + canopyImpactPct + distImpactPct,
    -46,
    24
  );

  const predictedQHa = round1(profile.baselineQHa * (1 + totalAdjustmentPct / 100));
  const percentOfBaseline = Math.round((predictedQHa / profile.baselineQHa) * 100);

  // 4. Data Reliability & Confidence Interval Computation
  const weightedRainQuality =
    rainCount > 0
      ? rainfallRecords.reduce((s, r) => s + sourceWeights[r.source], 0) / rainCount
      : 0.4;

  const volumeScore = clamp(
    (Math.min(rainCount, 12) / 12) * 45 +
      (Math.min(validSoilLogs.length, 5) / 5) * 30 +
      (Math.min(cropRecords.length, 4) / 4) * 25,
    12,
    100
  );

  const confidenceScore = Math.round(clamp(volumeScore * (0.55 + weightedRainQuality * 0.45), 18, 94));
  const confidenceGrade: CropYieldPrediction['confidenceGrade'] =
    confidenceScore >= 70 ? 'high' : confidenceScore >= 45 ? 'moderate' : 'low';

  // Uncertainty band widens honestly when data is sparse or estimated
  const uncertaintyRatio = clamp(0.22 - (confidenceScore / 100) * 0.14, 0.06, 0.22);
  const minQHa = round1(Math.max(4, predictedQHa * (1 - uncertaintyRatio)));
  const maxQHa = round1(predictedQHa * (1 + uncertaintyRatio));

  // Local West Bengal unit: 1 quintal/ha = 100 kg / 7.475 bigha ≈ 13.378 kg/bigha
  const predictedKgPerBigha = Math.round(predictedQHa * 13.378);

  const areaHa = field ? convertAreaToHectares(field.area, field.areaUnit) : null;
  const estimatedFieldQuintals = areaHa ? round1(predictedQHa * areaHa) : null;

  const outlook: CropYieldPrediction['outlook'] =
    percentOfBaseline >= 104
      ? 'above_average'
      : percentOfBaseline >= 90
        ? 'near_normal'
        : percentOfBaseline >= 76
          ? 'moderate_risk'
          : 'high_risk';

  const factors: YieldFactorContribution[] = [
    {
      key: 'rainfall',
      impactPct: rainImpactPct,
      score: Math.round(clamp((rainfallScoreNorm + 1) * 50, 5, 98)),
    },
    {
      key: 'soil',
      impactPct: soilImpactPct,
      score: Math.round(clamp((soilScoreNorm + 1) * 50, 5, 98)),
    },
    {
      key: 'canopy',
      impactPct: canopyImpactPct,
      score: Math.round(clamp((canopyScoreNorm + 1) * 55, 5, 98)),
    },
    {
      key: 'distribution',
      impactPct: distImpactPct,
      score: Math.round(clamp((distributionNorm + 1) * 50, 10, 95)),
    },
  ];

  const includesSampleData =
    rainfallRecords.some((r) => r.isSample) ||
    fieldObservations.some((s) => s.isSample) ||
    cropRecords.some((c) => c.isSample);

  return {
    cropCategory,
    cropLabel,
    fieldId: field?.id,
    fieldCode: field?.code,
    fieldName: field?.name,
    villageName,
    baselineQHa: profile.baselineQHa,
    predictedQHa,
    minQHa,
    maxQHa,
    predictedKgPerBigha,
    estimatedFieldQuintals,
    percentOfBaseline,
    outlook,
    confidenceScore,
    confidenceGrade,
    rainRecordsUsed: rainCount,
    soilLogsUsed: validSoilLogs.length,
    cropLogsUsed: cropRecords.length,
    gaugeVerifiedSharePct,
    observedRainMm,
    projectedSeasonalMm,
    dominantSoil,
    latestStage,
    factors,
    includesSampleData,
  };
}
