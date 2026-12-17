import React, {useEffect, useMemo, useState} from 'react';
import {
  AlertTriangle,
  Award,
  CloudRain,
  Database,
  Download,
  Droplets,
  FileSpreadsheet,
  FileText,
  Fingerprint,
  Sprout,
  Upload,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {useAgriculturalData} from '../hooks/useAgriculturalData';
import {formatLocalizedDate} from '../i18n';
import {
  generateFieldPdfReport,
  generateIntegrityCertificatePdf,
  generateKaggleBenchmarkPdf,
  generateMonsoonAuditPdf,
  generateProjectClarityPdf,
  generateWaterStressActionPdf,
} from '../services/pdfService';
import {
  exportDatabaseToJson,
  exportRowsToCsv,
  restoreBackupPayload,
  validateBackupFile,
  type BackupValidationResult,
} from '../services/backupService';
import {
  KAGGLE_CROP_BENCHMARKS,
  scoreBenchmarkSuitability,
} from '../data/kaggleCropBenchmarks';
import {calculateCropWaterStress} from '../utils/waterStress';
import {
  computeRecordIntegrityReport,
  type RecordIntegrityReport,
} from '../utils/recordIntegrity';

type ReportScope = 'daily' | 'weekly' | 'monthly' | 'seasonal' | 'field';

export const ReportsPage: React.FC = () => {
  const {t, lang, lastBackupAt, showSampleData, notify} = useApp();
  const isBn = lang === 'bn';
  const {
    villages,
    fields,
    villagesMap,
    fieldsMap,
    rainfallRecords,
    cropRecords,
    fieldObservations,
  } = useAgriculturalData();

  const [reportScope, setReportScope] = useState<ReportScope>('monthly');
  const [villageId, setVillageId] = useState('all');
  const [fieldId, setFieldId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [generatingPdf, setGeneratingPdf] = useState(false);

  const [importReview, setImportReview] = useState<BackupValidationResult | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [integrity, setIntegrity] = useState<RecordIntegrityReport | null>(null);

  useEffect(() => {
    let active = true;
    void computeRecordIntegrityReport(
      rainfallRecords,
      cropRecords,
      fieldObservations,
      villagesMap,
      fieldsMap
    ).then((res) => {
      if (active) setIntegrity(res);
    });
    return () => {
      active = false;
    };
  }, [rainfallRecords, cropRecords, fieldObservations, villagesMap, fieldsMap]);

  const waterStressReport = useMemo(
    () =>
      calculateCropWaterStress(
        rainfallRecords,
        fieldObservations,
        cropRecords,
        fields,
        villagesMap
      ),
    [rainfallRecords, fieldObservations, cropRecords, fields, villagesMap]
  );

  const totalRainMm = useMemo(
    () => rainfallRecords.reduce((sum, r) => sum + r.amountMm, 0),
    [rainfallRecords]
  );

  const scopedData = useMemo(() => {
    const filterByVillageAndField = (vId: string, fId?: string) => {
      if (villageId !== 'all' && vId !== villageId) return false;
      if (reportScope === 'field' && fieldId && fId !== fieldId) return false;
      return true;
    };

    const rain = rainfallRecords.filter(
      (r) =>
        filterByVillageAndField(r.villageId, r.fieldId) &&
        (!fromDate || r.date >= fromDate) &&
        (!toDate || r.date <= toDate)
    );
    const crops = cropRecords.filter(
      (c) =>
        filterByVillageAndField(c.villageId, c.fieldId) &&
        (!fromDate || c.observationDate >= fromDate) &&
        (!toDate || c.observationDate <= toDate)
    );
    const soil = fieldObservations.filter(
      (s) =>
        filterByVillageAndField(s.villageId, s.fieldId) &&
        (!fromDate || s.date >= fromDate) &&
        (!toDate || s.date <= toDate)
    );

    return {rain, crops, soil};
  }, [rainfallRecords, cropRecords, fieldObservations, villageId, fieldId, reportScope, fromDate, toDate]);

  const handleGeneratePdf = () => {
    setGeneratingPdf(true);
    try {
      const villageName =
        villageId === 'all' ? 'All Recorded Villages' : villagesMap.get(villageId)?.name ?? 'Village';
      const fieldObj = reportScope === 'field' && fieldId ? fieldsMap.get(fieldId) : undefined;
      const file = generateFieldPdfReport({
        reportTitle: `JolChhobi ${t.reports.types[reportScope]}`,
        reportTypeLabel: t.reports.types[reportScope],
        dateFrom: fromDate,
        dateTo: toDate,
        villageName,
        fieldLabel: fieldObj ? `${fieldObj.code} (${fieldObj.name})` : undefined,
        includesSampleData:
          scopedData.rain.some((r) => r.isSample) ||
          scopedData.crops.some((c) => c.isSample) ||
          scopedData.soil.some((s) => s.isSample),
        rainfallRecords: scopedData.rain,
        cropRecords: scopedData.crops,
        soilObservations: scopedData.soil,
        villagesMap,
        fieldsMap,
      });
      notify(`${file} downloaded.`);
    } catch {
      notify(t.common.errorGeneric, 'error');
    } finally {
      setGeneratingPdf(false);
    }
  };

  const handleSpecialPdf = (
    kind: 'executive' | 'monsoon' | 'kaggle' | 'waterstress' | 'integrity'
  ) => {
    try {
      let filename = '';
      if (kind === 'executive') {
        filename = generateProjectClarityPdf({
          villagesCount: villages.length,
          fieldsCount: fields.length,
          rainfallCount: rainfallRecords.length,
          totalRainfallMm: totalRainMm,
          cropCount: cropRecords.length,
          soilCount: fieldObservations.length,
          rootSealHash: integrity?.rootSealHash ?? 'JCH-INIT',
          completenessScore: integrity?.completenessScore ?? 100,
        });
      } else if (kind === 'monsoon') {
        filename = generateMonsoonAuditPdf({rainfallRecords, villagesMap});
      } else if (kind === 'kaggle') {
        const recent14dMm = rainfallRecords
          .slice(0, 14)
          .reduce((acc, r) => acc + r.amountMm, 0);
        const latestSoil = fieldObservations[0]?.soilCondition;
        filename = generateKaggleBenchmarkPdf({
          benchmarks: KAGGLE_CROP_BENCHMARKS.map((b) => {
            const loggedPlots = cropRecords.filter((c) => c.category === b.category).length;
            const suit = scoreBenchmarkSuitability(b, recent14dMm, latestSoil, loggedPlots);
            return {
              cropNameEn: b.cropNameEn,
              variety: b.variety,
              seasonEn: b.seasonEn,
              npk: `${b.nitrogenKgHa}:${b.phosphorusKgHa}:${b.potassiumKgHa}`,
              rainBand: `${b.optimalSeasonRainMm[0]}-${b.optimalSeasonRainMm[1]}mm`,
              yieldBand: `${b.expectedYieldQHa[0]}-${b.expectedYieldQHa[1]} q/ha`,
              suitabilityScore: suit.score,
              loggedPlots,
            };
          }),
        });
      } else if (kind === 'waterstress') {
        filename = generateWaterStressActionPdf({
          overallScore: waterStressReport.overallScore,
          status: waterStressReport.status,
          advisoryEn: waterStressReport.advisoryEn,
          plots: waterStressReport.plotAssessments.map((p) => ({
            fieldCode: p.fieldCode,
            villageName: p.villageName,
            stressScore: p.stressScore,
            direction: p.direction,
            recent14dMm: p.recent14dMm,
            actionEn: p.actionEn,
          })),
        });
      } else {
        filename = generateIntegrityCertificatePdf({
          rootSealHash: integrity?.rootSealHash ?? 'JCH-EMPTY',
          chainedCount: integrity?.chainedCount ?? 0,
          completenessScore: integrity?.completenessScore ?? 100,
          plausibilityScore: integrity?.plausibilityScore ?? 100,
          gaugeReliabilityPct: integrity?.gaugeReliabilityPct ?? 100,
          recentBlocks: (integrity?.recentBlocks ?? []).map((b) => ({
            seq: b.seq,
            date: b.date,
            summary: b.summary,
            prevHash: b.prevHash,
            blockHash: b.blockHash,
          })),
          findings: (integrity?.findings ?? []).map((f) => ({
            titleEn: f.titleEn,
            detailEn: f.detailEn,
          })),
        });
      }
      notify(`${filename} downloaded.`);
    } catch {
      notify(t.common.errorGeneric, 'error');
    }
  };

  const handleCsvExport = (dataset: 'rainfall' | 'crops' | 'soil' | 'fields') => {
    const datePart = new Date().toISOString().slice(0, 10);
    if (dataset === 'rainfall') {
      exportRowsToCsv(
        `jolchhobi-rainfall-${datePart}.csv`,
        ['ID', 'Date', 'Village', 'Field Code', 'Rainfall (mm)', 'Source', 'Notes', 'Sample Data'],
        rainfallRecords.map((r) => [
          r.id,
          r.date,
          villagesMap.get(r.villageId)?.name ?? '',
          r.fieldId ? fieldsMap.get(r.fieldId)?.code ?? '' : '',
          r.amountMm,
          r.source,
          r.notes ?? '',
          r.isSample ? 'Yes' : 'No',
        ])
      );
    } else if (dataset === 'crops') {
      exportRowsToCsv(
        `jolchhobi-crops-${datePart}.csv`,
        ['ID', 'Observation Date', 'Village', 'Field Code', 'Category', 'Crop Name', 'Variety', 'Sowing Date', 'Growth Stage', 'Visible Condition', 'Notes', 'Sample Data'],
        cropRecords.map((c) => [
          c.id,
          c.observationDate,
          villagesMap.get(c.villageId)?.name ?? '',
          fieldsMap.get(c.fieldId)?.code ?? '',
          c.category,
          c.cropName,
          c.variety ?? '',
          c.sowingDate,
          c.growthStage,
          c.condition,
          c.notes ?? '',
          c.isSample ? 'Yes' : 'No',
        ])
      );
    } else if (dataset === 'soil') {
      exportRowsToCsv(
        `jolchhobi-soil-${datePart}.csv`,
        ['ID', 'Date', 'Village', 'Field Code', 'Soil Condition', 'Notes', 'Sample Data'],
        fieldObservations.map((s) => [
          s.id,
          s.date,
          villagesMap.get(s.villageId)?.name ?? '',
          fieldsMap.get(s.fieldId)?.code ?? '',
          s.soilCondition,
          s.notes ?? '',
          s.isSample ? 'Yes' : 'No',
        ])
      );
    } else {
      exportRowsToCsv(
        `jolchhobi-fields-${datePart}.csv`,
        ['Field ID', 'Code', 'Field Name', 'Village', 'Block', 'District', 'Area', 'Unit', 'Sample Data'],
        fields.map((f) => {
          const v = villagesMap.get(f.villageId);
          return [
            f.id,
            f.code,
            f.name,
            v?.name ?? '',
            v?.block ?? '',
            v?.district ?? '',
            f.area ?? '',
            f.areaUnit ?? '',
            f.isSample ? 'Yes' : 'No',
          ];
        })
      );
    }
    notify('CSV exported.');
  };

  const handleJsonExport = async () => {
    try {
      const res = await exportDatabaseToJson(showSampleData);
      notify(`${res.filename} (${res.totalRecords} ${t.common.records})`);
    } catch {
      notify(t.common.errorGeneric, 'error');
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const result = await validateBackupFile(file);
    if (!result.valid) {
      notify(result.error || t.reports.importInvalid, 'error');
      return;
    }
    setImportReview(result);
  };

  const handleRestore = async (mode: 'skip' | 'replace_matching' | 'replace_all') => {
    if (!importReview?.payload) return;
    setRestoring(true);
    try {
      const count = await restoreBackupPayload(importReview.payload, mode);
      notify(`${t.reports.importSuccess} (${count} ${t.common.records})`);
      setImportReview(null);
    } catch {
      notify(t.common.errorGeneric, 'error');
    } finally {
      setRestoring(false);
    }
  };

  const clarityCards = [
    {
      key: 'executive' as const,
      icon: Award,
      grad: 'from-[#146B3A] to-[#46A535]',
      title: isBn ? 'প্রকল্প স্পষ্টতা ও বিচারক ডসিয়ার' : 'Executive Project Clarity Dossier',
      desc: isBn
        ? 'সমস্যা, অফলাইন-ফার্স্ট আর্কিটেকচার, Kaggle ডেটা এবং SHA-256 প্রযুক্তির সম্পূর্ণ বিবরণ।'
        : 'Full project blueprint for judges: rural problem, offline-first IndexedDB + Firebase + 3D + Kaggle + SHA-256 architecture.',
      metricLabel: isBn ? 'মোট নথিভুক্ত পর্যবেক্ষণ' : 'Total Logged Telemetry',
      metricVal: `${rainfallRecords.length + cropRecords.length + fieldObservations.length} logs`,
    },
    {
      key: 'monsoon' as const,
      icon: CloudRain,
      grad: 'from-[#0284C7] to-[#38BDF8]',
      title: isBn ? 'বর্ষা ও বৃষ্টিমাপক নির্ভরযোগ্যতা অডিট' : 'Monsoon & Rain-Gauge Audit Report',
      desc: isBn
        ? 'গ্রাম-ভিত্তিক মোট বৃষ্টিপাত এবং যন্ত্র-মাপিত বনাম অনুমানকৃত ডেটার তুলনামূলক অডিট।'
        : 'Village-by-village rainfall totals, daily peak intensity, and gauge-measured vs farmer-estimated source reliability split.',
      metricLabel: isBn ? 'সঞ্চিত বৃষ্টিপাত' : 'Cumulative Rainfall',
      metricVal: `${totalRainMm.toFixed(1)} mm`,
    },
    {
      key: 'kaggle' as const,
      icon: Sprout,
      grad: 'from-[#16A34A] to-[#2DD4BF]',
      title: isBn ? 'Kaggle ফসল বেঞ্চমার্ক ও ফলন বিশ্লেষণ' : 'Kaggle Crop Benchmark & Yield Matrix',
      desc: isBn
        ? 'পশ্চিমবঙ্গের ৮টি প্রধান ফসলের NPK, pH, বৃষ্টিপাত এবং আপনার জমির উপযোগিতার তুলনা।'
        : '8 Kaggle West Bengal reference crops scored against live diary moisture with NPK, pH, and expected yield (q/ha).',
      metricLabel: isBn ? 'বেঞ্চমার্ক ফসল' : 'Kaggle Varieties',
      metricVal: `${KAGGLE_CROP_BENCHMARKS.length} crops`,
    },
    {
      key: 'waterstress' as const,
      icon: Droplets,
      grad: 'from-[#D97706] to-[#FBBF24]',
      title: isBn ? 'জমির জল-চাপ ও সেচ কর্মপরিকল্পনা' : 'Plot Water-Stress & Irrigation Plan',
      desc: isBn
        ? 'প্রতিটি প্লটের খরা ও জলাবদ্ধতা সূচক (০-১০০) এবং করণীয় সেচ বা নিকাশি তালিকা।'
        : 'Plot-level 0–100 water-stress index separating deficit vs excess rainfall with actionable drainage/irrigation guidance.',
      metricLabel: isBn ? 'ব্লক চাপ সূচক' : 'Block Stress Index',
      metricVal: `${waterStressReport.overallScore}/100`,
    },
    {
      key: 'integrity' as const,
      icon: Fingerprint,
      grad: 'from-[#4F46E5] to-[#0284C7]',
      title: isBn ? 'SHA-256 ডেটা অখণ্ডতা ও অডিট শংসাপত্র' : 'SHA-256 Integrity Audit Certificate',
      desc: isBn
        ? 'ক্রিপ্টোগ্রাফিক রুট সিল হ্যাশ, ব্লক চেইন এবং ভৌত অসঙ্গতি পরীক্ষার অফিশিয়াল সনদ।'
        : 'Tamper-evident ledger certificate listing SHA-256 root seal, recent block hashes, and plausibility checks.',
      metricLabel: isBn ? 'রুট সিল আইডি' : 'Ledger Root Seal',
      metricVal: integrity?.rootSealHash ?? 'JCH-COMPUTING',
    },
  ];

  return (
    <div className="space-y-7">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1B2A22] dark:text-[#F6F2E7]">
          {t.reports.title}
        </h1>
        <p className="text-sm text-[#4E6056] dark:text-[#A3B5AC] mt-1">{t.reports.subtitle}</p>
      </div>

      {/* 5 Uncollapsed Project-Clarifying & Judge-Ready PDF Reports */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#103824] dark:text-[#F6F2E7]">
              {isBn
                ? 'প্রকল্প স্পষ্টতা ও বিচারক-প্রস্তুত প্রতিবেদন সমূহ'
                : 'Project Clarity & Judge-Ready Reports Suite'}
            </h2>
            <p className="text-xs sm:text-sm text-[#4E6056] dark:text-[#A3B5AC]">
              {isBn
                ? 'কৃষি বৈজ্ঞানিক স্বচ্ছতা, Kaggle বিশ্লেষণ ও ক্রিপ্টোগ্রাফিক ডেটা প্রমাণের জন্য তাৎক্ষণিক PDF ডাউনলোড করুন।'
                : 'Five specialized clarity reports illuminating engineering rigor, Kaggle benchmarks, rainfall audits, water stress, and SHA-256 integrity.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {clarityCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.key}
                className="rounded-2xl border border-[#DCECE0] dark:border-[#243D30] bg-white dark:bg-[#16221D] p-5 flex flex-col justify-between space-y-4 shadow-xs"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl bg-gradient-to-br ${card.grad} text-white flex items-center justify-center shrink-0 shadow-xs`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="font-display text-base font-bold text-[#103824] dark:text-white leading-snug">
                      {card.title}
                    </h3>
                  </div>
                  <p className="text-xs text-[#4E6056] dark:text-[#A3B5AC] leading-relaxed">
                    {card.desc}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#E6F1E9] dark:border-[#24352E] flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[10.5px] text-[#4E6056] dark:text-[#A3B5AC]">
                      {card.metricLabel}
                    </div>
                    <div className="font-mono-num text-xs sm:text-sm font-bold text-[#103824] dark:text-white truncate">
                      {card.metricVal}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSpecialPdf(card.key)}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-2 rounded-xl bg-[#0E4D2F] hover:bg-[#0A3A23] dark:bg-[#1E6B45] dark:hover:bg-[#14532D] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isBn ? 'PDF ডাউনলোড' : 'Download PDF'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Report #6: Custom Scoped Field Diary PDF Report Generator */}
      <section className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <FileText className="w-5 h-5 text-[#0284C7] dark:text-[#38BDF8]" />
          <h2 className="font-display text-xl font-semibold">{t.reports.reportConfig}</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-[#4E6056] dark:text-[#A3B5AC] mb-1">
              {t.reports.reportType}
            </label>
            <select
              value={reportScope}
              onChange={(e) => setReportScope(e.target.value as ReportScope)}
              className="w-full min-h-[42px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FDFBF4] dark:bg-[#1D2C26] px-3 text-sm"
            >
              {(['daily', 'weekly', 'monthly', 'seasonal', 'field'] as ReportScope[]).map((k) => (
                <option key={k} value={k}>
                  {t.reports.types[k]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4E6056] dark:text-[#A3B5AC] mb-1">
              {t.common.village}
            </label>
            <select
              value={villageId}
              onChange={(e) => {
                setVillageId(e.target.value);
                setFieldId('');
              }}
              className="w-full min-h-[42px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FDFBF4] dark:bg-[#1D2C26] px-3 text-sm"
            >
              <option value="all">{t.common.allVillages}</option>
              {villages.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </div>

          {reportScope === 'field' && (
            <div>
              <label className="block text-xs font-semibold text-[#4E6056] dark:text-[#A3B5AC] mb-1">
                {t.common.field}
              </label>
              <select
                value={fieldId}
                onChange={(e) => setFieldId(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FDFBF4] dark:bg-[#1D2C26] px-3 text-sm"
              >
                <option value="">{t.common.allFields}</option>
                {fields
                  .filter((f) => villageId === 'all' || f.villageId === villageId)
                  .map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.code} — {f.name}
                    </option>
                  ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#4E6056] dark:text-[#A3B5AC] mb-1">
              {t.common.fromDate}
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FDFBF4] dark:bg-[#1D2C26] px-3 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4E6056] dark:text-[#A3B5AC] mb-1">
              {t.common.toDate}
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FDFBF4] dark:bg-[#1D2C26] px-3 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#EFE8D5] dark:border-[#24352E]">
          <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC] font-mono-num">
            {t.nav.rainfall}: {scopedData.rain.length} · {t.nav.crops}: {scopedData.crops.length} ·{' '}
            {t.nav.soil}: {scopedData.soil.length}
          </div>
          <button
            type="button"
            onClick={handleGeneratePdf}
            disabled={generatingPdf}
            className="inline-flex items-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
          >
            <Download className="w-4 h-4" />
            <span>{generatingPdf ? t.reports.generatingPdf : t.reports.generatePdf}</span>
          </button>
        </div>
      </section>

      {/* CSV Exports */}
      <section className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <FileSpreadsheet className="w-5 h-5 text-[#1E6B45] dark:text-[#4ADE80]" />
          <h2 className="font-display text-xl font-semibold">{t.reports.csvExports}</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(
            [
              {key: 'rainfall', label: t.reports.csvRainfall, count: rainfallRecords.length},
              {key: 'crops', label: t.reports.csvCrops, count: cropRecords.length},
              {key: 'soil', label: t.reports.csvSoil, count: fieldObservations.length},
              {key: 'fields', label: t.reports.csvFields, count: fields.length},
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => handleCsvExport(item.key)}
              className="min-h-[54px] px-4 py-3 rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FAF6EA] dark:bg-[#1D2C26] hover:bg-[#F3EBD3] dark:hover:bg-[#24362E] text-left transition-colors cursor-pointer"
            >
              <div className="text-sm font-semibold text-[#1B2A22] dark:text-[#F6F2E7]">
                {item.label}
              </div>
              <div className="text-xs font-mono-num text-[#4E6056] dark:text-[#A3B5AC] mt-0.5">
                {item.count} {t.common.records}
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* JSON Backup & Restore */}
      <section className="rounded-2xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FFFFFF] dark:bg-[#16221D] p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2.5">
            <Database className="w-5 h-5 text-[#B47B09] dark:text-[#F0B93E]" />
            <h2 className="font-display text-xl font-semibold">{t.reports.backupSection}</h2>
          </div>
          <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">
            {t.reports.lastBackup}:{' '}
            <strong className="font-mono-num text-[#1B2A22] dark:text-[#F6F2E7]">
              {lastBackupAt ? formatLocalizedDate(lastBackupAt, lang) : t.reports.neverBackedUp}
            </strong>
          </div>
        </div>

        <div className="rounded-xl bg-[#FEF3C7]/70 dark:bg-[#33270B] border border-[#E5C158]/60 dark:border-[#6B4E0E] p-4 flex items-start gap-3 text-xs text-[#784A06] dark:text-[#FDE68A]">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{t.reports.localWarning}</span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleJsonExport}
            className="inline-flex items-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl bg-[#B47B09] hover:bg-[#966507] text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{t.reports.exportJson}</span>
          </button>

          <label className="inline-flex items-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#FAF6EA] dark:bg-[#1D2C26] hover:bg-[#F3EBD3] dark:hover:bg-[#24362E] text-sm font-semibold cursor-pointer">
            <Upload className="w-4 h-4 text-[#0284C7]" />
            <span>{t.reports.importJson}</span>
            <input type="file" accept="application/json,.json" onChange={handleFileSelect} className="hidden" />
          </label>
        </div>
      </section>

      {/* Import Validation & Duplicate Confirmation Modal */}
      {importReview?.valid && importReview.counts && importReview.payload && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-[#FFFFFF] dark:bg-[#16221D] border border-[#E5DCC4] dark:border-[#2A3D35] p-6 space-y-4 shadow-2xl">
            <h3 className="font-display text-xl font-bold">{t.reports.importPreviewTitle}</h3>
            <div className="text-xs text-[#4E6056] dark:text-[#A3B5AC]">
              Backup date:{' '}
              <strong className="font-mono-num">
                {formatLocalizedDate(importReview.payload.exportedAt, lang)}
              </strong>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs bg-[#FAF6EA] dark:bg-[#1D2C26] p-3.5 rounded-xl font-mono-num">
              <div>Villages: {importReview.counts.villages}</div>
              <div>Farmers: {importReview.counts.farmers}</div>
              <div>Fields: {importReview.counts.fields}</div>
              <div>Rainfall: {importReview.counts.rainfallRecords}</div>
              <div>Crops: {importReview.counts.cropRecords}</div>
              <div>Soil Obs: {importReview.counts.fieldObservations}</div>
              <div>Photos: {importReview.counts.photos}</div>
            </div>

            {(importReview.duplicateIdsCount ?? 0) > 0 && (
              <div className="rounded-xl bg-[#FEF3C7] dark:bg-[#33270B] p-3 text-xs text-[#784A06] dark:text-[#FDE68A]">
                <strong>{importReview.duplicateIdsCount}</strong> {t.reports.duplicateWarning}
              </div>
            )}

            <div className="space-y-2 pt-1">
              <button
                type="button"
                disabled={restoring}
                onClick={() => handleRestore('skip')}
                className="w-full min-h-[42px] px-4 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold cursor-pointer"
              >
                {t.reports.mergeSkip}
              </button>
              <button
                type="button"
                disabled={restoring}
                onClick={() => handleRestore('replace_matching')}
                className="w-full min-h-[42px] px-4 rounded-xl border border-[#D49B1A] bg-[#FAF3DE] dark:bg-[#24332C] text-xs font-semibold cursor-pointer"
              >
                {t.reports.replaceExisting}
              </button>
              <button
                type="button"
                disabled={restoring}
                onClick={() => handleRestore('replace_all')}
                className="w-full min-h-[42px] px-4 rounded-xl border border-[#FCA5A5] text-[#DC2626] dark:text-[#FCA5A5] text-xs font-semibold cursor-pointer"
              >
                {t.reports.replaceAll}
              </button>
              <button
                type="button"
                onClick={() => setImportReview(null)}
                className="w-full min-h-[40px] text-xs text-[#4E6056] hover:underline cursor-pointer"
              >
                {t.common.cancel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
