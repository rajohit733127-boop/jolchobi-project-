import type {
  CropRecord,
  FieldObservation,
  FieldPlot,
  RainfallRecord,
  Village,
} from '../types/models';

export interface HashChainBlock {
  seq: number;
  id: string;
  entityType: 'rainfall' | 'crop' | 'soil';
  date: string;
  summary: string;
  prevHash: string;
  blockHash: string;
}

export interface PlausibilityFinding {
  id: string;
  severity: 'info' | 'warning';
  code: 'rainfall_spike' | 'soil_rain_mismatch' | 'missing_date_gap' | 'estimation_ratio';
  date: string;
  villageId?: string;
  titleEn: string;
  titleBn: string;
  detailEn: string;
  detailBn: string;
  suggestedZeroDate?: string;
}

export interface RecordIntegrityReport {
  totalRecords: number;
  chainedCount: number;
  rootSealHash: string;
  recentBlocks: HashChainBlock[];
  completenessScore: number;
  gaugeReliabilityPct: number;
  plausibilityScore: number;
  missingDateGaps: string[];
  findings: PlausibilityFinding[];
  computedAt: string;
}

async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const bytes = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Deterministic fallback hash if subtle crypto is unavailable in an insecure context
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`.repeat(4);
}

function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export async function computeRecordIntegrityReport(
  rainfallRecords: RainfallRecord[],
  cropRecords: CropRecord[],
  fieldObservations: FieldObservation[],
  villagesMap: Map<string, Village>,
  fieldsMap: Map<string, FieldPlot>
): Promise<RecordIntegrityReport> {
  type UnifiedItem = {
    id: string;
    entityType: 'rainfall' | 'crop' | 'soil';
    date: string;
    createdAt: string;
    canonical: string;
    summary: string;
  };

  const unified: UnifiedItem[] = [
    ...rainfallRecords.map((r) => ({
      id: r.id,
      entityType: 'rainfall' as const,
      date: r.date,
      createdAt: r.createdAt,
      canonical: `R|${r.id}|${r.date}|${r.villageId}|${r.fieldId ?? ''}|${r.amountMm.toFixed(1)}|${r.source}`,
      summary: `${villagesMap.get(r.villageId)?.name ?? 'Village'} · ${r.amountMm.toFixed(1)} mm (${r.source})`,
    })),
    ...cropRecords.map((c) => ({
      id: c.id,
      entityType: 'crop' as const,
      date: c.observationDate,
      createdAt: c.createdAt,
      canonical: `C|${c.id}|${c.observationDate}|${c.villageId}|${c.fieldId}|${c.cropName}|${c.growthStage}|${c.condition}`,
      summary: `${c.cropName} · ${c.growthStage} · ${fieldsMap.get(c.fieldId)?.code ?? ''}`,
    })),
    ...fieldObservations.map((s) => ({
      id: s.id,
      entityType: 'soil' as const,
      date: s.date,
      createdAt: s.createdAt,
      canonical: `S|${s.id}|${s.date}|${s.villageId}|${s.fieldId}|${s.soilCondition}`,
      summary: `${villagesMap.get(s.villageId)?.name ?? 'Village'} · Soil: ${s.soilCondition}`,
    })),
  ].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));

  // Build SHA-256 tamper-evident hash chain
  let prevHash = '0000000000000000000000000000000000000000000000000000000000000000';
  const blocks: HashChainBlock[] = [];

  for (let i = 0; i < unified.length; i++) {
    const item = unified[i];
    const blockHash = await sha256Hex(`${prevHash}|${i + 1}|${item.canonical}`);
    blocks.push({
      seq: i + 1,
      id: item.id,
      entityType: item.entityType,
      date: item.date,
      summary: item.summary,
      prevHash,
      blockHash,
    });
    prevHash = blockHash;
  }

  const rootSealHash =
    blocks.length > 0 ? `JCH-${prevHash.slice(0, 12).toUpperCase()}` : 'JCH-EMPTY-LEDGER';

  const findings: PlausibilityFinding[] = [];

  // 1. Cross-village same-date rainfall spike check
  const rainByDate = new Map<string, RainfallRecord[]>();
  for (const r of rainfallRecords) {
    const arr = rainByDate.get(r.date) ?? [];
    arr.push(r);
    rainByDate.set(r.date, arr);
  }
  for (const [date, items] of rainByDate.entries()) {
    if (items.length >= 2) {
      const sortedVals = items.map((x) => x.amountMm).sort((a, b) => a - b);
      const median = sortedVals[Math.floor(sortedVals.length / 2)];
      for (const r of items) {
        if (r.amountMm >= 65 && median > 0 && r.amountMm > median * 3.2) {
          const vName = villagesMap.get(r.villageId)?.name ?? 'Village';
          findings.push({
            id: `spike-${r.id}`,
            severity: 'warning',
            code: 'rainfall_spike',
            date,
            villageId: r.villageId,
            titleEn: `Localized Rainfall Spike (${r.amountMm.toFixed(1)} mm in ${vName})`,
            titleBn: `অস্বাভাবিক বৃষ্টিপাত (${vName}: ${r.amountMm.toFixed(1)} মিমি)`,
            detailEn: `Exceeds the same-day village median (${median.toFixed(1)} mm) by >3.2x. Verify rain-gauge meniscus reading.`,
            detailBn: `একই দিনের গড় বৃষ্টিপাতের (${median.toFixed(1)} মিমি) তুলনায় ৩.২ গুণের বেশি। মাপক যন্ত্র পুনরায় যাচাই করুন।`,
          });
        }
      }
    }
  }

  // 2. Physical Rainfall–Soil Consistency Check
  const rainByVillageDate = new Map<string, number>();
  for (const r of rainfallRecords) {
    const k = `${r.villageId}|${r.date}`;
    rainByVillageDate.set(k, (rainByVillageDate.get(k) ?? 0) + r.amountMm);
  }
  for (const obs of fieldObservations.slice(0, 20)) {
    const rainToday = rainByVillageDate.get(`${obs.villageId}|${obs.date}`) ?? 0;
    const rainPrev = rainByVillageDate.get(`${obs.villageId}|${addDaysIso(obs.date, -1)}`) ?? 0;
    if (obs.soilCondition === 'dry' && (rainToday >= 40 || rainPrev >= 50)) {
      const vName = villagesMap.get(obs.villageId)?.name ?? 'Village';
      findings.push({
        id: `soil-rain-${obs.id}`,
        severity: 'warning',
        code: 'soil_rain_mismatch',
        date: obs.date,
        villageId: obs.villageId,
        titleEn: `Soil-Rain Contrast in ${vName}`,
        titleBn: `${vName}-এ মাটি ও বৃষ্টির তথ্যে অসামঞ্জস্য`,
        detailEn: `Field marked "Dry" on ${obs.date} despite ${(rainToday + rainPrev).toFixed(1)} mm rain in 48h. Check ridge runoff.`,
        detailBn: `৪৮ ঘণ্টায় ${(rainToday + rainPrev).toFixed(1)} মিমি বৃষ্টির পরও মাটি "শুষ্ক" নথিভুক্ত হয়েছে।`,
      });
    }
  }

  // 3. Missing != Zero Gap Detector (recent 10-day window between recorded rainfall dates)
  const recordedRainDates = Array.from(new Set(rainfallRecords.map((r) => r.date))).sort();
  const missingDateGaps: string[] = [];
  if (recordedRainDates.length >= 2) {
    const latest = recordedRainDates[recordedRainDates.length - 1];
    const startWindow = addDaysIso(latest, -9);
    const dateSet = new Set(recordedRainDates);
    for (let i = 0; i <= 9; i++) {
      const candidate = addDaysIso(startWindow, i);
      if (!dateSet.has(candidate) && candidate >= recordedRainDates[0]) {
        missingDateGaps.push(candidate);
      }
    }
  }

  if (missingDateGaps.length > 0) {
    const latestGap = missingDateGaps[missingDateGaps.length - 1];
    findings.push({
      id: `gap-${latestGap}`,
      severity: 'info',
      code: 'missing_date_gap',
      date: latestGap,
      titleEn: `${missingDateGaps.length} Unrecorded Days (Missing ≠ Zero)`,
      titleBn: `${missingDateGaps.length} দিনের তথ্য অলিপিবদ্ধ (অনুপস্থিত ≠ শূন্য)`,
      detailEn: `JolChhobi never fabricates 0 mm for missing logs. Seal ${latestGap} as 0.0 mm if confirmed dry.`,
      detailBn: `জলছবি অনুপস্থিত দিনকে নিজে থেকে ০ ধরে না। যদি বৃষ্টি না হয়ে থাকে, তবে ${latestGap} কে ০.০ মিমি হিসেবে সিল করুন।`,
      suggestedZeroDate: latestGap,
    });
  }

  // 4. Gauge vs Estimated Reliability Ratio
  const gaugeCount = rainfallRecords.filter((r) => r.source === 'rain_gauge').length;
  const gaugeReliabilityPct =
    rainfallRecords.length > 0 ? Math.round((gaugeCount / rainfallRecords.length) * 100) : 100;

  if (rainfallRecords.length >= 4 && gaugeReliabilityPct < 45) {
    findings.push({
      id: 'est-ratio',
      severity: 'info',
      code: 'estimation_ratio',
      date: recordedRainDates[recordedRainDates.length - 1] ?? '',
      titleEn: `Low Rain-Gauge Share (${gaugeReliabilityPct}%)`,
      titleBn: `বৃষ্টিমাপক যন্ত্রের ডেটা কম (${gaugeReliabilityPct}%)`,
      detailEn: `Most rainfall entries are estimated. Pair observations with a graduated cylinder gauge for higher accuracy.`,
      detailBn: `বেশিরভাগ তথ্য অনুমাননির্ভর। সঠিক পরিমাপের জন্য স্কেলযুক্ত বৃষ্টিমাপক যন্ত্র ব্যবহার করুন।`,
    });
  }

  const completenessScore =
    unified.length === 0
      ? 100
      : Math.max(40, Math.min(100, Math.round(100 - missingDateGaps.length * 4)));

  const warningCount = findings.filter((f) => f.severity === 'warning').length;
  const plausibilityScore =
    unified.length === 0 ? 100 : Math.max(55, Math.min(100, 100 - warningCount * 12));

  return {
    totalRecords: unified.length,
    chainedCount: blocks.length,
    rootSealHash,
    recentBlocks: blocks.slice(-4).reverse(),
    completenessScore,
    gaugeReliabilityPct,
    plausibilityScore,
    missingDateGaps,
    findings,
    computedAt: new Date().toISOString(),
  };
}
