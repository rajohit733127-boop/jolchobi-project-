import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  AlertCircle,
  CloudRain,
  ExternalLink,
  Globe,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Thermometer,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {formatRainfallValue} from '../i18n';
import type {RainfallRecord} from '../types/models';

interface OpenMeteoStationSeries {
  fetchedAt: string;
  coordinates: string;
  past14dRainMm: number;
  next7dRainMm: number;
  todayTempMinC: number;
  todayTempMaxC: number;
  peakRainProbPct: number;
  dailySeries: Array<{
    date: string;
    rainMm: number;
    tempMinC: number;
    tempMaxC: number;
    rainProbPct: number;
    isForecast: boolean;
  }>;
}

interface SearchResponse {
  answer: string;
  sources: Array<{title: string; uri: string}>;
  station: OpenMeteoStationSeries | null;
  provider: 'gemini-interactions-search' | 'gemini-station-intelligence' | 'open-meteo-google-fallback';
  fetchedAt: string;
  googleSearchUrl: string;
}

interface RainfallAiSearchPanelProps {
  rainfallRecords: RainfallRecord[];
  activeVillageName: string;
}

export const RainfallAiSearchPanel: React.FC<RainfallAiSearchPanelProps> = ({
  rainfallRecords,
  activeVillageName,
}) => {
  const {lang, rainfallUnit} = useApp();
  const isBn = lang === 'bn';

  const [station, setStation] = useState<OpenMeteoStationSeries | null>(null);
  const [stationLoading, setStationLoading] = useState(false);

  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [result, setResult] = useState<SearchResponse | null>(null);

  // Local diary last 14 days sum for side-by-side comparison with Open-Meteo
  const diary14dMm = useMemo(() => {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - 14);
    const cutoff = cutoffDate.toISOString().slice(0, 10);
    return (
      Math.round(
        rainfallRecords
          .filter((r) => r.date >= cutoff)
          .reduce((acc, r) => acc + r.amountMm, 0) * 10
      ) / 10
    );
  }, [rainfallRecords]);

  const loadStationFeed = useCallback(async () => {
    setStationLoading(true);
    try {
      const res = await fetch('/api/weather/open-meteo');
      if (res.ok) {
        const data = (await res.json()) as OpenMeteoStationSeries;
        setStation(data);
      }
    } catch {
      // Offline or unreachable — panel remains graceful
    } finally {
      setStationLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStationFeed();
  }, [loadStationFeed]);

  const runSearch = async (customQuery?: string) => {
    const finalQuery = (
      customQuery ??
      query.trim() ??
      ''
    ).trim() ||
      (isBn
        ? `${activeVillageName} ও দক্ষিণ দিনাজপুর জেলার সাম্প্রতিক IMD বৃষ্টিপাত ও বর্ষার পূর্বাভাস`
        : `Latest IMD rainfall, monsoon outlook, and paddy field drainage advisory for ${activeVillageName}, Dakshin Dinajpur`);

    setSearching(true);
    setSearchError('');
    try {
      const totalDiaryMm = rainfallRecords.reduce((s, r) => s + r.amountMm, 0);
      const diaryContext = `Logged entries=${rainfallRecords.length}, Total=${totalDiaryMm.toFixed(1)}mm, Past-14d local=${diary14dMm}mm.`;

      const res = await fetch('/api/ai/rainfall-weather-search', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          query: finalQuery,
          lang,
          villageName: activeVillageName,
          diaryContext,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Unable to run weather & rainfall search.');
      }
      setResult(data as SearchResponse);
      if (data.station) setStation(data.station);
    } catch (err: unknown) {
      setSearchError(
        err instanceof Error
          ? err.message
          : isBn
            ? 'লাইভ আবহাওয়া অনুসন্ধান এখন উপলব্ধ নয়।'
            : 'Unable to reach live rainfall search right now.'
      );
    } finally {
      setSearching(false);
    }
  };

  const presetQueries = isBn
    ? [
        'দক্ষিণ দিনাজপুর IMD ভারী বৃষ্টির সতর্কতা ও আবহাওয়া',
        'তপন ব্লক ৭ দিনের বৃষ্টিপাত ও তাপমাত্রা পূর্বাভাস',
        'আমন ধানের জমিতে জল নিকাশি ও অতিরিক্ত বৃষ্টির প্রতিকার',
        'পশ্চিমবঙ্গ খরিফ মৌসুম বৃষ্টিপাতের ঘাটতি বা স্বাভাবিক অবস্থা',
      ]
    : [
        'IMD Dakshin Dinajpur heavy rainfall alert & weather',
        'Tapan Block 7-day monsoon rain & temperature outlook',
        'Aman paddy drainage and waterlogging mitigation West Bengal',
        'Sub-Himalayan West Bengal seasonal rainfall departure',
      ];

  const directGoogleHref =
    result?.googleSearchUrl ||
    `https://www.google.com/search?q=${encodeURIComponent(
      `${query.trim() || `${activeVillageName} Dakshin Dinajpur IMD rainfall weather`}`
    )}`;

  return (
    <section
      aria-label={isBn ? 'AI, Google Search ও লাইভ আবহাওয়া বৃষ্টিপাত তথ্য' : 'Rainfall AI & Google Search Intelligence'}
      className="rounded-2xl border border-[#BAE6FD] dark:border-[#1E445E] bg-gradient-to-br from-[#F0F9FF] via-[#FFFFFF] to-[#F4FBF6] dark:from-[#0E2230] dark:via-[#16221D] dark:to-[#11241C] p-4 sm:p-6 space-y-5 shadow-xs"
    >
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#0284C7] to-[#0D9488] text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#103824] dark:text-[#F6F2E7]">
              {isBn
                ? 'AI, Google Search ও লাইভ আবহাওয়া বৃষ্টিপাত কেন্দ্র'
                : 'Rainfall AI, Google Search & Live Weather Intelligence'}
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[#4E6056] dark:text-[#A3B5AC]">
            {isBn
              ? 'Open-Meteo স্যাটেলাইট স্টেশন ডেটার সাথে আপনার ডায়েরির তুলনা করুন এবং Google Search-এর মাধ্যমে IMD আবহাওয়া যাচাই করুন।'
              : 'Cross-check your local rain-gauge diary against live Open-Meteo station feeds and Google Search-grounded IMD bulletins.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadStationFeed()}
          disabled={stationLoading}
          className="self-start lg:self-auto inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#BAE6FD] dark:border-[#244E6B] bg-white dark:bg-[#172834] text-xs font-semibold text-[#0369A1] dark:text-[#38BDF8] hover:bg-[#E0F2FE]/60 cursor-pointer whitespace-nowrap disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${stationLoading ? 'animate-spin' : ''}`} />
          <span>{isBn ? 'স্টেশন রিফ্রেশ' : 'Refresh Live Weather'}</span>
        </button>
      </div>

      {/* Live Open-Meteo vs. Local Gauge Metrics Strip (Never collapsed) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[#DCECE0] dark:border-[#243B30] bg-white dark:bg-[#16231D] p-3.5">
          <div className="text-[11px] font-medium text-[#4E6056] dark:text-[#A3B5AC] flex items-center gap-1">
            <CloudRain className="w-3.5 h-3.5 text-[#0284C7]" />
            <span>{isBn ? 'আপনার ডায়েরি (১৪ দিন)' : 'Local Diary (Past 14d)'}</span>
          </div>
          <div className="font-mono-num text-lg font-bold mt-1 text-[#0284C7] dark:text-[#38BDF8]">
            {formatRainfallValue(diary14dMm, rainfallUnit, lang)}
          </div>
        </div>

        <div className="rounded-xl border border-[#DCECE0] dark:border-[#243B30] bg-white dark:bg-[#16231D] p-3.5">
          <div className="text-[11px] font-medium text-[#4E6056] dark:text-[#A3B5AC] flex items-center gap-1">
            <Globe className="w-3.5 h-3.5 text-[#0D9488]" />
            <span>{isBn ? 'Open-Meteo (গত ১৪ দিন)' : 'Open-Meteo (Past 14d)'}</span>
          </div>
          <div className="font-mono-num text-lg font-bold mt-1 text-[#0D9488] dark:text-[#2DD4BF]">
            {station ? formatRainfallValue(station.past14dRainMm, rainfallUnit, lang) : '—'}
          </div>
        </div>

        <div className="rounded-xl border border-[#DCECE0] dark:border-[#243B30] bg-white dark:bg-[#16231D] p-3.5">
          <div className="text-[11px] font-medium text-[#4E6056] dark:text-[#A3B5AC] flex items-center gap-1">
            <CloudRain className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>{isBn ? 'আগামী ৭ দিনের পূর্বাভাস' : '7-Day Rain Forecast'}</span>
          </div>
          <div className="font-mono-num text-lg font-bold mt-1 text-[#103824] dark:text-[#F6F2E7]">
            {station ? (
              <>
                {formatRainfallValue(station.next7dRainMm, rainfallUnit, lang)}{' '}
                <span className="text-xs font-normal text-[#4E6056] dark:text-[#A3B5AC]">
                  ({station.peakRainProbPct}% max)
                </span>
              </>
            ) : (
              '—'
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[#DCECE0] dark:border-[#243B30] bg-white dark:bg-[#16231D] p-3.5">
          <div className="text-[11px] font-medium text-[#4E6056] dark:text-[#A3B5AC] flex items-center gap-1">
            <Thermometer className="w-3.5 h-3.5 text-[#EA580C]" />
            <span>{isBn ? 'আজকের তাপমাত্রা (তপন)' : "Today's Temp (Tapan)"}</span>
          </div>
          <div className="font-mono-num text-lg font-bold mt-1 text-[#B45309] dark:text-[#FBBF24]">
            {station ? `${station.todayTempMinC}°–${station.todayTempMaxC}°C` : '—'}
          </div>
        </div>
      </div>

      {/* Google Search + AI Weather Query Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runSearch();
        }}
        className="flex flex-col sm:flex-row gap-2.5"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#4E6056] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isBn
                ? 'তপন ব্লক, দক্ষিণ দিনাজপুর বৃষ্টিপাত বা IMD আবহাওয়া লিখুন...'
                : 'Search IMD rainfall alert, Tapan Block monsoon forecast, or crop drainage...'
            }
            className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[#BAE6FD] dark:border-[#244E6B] bg-white dark:bg-[#16231D] text-sm text-[#103824] dark:text-white"
          />
        </div>

        <div className="flex flex-wrap sm:flex-nowrap gap-2">
          <button
            type="submit"
            disabled={searching}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#0284C7] to-[#0D9488] hover:from-[#0369A1] hover:to-[#0F766E] text-white text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{isBn ? 'AI ও Google অনুসন্ধান' : 'AI + Google Search'}</span>
          </button>

          <a
            href={directGoogleHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DCECE0] dark:border-[#2A3D35] bg-white dark:bg-[#1A2B23] hover:bg-[#F4FAF6] text-xs font-semibold text-[#103824] dark:text-[#E2EFE6] whitespace-nowrap"
          >
            <Globe className="w-3.5 h-3.5 text-[#0284C7]" />
            <span>{isBn ? 'Google-এ দেখুন' : 'Google Weather'}</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </form>

      {/* Quick Preset Prompts */}
      <div className="flex flex-wrap gap-2">
        {presetQueries.map((pq) => (
          <button
            key={pq}
            type="button"
            disabled={searching}
            onClick={() => {
              setQuery(pq);
              void runSearch(pq);
            }}
            className="min-h-[32px] px-3 py-1 rounded-xl border border-[#CDE3D2] dark:border-[#284436] bg-white/90 dark:bg-[#16231D] hover:bg-[#E0F2FE]/60 dark:hover:bg-[#1C3240] text-[11.5px] font-medium text-[#1B3A29] dark:text-[#CFE5D8] transition-colors cursor-pointer text-left"
          >
            {pq}
          </button>
        ))}
      </div>

      {/* Error Notice */}
      {searchError && (
        <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#2A1215] p-3 text-xs text-[#B91C1C] dark:text-[#FCA5A5] flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{searchError}</span>
        </div>
      )}

      {/* Search Output & Grounded Sources */}
      {result && (
        <div className="rounded-xl border border-[#7DD3FC] dark:border-[#1E4B68] bg-white dark:bg-[#132229] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="text-xs font-bold text-[#0369A1] dark:text-[#38BDF8] flex items-center gap-1.5">
              <Globe className="w-4 h-4" />
              <span>
                {result.provider === 'gemini-interactions-search'
                  ? isBn
                    ? 'Gemini Interactions + Google Search যাচাইকৃত বিশ্লেষণ'
                    : 'Gemini Interactions + Google Search Grounded Report'
                  : result.provider === 'gemini-station-intelligence'
                    ? isBn
                      ? 'Gemini 4 + লাইভ Open-Meteo ও IMD বিশ্লেষণ'
                      : 'Gemini 4 + Live Open-Meteo & IMD Intelligence'
                    : isBn
                      ? 'Open-Meteo লাইভ স্টেশন + Google Search যাচাই'
                      : 'Open-Meteo Live Station + Google Search Feed'}
              </span>
            </div>
            <span className="text-[10.5px] font-mono-num text-[#4E6056] dark:text-[#94A3B8]">
              {new Date(result.fetchedAt).toLocaleTimeString()}
            </span>
          </div>

          <div className="text-xs sm:text-sm leading-relaxed text-[#1B2A22] dark:text-[#F6F2E7] whitespace-pre-wrap">
            {result.answer}
          </div>

          {result.sources.length > 0 && (
            <div className="pt-2.5 border-t border-[#E0F2FE] dark:border-[#1E3B4D] flex flex-wrap gap-2">
              {result.sources.map((src) => (
                <a
                  key={src.uri}
                  href={src.uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#F0F9FF] dark:bg-[#19303E] border border-[#BAE6FD] dark:border-[#244E6B] px-2.5 py-1 text-[11px] font-medium text-[#0369A1] dark:text-[#38BDF8] hover:underline max-w-[280px]"
                >
                  <span className="truncate">{src.title}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
