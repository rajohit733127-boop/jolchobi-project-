import 'dotenv/config';
import express, {type Request, type Response} from 'express';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

function getGenAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add it in your AI Studio environment secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

const ALLOWED_DOC_MIMES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/csv',
  'text/plain',
]);

function isQuotaOrRateLimitError(err: unknown): boolean {
  const status = (err as {status?: number})?.status;
  if (status === 429) return true;
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return (
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.toLowerCase().includes('exceeded your current quota') ||
    msg.toLowerCase().includes('rate limit')
  );
}

function formatGeminiError(err: unknown, fallbackMessage: string): {status: number; message: string} {
  if (isQuotaOrRateLimitError(err)) {
    return {
      status: 429,
      message:
        'Live AI request quota is temporarily exhausted. Please retry in about a minute, or continue using the offline field tools.',
    };
  }
  const raw = err instanceof Error ? err.message : fallbackMessage;
  return {status: 500, message: raw || fallbackMessage};
}

interface CachedWeatherGrounding {
  summary: string;
  sources: Array<{title: string; uri: string}>;
  searchQueries: string[];
  fetchedAt: string;
  provider: 'gemini-search' | 'open-meteo-fallback';
  expiresAt: number;
}

const weatherGroundingCache = new Map<string, CachedWeatherGrounding>();

async function fetchOpenMeteoFallback(
  lang: 'en' | 'bn',
  villageName: string
): Promise<Omit<CachedWeatherGrounding, 'expiresAt'>> {
  const url =
    'https://api.open-meteo.com/v1/forecast?latitude=25.33&longitude=88.58&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max&timezone=Asia%2FKolkata&forecast_days=7';
  const res = await fetch(url, {signal: AbortSignal.timeout(6000)});
  if (!res.ok) {
    throw new Error(`Open-Meteo HTTP ${res.status}`);
  }
  const json = (await res.json()) as {
    daily?: {
      time?: string[];
      temperature_2m_max?: number[];
      temperature_2m_min?: number[];
      precipitation_sum?: number[];
      precipitation_probability_max?: number[];
    };
  };

  const times = json.daily?.time ?? [];
  const tMax = json.daily?.temperature_2m_max ?? [];
  const tMin = json.daily?.temperature_2m_min ?? [];
  const rain = json.daily?.precipitation_sum ?? [];
  const prob = json.daily?.precipitation_probability_max ?? [];

  if (times.length === 0) {
    throw new Error('Open-Meteo returned empty daily series.');
  }

  const minTemp = Math.round(Math.min(...tMin));
  const maxTemp = Math.round(Math.max(...tMax));
  const totalRain = rain.reduce((sum, v) => sum + (Number(v) || 0), 0);
  const peakProb = Math.max(...prob.map((v) => Number(v) || 0));
  const todayMax = Math.round(tMax[0] ?? maxTemp);
  const todayMin = Math.round(tMin[0] ?? minTemp);

  const summary =
    lang === 'bn'
      ? [
          `• অবস্থান: ${villageName} (২৫.৩৩° উত্তর, ৮৮.৫৮° পূর্ব) — Open-Meteo লাইভ স্টেশন ডেটা।`,
          `• আজকের তাপমাত্রা: সর্বনিম্ন ${todayMin}°C থেকে সর্বোচ্চ ${todayMax}°C (৭ দিনের পরিসর ${minTemp}°C–${maxTemp}°C)।`,
          `• ৭ দিনের সম্ভাব্য মোট বৃষ্টি: ${totalRain.toFixed(1)} মিমি (সর্বোচ্চ বৃষ্টির সম্ভাবনা ${peakProb}%)।`,
          totalRain >= 35
            ? '• কৃষি পরামর্শ: আগামী কয়েক দিনে উল্লেখযোগ্য বৃষ্টির সম্ভাবনা থাকায় নিচু জমির নিকাশি নালা পরিষ্কার রাখুন।'
            : '• কৃষি পরামর্শ: বৃষ্টির মাত্রা কম থাকায় চারার গোড়ায় মাটির আর্দ্রতা পরীক্ষা করে প্রয়োজনে হালকা সেচ দিন এবং ফসল শুকানোর জন্য রোদের সময় ব্যবহার করুন।',
        ].join('\n')
      : [
          `• Location: ${villageName}, Tapan Block (25.33°N, 88.58°E) — Live Open-Meteo station feed.`,
          `• Temperature Outlook: Today ${todayMin}°C–${todayMax}°C; 7-day range ${minTemp}°C to ${maxTemp}°C.`,
          `• 7-Day Precipitation Outlook: ${totalRain.toFixed(1)} mm cumulative forecast (peak daily rain probability ${peakProb}%).`,
          totalRain >= 35
            ? '• Field Advisory: Significant rainfall expected — inspect bunds and clear field drainage channels early.'
            : '• Field Advisory: Light/dry outlook — good window for dry harvesting, weeding, and monitoring topsoil moisture before scheduling light irrigation.',
        ].join('\n');

  return {
    summary,
    sources: [
      {
        title: 'Open-Meteo Live Forecast (Tapan Block 25.33°N, 88.58°E)',
        uri: 'https://open-meteo.com/',
      },
    ],
    searchQueries: [`Open-Meteo 7-day forecast ${villageName} (25.33N, 88.58E)`],
    fetchedAt: new Date().toISOString(),
    provider: 'open-meteo-fallback',
  };
}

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

async function fetchOpenMeteoStationSeries(): Promise<OpenMeteoStationSeries> {
  const url =
    'https://api.open-meteo.com/v1/forecast?latitude=25.33&longitude=88.58&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max&timezone=Asia%2FKolkata&past_days=14&forecast_days=7';
  const res = await fetch(url, {signal: AbortSignal.timeout(7000)});
  if (!res.ok) {
    throw new Error(`Open-Meteo HTTP ${res.status}`);
  }
  const json = (await res.json()) as {
    daily?: {
      time?: string[];
      temperature_2m_max?: number[];
      temperature_2m_min?: number[];
      precipitation_sum?: number[];
      precipitation_probability_max?: number[];
    };
  };

  const times = json.daily?.time ?? [];
  const tMax = json.daily?.temperature_2m_max ?? [];
  const tMin = json.daily?.temperature_2m_min ?? [];
  const rain = json.daily?.precipitation_sum ?? [];
  const prob = json.daily?.precipitation_probability_max ?? [];

  const todayIso = new Date().toLocaleDateString('en-CA', {timeZone: 'Asia/Kolkata'});

  let past14dRainMm = 0;
  let next7dRainMm = 0;
  let todayTempMinC = 22;
  let todayTempMaxC = 32;
  let peakRainProbPct = 0;

  const dailySeries = times.map((date, idx) => {
    const rainMm = Math.round((Number(rain[idx]) || 0) * 10) / 10;
    const minC = Math.round((Number(tMin[idx]) || 22) * 10) / 10;
    const maxC = Math.round((Number(tMax[idx]) || 32) * 10) / 10;
    const rainProbPct = Math.round(Number(prob[idx]) || 0);
    const isForecast = date >= todayIso;

    if (isForecast) {
      next7dRainMm += rainMm;
      if (rainProbPct > peakRainProbPct) peakRainProbPct = rainProbPct;
    } else {
      past14dRainMm += rainMm;
    }
    if (date === todayIso) {
      todayTempMinC = minC;
      todayTempMaxC = maxC;
    }
    return {date, rainMm, tempMinC: minC, tempMaxC: maxC, rainProbPct, isForecast};
  });

  if (dailySeries.length > 0 && todayTempMaxC === 32 && dailySeries[dailySeries.length - 1]) {
    const fallbackIdx = Math.max(0, dailySeries.findIndex((d) => d.isForecast));
    const target = dailySeries[fallbackIdx] ?? dailySeries[dailySeries.length - 1];
    todayTempMinC = target.tempMinC;
    todayTempMaxC = target.tempMaxC;
  }

  return {
    fetchedAt: new Date().toISOString(),
    coordinates: '25.33°N, 88.58°E (Tapan Block)',
    past14dRainMm: Math.round(past14dRainMm * 10) / 10,
    next7dRainMm: Math.round(next7dRainMm * 10) / 10,
    todayTempMinC,
    todayTempMaxC,
    peakRainProbPct,
    dailySeries,
  };
}

interface CachedRainfallSearch {
  answer: string;
  sources: Array<{title: string; uri: string}>;
  station: OpenMeteoStationSeries | null;
  provider: 'gemini-interactions-search' | 'open-meteo-google-fallback';
  fetchedAt: string;
  googleSearchUrl: string;
  expiresAt: number;
}

const rainfallSearchCache = new Map<string, CachedRainfallSearch>();

async function createServer() {
  const app = express();

  app.use(express.json({limit: '25mb'}));

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({status: 'ok'});
  });

  /**
   * 1. Live Web-Grounded Agricultural & Weather Search (gemini-4-hydrogen + Google Search)
   */
  app.post('/api/ai/search-advisory', async (req: Request, res: Response) => {
    try {
      const {query, lang = 'en', fieldContext = ''} = req.body as {
        query?: string;
        lang?: 'en' | 'bn';
        fieldContext?: string;
      };

      if (!query || typeof query !== 'string' || !query.trim()) {
        res.status(400).json({error: 'Please enter a search question.'});
        return;
      }

      const ai = getGenAIClient();
      const languageDirective =
        lang === 'bn'
          ? 'Respond clearly in Bengali (বাংলা) using practical rural agricultural terminology suitable for farmers and students in Dakshin Dinajpur, West Bengal.'
          : 'Respond clearly in plain, practical English suitable for farmers, agricultural students, and extension workers in Tapan Block, Dakshin Dinajpur, West Bengal.';

      const systemPrompt = [
        'You are an agricultural research assistant for JolChhobi (Tapan Block, Dakshin Dinajpur, West Bengal, India).',
        'Use Google Search to retrieve up-to-date IMD weather advisories, West Bengal Krishi Department / ICAR / BCKV guidelines, crop water-stress management, and flood/drought drainage best practices.',
        'Be scientifically careful: do not claim guaranteed crop yields or issue definitive medical/pathological diagnoses without lab testing.',
        languageDirective,
      ].join(' ');

      const userPrompt = fieldContext
        ? `Local field diary context:\n${fieldContext}\n\nQuestion:\n${query.trim()}`
        : query.trim();

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: userPrompt,
        config: {
          systemInstruction: systemPrompt,
          tools: [{googleSearch: {}}],
        },
      });

      const candidate = response.candidates?.[0];
      const grounding = candidate?.groundingMetadata;
      const chunks = grounding?.groundingChunks ?? [];

      const seenUrls = new Set<string>();
      const sources: Array<{title: string; uri: string}> = [];
      for (const chunk of chunks) {
        const uri = chunk?.web?.uri;
        if (uri && !seenUrls.has(uri)) {
          seenUrls.add(uri);
          sources.push({
            title: chunk?.web?.title || uri,
            uri,
          });
        }
      }

      res.json({
        answer: response.text ?? '',
        sources,
        searchQueries: grounding?.webSearchQueries ?? [],
      });
    } catch (err: unknown) {
      const formatted = formatGeminiError(err, 'Failed to run Google Search advisory.');
      console.warn('[search-advisory]', formatted.status, formatted.message);
      res.status(formatted.status).json({error: formatted.message});
    }
  });

  /**
   * 1b. Live 7-Day Tapan Block Weather & Agromet Grounding (gemini-4-hydrogen + Google Search, with Open-Meteo fallback)
   */
  app.post('/api/ai/weather-grounding', async (req: Request, res: Response) => {
    const {lang = 'en', villageName = 'Tapan Block'} = req.body as {
      lang?: 'en' | 'bn';
      villageName?: string;
    };
    const safeLang = lang === 'bn' ? 'bn' : 'en';
    const safeVillage = (villageName || 'Tapan Block').trim();
    const cacheKey = `${safeLang}:${safeVillage.toLowerCase()}`;

    const cached = weatherGroundingCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({
        summary: cached.summary,
        sources: cached.sources,
        searchQueries: cached.searchQueries,
        fetchedAt: cached.fetchedAt,
        provider: cached.provider,
      });
      return;
    }

    try {
      const ai = getGenAIClient();
      const todayIso = new Date().toISOString().slice(0, 10);
      const languageDirective =
        safeLang === 'bn'
          ? 'Write a concise 4–5 bullet summary in clear Bengali (বাংলা) covering expected temperature range, rainfall/humidity outlook, and 1–2 practical farmer tips.'
          : 'Write a concise 4–5 bullet summary in plain English covering expected temperature range, rainfall/humidity outlook, and 1–2 practical farmer tips.';

      const prompt = [
        `Today's date is ${todayIso}.`,
        `Search for the current 7-day weather forecast and IMD agrometeorological outlook for ${safeVillage}, Tapan Block, Dakshin Dinajpur, West Bengal, India.`,
        `Compare real-time temperature, rain probability, and any IMD warnings for Dakshin Dinajpur district over the coming 7 days.`,
        languageDirective,
      ].join(' ');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are a rural agricultural weather assistant for Dakshin Dinajpur, West Bengal. Always rely on live Google Search results for current weather conditions and forecasts, and never invent station readings.',
          tools: [{googleSearch: {}}],
        },
      });

      const candidate = response.candidates?.[0];
      const grounding = candidate?.groundingMetadata;
      const chunks = grounding?.groundingChunks ?? [];

      const seenUrls = new Set<string>();
      const sources: Array<{title: string; uri: string}> = [];
      for (const chunk of chunks) {
        const uri = chunk?.web?.uri;
        if (uri && !seenUrls.has(uri)) {
          seenUrls.add(uri);
          sources.push({
            title: chunk?.web?.title || uri,
            uri,
          });
        }
      }

      const payload: CachedWeatherGrounding = {
        summary: response.text ?? '',
        sources,
        searchQueries: grounding?.webSearchQueries ?? [],
        fetchedAt: new Date().toISOString(),
        provider: 'gemini-search',
        expiresAt: Date.now() + 30 * 60 * 1000,
      };
      weatherGroundingCache.set(cacheKey, payload);

      res.json({
        summary: payload.summary,
        sources: payload.sources,
        searchQueries: payload.searchQueries,
        fetchedAt: payload.fetchedAt,
        provider: payload.provider,
      });
    } catch (err: unknown) {
      const isQuota = isQuotaOrRateLimitError(err);
      if (isQuota) {
        console.warn('[weather-grounding] Gemini quota reached; serving Open-Meteo live fallback.');
      } else {
        console.warn(
          '[weather-grounding] Live Gemini lookup unavailable; attempting Open-Meteo fallback.'
        );
      }

      try {
        const fallback = await fetchOpenMeteoFallback(safeLang, safeVillage);
        weatherGroundingCache.set(cacheKey, {
          ...fallback,
          expiresAt: Date.now() + 15 * 60 * 1000,
        });
        res.json(fallback);
        return;
      } catch {
        const formatted = formatGeminiError(
          err,
          'Unable to reach live weather services right now. Offline 7-day simulation remains active.'
        );
        res.status(formatted.status).json({error: formatted.message});
      }
    }
  });

  /**
   * 1c. Live Open-Meteo Past-14d + 7d Forecast Station Feed for Tapan Block (25.33°N, 88.58°E)
   */
  app.get('/api/weather/open-meteo', async (_req: Request, res: Response) => {
    try {
      const station = await fetchOpenMeteoStationSeries();
      res.json(station);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Open-Meteo station unavailable.';
      res.status(502).json({error: message});
    }
  });

  /**
   * 1c-2. 7-Day Village Rainfall & Temperature Forecast Widget (Open-Meteo coordinates + Gemini Weather Intelligence)
   */
  interface VillageForecastCacheEntry {
    villageName: string;
    coordinates: string;
    days: Array<{
      date: string;
      rainMm: number;
      rainProbPct: number;
      tempMaxC: number;
      tempMinC: number;
      humidityPct: number;
      windKmh: number;
      weatherCode: number;
    }>;
    aiAdvisory: string;
    sources: Array<{title: string; uri: string}>;
    provider: 'gemini-weather-intelligence' | 'open-meteo-intelligence';
    fetchedAt: string;
    expiresAt: number;
  }
  const villageForecastCache = new Map<string, VillageForecastCacheEntry>();

  app.post('/api/ai/village-forecast', async (req: Request, res: Response) => {
    const {
      villageName = 'Tapan',
      lat = 25.2917,
      lng = 88.5567,
      lang = 'en',
      diaryContext = '',
    } = req.body as {
      villageName?: string;
      lat?: number;
      lng?: number;
      lang?: 'en' | 'bn';
      diaryContext?: string;
    };

    const safeLang: 'en' | 'bn' = lang === 'bn' ? 'bn' : 'en';
    const safeVillage = (villageName || 'Tapan').trim();
    const safeLat = Number.isFinite(Number(lat)) ? Number(lat) : 25.2917;
    const safeLng = Number.isFinite(Number(lng)) ? Number(lng) : 88.5567;
    const coordLabel = `${safeLat.toFixed(2)}°N, ${safeLng.toFixed(2)}°E`;
    const cacheKey = `${safeLang}:${safeVillage.toLowerCase()}:${safeLat.toFixed(2)}:${safeLng.toFixed(2)}`;

    const cached = villageForecastCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({
        villageName: cached.villageName,
        coordinates: cached.coordinates,
        days: cached.days,
        aiAdvisory: cached.aiAdvisory,
        sources: cached.sources,
        provider: cached.provider,
        fetchedAt: cached.fetchedAt,
      });
      return;
    }

    let days: VillageForecastCacheEntry['days'] = [];
    try {
      const meteoUrl = `https://api.open-meteo.com/v1/forecast?latitude=${safeLat}&longitude=${safeLng}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,relative_humidity_2m_mean,wind_speed_10m_max&timezone=Asia%2FKolkata&forecast_days=7`;
      const mRes = await fetch(meteoUrl, {signal: AbortSignal.timeout(7000)});
      if (!mRes.ok) throw new Error(`Open-Meteo HTTP ${mRes.status}`);
      const mJson = (await mRes.json()) as {
        daily?: {
          time?: string[];
          weather_code?: number[];
          temperature_2m_max?: number[];
          temperature_2m_min?: number[];
          precipitation_sum?: number[];
          precipitation_probability_max?: number[];
          relative_humidity_2m_mean?: number[];
          wind_speed_10m_max?: number[];
        };
      };
      const times = mJson.daily?.time ?? [];
      days = times.slice(0, 7).map((date, idx) => ({
        date,
        rainMm: Math.round((Number(mJson.daily?.precipitation_sum?.[idx]) || 0) * 10) / 10,
        rainProbPct: Math.round(Number(mJson.daily?.precipitation_probability_max?.[idx]) || 0),
        tempMaxC: Math.round((Number(mJson.daily?.temperature_2m_max?.[idx]) || 30) * 10) / 10,
        tempMinC: Math.round((Number(mJson.daily?.temperature_2m_min?.[idx]) || 18) * 10) / 10,
        humidityPct: Math.round(Number(mJson.daily?.relative_humidity_2m_mean?.[idx]) || 70),
        windKmh: Math.round((Number(mJson.daily?.wind_speed_10m_max?.[idx]) || 8) * 10) / 10,
        weatherCode: Number(mJson.daily?.weather_code?.[idx]) || 0,
      }));
    } catch (meteoErr) {
      console.warn('[village-forecast] Open-Meteo fetch failed:', meteoErr);
    }

    if (days.length === 0) {
      res.status(502).json({error: 'Unable to fetch village weather station data right now.'});
      return;
    }

    const totalRain = Math.round(days.reduce((s, d) => s + d.rainMm, 0) * 10) / 10;
    const minTemp = Math.min(...days.map((d) => d.tempMinC));
    const maxTemp = Math.max(...days.map((d) => d.tempMaxC));
    const peakProb = Math.max(...days.map((d) => d.rainProbPct));

    try {
      const ai = getGenAIClient();
      const dailyCompact = days
        .map((d) => `${d.date}: ${d.tempMinC}-${d.tempMaxC}°C, ${d.rainMm}mm (${d.rainProbPct}%)`)
        .join(' | ');

      const sysPrompt =
        safeLang === 'bn'
          ? 'আপনি পশ্চিমবঙ্গের দক্ষিণ দিনাজপুর জেলার তপন ব্লকের কৃষি আবহাওয়া বিশেষজ্ঞ। লাইভ স্টেশন ৭ দিনের বৃষ্টি ও তাপমাত্রা এবং Google Search IMD তথ্যের ভিত্তিতে ৩টি সংক্ষিপ্ত ও কার্যকর কৃষি পরামর্শ বাংলায় লিখুন।'
          : 'You are an agronomy weather assistant for Tapan Block, Dakshin Dinajpur, West Bengal. Synthesize the 7-day station rainfall/temperature forecast with live Google Search IMD context into 3 crisp, practical field recommendations.';

      const inputPrompt = [
        `Village: ${safeVillage}, Tapan Block, Dakshin Dinajpur (${coordLabel}).`,
        `7-day live station series: ${dailyCompact}`,
        diaryContext ? `Farmer Diary Context: ${diaryContext}` : '',
        `Provide temperature/rain risk highlights and crop management advice for paddy, mustard, wheat, or vegetables.`,
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: inputPrompt,
        system_instruction: sysPrompt,
        tools: [{type: 'google_search'}],
        store: false,
      });

      const seenUrls = new Set<string>();
      const sources: Array<{title: string; uri: string}> = [];
      for (const step of interaction.steps ?? []) {
        if (step.type === 'model_output') {
          for (const block of step.content ?? []) {
            if (block.type === 'text') {
              for (const ann of block.annotations ?? []) {
                if (ann.type === 'url_citation' && ann.url && !seenUrls.has(ann.url)) {
                  seenUrls.add(ann.url);
                  sources.push({title: ann.title || ann.url, uri: ann.url});
                }
              }
            }
          }
        }
      }
      sources.push({
        title: `Open-Meteo Station (${safeVillage} ${coordLabel})`,
        uri: 'https://open-meteo.com/',
      });

      const entry: VillageForecastCacheEntry = {
        villageName: safeVillage,
        coordinates: coordLabel,
        days,
        aiAdvisory: interaction.output_text?.trim() || '',
        sources,
        provider: 'gemini-weather-intelligence',
        fetchedAt: new Date().toISOString(),
        expiresAt: Date.now() + 20 * 60 * 1000,
      };
      villageForecastCache.set(cacheKey, entry);

      res.json({
        villageName: entry.villageName,
        coordinates: entry.coordinates,
        days: entry.days,
        aiAdvisory: entry.aiAdvisory,
        sources: entry.sources,
        provider: entry.provider,
        fetchedAt: entry.fetchedAt,
      });
    } catch {
      const fallbackAdvisory =
        safeLang === 'bn'
          ? [
              `• ${safeVillage} (${coordLabel}): আগামী ৭ দিনে তাপমাত্রা ${minTemp}°C থেকে ${maxTemp}°C এবং মোট সম্ভাব্য বৃষ্টি ${totalRain} মিমি (সর্বোচ্চ সম্ভাবনা ${peakProb}%)।`,
              totalRain >= 30
                ? '• নিকাশি ও স্প্রে: ভারী বৃষ্টির আগে জমির আইলের নিকাশি নালা পরিষ্কার রাখুন এবং বৃষ্টির দিনে স্প্রে বন্ধ রাখুন।'
                : '• সেচ ও মাঠ ব্যবস্থাপনা: আবহাওয়া শুষ্ক থাকায় সকালের দিকে হালকা সেচ ও মাটির আর্দ্রতা পর্যবেক্ষণ করুন।',
            ].join('\n')
          : [
              `• ${safeVillage} (${coordLabel}): 7-day temperature range ${minTemp}°C–${maxTemp}°C with ${totalRain} mm cumulative forecast rain (peak probability ${peakProb}%).`,
              totalRain >= 30
                ? '• Drainage & Spraying: Keep field bund outlets clear ahead of wet spells and avoid foliar spraying before rain windows.'
                : '• Irrigation & Field Work: Predominantly dry window — favorable for solar grain drying, weeding, and light morning irrigation where topsoil is dry.',
            ].join('\n');

      const entry: VillageForecastCacheEntry = {
        villageName: safeVillage,
        coordinates: coordLabel,
        days,
        aiAdvisory: fallbackAdvisory,
        sources: [
          {
            title: `Open-Meteo Station (${safeVillage} ${coordLabel})`,
            uri: 'https://open-meteo.com/',
          },
          {
            title: `Google Weather: ${safeVillage}, Dakshin Dinajpur`,
            uri: `https://www.google.com/search?q=${encodeURIComponent(
              `${safeVillage} Tapan Block Dakshin Dinajpur 7 day weather forecast IMD`
            )}`,
          },
        ],
        provider: 'open-meteo-intelligence',
        fetchedAt: new Date().toISOString(),
        expiresAt: Date.now() + 15 * 60 * 1000,
      };
      villageForecastCache.set(cacheKey, entry);

      res.json({
        villageName: entry.villageName,
        coordinates: entry.coordinates,
        days: entry.days,
        aiAdvisory: entry.aiAdvisory,
        sources: entry.sources,
        provider: entry.provider,
        fetchedAt: entry.fetchedAt,
      });
    }
  });

  /**
   * 1d. Rainfall Monitor AI + Google Search + Live Weather Data (ai.interactions.create + url_citation + Open-Meteo)
   */
  app.post('/api/ai/rainfall-weather-search', async (req: Request, res: Response) => {
    const {
      query = '',
      lang = 'en',
      villageName = 'Tapan Block',
      diaryContext = '',
    } = req.body as {
      query?: string;
      lang?: 'en' | 'bn';
      villageName?: string;
      diaryContext?: string;
    };

    const safeLang: 'en' | 'bn' = lang === 'bn' ? 'bn' : 'en';
    const safeVillage = (villageName || 'Tapan Block').trim();
    const cleanQuery = (
      query ||
      `Latest IMD rainfall, monsoon outlook, and agricultural weather advisory for ${safeVillage}, Dakshin Dinajpur, West Bengal`
    ).trim();

    const googleSearchUrl = `https://www.google.com/search?q=${encodeURIComponent(
      `${cleanQuery} ${safeVillage} Dakshin Dinajpur West Bengal IMD`
    )}`;
    const cacheKey = `${safeLang}:${safeVillage.toLowerCase()}:${cleanQuery.toLowerCase()}`;

    const cached = rainfallSearchCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({
        answer: cached.answer,
        sources: cached.sources,
        station: cached.station,
        provider: cached.provider,
        fetchedAt: cached.fetchedAt,
        googleSearchUrl: cached.googleSearchUrl,
      });
      return;
    }

    let station: OpenMeteoStationSeries | null = null;
    try {
      station = await fetchOpenMeteoStationSeries();
    } catch {
      station = null;
    }

    try {
      const ai = getGenAIClient();
      const todayIso = new Date().toISOString().slice(0, 10);
      const stationBrief = station
        ? `Live Open-Meteo station (25.33°N, 88.58°E): Past 14d rain=${station.past14dRainMm}mm, Next 7d rain=${station.next7dRainMm}mm, Today=${station.todayTempMinC}-${station.todayTempMaxC}°C, Peak 7d rain prob=${station.peakRainProbPct}%.`
        : '';

      const systemInstruction =
        safeLang === 'bn'
          ? 'আপনি দক্ষিণ দিনাজপুর জেলার তপন ব্লকের কৃষি আবহাওয়া ও বৃষ্টিপাত গবেষক। Google Search থেকে প্রাপ্ত বাস্তব IMD ও আবহাওয়ার তথ্য, Open-Meteo স্টেশনের তথ্য এবং ব্যবহারকারীর স্থানীয় ডায়েরি তুলনা করে সহজ বাংলায় ৪-৫টি বুলেট পয়েন্টে বিশ্লেষণ দিন।'
          : 'You are an agricultural rainfall & meteorology assistant for Tapan Block, Dakshin Dinajpur, West Bengal. Compare live Google Search IMD/weather data, Open-Meteo station readings, and the local diary context in 4–5 crisp, practical bullets.';

      const inputPrompt = [
        `Date: ${todayIso}. Location: ${safeVillage}, Tapan Block, Dakshin Dinajpur, West Bengal.`,
        stationBrief,
        diaryContext ? `Local Diary Summary: ${diaryContext}` : '',
        `Search Question: ${cleanQuery}`,
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: inputPrompt,
        system_instruction: systemInstruction,
        tools: [{type: 'google_search'}],
        store: false,
      });

      const seenUrls = new Set<string>();
      const sources: Array<{title: string; uri: string}> = [];
      for (const step of interaction.steps ?? []) {
        if (step.type === 'model_output') {
          for (const block of step.content ?? []) {
            if (block.type === 'text') {
              for (const ann of block.annotations ?? []) {
                if (ann.type === 'url_citation' && ann.url && !seenUrls.has(ann.url)) {
                  seenUrls.add(ann.url);
                  sources.push({
                    title: ann.title || ann.url,
                    uri: ann.url,
                  });
                }
              }
            }
          }
        }
      }

      if (station && !seenUrls.has('https://open-meteo.com/')) {
        sources.push({
          title: 'Open-Meteo Live Station (Tapan Block 25.33°N, 88.58°E)',
          uri: 'https://open-meteo.com/',
        });
      }

      const payload: CachedRainfallSearch = {
        answer: interaction.output_text?.trim() || '',
        sources,
        station,
        provider: 'gemini-interactions-search',
        fetchedAt: new Date().toISOString(),
        googleSearchUrl,
        expiresAt: Date.now() + 20 * 60 * 1000,
      };
      rainfallSearchCache.set(cacheKey, payload);

      res.json({
        answer: payload.answer,
        sources: payload.sources,
        station: payload.station,
        provider: payload.provider,
        fetchedAt: payload.fetchedAt,
        googleSearchUrl: payload.googleSearchUrl,
      });
    } catch (err: unknown) {
      const isQuota = isQuotaOrRateLimitError(err);
      console.warn(
        '[rainfall-weather-search]',
        isQuota ? 'Gemini quota reached; serving Open-Meteo + Google Search fallback.' : err
      );

      if (station) {
        const answer =
          safeLang === 'bn'
            ? [
                `• প্রশ্ন: "${cleanQuery}" (${safeVillage}, তপন ব্লক)।`,
                `• Open-Meteo লাইভ স্টেশন (২৫.৩৩°N, ৮৮.৫৮°E): গত ১৪ দিনে মোট ${station.past14dRainMm} মিমি এবং আগামী ৭ দিনে সম্ভাব্য ${station.next7dRainMm} মিমি বৃষ্টি।`,
                `• আজকের তাপমাত্রা: ${station.todayTempMinC}°C–${station.todayTempMaxC}°C · সর্বোচ্চ বৃষ্টির সম্ভাবনা ${station.peakRainProbPct}%।`,
                `• Google Search-এ সরাসরি IMD/দক্ষিণ দিনাজপুর আবহাওয়া যাচাই করতে নিচের লিংক ব্যবহার করুন।`,
              ].join('\n')
            : [
                `• Query: "${cleanQuery}" (${safeVillage}, Tapan Block, Dakshin Dinajpur).`,
                `• Live Open-Meteo Station (25.33°N, 88.58°E): Past 14 days recorded ${station.past14dRainMm} mm; next 7 days forecast ${station.next7dRainMm} mm cumulative rain.`,
                `• Today's Range: ${station.todayTempMinC}°C–${station.todayTempMaxC}°C · Peak 7-day precipitation probability ${station.peakRainProbPct}%.`,
                `• Direct Google Search verification link attached below alongside live station metrics.`,
              ].join('\n');

        const fallbackPayload: CachedRainfallSearch = {
          answer,
          sources: [
            {
              title: 'Open-Meteo Station Feed (Tapan Block 25.33°N, 88.58°E)',
              uri: 'https://open-meteo.com/',
            },
            {
              title: `Google Search: ${safeVillage} IMD Rainfall & Weather`,
              uri: googleSearchUrl,
            },
          ],
          station,
          provider: 'open-meteo-google-fallback',
          fetchedAt: new Date().toISOString(),
          googleSearchUrl,
          expiresAt: Date.now() + 10 * 60 * 1000,
        };
        rainfallSearchCache.set(cacheKey, fallbackPayload);
        res.json({
          answer: fallbackPayload.answer,
          sources: fallbackPayload.sources,
          station: fallbackPayload.station,
          provider: fallbackPayload.provider,
          fetchedAt: fallbackPayload.fetchedAt,
          googleSearchUrl: fallbackPayload.googleSearchUrl,
        });
        return;
      }

      const formatted = formatGeminiError(
        err,
        'Unable to reach rainfall search service right now. Local IndexedDB records remain available.'
      );
      res.status(formatted.status).json({error: formatted.message, googleSearchUrl});
    }
  });

  /**
   * 2. Analyze Docs & Files (gemini-4-hydrogen native PDF / DOCX / XLSX / PPTX support)
   */
  app.post('/api/ai/analyze-document', async (req: Request, res: Response) => {
    try {
      const {fileName, mimeType, dataBase64, question, lang = 'en'} = req.body as {
        fileName?: string;
        mimeType?: string;
        dataBase64?: string;
        question?: string;
        lang?: 'en' | 'bn';
      };

      if (!mimeType || !dataBase64) {
        res.status(400).json({error: 'Document file data and MIME type are required.'});
        return;
      }

      if (!ALLOWED_DOC_MIMES.has(mimeType)) {
        res.status(400).json({
          error:
            'Unsupported file format. Please upload PDF (.pdf), Word (.docx), Excel (.xlsx), PowerPoint (.pptx), CSV, or plain text.',
        });
        return;
      }

      // Rough base64 byte-size guard (~15 MB max decoded)
      const approxBytes = Math.floor((dataBase64.length * 3) / 4);
      if (approxBytes > 15 * 1024 * 1024) {
        res.status(413).json({error: 'File is too large. Please upload a document under 15 MB.'});
        return;
      }

      const ai = getGenAIClient();
      const langNote =
        lang === 'bn'
          ? 'Write your entire analysis in clear Bengali (বাংলা), keeping exact numbers and dates from the document.'
          : 'Write your analysis in clear, structured English, preserving exact numbers, dates, and measurements from the document.';

      const taskInstruction = question?.trim()
        ? `User question about "${fileName || 'uploaded document'}": ${question.trim()}\n\nAlso provide:\n1. Concise summary of the document\n2. Key extracted metrics, dates, rainfall/soil/crop figures, or recommendations\n3. Direct, grounded answer to the user's question (cite exact figures/sections from the document).`
        : `Analyze "${fileName || 'uploaded document'}" thoroughly and provide:\n1. Concise Executive Summary\n2. Key Extracted Data & Metrics (rainfall figures, crop advisories, dates, locations, or tables)\n3. Actionable Field Takeaways for Tapan Block farmers and agricultural students.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [
          {
            role: 'user',
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: dataBase64,
                },
              },
              {
                text: `${taskInstruction}\n\n${langNote}`,
              },
            ],
          },
        ],
      });

      res.json({
        fileName: fileName || 'document',
        analysis: response.text ?? '',
      });
    } catch (err: unknown) {
      const formatted = formatGeminiError(err, 'Failed to analyze uploaded document.');
      console.warn('[analyze-document]', formatted.status, formatted.message);
      res.status(formatted.status).json({error: formatted.message});
    }
  });

  /**
   * 3. Smart Search & Match (gemini-embedding-2 server-side semantic / multimodal search)
   */
  app.post('/api/ai/semantic-search', async (req: Request, res: Response) => {
    try {
      const {query, queryImageBase64, queryImageMimeType, documents} = req.body as {
        query?: string;
        queryImageBase64?: string;
        queryImageMimeType?: string;
        documents?: Array<{
          id: string;
          type: 'rainfall' | 'crop' | 'soil';
          date: string;
          title: string;
          subtitle: string;
          text: string;
        }>;
      };

      if ((!query || !query.trim()) && !queryImageBase64) {
        res.status(400).json({error: 'Enter a search query or upload a reference field photo.'});
        return;
      }

      if (!Array.isArray(documents) || documents.length === 0) {
        res.json({matches: []});
        return;
      }

      const cappedDocs = documents.slice(0, 80);
      const ai = getGenAIClient();

      // Build query embedding (supports text-only or multimodal text + image!)
      let queryVector: number[] = [];
      if (queryImageBase64 && queryImageMimeType) {
        const parts: Array<
          {text: string} | {inlineData: {mimeType: string; data: string}}
        > = [
          {
            inlineData: {
              mimeType: queryImageMimeType,
              data: queryImageBase64,
            },
          },
        ];
        if (query && query.trim()) {
          parts.push({text: query.trim()});
        }
        const qRes = await ai.models.embedContent({
          model: 'gemini-embedding-2',
          contents: [{role: 'user', parts}],
        });
        queryVector = qRes.embeddings?.[0]?.values ?? [];
      } else {
        const qRes = await ai.models.embedContent({
          model: 'gemini-embedding-2',
          contents: query!.trim(),
        });
        queryVector = qRes.embeddings?.[0]?.values ?? [];
      }

      if (queryVector.length === 0) {
        throw new Error('Failed to generate query embedding.');
      }

      // Embed candidate diary documents in chunks to stay fast and well within API limits
      const docVectors: number[][] = [];
      const chunkSize = 20;
      for (let i = 0; i < cappedDocs.length; i += chunkSize) {
        const batch = cappedDocs.slice(i, i + chunkSize);
        const batchRes = await ai.models.embedContent({
          model: 'gemini-embedding-2',
          contents: batch.map((d) => d.text),
        });
        const embeddings = batchRes.embeddings ?? [];
        for (let j = 0; j < batch.length; j++) {
          docVectors.push(embeddings[j]?.values ?? []);
        }
      }

      const ranked = cappedDocs
        .map((doc, idx) => {
          const score = cosineSimilarity(queryVector, docVectors[idx] ?? []);
          return {
            id: doc.id,
            type: doc.type,
            date: doc.date,
            title: doc.title,
            subtitle: doc.subtitle,
            snippet: doc.text,
            similarity: Math.round(Math.max(0, Math.min(1, score)) * 1000) / 10,
          };
        })
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, 12);

      res.json({
        model: 'gemini-embedding-2',
        evaluatedCount: cappedDocs.length,
        matches: ranked,
      });
    } catch (err: unknown) {
      const formatted = formatGeminiError(err, 'Semantic search failed.');
      console.warn('[semantic-search]', formatted.status, formatted.message);
      res.status(formatted.status).json({error: formatted.message});
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    // When HMR/WS is disabled in middlewareMode, Vite 8's /@vite/client still calls
    // transport.connect(), causing "WebSocket closed without opened." in browser consoles.
    // Serve the transformed /@vite/client module with all style/HMR exports intact, minus the WS connect.
    app.get('/@vite/client', async (_req: Request, res: Response, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          next();
          return;
        }
        const patchedCode = result.code
          .replace(
            /transport\.connect\(createHMRHandler\(handleMessage\)\);?/,
            '/* HMR WebSocket disabled */'
          )
          .replace(
            /else throw new SendBeforeConnectError\("send was called before connect"\);?/g,
            'else return;'
          )
          .replace(
            /this\.logger\.error\(err\);/g,
            'if (!(err instanceof SendBeforeConnectError)) this.logger.error(err);'
          );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.send(patchedCode);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`JolChhobi server running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start JolChhobi server:', err);
  process.exit(1);
});
