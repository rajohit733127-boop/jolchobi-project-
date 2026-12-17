import {jsPDF} from 'jspdf';
import type {
  CropRecord,
  FieldObservation,
  FieldPlot,
  RainfallRecord,
  Village,
} from '../types/models';

export interface PdfReportInput {
  reportTitle: string;
  reportTypeLabel: string;
  dateFrom: string;
  dateTo: string;
  villageName: string;
  fieldLabel?: string;
  includesSampleData: boolean;
  rainfallRecords: RainfallRecord[];
  cropRecords: CropRecord[];
  soilObservations: FieldObservation[];
  villagesMap: Map<string, Village>;
  fieldsMap: Map<string, FieldPlot>;
}

const SOURCE_LABELS: Record<string, string> = {
  rain_gauge: 'Rain gauge (measured)',
  farmer_estimated: 'Farmer estimated',
  reported_other: 'Reported by other',
};

const STAGE_LABELS: Record<string, string> = {
  sowing: 'Sowing',
  germination: 'Germination',
  seedling: 'Seedling',
  vegetative: 'Vegetative growth',
  flowering: 'Flowering',
  grain_formation: 'Grain formation',
  harvesting: 'Harvesting',
};

const CONDITION_LABELS: Record<string, string> = {
  normal: 'Normal appearance',
  wilting: 'Wilting',
  yellowing: 'Yellowing',
  slow_growth: 'Slow growth',
  waterlogging: 'Visible waterlogging',
  other: 'Other',
};

const SOIL_LABELS: Record<string, string> = {
  dry: 'Dry',
  slightly_moist: 'Slightly moist',
  moist: 'Moist',
  wet: 'Wet',
  waterlogged: 'Waterlogged',
  not_observed: 'Not observed',
};

export function generateFieldPdfReport(input: PdfReportInput): string {
  const doc = new jsPDF({unit: 'mm', format: 'a4'});
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  let y = 16;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 18) {
      doc.addPage();
      y = 18;
    }
  };

  // Header band (Creamy gold + sky blue accent)
  doc.setFillColor(253, 251, 244);
  doc.rect(0, 0, pageWidth, 34, 'F');
  doc.setDrawColor(212, 155, 26);
  doc.setLineWidth(0.8);
  doc.line(0, 34, pageWidth, 34);

  // Official JolChhobi camera + water-drop + paddy vector emblem
  doc.setDrawColor(9, 69, 26);
  doc.setLineWidth(0.95);
  doc.roundedRect(margin, 11.5, 16, 11, 2, 2, 'S');
  doc.setFillColor(9, 69, 26);
  doc.rect(margin + 13.2, 13, 1.1, 1.1, 'F');
  doc.rect(margin + 14.6, 13, 1.1, 1.1, 'F');

  // Blue water droplet centered over camera
  doc.setFillColor(0, 128, 212);
  doc.circle(margin + 8, 17.5, 4.4, 'F');
  doc.triangle(margin + 8, 9.2, margin + 4.1, 16.5, margin + 11.9, 16.5, 'F');

  // Green terraced paddy field & golden grain accent inside drop
  doc.setFillColor(34, 139, 34);
  doc.ellipse(margin + 8, 19.6, 3.3, 1.8, 'F');
  doc.setFillColor(245, 180, 20);
  doc.circle(margin + 9.5, 15.8, 1.1, 'F');

  doc.setTextColor(0, 115, 198);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('Jol', margin + 19, 15.5);
  doc.setTextColor(9, 69, 26);
  doc.text('Chhobi', margin + 27.6, 15.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(78, 96, 86);
  doc.text('Village Rainfall and Crop-Stress Diary | Tapan Block, Dakshin Dinajpur', margin + 19, 21.5);
  doc.text(
    'SEVA First Innovation Program  |  Made by ROHIT ROY (VII), PM SHRI JAWAHAR NAVODAYA VIDYALAYA',
    margin + 19,
    27
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(2, 132, 199);
  doc.text(input.reportTypeLabel.toUpperCase(), pageWidth - margin, 15, {align: 'right'});
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(78, 96, 86);
  doc.text(`Generated: ${new Date().toISOString().slice(0, 10)}`, pageWidth - margin, 21, {align: 'right'});

  y = 43;

  // Report title & metadata block
  doc.setTextColor(27, 42, 34);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(input.reportTitle, margin, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(78, 96, 86);
  const scopeParts = [
    `Period: ${input.dateFrom || 'Start'} to ${input.dateTo || 'Latest'}`,
    `Village: ${input.villageName}`,
    input.fieldLabel ? `Field: ${input.fieldLabel}` : null,
  ].filter(Boolean);
  doc.text(scopeParts.join('   |   '), margin, y);
  y += 5;

  if (input.includesSampleData) {
    doc.setFillColor(254, 243, 199);
    doc.setDrawColor(212, 155, 26);
    doc.roundedRect(margin, y, contentWidth, 8, 1.5, 1.5, 'FD');
    doc.setTextColor(146, 64, 14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('NOTICE: Includes clearly labelled Demonstration Mode sample records.', margin + 3, y + 5.2);
    y += 12;
  } else {
    y += 4;
  }

  // KPI Summary Strip
  const totalMm = input.rainfallRecords.reduce((acc, r) => acc + r.amountMm, 0);
  const gaugeCount = input.rainfallRecords.filter((r) => r.source === 'rain_gauge').length;
  const estCount = input.rainfallRecords.filter((r) => r.source === 'farmer_estimated').length;
  const repCount = input.rainfallRecords.filter((r) => r.source === 'reported_other').length;

  const boxW = (contentWidth - 9) / 4;
  const kpis = [
    {label: 'Total Rainfall', value: `${totalMm.toFixed(1)} mm`},
    {label: 'Rainfall Entries', value: `${input.rainfallRecords.length}`},
    {label: 'Crop Observations', value: `${input.cropRecords.length}`},
    {label: 'Soil Observations', value: `${input.soilObservations.length}`},
  ];
  kpis.forEach((kpi, idx) => {
    const x = margin + idx * (boxW + 3);
    doc.setFillColor(250, 246, 234);
    doc.setDrawColor(229, 220, 196);
    doc.roundedRect(x, y, boxW, 18, 2, 2, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(78, 96, 86);
    doc.text(kpi.label, x + 3, y + 6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(27, 42, 34);
    doc.text(kpi.value, x + 3, y + 13.5);
  });
  y += 24;

  // Source Reliability Strip
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(27, 42, 34);
  doc.text('Rainfall Data Sources:', margin, y);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(78, 96, 86);
  doc.text(
    `Rain-gauge measured: ${gaugeCount}   |   Farmer estimated: ${estCount}   |   Reported by others: ${repCount}`,
    margin + 39,
    y
  );
  y += 8;

  // Inline Vector Rainfall Bar Chart (Daily aggregated up to last 14 recorded days)
  const dailyMap = new Map<string, number>();
  for (const r of input.rainfallRecords) {
    dailyMap.set(r.date, (dailyMap.get(r.date) ?? 0) + r.amountMm);
  }
  const dailySeries = Array.from(dailyMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-14);

  if (dailySeries.length > 0) {
    ensureSpace(55);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(27, 42, 34);
    doc.text('Recorded Rainfall Chart (mm by Observation Date)', margin, y);
    y += 4;

    const chartH = 34;
    const chartTop = y;
    const chartBottom = chartTop + chartH;
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(229, 220, 196);
    doc.rect(margin, chartTop, contentWidth, chartH + 8, 'FD');

    const maxMm = Math.max(...dailySeries.map((d) => d[1]), 1);
    const barSlot = (contentWidth - 12) / dailySeries.length;
    const barW = Math.min(10, barSlot * 0.65);

    dailySeries.forEach(([date, mm], idx) => {
      const h = (mm / maxMm) * (chartH - 10);
      const bx = margin + 6 + idx * barSlot + (barSlot - barW) / 2;
      const by = chartBottom - h;
      doc.setFillColor(2, 132, 199);
      doc.rect(bx, by, barW, Math.max(h, 0.8), 'F');

      doc.setFontSize(6.5);
      doc.setTextColor(78, 96, 86);
      doc.text(mm.toFixed(0), bx + barW / 2, by - 1.5, {align: 'center'});
      doc.text(date.slice(5), bx + barW / 2, chartBottom + 4.5, {align: 'center'});
    });
    y = chartBottom + 14;
  }

  // Rainfall Table
  ensureSpace(28);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(27, 42, 34);
  doc.text('Rainfall Log', margin, y);
  y += 5;

  if (input.rainfallRecords.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text('No rainfall records recorded in the selected scope.', margin, y);
    y += 8;
  } else {
    doc.setFillColor(246, 240, 223);
    doc.rect(margin, y, contentWidth, 7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(27, 42, 34);
    doc.text('Date', margin + 2, y + 4.8);
    doc.text('Village / Field', margin + 26, y + 4.8);
    doc.text('Amount', margin + 84, y + 4.8);
    doc.text('Source', margin + 104, y + 4.8);
    doc.text('Type', margin + 150, y + 4.8);
    y += 7;

    doc.setFont('helvetica', 'normal');
    for (const r of input.rainfallRecords.slice(0, 30)) {
      ensureSpace(7);
      const vil = input.villagesMap.get(r.villageId)?.name ?? 'Unknown';
      const fld = r.fieldId ? input.fieldsMap.get(r.fieldId)?.code : '';
      doc.setTextColor(27, 42, 34);
      doc.text(r.date, margin + 2, y + 4.5);
      doc.text(`${vil}${fld ? ` (${fld})` : ''}`.slice(0, 30), margin + 26, y + 4.5);
      doc.text(`${r.amountMm.toFixed(1)} mm`, margin + 84, y + 4.5);
      doc.text(SOURCE_LABELS[r.source] ?? r.source, margin + 104, y + 4.5);
      doc.setTextColor(r.isSample ? 180 : 30, r.isSample ? 123 : 107, r.isSample ? 9 : 69);
      doc.text(r.isSample ? 'Sample' : 'Field', margin + 150, y + 4.5);
      doc.setDrawColor(238, 232, 215);
      doc.line(margin, y + 6.5, margin + contentWidth, y + 6.5);
      y += 6.5;
    }
    y += 6;
  }

  // Crop Observations Summary
  ensureSpace(24);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(27, 42, 34);
  doc.text('Crop Stage & Condition History', margin, y);
  y += 5;

  if (input.cropRecords.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text('No crop observations in the selected scope.', margin, y);
    y += 8;
  } else {
    doc.setFillColor(246, 240, 223);
    doc.rect(margin, y, contentWidth, 7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(27, 42, 34);
    doc.text('Obs. Date', margin + 2, y + 4.8);
    doc.text('Crop & Variety', margin + 26, y + 4.8);
    doc.text('Field', margin + 76, y + 4.8);
    doc.text('Stage', margin + 104, y + 4.8);
    doc.text('Visible Condition', margin + 138, y + 4.8);
    y += 7;

    doc.setFont('helvetica', 'normal');
    for (const c of input.cropRecords.slice(0, 25)) {
      ensureSpace(7);
      const fld = input.fieldsMap.get(c.fieldId)?.code ?? '—';
      doc.setTextColor(27, 42, 34);
      doc.text(c.observationDate, margin + 2, y + 4.5);
      doc.text(`${c.cropName}${c.variety ? ` (${c.variety})` : ''}`.slice(0, 28), margin + 26, y + 4.5);
      doc.text(fld.slice(0, 14), margin + 76, y + 4.5);
      doc.text(STAGE_LABELS[c.growthStage] ?? c.growthStage, margin + 104, y + 4.5);
      doc.text(CONDITION_LABELS[c.condition] ?? c.condition, margin + 138, y + 4.5);
      doc.setDrawColor(238, 232, 215);
      doc.line(margin, y + 6.5, margin + contentWidth, y + 6.5);
      y += 6.5;
    }
    y += 6;
  }

  // Soil Summary
  ensureSpace(22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(27, 42, 34);
  doc.text('Soil Condition Observations', margin, y);
  y += 5;

  if (input.soilObservations.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text('No soil observations in the selected scope.', margin, y);
    y += 8;
  } else {
    const soilCounts = new Map<string, number>();
    for (const s of input.soilObservations) {
      soilCounts.set(s.soilCondition, (soilCounts.get(s.soilCondition) ?? 0) + 1);
    }
    const summaryLine = Array.from(soilCounts.entries())
      .map(([k, v]) => `${SOIL_LABELS[k] ?? k}: ${v}`)
      .join('   |   ');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(78, 96, 86);
    doc.text(summaryLine, margin, y + 2);
    y += 9;
  }

  // Data Limitations & Scientific Reliability Footer Box
  ensureSpace(28);
  doc.setFillColor(240, 249, 255);
  doc.setDrawColor(186, 230, 253);
  doc.roundedRect(margin, y, contentWidth, 23, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(3, 105, 161);
  doc.text('Data Limitations & Scientific Reliability Statement', margin + 3, y + 5.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(30, 58, 76);
  const disclaimer =
    '1. Missing rainfall dates are excluded and never treated as zero rainfall.  ' +
    '2. Farmer estimates and third-party reports are distinguished from rain-gauge readings.  ' +
    '3. Visible crop conditions and soil states are field observations only, not laboratory tests, automated disease diagnoses, or yield forecasts.  ' +
    '4. Farmer personal identifiers are omitted to protect rural privacy.';
  const split = doc.splitTextToSize(disclaimer, contentWidth - 6);
  doc.text(split, margin + 3, y + 10.5);

  const filename = `jolchhobi-report-${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(filename);
  return filename;
}

function createBrandedDoc(subtitleLabel: string): {
  doc: jsPDF;
  pageWidth: number;
  pageHeight: number;
  margin: number;
  contentWidth: number;
  y: number;
  ensureSpace: (needed: number, currentY: number) => number;
} {
  const doc = new jsPDF({unit: 'mm', format: 'a4'});
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;

  doc.setFillColor(253, 251, 244);
  doc.rect(0, 0, pageWidth, 32, 'F');
  doc.setDrawColor(20, 107, 58);
  doc.setLineWidth(0.8);
  doc.line(0, 32, pageWidth, 32);

  doc.setTextColor(0, 115, 198);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('Jol', margin, 14);
  doc.setTextColor(9, 69, 26);
  doc.text('Chhobi', margin + 9, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(78, 96, 86);
  doc.text('Village Rainfall and Crop-Stress Diary | Tapan Block, Dakshin Dinajpur', margin, 20);
  doc.text('SEVA First Innovation Program | Made by Rohit Roy, PM SHRI Jawahar Navodaya Vidyalaya', margin, 25.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(2, 132, 199);
  doc.text(subtitleLabel.toUpperCase(), pageWidth - margin, 14, {align: 'right'});
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(78, 96, 86);
  doc.text(`Generated: ${new Date().toISOString().slice(0, 10)}`, pageWidth - margin, 20, {align: 'right'});

  const ensureSpace = (needed: number, currentY: number) => {
    if (currentY + needed > pageHeight - 16) {
      doc.addPage();
      return 18;
    }
    return currentY;
  };

  return {doc, pageWidth, pageHeight, margin, contentWidth, y: 40, ensureSpace};
}

export function generateProjectClarityPdf(input: {
  villagesCount: number;
  fieldsCount: number;
  rainfallCount: number;
  totalRainfallMm: number;
  cropCount: number;
  soilCount: number;
  rootSealHash: string;
  completenessScore: number;
}): string {
  const ctx = createBrandedDoc('Executive Project Clarity Dossier');
  const {doc, margin, contentWidth, ensureSpace} = ctx;
  let y = ctx.y;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(16, 56, 36);
  doc.text('JolChhobi — Project Clarity & Judge Evaluation Dossier', margin, y);
  y += 7;

  const sections: Array<{title: string; body: string}> = [
    {
      title: '1. Rural Problem & Innovation Focus',
      body: 'Farmers and agricultural students in Tapan Block (Dakshin Dinajpur, West Bengal) often lack village-level rainfall records paired with soil moisture and visible crop-stress timelines. JolChhobi bridges this gap with a zero-barrier, offline-first bilingual (English + Bengali) diary built specifically for low-connectivity rural environments.',
    },
    {
      title: '2. Full-Stack Offline-First & Cloud Architecture',
      body: 'Local telemetry is persisted instantaneously in browser IndexedDB (Dexie.js across 9 stores) so logging works smoothly even without mobile internet. When online, JolChhobi connects to Firebase Authentication (Google + Email/Password) & Firestore, Open-Meteo real-time meteorology, Google Maps village pins, and Gemini Interactions API + Google Search Grounding.',
    },
    {
      title: '3. Kaggle Agricultural Crop Benchmark Integration',
      body: 'JolChhobi embeds calibrated NPK, temperature, pH, seasonal rainfall, and yield (q/ha) benchmarks from Kaggle Crop Recommendation & West Bengal Crop Yield datasets across 8 local varieties (Aman Swarna, Ranjit, Boro Shatabdi, Tossa Jute, Mustard Tori B-9, Wheat HD-2967, Maize, Vegetables).',
    },
    {
      title: '4. Unique Tamper-Evident SHA-256 Record Maintainer',
      body: `Every logged rainfall, crop, and soil observation is chained sequentially using Web Crypto SHA-256 hashing (Root Seal: ${input.rootSealHash}). A Multi-Signal Plausibility Auditor verifies cross-village rainfall spikes, soil-rain physical consistency, and enforces Missing != Zero completeness (${input.completenessScore}%).`,
    },
  ];

  for (const s of sections) {
    y = ensureSpace(26, y);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(2, 132, 199);
    doc.text(s.title, margin, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(40, 58, 48);
    const lines = doc.splitTextToSize(s.body, contentWidth);
    doc.text(lines, margin, y);
    y += lines.length * 4.5 + 5;
  }

  y = ensureSpace(28, y);
  doc.setFillColor(244, 250, 246);
  doc.setDrawColor(198, 227, 204);
  doc.roundedRect(margin, y, contentWidth, 22, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(16, 56, 36);
  doc.text('Live Workspace Metrics Snapshot', margin + 4, y + 6.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.text(
    `Villages: ${input.villagesCount}  |  Fields: ${input.fieldsCount}  |  Rainfall Logs: ${input.rainfallCount} (${input.totalRainfallMm.toFixed(1)} mm)  |  Crop Logs: ${input.cropCount}  |  Soil Logs: ${input.soilCount}`,
    margin + 4,
    y + 14.5
  );

  const filename = `jolchhobi-project-clarity-dossier-${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(filename);
  return filename;
}

export function generateMonsoonAuditPdf(input: {
  rainfallRecords: RainfallRecord[];
  villagesMap: Map<string, Village>;
}): string {
  const ctx = createBrandedDoc('Monsoon & Rain-Gauge Audit');
  const {doc, margin, contentWidth, ensureSpace} = ctx;
  let y = ctx.y;

  const totalMm = input.rainfallRecords.reduce((s, r) => s + r.amountMm, 0);
  const gaugeCount = input.rainfallRecords.filter((r) => r.source === 'rain_gauge').length;
  const estCount = input.rainfallRecords.filter((r) => r.source === 'farmer_estimated').length;
  const repCount = input.rainfallRecords.filter((r) => r.source === 'reported_other').length;
  const maxEntry = input.rainfallRecords.reduce((m, r) => Math.max(m, r.amountMm), 0);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(16, 56, 36);
  doc.text('Rainfall Source Reliability & Monsoon Audit Report', margin, y);
  y += 7;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(60, 75, 66);
  doc.text(
    `Total Logged Rain: ${totalMm.toFixed(1)} mm  |  Entries: ${input.rainfallRecords.length}  |  Peak Daily: ${maxEntry.toFixed(1)} mm`,
    margin,
    y
  );
  y += 5.5;
  doc.text(
    `Verification Split — Rain Gauge Measured: ${gaugeCount}  |  Farmer Estimated: ${estCount}  |  Reported Other: ${repCount}`,
    margin,
    y
  );
  y += 8;

  // Village breakdown table
  const byVillage = new Map<string, {name: string; total: number; count: number; gauge: number}>();
  for (const r of input.rainfallRecords) {
    const vName = input.villagesMap.get(r.villageId)?.name ?? 'Unknown';
    const cur = byVillage.get(r.villageId) ?? {name: vName, total: 0, count: 0, gauge: 0};
    cur.total += r.amountMm;
    cur.count += 1;
    if (r.source === 'rain_gauge') cur.gauge += 1;
    byVillage.set(r.villageId, cur);
  }

  doc.setFillColor(246, 240, 223);
  doc.rect(margin, y, contentWidth, 7, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('Village', margin + 3, y + 4.8);
  doc.text('Entries', margin + 75, y + 4.8);
  doc.text('Gauge Verified', margin + 105, y + 4.8);
  doc.text('Cumulative Rain', margin + 145, y + 4.8);
  y += 7;

  doc.setFont('helvetica', 'normal');
  for (const row of byVillage.values()) {
    y = ensureSpace(8, y);
    doc.setTextColor(27, 42, 34);
    doc.text(row.name, margin + 3, y + 4.8);
    doc.text(String(row.count), margin + 75, y + 4.8);
    doc.text(`${row.gauge}/${row.count}`, margin + 105, y + 4.8);
    doc.text(`${row.total.toFixed(1)} mm`, margin + 145, y + 4.8);
    doc.setDrawColor(235, 228, 210);
    doc.line(margin, y + 6.8, margin + contentWidth, y + 6.8);
    y += 6.8;
  }

  const filename = `jolchhobi-monsoon-audit-${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(filename);
  return filename;
}

export function generateKaggleBenchmarkPdf(input: {
  benchmarks: Array<{
    cropNameEn: string;
    variety: string;
    seasonEn: string;
    npk: string;
    rainBand: string;
    yieldBand: string;
    suitabilityScore: number;
    loggedPlots: number;
  }>;
}): string {
  const ctx = createBrandedDoc('Kaggle Crop Benchmark Matrix');
  const {doc, margin, contentWidth, ensureSpace} = ctx;
  let y = ctx.y;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(16, 56, 36);
  doc.text('Kaggle Agricultural Crop Benchmark & Suitability Report', margin, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(78, 96, 86);
  doc.text(
    'Source: Kaggle Crop Recommendation + India West Bengal Crop Yield Reference calibrated to local IndexedDB observations.',
    margin,
    y
  );
  y += 8;

  doc.setFillColor(246, 240, 223);
  doc.rect(margin, y, contentWidth, 7, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(27, 42, 34);
  doc.text('Crop & Variety', margin + 2, y + 4.8);
  doc.text('NPK (kg/ha)', margin + 62, y + 4.8);
  doc.text('Season Rain', margin + 96, y + 4.8);
  doc.text('Ref Yield', margin + 128, y + 4.8);
  doc.text('Fit / Plots', margin + 156, y + 4.8);
  y += 7;

  doc.setFont('helvetica', 'normal');
  for (const row of input.benchmarks) {
    y = ensureSpace(8, y);
    doc.text(`${row.cropNameEn} (${row.variety})`.slice(0, 32), margin + 2, y + 4.8);
    doc.text(row.npk, margin + 62, y + 4.8);
    doc.text(row.rainBand, margin + 96, y + 4.8);
    doc.text(row.yieldBand, margin + 128, y + 4.8);
    doc.text(`${row.suitabilityScore}% (${row.loggedPlots})`, margin + 156, y + 4.8);
    doc.setDrawColor(235, 228, 210);
    doc.line(margin, y + 6.8, margin + contentWidth, y + 6.8);
    y += 6.8;
  }

  const filename = `jolchhobi-kaggle-crop-benchmarks-${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(filename);
  return filename;
}

export function generateWaterStressActionPdf(input: {
  overallScore: number;
  status: string;
  advisoryEn: string;
  plots: Array<{
    fieldCode: string;
    villageName: string;
    stressScore: number;
    direction: string;
    recent14dMm: number;
    actionEn: string;
  }>;
}): string {
  const ctx = createBrandedDoc('Water-Stress & Irrigation Action Plan');
  const {doc, margin, contentWidth, ensureSpace} = ctx;
  let y = ctx.y;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(16, 56, 36);
  doc.text('Plot-Level Crop Water-Stress & Drainage Action Plan', margin, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(60, 75, 66);
  doc.text(
    `Block Stress Index: ${input.overallScore}/100 (${input.status.toUpperCase()})`,
    margin,
    y
  );
  y += 5;
  const advLines = doc.splitTextToSize(input.advisoryEn || 'Monitor soil moisture weekly.', contentWidth);
  doc.text(advLines, margin, y);
  y += advLines.length * 4.5 + 6;

  for (const p of input.plots.slice(0, 18)) {
    y = ensureSpace(16, y);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(2, 132, 199);
    doc.text(
      `${p.fieldCode} (${p.villageName}) — Stress ${p.stressScore}/100 · ${p.direction.toUpperCase()} · 14d Rain: ${p.recent14dMm} mm`,
      margin,
      y
    );
    y += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.3);
    doc.setTextColor(55, 70, 62);
    const actLines = doc.splitTextToSize(p.actionEn, contentWidth);
    doc.text(actLines, margin, y);
    y += actLines.length * 4 + 4;
  }

  const filename = `jolchhobi-water-stress-plan-${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(filename);
  return filename;
}

export function generateIntegrityCertificatePdf(input: {
  rootSealHash: string;
  chainedCount: number;
  completenessScore: number;
  plausibilityScore: number;
  gaugeReliabilityPct: number;
  recentBlocks: Array<{seq: number; date: string; summary: string; prevHash: string; blockHash: string}>;
  findings: Array<{titleEn: string; detailEn: string}>;
}): string {
  const ctx = createBrandedDoc('SHA-256 Record Integrity Certificate');
  const {doc, margin, contentWidth, ensureSpace} = ctx;
  let y = ctx.y;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(14, 77, 47);
  doc.text('Tamper-Evident Field Observation Ledger Certificate', margin, y);
  y += 7;

  doc.setFillColor(236, 253, 243);
  doc.setDrawColor(134, 239, 172);
  doc.roundedRect(margin, y, contentWidth, 22, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(14, 77, 47);
  doc.text(`Cryptographic SHA-256 Root Seal: ${input.rootSealHash}`, margin + 4, y + 7);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    `Chained Blocks: ${input.chainedCount}  |  Plausibility: ${input.plausibilityScore}%  |  Completeness: ${input.completenessScore}%  |  Gauge Verified: ${input.gaugeReliabilityPct}%`,
    margin + 4,
    y + 15
  );
  y += 28;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(27, 42, 34);
  doc.text('Latest Sealed SHA-256 Hash Chain Blocks', margin, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  for (const blk of input.recentBlocks) {
    y = ensureSpace(13, y);
    doc.setTextColor(27, 42, 34);
    doc.text(`Block #${blk.seq} (${blk.date}) — ${blk.summary}`, margin, y);
    y += 4;
    doc.setTextColor(2, 132, 199);
    doc.text(`Prev: ${blk.prevHash.slice(0, 20)}...   ->   Hash: ${blk.blockHash.slice(0, 28)}...`, margin, y);
    y += 6;
  }

  y += 4;
  y = ensureSpace(18, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(27, 42, 34);
  doc.text('Multi-Signal Plausibility Audit Findings', margin, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.3);
  if (input.findings.length === 0) {
    doc.text('No physical or cross-village anomalies detected.', margin, y);
  } else {
    for (const f of input.findings) {
      y = ensureSpace(12, y);
      doc.setFont('helvetica', 'bold');
      doc.text(`• ${f.titleEn}`, margin, y);
      y += 4;
      doc.setFont('helvetica', 'normal');
      const lines = doc.splitTextToSize(f.detailEn, contentWidth - 4);
      doc.text(lines, margin + 3, y);
      y += lines.length * 4 + 3;
    }
  }

  const filename = `jolchhobi-sha256-integrity-certificate-${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(filename);
  return filename;
}

