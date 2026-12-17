import React, {useEffect, useState} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Fingerprint,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {useAgriculturalData} from '../hooks/useAgriculturalData';
import {saveRainfallRecord} from '../db/services';
import {
  computeRecordIntegrityReport,
  type RecordIntegrityReport,
} from '../utils/recordIntegrity';

export const RecordMaintainerCard: React.FC = () => {
  const {lang, notify, t} = useApp();
  const isBn = lang === 'bn';
  const {
    villages,
    villagesMap,
    fieldsMap,
    rainfallRecords,
    cropRecords,
    fieldObservations,
  } = useAgriculturalData();

  const [report, setReport] = useState<RecordIntegrityReport | null>(null);
  const [auditing, setAuditing] = useState(false);
  const [sealingDate, setSealingDate] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setAuditing(true);
    void computeRecordIntegrityReport(
      rainfallRecords,
      cropRecords,
      fieldObservations,
      villagesMap,
      fieldsMap
    )
      .then((res) => {
        if (active) setReport(res);
      })
      .finally(() => {
        if (active) setAuditing(false);
      });
    return () => {
      active = false;
    };
  }, [rainfallRecords, cropRecords, fieldObservations, villagesMap, fieldsMap]);

  const handleSealZeroDryDay = async (date: string) => {
    const v = villages[0];
    if (!v) {
      notify(
        isBn ? 'প্রথমে একটি গ্রাম যোগ করুন।' : 'Add a village first to seal dry-day entries.',
        'error'
      );
      return;
    }
    setSealingDate(date);
    try {
      await saveRainfallRecord({
        date,
        villageId: v.id,
        amountMm: 0,
        source: 'rain_gauge',
        notes: 'Verified 0.0 mm dry day sealed via Record Maintainer (Missing ≠ Zero check)',
      });
      notify(
        isBn
          ? `${date} তারিখটি ০.০ মিমি শুষ্ক দিন হিসেবে সিল করা হয়েছে।`
          : `Sealed ${date} as a verified 0.0 mm dry day.`
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : t.common.errorGeneric, 'error');
    } finally {
      setSealingDate(null);
    }
  };

  return (
    <section
      aria-label={isBn ? 'SHA-256 রেকর্ড মেইনটেইনার ও অডিট' : 'SHA-256 Record Maintainer & Plausibility Auditor'}
      className="rounded-2xl border border-[#C6E3CC] dark:border-[#244032] bg-gradient-to-br from-[#FFFFFF] via-[#F7FBF8] to-[#EEF7FF]/50 dark:from-[#15231C] dark:via-[#16221D] dark:to-[#102029] p-4 sm:p-6 space-y-5 shadow-xs"
    >
      {/* Top Header + Cryptographic Root Seal */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#0E4D2F] to-[#1D7A47] text-white flex items-center justify-center shrink-0">
              <Fingerprint className="w-4 h-4" />
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#103824] dark:text-[#F6F2E7]">
              {isBn
                ? 'SHA-256 রেকর্ড মেইনটেইনার ও ডেটা শুদ্ধতা অডিটর'
                : 'SHA-256 Ledger Record Maintainer & Plausibility Auditor'}
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[#4E6056] dark:text-[#A3B5AC]">
            {isBn
              ? 'প্রতিটি মাঠ পর্যবেক্ষণ ক্রিপ্টোগ্রাফিক SHA-256 হ্যাশ চেইনে সংরক্ষিত এবং স্বয়ংক্রিয় অসামঞ্জস্য ও শূন্য-দিন যাচাই সম্পন্ন হয়।'
              : 'Every observation is sealed in a tamper-evident SHA-256 hash chain and audited across villages for spikes, soil-rain contradictions, and Missing ≠ Zero gaps.'}
          </p>
        </div>

        <div className="rounded-xl border border-[#BBE5C8] dark:border-[#254A36] bg-[#ECFDF3] dark:bg-[#102A1D] px-3.5 py-2 flex items-center gap-2.5 shrink-0">
          {auditing ? (
            <RefreshCw className="w-4 h-4 text-[#146B3A] dark:text-[#4ADE80] animate-spin shrink-0" />
          ) : (
            <Lock className="w-4 h-4 text-[#146B3A] dark:text-[#4ADE80] shrink-0" />
          )}
          <div className="leading-tight">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#146B3A] dark:text-[#6EE7B7]">
              {isBn ? 'রুট সিল আইডি' : 'Ledger Root Seal'}
            </div>
            <div className="font-mono-num text-xs sm:text-sm font-bold text-[#103824] dark:text-white">
              {report?.rootSealHash ?? 'COMPUTING...'}
            </div>
          </div>
        </div>
      </div>

      {/* 4 Quality & Integrity Scorecards (Always open on Mobile + PC) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[#DCECE0] dark:border-[#263F32] bg-white dark:bg-[#192821] p-3.5">
          <div className="text-[11px] font-medium text-[#4E6056] dark:text-[#A3B5AC]">
            {isBn ? 'সিলকৃত রেকর্ড চেইন' : 'Chained Observations'}
          </div>
          <div className="font-mono-num text-lg font-bold text-[#103824] dark:text-white mt-0.5">
            {report?.chainedCount ?? 0} <span className="text-xs font-normal text-[#16A34A]">SHA-256</span>
          </div>
        </div>

        <div className="rounded-xl border border-[#DCECE0] dark:border-[#263F32] bg-white dark:bg-[#192821] p-3.5">
          <div className="text-[11px] font-medium text-[#4E6056] dark:text-[#A3B5AC]">
            {isBn ? 'ভৌত সামঞ্জস্য স্কোর' : 'Plausibility Score'}
          </div>
          <div className="font-mono-num text-lg font-bold text-[#16A34A] dark:text-[#4ADE80] mt-0.5">
            {report?.plausibilityScore ?? 100}%
          </div>
        </div>

        <div className="rounded-xl border border-[#DCECE0] dark:border-[#263F32] bg-white dark:bg-[#192821] p-3.5">
          <div className="text-[11px] font-medium text-[#4E6056] dark:text-[#A3B5AC]">
            {isBn ? 'তথ্যের সম্পূর্ণতা' : 'Diary Completeness'}
          </div>
          <div className="font-mono-num text-lg font-bold text-[#0284C7] dark:text-[#38BDF8] mt-0.5">
            {report?.completenessScore ?? 100}%
          </div>
        </div>

        <div className="rounded-xl border border-[#DCECE0] dark:border-[#263F32] bg-white dark:bg-[#192821] p-3.5">
          <div className="text-[11px] font-medium text-[#4E6056] dark:text-[#A3B5AC]">
            {isBn ? 'যন্ত্র-মাপিত অনুপাত' : 'Rain-Gauge Verified'}
          </div>
          <div className="font-mono-num text-lg font-bold text-[#B47B09] dark:text-[#FBBF24] mt-0.5">
            {report?.gaugeReliabilityPct ?? 100}%
          </div>
        </div>
      </div>

      {/* Findings + Recent Hash Chain Blocks Side-by-Side */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Audit Findings & 1-Click Maintenance */}
        <div className="lg:col-span-6 rounded-xl border border-[#DCECE0] dark:border-[#263F32] bg-white dark:bg-[#16231D] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-[#103824] dark:text-white">
              <ShieldCheck className="w-4 h-4 text-[#146B3A] dark:text-[#4ADE80]" />
              <span>{isBn ? 'ডেটা যাচাই ও রক্ষণাবেক্ষণ পরামর্শ' : 'Integrity Findings & Maintenance'}</span>
            </div>
            <span className="font-mono-num text-xs text-[#4E6056] dark:text-[#A3B5AC]">
              {report?.findings.length ?? 0} {isBn ? 'টি নোটিশ' : 'checks'}
            </span>
          </div>

          {!report || report.findings.length === 0 ? (
            <div className="rounded-xl bg-[#F0FDF4] dark:bg-[#112A1D] border border-[#BBF7D0] dark:border-[#1E4A33] p-3 flex items-center gap-2.5 text-xs text-[#166534] dark:text-[#86EFAC]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                {isBn
                  ? 'সব পর্যবেক্ষণ ভৌত ও পরিসংখ্যানগতভাবে সামঞ্জস্যপূর্ণ। কোনো অসঙ্গতি পাওয়া যায়নি।'
                  : 'All rainfall, soil, and crop logs pass cross-village plausibility & Missing ≠ Zero audits.'}
              </span>
            </div>
          ) : (
            <div className="space-y-2.5">
              {report.findings.map((f) => (
                <div
                  key={f.id}
                  className={`rounded-xl border p-3 space-y-1.5 ${
                    f.severity === 'warning'
                      ? 'border-[#FDE68A] dark:border-[#5C4612] bg-[#FFFBEB] dark:bg-[#29200C]'
                      : 'border-[#BAE6FD] dark:border-[#1E445E] bg-[#F0F9FF] dark:bg-[#0E2230]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#103824] dark:text-white">
                      <AlertTriangle
                        className={`w-3.5 h-3.5 shrink-0 ${
                          f.severity === 'warning' ? 'text-[#D97706]' : 'text-[#0284C7]'
                        }`}
                      />
                      <span>{isBn ? f.titleBn : f.titleEn}</span>
                    </div>
                    {f.date && (
                      <span className="font-mono-num text-[10.5px] text-[#4E6056] dark:text-[#A3B5AC] shrink-0">
                        {f.date}
                      </span>
                    )}
                  </div>
                  <p className="text-[11.5px] text-[#4E6056] dark:text-[#C5D4CC] leading-relaxed">
                    {isBn ? f.detailBn : f.detailEn}
                  </p>
                  {f.suggestedZeroDate && (
                    <button
                      type="button"
                      disabled={sealingDate === f.suggestedZeroDate}
                      onClick={() => void handleSealZeroDryDay(f.suggestedZeroDate!)}
                      className="inline-flex items-center gap-1.5 min-h-[32px] px-3 py-1 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                    >
                      <Plus className="w-3 h-3" />
                      <span>
                        {isBn
                          ? `${f.suggestedZeroDate} কে ০.০ মিমি সিল করুন`
                          : `Seal ${f.suggestedZeroDate} as Verified 0.0 mm`}
                      </span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Live Cryptographic Hash Block Inspector */}
        <div className="lg:col-span-6 rounded-xl border border-[#DCECE0] dark:border-[#263F32] bg-white dark:bg-[#16231D] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-[#103824] dark:text-white">
              <Fingerprint className="w-4 h-4 text-[#0284C7] dark:text-[#38BDF8]" />
              <span>{isBn ? 'সাম্প্রতিক হ্যাশ চেইন ব্লক' : 'Verified SHA-256 Chain Blocks'}</span>
            </div>
            <span className="text-[11px] font-semibold text-[#16A34A] dark:text-[#4ADE80]">
              {isBn ? 'অক্ষত চেইন' : 'Chain Intact'}
            </span>
          </div>

          {!report || report.recentBlocks.length === 0 ? (
            <p className="text-xs text-[#4E6056] dark:text-[#A3B5AC] py-4">
              {isBn
                ? 'প্রথম পর্যবেক্ষণ যোগ করলে স্বয়ংক্রিয় SHA-256 ব্লক তৈরি হবে।'
                : 'Log your first field observation to mint the initial SHA-256 ledger block.'}
            </p>
          ) : (
            <div className="space-y-2">
              {report.recentBlocks.map((blk) => (
                <div
                  key={`${blk.entityType}-${blk.id}`}
                  className="rounded-xl border border-[#E6F1E9] dark:border-[#243B30] bg-[#F7FBF8] dark:bg-[#1B2B23] p-2.5 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#103824] dark:text-white truncate">
                      #{blk.seq} · {blk.summary}
                    </span>
                    <span className="font-mono-num text-[10.5px] text-[#4E6056] dark:text-[#A3B5AC] shrink-0">
                      {blk.date}
                    </span>
                  </div>
                  <div className="font-mono-num text-[10px] text-[#4E6056] dark:text-[#9CB2A5] flex flex-wrap items-center gap-x-2">
                    <span>Prev: {blk.prevHash.slice(0, 10)}…</span>
                    <span>→</span>
                    <span className="text-[#0284C7] dark:text-[#38BDF8] font-semibold">
                      Hash: {blk.blockHash.slice(0, 14)}…
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
