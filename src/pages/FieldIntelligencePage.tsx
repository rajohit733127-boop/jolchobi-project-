import React, {useMemo, useRef, useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {
  AlertCircle,
  CloudRain,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Globe,
  Image as ImageIcon,
  Layers,
  Loader2,
  MapPin,
  Search,
  Sparkles,
  Sprout,
  Upload,
  X,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {useAgriculturalData} from '../hooks/useAgriculturalData';
import {formatLocalizedDate, formatRainfallValue} from '../i18n';
import {calculateCropWaterStress} from '../utils/waterStress';
import {VillageFieldMap} from '../components/VillageFieldMap';

type HubTab = 'search' | 'semantic' | 'documents' | 'map';

interface GroundedSource {
  title: string;
  uri: string;
}

interface SemanticMatch {
  id: string;
  type: 'rainfall' | 'crop' | 'soil';
  date: string;
  title: string;
  subtitle: string;
  snippet: string;
  similarity: number;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

function resolveDocumentMimeType(file: File): string {
  if (file.type) return file.type;
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.docx'))
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  if (lower.endsWith('.xlsx'))
    return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  if (lower.endsWith('.pptx'))
    return 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
  if (lower.endsWith('.csv')) return 'text/csv';
  if (lower.endsWith('.txt')) return 'text/plain';
  return '';
}

export const FieldIntelligencePage: React.FC = () => {
  const {t, lang, rainfallUnit} = useApp();
  const {
    villages,
    villagesMap,
    fields,
    fieldsMap,
    rainfallRecords,
    cropRecords,
    fieldObservations,
  } = useAgriculturalData();

  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as HubTab) || 'search';
  const [activeTab, setActiveTab] = useState<HubTab>(
    ['search', 'semantic', 'documents', 'map'].includes(initialTab) ? initialTab : 'search'
  );

  // Live Google Search Grounding state
  const [searchQuery, setSearchQuery] = useState('');
  const [includeDiaryContext, setIncludeDiaryContext] = useState(true);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchAnswer, setSearchAnswer] = useState('');
  const [searchSources, setSearchSources] = useState<GroundedSource[]>([]);
  const [searchQueriesUsed, setSearchQueriesUsed] = useState<string[]>([]);

  // Smart Search & Match (gemini-embedding-2) state
  const [semanticQuery, setSemanticQuery] = useState('');
  const [queryImageFile, setQueryImageFile] = useState<File | null>(null);
  const [queryImagePreview, setQueryImagePreview] = useState<string | null>(null);
  const [semanticLoading, setSemanticLoading] = useState(false);
  const [semanticError, setSemanticError] = useState<string | null>(null);
  const [semanticMatches, setSemanticMatches] = useState<SemanticMatch[]>([]);
  const [semanticEvaluated, setSemanticEvaluated] = useState<number>(0);
  const imageInputRef = useRef<HTMLInputElement>(null);

  // Document & Report Analyzer (gemini-4-hydrogen) state
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docQuestion, setDocQuestion] = useState('');
  const [docLoading, setDocLoading] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);
  const [docAnalysis, setDocAnalysis] = useState('');
  const docInputRef = useRef<HTMLInputElement>(null);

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

  const diaryContextText = useMemo(() => {
    const totalRain = rainfallRecords.reduce((s, r) => s + r.amountMm, 0);
    const stressed = cropRecords.filter((c) => c.condition !== 'normal');
    return [
      `Location: Tapan Block, Dakshin Dinajpur, West Bengal.`,
      `Recorded rainfall entries: ${rainfallRecords.length}, combined total: ${totalRain.toFixed(1)} mm.`,
      `Real-time Crop Water-Stress Index: ${waterStressReport.overallScore}/100 (${waterStressReport.status}).`,
      `Recent 14-day rainfall: ${waterStressReport.recent14dRainfallMm} mm; drought-stressed plots: ${waterStressReport.droughtPlotsCount}; waterlogged plots: ${waterStressReport.waterloggedPlotsCount}.`,
      stressed.length > 0
        ? `Recent visible crop stress logs: ${stressed
            .slice(0, 5)
            .map((c) => `${c.cropName} (${c.growthStage}, ${c.condition})`)
            .join('; ')}.`
        : 'No visible crop stress logs recorded recently.',
    ].join('\n');
  }, [rainfallRecords, cropRecords, waterStressReport]);

  const searchableDiaryDocs = useMemo(() => {
    const docs: Array<{
      id: string;
      type: 'rainfall' | 'crop' | 'soil';
      date: string;
      title: string;
      subtitle: string;
      text: string;
    }> = [];

    rainfallRecords.forEach((r) => {
      const village = villagesMap.get(r.villageId)?.name ?? 'Unspecified';
      const field = r.fieldId ? fieldsMap.get(r.fieldId)?.name ?? '' : '';
      docs.push({
        id: r.id,
        type: 'rainfall',
        date: r.date,
        title: `${formatRainfallValue(r.amountMm, rainfallUnit, lang)} · ${village}`,
        subtitle: `${t.sources[r.source]}${field ? ` · ${field}` : ''}`,
        text: `Rainfall entry on ${r.date} in village ${village} ${field}: ${r.amountMm} mm measured via ${r.source}. Notes: ${r.notes || 'none'}.`,
      });
    });

    cropRecords.forEach((c) => {
      const village = villagesMap.get(c.villageId)?.name ?? 'Unspecified';
      const field = fieldsMap.get(c.fieldId)?.name ?? '';
      docs.push({
        id: c.id,
        type: 'crop',
        date: c.observationDate,
        title: `${c.cropName}${c.variety ? ` (${c.variety})` : ''} · ${t.cropConditions[c.condition]}`,
        subtitle: `${t.growthStages[c.growthStage]} · ${village}${field ? ` · ${field}` : ''}`,
        text: `Crop observation on ${c.observationDate} in ${village} ${field}: ${c.cropName} (${c.category}, variety ${c.variety || 'local'}) at ${c.growthStage} stage showing ${c.condition}. Notes: ${c.notes || 'none'}.`,
      });
    });

    fieldObservations.forEach((s) => {
      const village = villagesMap.get(s.villageId)?.name ?? 'Unspecified';
      const field = fieldsMap.get(s.fieldId)?.name ?? '';
      docs.push({
        id: s.id,
        type: 'soil',
        date: s.date,
        title: `${t.soilConditions[s.soilCondition]} · ${village}`,
        subtitle: field || t.common.field,
        text: `Soil moisture observation on ${s.date} in ${village} ${field}: soil condition ${s.soilCondition}. Notes: ${s.notes || 'none'}.`,
      });
    });

    return docs.sort((a, b) => b.date.localeCompare(a.date));
  }, [rainfallRecords, cropRecords, fieldObservations, villagesMap, fieldsMap, rainfallUnit, lang, t]);

  const switchTab = (tab: HubTab) => {
    setActiveTab(tab);
    setSearchParams({tab}, {replace: true});
  };

  // Handler 1: Live Google Search Grounded Advisory
  const runGroundedSearch = async (customQuery?: string) => {
    const q = (customQuery ?? searchQuery).trim();
    if (!q) return;
    if (customQuery) setSearchQuery(customQuery);
    setSearchLoading(true);
    setSearchError(null);
    try {
      const res = await fetch('/api/ai/search-advisory', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          query: q,
          lang,
          fieldContext: includeDiaryContext ? diaryContextText : '',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Search advisory failed.');
      }
      setSearchAnswer(data.answer || '');
      setSearchSources(Array.isArray(data.sources) ? data.sources : []);
      setSearchQueriesUsed(Array.isArray(data.searchQueries) ? data.searchQueries : []);
    } catch (err: unknown) {
      setSearchError(err instanceof Error ? err.message : 'Unable to reach live search service.');
    } finally {
      setSearchLoading(false);
    }
  };

  // Handler 2: Smart Search & Match (gemini-embedding-2)
  const runSemanticSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!semanticQuery.trim() && !queryImageFile) return;
    setSemanticLoading(true);
    setSemanticError(null);
    try {
      let queryImageBase64: string | undefined;
      let queryImageMimeType: string | undefined;
      if (queryImageFile) {
        queryImageBase64 = await readFileAsBase64(queryImageFile);
        queryImageMimeType = queryImageFile.type || 'image/jpeg';
      }

      const res = await fetch('/api/ai/semantic-search', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          query: semanticQuery.trim(),
          queryImageBase64,
          queryImageMimeType,
          documents: searchableDiaryDocs,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Semantic search failed.');
      }
      setSemanticMatches(Array.isArray(data.matches) ? data.matches : []);
      setSemanticEvaluated(Number(data.evaluatedCount ?? 0));
    } catch (err: unknown) {
      setSemanticError(err instanceof Error ? err.message : 'Unable to run semantic matching.');
    } finally {
      setSemanticLoading(false);
    }
  };

  // Handler 3: Document & Report Analyzer (gemini-4-hydrogen)
  const runDocumentAnalysis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docFile) return;
    const mimeType = resolveDocumentMimeType(docFile);
    if (!mimeType) {
      setDocError(
        lang === 'bn'
          ? 'অসমর্থিত ফাইল ফরম্যাট। PDF, DOCX, XLSX, PPTX বা CSV আপলোড করুন।'
          : 'Unsupported file type. Please upload PDF, DOCX, XLSX, PPTX, CSV, or TXT.'
      );
      return;
    }

    setDocLoading(true);
    setDocError(null);
    try {
      const dataBase64 = await readFileAsBase64(docFile);
      const res = await fetch('/api/ai/analyze-document', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          fileName: docFile.name,
          mimeType,
          dataBase64,
          question: docQuestion.trim(),
          lang,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Document analysis failed.');
      }
      setDocAnalysis(data.analysis || '');
    } catch (err: unknown) {
      setDocError(err instanceof Error ? err.message : 'Unable to analyze document.');
    } finally {
      setDocLoading(false);
    }
  };

  const presetQueries =
    lang === 'bn'
      ? [
          'দক্ষিণ দিনাজপুর ও তপন ব্লকের সাম্প্রতিক IMD বৃষ্টিপাত ও কৃষি আবহাওয়া পরামর্শ কী?',
          'আমন ধানের জলাবদ্ধতা ও পাতা হলুদ হলে ICAR বা পশ্চিমবঙ্গ কৃষি দপ্তরের করণীয় কী?',
          'শুষ্ক মাটি ও কম বৃষ্টিতে উঁচু জমির ধানের সেচ ব্যবস্থাপনা কীভাবে করব?',
        ]
      : [
          'Latest IMD weather & agromet advisory for Dakshin Dinajpur and Tapan Block West Bengal',
          'ICAR & West Bengal Krishi guidelines for managing Aman paddy waterlogging and leaf yellowing',
          'Supplemental irrigation schedule for dry upland paddy during dry spells in North Bengal',
        ];

  const tabs: Array<{id: HubTab; labelEn: string; labelBn: string; icon: React.ComponentType<{className?: string}>}> = [
    {id: 'search', labelEn: 'Live Web Advisory', labelBn: 'লাইভ কৃষি অনুসন্ধান', icon: Globe},
    {id: 'semantic', labelEn: 'Smart Diary Search', labelBn: 'স্মার্ট ডায়েরি খোঁজ', icon: Sparkles},
    {id: 'documents', labelEn: 'Analyze Docs & Files', labelBn: 'ডকুমেন্ট বিশ্লেষণ', icon: FileSpreadsheet},
    {id: 'map', labelEn: 'Village Map', labelBn: 'গ্রামের মানচিত্র', icon: MapPin},
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="space-y-1">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1B2A22] dark:text-[#F6F2E7]">
          {lang === 'bn' ? 'মাঠ-পর্যায়ের কৃষি বুদ্ধিমত্তা ও মানচিত্র' : 'Field Intelligence & Village Map'}
        </h1>
        <p className="text-sm text-[#4E6056] dark:text-[#A3B5AC]">
          {lang === 'bn'
            ? 'Google Search ভিত্তিক সাম্প্রতিক কৃষি পরামর্শ, স্থানীয় ডায়েরিতে অর্থভিত্তিক খোঁজ, PDF/Excel/Word রিপোর্ট বিশ্লেষণ এবং তপন ব্লকের মানচিত্র।'
            : 'Real-time Google Search grounded advisories, semantic diary matching, PDF/Word/Excel/PPTX document analysis, and live Tapan Block village mapping.'}
        </p>
      </div>

      {/* iOS Segmented Mode Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-black/[0.06] dark:border-white/[0.08] pb-3">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchTab(tab.id)}
              className={`inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold active:scale-[0.98] transition-[transform,background-color,color] cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#0284C7] text-white shadow-xs'
                  : 'bg-white dark:bg-[#121E18] border border-black/[0.07] dark:border-white/[0.09] text-[#102B1D] dark:text-[#F4F8F5] hover:bg-[#F5F8F6] dark:hover:bg-[#192921]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{lang === 'bn' ? tab.labelBn : tab.labelEn}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Live Web-Grounded Agricultural Advisory (Google Search Grounding) */}
      {activeTab === 'search' && (
        <div className="rounded-[24px] border border-black/[0.07] dark:border-white/[0.09] bg-white dark:bg-[#121E18] p-5 sm:p-6 space-y-5 shadow-[0_4px_24px_-12px_rgba(16,56,36,0.08)]">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold text-[#102B1D] dark:text-[#F4F8F5] flex items-center gap-2">
              <Globe className="w-5 h-5 text-[#0284C7]" />
              <span>
                {lang === 'bn'
                  ? 'লাইভ Google Search কৃষি ও আবহাওয়া পরামর্শ'
                  : 'Live Google Search Grounded Agricultural Advisory'}
              </span>
            </h2>
            <p className="text-xs text-[#51665B] dark:text-[#9CB1A6]">
              {lang === 'bn'
                ? 'তপন ব্লকের সাম্প্রতিক আবহাওয়া, IMD সতর্কতা বা ফসলের জল-চাপ ব্যবস্থাপনা সম্পর্কে সরাসরি ওয়েব সূত্রসহ উত্তর পান।'
                : 'Search live IMD weather advisories, West Bengal Krishi / ICAR crop guidelines, and drainage practices with verifiable web citations.'}
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              runGroundedSearch();
            }}
            className="space-y-3"
          >
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'প্রশ্ন লিখুন (যেমন: দক্ষিণ দিনাজপুরে আমন ধানের জলাবদ্ধতা ব্যবস্থাপনা)...'
                    : 'Ask about IMD weather, paddy water-stress, or Dakshin Dinajpur agromet advisories...'
                }
                className="flex-1 min-h-[46px] rounded-2xl border border-black/[0.08] dark:border-white/[0.1] bg-[#F5F8F6] dark:bg-[#182720] px-4 text-sm text-[#102B1D] dark:text-[#F4F8F5] focus:border-[#0284C7] outline-none"
              />
              <button
                type="submit"
                disabled={searchLoading || !searchQuery.trim()}
                className="min-h-[46px] px-5 rounded-2xl bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 active:scale-[0.98] cursor-pointer transition-[transform,background-color] whitespace-nowrap"
              >
                {searchLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
                <span>{lang === 'bn' ? 'অনুসন্ধান করুন' : 'Search Live Web'}</span>
              </button>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[#51665B] dark:text-[#9CB1A6] cursor-pointer">
              <input
                type="checkbox"
                checked={includeDiaryContext}
                onChange={(e) => setIncludeDiaryContext(e.target.checked)}
                className="rounded border-black/20"
              />
              <span>
                {lang === 'bn'
                  ? `আমার স্থানীয় ডায়েরির জল-চাপ সারসংক্ষেপ (${waterStressReport.overallScore}/100) প্রশ্নের সাথে যুক্ত করুন`
                  : `Include my local field diary water-stress summary (${waterStressReport.overallScore}/100) for tailored advice`}
              </span>
            </label>
          </form>

          {/* Preset Prompts */}
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#51665B] dark:text-[#9CB1A6]">
              {lang === 'bn' ? 'দ্রুত নমুনা প্রশ্ন' : 'Quick Tapan Block Queries'}
            </div>
            <div className="flex flex-wrap gap-2">
              {presetQueries.map((pq) => (
                <button
                  key={pq}
                  type="button"
                  disabled={searchLoading}
                  onClick={() => runGroundedSearch(pq)}
                  className="text-left text-xs px-3.5 py-2 rounded-2xl border border-black/[0.07] dark:border-white/[0.09] bg-[#F5F8F6] dark:bg-[#182720] hover:border-[#0284C7] text-[#102B1D] dark:text-[#F4F8F5] active:scale-[0.99] cursor-pointer transition-colors"
                >
                  {pq}
                </button>
              ))}
            </div>
          </div>

          {searchError && (
            <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#2A1215] p-3.5 text-xs text-[#B91C1C] dark:text-[#FCA5A5] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{searchError}</span>
            </div>
          )}

          {searchAnswer && (
            <div className="rounded-[20px] border border-black/[0.07] dark:border-white/[0.09] bg-[#F5F8F6] dark:bg-[#17251E] p-4 sm:p-5 space-y-4">
              <div className="text-sm leading-relaxed text-[#102B1D] dark:text-[#F4F8F5] whitespace-pre-wrap">
                {searchAnswer}
              </div>

              {searchQueriesUsed.length > 0 && (
                <div className="text-[11px] text-[#51665B] dark:text-[#9CB1A6]">
                  <strong>{lang === 'bn' ? 'ব্যবহৃত অনুসন্ধান:' : 'Topics grounded:'}</strong>{' '}
                  {searchQueriesUsed.join(' · ')}
                </div>
              )}

              {searchSources.length > 0 && (
                <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.08] space-y-2">
                  <div className="text-xs font-semibold text-[#102B1D] dark:text-[#F4F8F5]">
                    {lang === 'bn' ? 'যাচাইকৃত ওয়েব ও আবহাওয়া সূত্র' : 'Grounded Web & Station Sources'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {searchSources.map((src) => (
                      <a
                        key={src.uri}
                        href={src.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-2 rounded-xl border border-black/[0.07] dark:border-white/[0.09] bg-white dark:bg-[#121D18] px-3 py-2 text-xs text-[#0284C7] dark:text-[#38BDF8] hover:border-[#0284C7]/50 transition-colors"
                      >
                        <span className="truncate font-medium">{src.title}</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Smart Diary Search & Match (gemini-embedding-2) */}
      {activeTab === 'semantic' && (
        <div className="rounded-[24px] border border-black/[0.07] dark:border-white/[0.09] bg-white dark:bg-[#121E18] p-5 sm:p-6 space-y-5 shadow-[0_4px_24px_-12px_rgba(16,56,36,0.08)]">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold text-[#102B1D] dark:text-[#F4F8F5] flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#146B3A] dark:text-[#4ADE80]" />
              <span>
                {lang === 'bn'
                  ? 'স্মার্ট অর্থভিত্তিক ডায়েরি অনুসন্ধান ও মিলকরণ'
                  : 'Smart Semantic & Photo Diary Search'}
              </span>
            </h2>
            <p className="text-xs text-[#51665B] dark:text-[#9CB1A6]">
              {lang === 'bn'
                ? `আপনার স্থানীয় IndexedDB ডায়েরির ${searchableDiaryDocs.length}টি রেকর্ডে অর্থ ও প্রসঙ্গ অনুযায়ী মিল খুঁজুন (ঐচ্ছিকভাবে জমির ছবিও যুক্ত করতে পারবেন)।`
                : `Search across all ${searchableDiaryDocs.length} local IndexedDB rainfall, crop, and soil logs by meaning—even if exact keywords differ—or match with a field photo.`}
            </p>
          </div>

          <form onSubmit={runSemanticSearch} className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={semanticQuery}
                onChange={(e) => setSemanticQuery(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'যেমন: "উঁচু জমিতে পাতা হলুদ ও শুষ্ক মাটি" বা "আইলের পাশে জলাবদ্ধতা"...'
                    : 'e.g. "dry cracks on upland paddy plot" or "heavy overnight monsoon flooding near bund"...'
                }
                className="flex-1 min-h-[46px] rounded-2xl border border-black/[0.08] dark:border-white/[0.1] bg-[#F5F8F6] dark:bg-[#182720] px-4 text-sm text-[#102B1D] dark:text-[#F4F8F5] focus:border-[#146B3A] outline-none"
              />
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className="min-h-[46px] px-3.5 rounded-2xl border border-black/[0.08] dark:border-white/[0.1] bg-[#F5F8F6] dark:bg-[#182720] hover:bg-[#EAF0EC] dark:hover:bg-[#1F3128] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <ImageIcon className="w-4 h-4 text-[#B47B09] dark:text-[#F0B93E]" />
                <span>{lang === 'bn' ? 'ছবি যোগ (ঐচ্ছিক)' : 'Match Photo'}</span>
              </button>
              <input
                ref={imageInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  setQueryImageFile(file);
                  if (file) {
                    setQueryImagePreview(URL.createObjectURL(file));
                  } else {
                    setQueryImagePreview(null);
                  }
                }}
              />
              <button
                type="submit"
                disabled={
                  semanticLoading ||
                  searchableDiaryDocs.length === 0 ||
                  (!semanticQuery.trim() && !queryImageFile)
                }
                className="min-h-[46px] px-5 rounded-2xl bg-[#103824] hover:bg-[#0B291A] dark:bg-[#1E6B45] dark:hover:bg-[#14532D] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 active:scale-[0.98] cursor-pointer transition-[transform,background-color] whitespace-nowrap"
              >
                {semanticLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
                <span>{lang === 'bn' ? 'মিল খুঁজুন' : 'Find Matches'}</span>
              </button>
            </div>

            {queryImageFile && queryImagePreview && (
              <div className="inline-flex items-center gap-3 rounded-2xl border border-black/[0.08] dark:border-white/[0.1] bg-[#F5F8F6] dark:bg-[#182720] p-2 pr-3">
                <img
                  src={queryImagePreview}
                  alt="Query preview"
                  className="w-12 h-12 rounded-xl object-cover"
                />
                <div className="text-xs">
                  <div className="font-semibold text-[#102B1D] dark:text-[#F4F8F5] truncate max-w-[200px]">
                    {queryImageFile.name}
                  </div>
                  <div className="text-[11px] text-[#51665B] dark:text-[#9CB1A6]">
                    {lang === 'bn' ? 'মাল্টিমোডাল ছবির মিলকরণ সক্রিয়' : 'Multimodal photo matching active'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setQueryImageFile(null);
                    setQueryImagePreview(null);
                  }}
                  className="p-1 rounded-full hover:bg-black/10 cursor-pointer"
                  aria-label="Remove query image"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </form>

          {searchableDiaryDocs.length === 0 && (
            <p className="text-xs text-[#B47B09] dark:text-[#F0B93E]">
              {lang === 'bn'
                ? 'অনুসন্ধানের জন্য প্রথমে কিছু মাঠের তথ্য যোগ করুন বা ড্যাশবোর্ড থেকে নমুনা তথ্য লোড করুন।'
                : 'Add field records or load Sample Data from the Dashboard to search across your diary.'}
            </p>
          )}

          {semanticError && (
            <div className="rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#2A1215] p-3.5 text-xs text-[#B91C1C] dark:text-[#FCA5A5] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{semanticError}</span>
            </div>
          )}

          {semanticMatches.length > 0 && (
            <div className="space-y-3">
              <div className="text-xs text-[#51665B] dark:text-[#9CB1A6]">
                {lang === 'bn'
                  ? `মোট ${semanticEvaluated}টি ডায়েরি রেকর্ড বিশ্লেষণ করে শীর্ষ ${semanticMatches.length}টি প্রাসঙ্গিক মিল দেখানো হচ্ছে:`
                  : `Ranked top ${semanticMatches.length} semantic matches across ${semanticEvaluated} diary entries:`}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {semanticMatches.map((m) => {
                  const Icon =
                    m.type === 'rainfall' ? CloudRain : m.type === 'crop' ? Sprout : Layers;
                  const tone =
                    m.type === 'rainfall'
                      ? 'text-[#0284C7]'
                      : m.type === 'crop'
                        ? 'text-[#1E6B45] dark:text-[#4ADE80]'
                        : 'text-[#B47B09] dark:text-[#F0B93E]';
                  return (
                    <div
                      key={m.id}
                      className="rounded-2xl border border-black/[0.07] dark:border-white/[0.09] bg-[#F5F8F6] dark:bg-[#17251E] p-3.5 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2 min-w-0">
                          <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${tone}`} />
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-[#102B1D] dark:text-[#F4F8F5] truncate">
                              {m.title}
                            </div>
                            <div className="text-[11px] text-[#51665B] dark:text-[#9CB1A6] truncate">
                              {m.subtitle} · {formatLocalizedDate(m.date, lang)}
                            </div>
                          </div>
                        </div>
                        <span className="shrink-0 font-mono-num text-xs font-bold px-2 py-0.5 rounded-lg bg-white dark:bg-[#121D18] border border-black/[0.07] dark:border-white/[0.09] text-[#0284C7] dark:text-[#38BDF8]">
                          {m.similarity.toFixed(1)}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-black/[0.07] dark:bg-white/[0.1] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#0284C7]"
                          style={{width: `${Math.min(100, Math.max(8, m.similarity))}%`}}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Document & Report Analyzer (PDF, DOCX, XLSX, PPTX) */}
      {activeTab === 'documents' && (
        <div className="rounded-[24px] border border-black/[0.07] dark:border-white/[0.09] bg-white dark:bg-[#121E18] p-5 sm:p-6 space-y-5 shadow-[0_4px_24px_-12px_rgba(16,56,36,0.08)]">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold text-[#102B1D] dark:text-[#F4F8F5] flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#B47B09] dark:text-[#F0B93E]" />
              <span>
                {lang === 'bn'
                  ? 'কৃষি নথি ও রিপোর্ট বিশ্লেষক (PDF, Word, Excel, PowerPoint)'
                  : 'Agricultural Document & Report Analyzer'}
              </span>
            </h2>
            <p className="text-xs text-[#51665B] dark:text-[#9CB1A6]">
              {lang === 'bn'
                ? 'IMD বুলেটিন, মাটি পরীক্ষার PDF, বৃষ্টিপাতের Excel শিট (.xlsx), Word রিপোর্ট (.docx) বা PowerPoint (.pptx) আপলোড করে সারসংক্ষেপ ও মূল তথ্য বের করুন।'
                : 'Upload IMD bulletins, soil-test PDFs, rainfall Excel logs (.xlsx), Word reports (.docx), or PowerPoint decks (.pptx) to extract structured metrics and answer questions.'}
            </p>
          </div>

          <form onSubmit={runDocumentAnalysis} className="space-y-4">
            <div
              onClick={() => docInputRef.current?.click()}
              className="rounded-2xl border-2 border-dashed border-[#0284C7]/35 bg-[#F5F8F6] dark:bg-[#17251E] hover:border-[#0284C7] p-6 text-center cursor-pointer transition-colors space-y-2"
            >
              <Upload className="w-7 h-7 mx-auto text-[#0284C7] dark:text-[#38BDF8]" />
              <div className="text-sm font-semibold text-[#102B1D] dark:text-[#F4F8F5]">
                {docFile
                  ? `${docFile.name} (${(docFile.size / 1024).toFixed(1)} KB)`
                  : lang === 'bn'
                    ? 'PDF, DOCX, XLSX, PPTX বা CSV ফাইল নির্বাচন করতে ক্লিক করুন'
                    : 'Click to upload a PDF, Word (.docx), Excel (.xlsx), PowerPoint (.pptx), or CSV file'}
              </div>
              <div className="text-[11px] text-[#51665B] dark:text-[#9CB1A6]">
                {lang === 'bn' ? 'সর্বোচ্চ ফাইল সাইজ ১৫ MB' : 'Maximum file size: 15 MB'}
              </div>
              <input
                ref={docInputRef}
                type="file"
                accept=".pdf,.docx,.xlsx,.pptx,.csv,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                className="hidden"
                onChange={(e) => {
                  setDocFile(e.target.files?.[0] ?? null);
                  setDocError(null);
                }}
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={docQuestion}
                onChange={(e) => setDocQuestion(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'ঐচ্ছিক প্রশ্ন (যেমন: এই রিপোর্টে সর্বোচ্চ বৃষ্টিপাত ও ফসল পরামর্শ কী লেখা আছে?)'
                    : 'Optional question (e.g. Extract rainfall totals, soil pH metrics, or drainage recommendations...)'
                }
                className="flex-1 min-h-[46px] rounded-2xl border border-black/[0.08] dark:border-white/[0.1] bg-[#F5F8F6] dark:bg-[#182720] px-4 text-sm text-[#102B1D] dark:text-[#F4F8F5] focus:border-[#0284C7] outline-none"
              />
              <button
                type="submit"
                disabled={docLoading || !docFile}
                className="min-h-[46px] px-5 rounded-2xl bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 active:scale-[0.98] cursor-pointer transition-[transform,background-color] whitespace-nowrap"
              >
                {docLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FileText className="w-4 h-4" />
                )}
                <span>{lang === 'bn' ? 'নথি বিশ্লেষণ করুন' : 'Analyze Document'}</span>
              </button>
            </div>
          </form>

          {docError && (
            <div className="rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#2A1215] p-3.5 text-xs text-[#B91C1C] dark:text-[#FCA5A5] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{docError}</span>
            </div>
          )}

          {docAnalysis && (
            <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.09] bg-[#F5F8F6] dark:bg-[#17251E] p-4 sm:p-5 space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-[#0284C7] dark:text-[#38BDF8]">
                {lang === 'bn' ? 'বিশ্লেষণ ফলাফল' : 'Extracted Summary & Findings'} — {docFile?.name}
              </div>
              <div className="text-sm leading-relaxed text-[#102B1D] dark:text-[#F4F8F5] whitespace-pre-wrap">
                {docAnalysis}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Interactive Village Map */}
      {activeTab === 'map' && (
        <VillageFieldMap
          villages={villages}
          rainfallRecords={rainfallRecords}
          fieldObservations={fieldObservations}
          cropRecords={cropRecords}
          waterStressReport={waterStressReport}
        />
      )}
    </div>
  );
};
