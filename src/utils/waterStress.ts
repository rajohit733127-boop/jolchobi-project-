import type {
  CropCondition,
  CropRecord,
  FieldObservation,
  FieldPlot,
  RainfallRecord,
  SoilCondition,
} from '../types/models';

export type WaterStressStatus =
  | 'none'
  | 'optimal'
  | 'watch'
  | 'drought_stress'
  | 'excess_water'
  | 'critical';

export interface PlotWaterStressAssessment {
  fieldId: string;
  fieldCode: string;
  fieldName: string;
  villageId: string;
  villageName: string;
  cropName?: string;
  stressScore: number; // 0 = optimal, 100 = severe stress
  status: Exclude<WaterStressStatus, 'none'>;
  direction: 'balanced' | 'deficit' | 'excess';
  recent14dMm: number;
  latestSoil: SoilCondition | null;
  latestCropCondition: CropCondition | null;
  actionEn: string;
  actionBn: string;
}

export interface CropWaterStressReport {
  status: WaterStressStatus;
  overallScore: number;
  direction: 'balanced' | 'deficit' | 'excess';
  windowStart: string;
  windowEnd: string;
  recent14dRainfallMm: number;
  droughtPlotsCount: number;
  waterloggedPlotsCount: number;
  stressedCropLogsCount: number;
  evaluatedPlotsCount: number;
  includesSampleData: boolean;
  advisoryEn: string;
  advisoryBn: string;
  plotAssessments: PlotWaterStressAssessment[];
}

function subtractIsoDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

/**
 * Computes a real-time Crop Water-Stress Index (0–100) from local IndexedDB
 * rainfall records, soil moisture logs, and visible crop stress observations.
 */
export function calculateCropWaterStress(
  rainfallRecords: RainfallRecord[],
  fieldObservations: FieldObservation[],
  cropRecords: CropRecord[],
  fields: FieldPlot[],
  villagesMap: Map<string, {name: string}>
): CropWaterStressReport {
  const allDates: string[] = [
    ...rainfallRecords.map((r) => r.date),
    ...fieldObservations.map((s) => s.date),
    ...cropRecords.map((c) => c.observationDate),
  ];

  if (allDates.length === 0) {
    return {
      status: 'none',
      overallScore: 0,
      direction: 'balanced',
      windowStart: '',
      windowEnd: '',
      recent14dRainfallMm: 0,
      droughtPlotsCount: 0,
      waterloggedPlotsCount: 0,
      stressedCropLogsCount: 0,
      evaluatedPlotsCount: 0,
      includesSampleData: false,
      advisoryEn: '',
      advisoryBn: '',
      plotAssessments: [],
    };
  }

  let latestDate = allDates[0];
  for (const dt of allDates) {
    if (dt > latestDate) latestDate = dt;
  }

  const windowStart = subtractIsoDays(latestDate, 13);

  const recentRain = rainfallRecords.filter((r) => r.date >= windowStart && r.date <= latestDate);
  const recentSoil = fieldObservations.filter((s) => s.date >= windowStart && s.date <= latestDate);
  const recentCrops = cropRecords.filter(
    (c) => c.observationDate >= windowStart && c.observationDate <= latestDate
  );

  const recent14dRainfallMm =
    Math.round(recentRain.reduce((sum, r) => sum + r.amountMm, 0) * 10) / 10;

  const includesSampleData =
    recentRain.some((r) => r.isSample) ||
    recentSoil.some((s) => s.isSample) ||
    recentCrops.some((c) => c.isSample);

  const stressedCropLogsCount = recentCrops.filter((c) => c.condition !== 'normal').length;

  // Identify relevant fields (either fields present in data or all known fields that belong to active villages)
  const relevantFieldIds = new Set<string>();
  recentRain.forEach((r) => r.fieldId && relevantFieldIds.add(r.fieldId));
  recentSoil.forEach((s) => s.fieldId && relevantFieldIds.add(s.fieldId));
  recentCrops.forEach((c) => c.fieldId && relevantFieldIds.add(c.fieldId));

  // If records have villageId without fieldId, fallback to fields registered in those villages
  if (relevantFieldIds.size === 0) {
    const activeVillages = new Set<string>([
      ...recentRain.map((r) => r.villageId),
      ...recentSoil.map((s) => s.villageId),
      ...recentCrops.map((c) => c.villageId),
    ]);
    fields.forEach((f) => {
      if (activeVillages.has(f.villageId)) relevantFieldIds.add(f.id);
    });
  }

  const fieldsById = new Map(fields.map((f) => [f.id, f]));
  const plotAssessments: PlotWaterStressAssessment[] = [];

  for (const fieldId of relevantFieldIds) {
    const field = fieldsById.get(fieldId);
    const villageId =
      field?.villageId ??
      recentSoil.find((s) => s.fieldId === fieldId)?.villageId ??
      recentCrops.find((c) => c.fieldId === fieldId)?.villageId ??
      recentRain.find((r) => r.fieldId === fieldId)?.villageId ??
      '';
    const villageName = villagesMap.get(villageId)?.name ?? 'Unspecified';

    // Combine field-specific rainfall, falling back to village rainfall if plot had no dedicated gauge
    const fieldRain = recentRain.filter((r) => r.fieldId === fieldId);
    const effectiveRain =
      fieldRain.length > 0 ? fieldRain : recentRain.filter((r) => r.villageId === villageId);
    const plot14dMm =
      Math.round(effectiveRain.reduce((sum, r) => sum + r.amountMm, 0) * 10) / 10;

    const plotSoil = [...recentSoil]
      .filter((s) => s.fieldId === fieldId)
      .sort((a, b) => b.date.localeCompare(a.date));
    const latestSoil: SoilCondition | null = plotSoil[0]?.soilCondition ?? null;

    const plotCrops = [...recentCrops]
      .filter((c) => c.fieldId === fieldId)
      .sort((a, b) => b.observationDate.localeCompare(a.observationDate));
    const latestCrop = plotCrops[0] ?? null;
    const latestCropCondition: CropCondition | null = latestCrop?.condition ?? null;

    let deficitPoints = 0;
    let excessPoints = 0;

    // 1. Rainfall component (14-day window; ideal rural Tapan Block range ~25–85 mm)
    if (plot14dMm < 12) deficitPoints += 34;
    else if (plot14dMm < 25) deficitPoints += 18;
    else if (plot14dMm > 120) excessPoints += 38;
    else if (plot14dMm > 85) excessPoints += 22;

    // 2. Soil moisture component
    if (latestSoil === 'dry') deficitPoints += 42;
    else if (latestSoil === 'slightly_moist') deficitPoints += 16;
    else if (latestSoil === 'waterlogged') excessPoints += 44;
    else if (latestSoil === 'wet') excessPoints += 16;

    // 3. Visible crop stress component
    if (latestCropCondition === 'wilting') deficitPoints += 34;
    else if (latestCropCondition === 'slow_growth') deficitPoints += 20;
    else if (latestCropCondition === 'yellowing') {
      // Yellowing can signal either nitrogen leaching/waterlogging or drought
      if (excessPoints >= deficitPoints) excessPoints += 22;
      else deficitPoints += 20;
    } else if (latestCropCondition === 'waterlogging') {
      excessPoints += 36;
    }

    const direction: 'balanced' | 'deficit' | 'excess' =
      deficitPoints === 0 && excessPoints === 0
        ? 'balanced'
        : deficitPoints >= excessPoints
          ? 'deficit'
          : 'excess';

    const stressScore = Math.min(100, Math.max(deficitPoints, excessPoints));

    let status: Exclude<WaterStressStatus, 'none'> = 'optimal';
    if (stressScore >= 72) {
      status = 'critical';
    } else if (stressScore >= 46) {
      status = direction === 'excess' ? 'excess_water' : 'drought_stress';
    } else if (stressScore >= 24) {
      status = 'watch';
    }

    let actionEn = 'Moisture balance is steady; continue routine weekly gauge and soil checks.';
    let actionBn = 'মাটির আর্দ্রতা স্বাভাবিক আছে; নিয়মিত সাপ্তাহিক পর্যবেক্ষণ চালিয়ে যান।';

    if (direction === 'deficit' && stressScore >= 46) {
      actionEn =
        'Schedule light supplemental irrigation (morning/evening), mulch ridges, and monitor leaves for midday wilting.';
      actionBn =
        'সকালে বা বিকেলে হালকা সম্পূরক সেচ দিন, জমির আর্দ্রতা ধরে রাখুন এবং পাতা নেতিয়ে পড়া পর্যবেক্ষণ করুন।';
    } else if (direction === 'excess' && stressScore >= 46) {
      actionEn =
        'Clear bund drainage outlets immediately to lower standing water and prevent root oxygen stress.';
      actionBn =
        'শিকড়ের ক্ষতি এড়াতে দ্রুত আইলের নিকাশি নালা পরিষ্কার করে জমে থাকা অতিরিক্ত জল বের করুন।';
    } else if (status === 'watch') {
      actionEn =
        direction === 'excess'
          ? 'Soil is nearing saturation; keep field outlets clear before the next shower.'
          : 'Topsoil is drying; verify moisture at 5 cm depth over the next 48 hours.';
      actionBn =
        direction === 'excess'
          ? 'মাটি অতিরিক্ত ভেজা হয়ে উঠছে; পরবর্তী বৃষ্টির আগে জল নিকাশির পথ খোলা রাখুন।'
          : 'উপরের মাটি শুকিয়ে যাচ্ছে; আগামী ৪৮ ঘণ্টার মধ্যে মাটির আর্দ্রতা যাচাই করুন।';
    }

    plotAssessments.push({
      fieldId,
      fieldCode: field?.code ?? fieldId.slice(0, 6).toUpperCase(),
      fieldName: field?.name ?? 'Recorded Plot',
      villageId,
      villageName,
      cropName: latestCrop?.cropName,
      stressScore,
      status,
      direction,
      recent14dMm: plot14dMm,
      latestSoil,
      latestCropCondition,
      actionEn,
      actionBn,
    });
  }

  plotAssessments.sort((a, b) => b.stressScore - a.stressScore);

  const droughtPlotsCount = plotAssessments.filter(
    (p) => p.direction === 'deficit' && p.stressScore >= 46
  ).length;
  const waterloggedPlotsCount = plotAssessments.filter(
    (p) => p.direction === 'excess' && p.stressScore >= 46
  ).length;

  // Overall score weights worst plot (60%) + mean plot stress (40%) so a single severely stressed field triggers a warning
  let overallScore = 0;
  let direction: 'balanced' | 'deficit' | 'excess' = 'balanced';
  if (plotAssessments.length > 0) {
    const peak = plotAssessments[0].stressScore;
    const avg =
      plotAssessments.reduce((sum, p) => sum + p.stressScore, 0) / plotAssessments.length;
    overallScore = Math.round(peak * 0.65 + avg * 0.35);
    direction = plotAssessments[0].direction;
  } else {
    // Fallback when only village rainfall exists with no field plots
    if (recent14dRainfallMm < 15) {
      overallScore = 52;
      direction = 'deficit';
    } else if (recent14dRainfallMm > 110) {
      overallScore = 58;
      direction = 'excess';
    } else {
      overallScore = 14;
      direction = 'balanced';
    }
  }

  let status: Exclude<WaterStressStatus, 'none'> = 'optimal';
  if (overallScore >= 70 || plotAssessments.some((p) => p.status === 'critical')) {
    status = 'critical';
  } else if (overallScore >= 45 || droughtPlotsCount > 0 || waterloggedPlotsCount > 0) {
    status =
      waterloggedPlotsCount > droughtPlotsCount
        ? 'excess_water'
        : droughtPlotsCount > 0
          ? 'drought_stress'
          : direction === 'excess'
            ? 'excess_water'
            : 'drought_stress';
  } else if (overallScore >= 24) {
    status = 'watch';
  }

  let advisoryEn =
    'Recent rainfall and soil observations indicate balanced field moisture across monitored plots.';
  let advisoryBn =
    'সাম্প্রতিক বৃষ্টিপাত ও মাটির পর্যবেক্ষণ অনুযায়ী পর্যবেক্ষিত জমিগুলোতে আর্দ্রতার ভারসাম্য ভালো আছে।';

  if (status === 'critical') {
    advisoryEn =
      direction === 'excess'
        ? 'Severe waterlogging stress detected in one or more plots. Open bund outlets promptly and inspect submerged roots.'
        : 'Severe crop moisture-deficit stress detected (dry soil + visible wilting/slow growth). Prioritize protective irrigation immediately.';
    advisoryBn =
      direction === 'excess'
        ? 'এক বা একাধিক জমিতে তীব্র জলাবদ্ধতা চাপ ধরা পড়েছে। দ্রুত আইলের নিকাশি পথ খুলে জল নামিয়ে দিন।'
        : 'তীব্র জলের ঘাটতি ও ফসলের চাপ (শুষ্ক মাটি ও নেতিয়ে পড়া) ধরা পড়েছে। দ্রুত জরুরি সেচের ব্যবস্থা নিন।';
  } else if (status === 'drought_stress') {
    advisoryEn =
      'Moisture-deficit stress is emerging in upland or drying plots. Plan light irrigation and check soil moisture before midday.';
    advisoryBn =
      'উঁচু ও শুষ্ক জমিগুলোতে জলের ঘাটতি দেখা দিচ্ছে। হালকা সেচের পরিকল্পনা করুন এবং দুপুরে পাতার অবস্থা যাচাই করুন।';
  } else if (status === 'excess_water') {
    advisoryEn =
      'Standing water or wet soil stress observed in lowland plots. Clear field drainage channels and delay nitrogen top-dressing until water recedes.';
    advisoryBn =
      'নিচু জমিগুলোতে অতিরিক্ত জল ও জলাবদ্ধতা দেখা যাচ্ছে। নিকাশি পথ পরিষ্কার রাখুন এবং জল না নামা পর্যন্ত সার প্রয়োগ স্থগিত রাখুন।';
  } else if (status === 'watch') {
    advisoryEn =
      'Early moisture imbalance noted on select plots. Re-check soil feel and rain gauge readings within 48 hours.';
    advisoryBn =
      'কিছু জমিতে প্রাথমিক আর্দ্রতার তারতম্য দেখা গেছে। আগামী ৪৮ ঘণ্টার মধ্যে মাটির অবস্থা ও বৃষ্টিমাপক যন্ত্র যাচাই করুন।';
  }

  return {
    status,
    overallScore,
    direction,
    windowStart,
    windowEnd: latestDate,
    recent14dRainfallMm,
    droughtPlotsCount,
    waterloggedPlotsCount,
    stressedCropLogsCount,
    evaluatedPlotsCount: plotAssessments.length,
    includesSampleData,
    advisoryEn,
    advisoryBn,
    plotAssessments,
  };
}
