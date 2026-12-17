import 'dotenv/config';
import express, {type Request, type Response} from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import zlib from 'node:zlib';
import {GoogleGenAI} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const DATA_DIR = path.resolve(__dirname, '.jolchhobi-data');
const ACCOUNTS_FILE = path.join(DATA_DIR, 'accounts.json');
const SESSION_COOKIE_NAME = 'jc_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const SESSION_SECRET = process.env.AUTH_SESSION_SECRET || crypto.randomBytes(32).toString('hex');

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

/* -------------------------------------------------------------------------- */
/* Secure Scrypt + HMAC-SHA256 Account Store (Supports ANY Email ID!)         */
/* -------------------------------------------------------------------------- */

interface StoredAccount {
  uid: string;
  email: string;
  displayName: string;
  villageBlock: string;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
}

interface SessionPayload {
  uid: string;
  email: string;
  displayName: string;
  villageBlock: string;
  exp: number;
}

let accountWriteQueue: Promise<void> = Promise.resolve();

async function readAccounts(): Promise<StoredAccount[]> {
  try {
    const raw = await fs.readFile(ACCOUNTS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredAccount[]) : [];
  } catch {
    return [];
  }
}

async function writeAccounts(accounts: StoredAccount[]): Promise<void> {
  const run = accountWriteQueue.then(async () => {
    await fs.mkdir(DATA_DIR, {recursive: true});
    const tmpFile = `${ACCOUNTS_FILE}.tmp`;
    await fs.writeFile(tmpFile, JSON.stringify(accounts, null, 2), 'utf8');
    await fs.rename(tmpFile, ACCOUNTS_FILE);
  });
  accountWriteQueue = run.catch(() => {});
  return run;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  if (!salt || !originalHex) return false;
  try {
    const originalBuf = Buffer.from(originalHex, 'hex');
    const candidateBuf = crypto.scryptSync(password, salt, 64);
    if (originalBuf.length !== candidateBuf.length) return false;
    return crypto.timingSafeEqual(originalBuf, candidateBuf);
  } catch {
    return false;
  }
}

function signSessionToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): SessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed?.uid || !parsed?.email || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const key = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

function extractRequestToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[SESSION_COOKIE_NAME] || null;
}

function emitSessionCookie(res: Response, token: string): void {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function isTrustedOriginOrHeader(req: Request): boolean {
  if (req.headers['x-requested-with'] === 'JolChhobi') return true;
  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (!origin || !host) return true;
  try {
    const originHost = new URL(origin).host;
    const expectedHosts = String(host)
      .split(',')
      .map((h) => h.trim());
    return expectedHosts.includes(originHost);
  } catch {
    return false;
  }
}

/* -------------------------------------------------------------------------- */
/* Helpers for Document Extraction, Similarity, and Weather/AI Grounding      */
/* -------------------------------------------------------------------------- */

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

/** Extracts readable UTF-8 text from Office Open XML (.docx/.xlsx/.pptx) ZIP archives cleanly without external dependencies. */
function extractOfficeXmlText(buffer: Buffer): string {
  const texts: string[] = [];
  let offset = 0;
  while (offset + 30 <= buffer.length) {
    // ZIP Local File Header signature: 0x04034b50
    if (buffer.readUInt32LE(offset) !== 0x04034b50) {
      offset += 1;
      continue;
    }
    const flags = buffer.readUInt16LE(offset + 6);
    const compression = buffer.readUInt16LE(offset + 8);
    let compressedSize = buffer.readUInt32LE(offset + 18);
    const nameLen = buffer.readUInt16LE(offset + 26);
    const extraLen = buffer.readUInt16LE(offset + 28);
    const nameStart = offset + 30;
    const dataStart = nameStart + nameLen + extraLen;
    if (dataStart > buffer.length) break;
    const entryName = buffer.toString('utf8', nameStart, nameStart + nameLen);

    // If general-purpose bit 3 is set (data descriptor), scan forward for next local header or central directory
    if ((flags & 0x08) !== 0 && compressedSize === 0) {
      const nextLocal = buffer.indexOf(Buffer.from([0x50, 0x4b, 0x03, 0x04]), dataStart);
      const nextCentral = buffer.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]), dataStart);
      const candidates = [nextLocal, nextCentral].filter((x) => x > dataStart);
      compressedSize = candidates.length > 0 ? Math.min(...candidates) - dataStart : buffer.length - dataStart;
    }

    const dataEnd = Math.min(buffer.length, dataStart + compressedSize);
    if (entryName.endsWith('.xml') && (entryName.includes('document') || entryName.includes('sharedStrings') || entryName.includes('sheet') || entryName.includes('slide'))) {
      try {
        const chunk = buffer.subarray(dataStart, dataEnd);
        const rawXml =
          compression === 8
            ? zlib.inflateRawSync(chunk)
            : compression === 0
              ? chunk
              : Buffer.alloc(0);
        if (rawXml.length > 0) {
          const xmlStr = rawXml.toString('utf8');
          const stripped = xmlStr
            .replace(/<\/(w:p|a:p|row|si|tr)>/g, '\n')
            .replace(/<[^>]+>/g, ' ')
            .replace(/&amp;/g, '&')
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .replace(/\s+/g, ' ')
            .trim();
          if (stripped) texts.push(stripped);
        }
      } catch {
        // Skip malformed or encrypted zip entries
      }
    }
    offset = Math.max(offset + 4, dataEnd);
  }
  return texts.join('\n').slice(0, 28000);
}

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

interface UrlCitationSource {
  title: string;
  uri: string;
}

function extractCitationSources(interaction: {
  steps?: Array<{
    type?: string;
    content?: Array<{
      type?: string;
      annotations?: Array<{type?: string; url?: string; title?: string}>;
    }>;
  }>;
}): UrlCitationSource[] {
  const seenUrls = new Set<string>();
  const sources: UrlCitationSource[] = [];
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
  return sources;
}

let googleSearchCooldownUntil = 0;
let hydrogenCooldownUntil = 0;

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function runGeminiInteraction(params: {
  input: string | Array<Record<string, unknown>>;
  systemInstruction: string;
  tryGoogleSearch?: boolean;
}): Promise<{
  text: string;
  sources: UrlCitationSource[];
  modelUsed: string;
  usedGoogleSearch: boolean;
}> {
  const ai = getGenAIClient();

  // Attempt 1: gemini-4-hydrogen with Google Search grounding (circuit-broken on 429/timeout)
  if (
    params.tryGoogleSearch &&
    typeof params.input === 'string' &&
    Date.now() >= googleSearchCooldownUntil
  ) {
    try {
      const interaction = await withTimeout(
        ai.interactions.create({
          model: 'gemini-4-hydrogen',
          input: params.input,
          system_instruction: params.systemInstruction,
          tools: [{type: 'google_search'}],
          store: false,
        }),
        5500,
        'google_search'
      );
      const text = interaction.output_text?.trim() || '';
      if (text) {
        return {
          text,
          sources: extractCitationSources(interaction),
          modelUsed: 'gemini-4-hydrogen',
          usedGoogleSearch: true,
        };
      }
    } catch (err) {
      googleSearchCooldownUntil = Date.now() + 5 * 60 * 1000;
      if (!isQuotaOrRateLimitError(err)) {
        console.warn('[gemini] google_search cooled down:', err instanceof Error ? err.message : err);
      }
    }
  }

  // Attempt 2: gemini-4-hydrogen direct Interaction (circuit-broken on 429/timeout)
  if (Date.now() >= hydrogenCooldownUntil) {
    try {
      const interaction = await withTimeout(
        ai.interactions.create({
          model: 'gemini-4-hydrogen',
          input: params.input as never,
          system_instruction: params.systemInstruction,
          store: false,
        }),
        6500,
        'gemini-4-hydrogen'
      );
      const text = interaction.output_text?.trim() || '';
      if (text) {
        return {
          text,
          sources: [],
          modelUsed: 'gemini-4-hydrogen',
          usedGoogleSearch: false,
        };
      }
    } catch (err) {
      hydrogenCooldownUntil = Date.now() + 5 * 60 * 1000;
      console.warn(
        '[gemini] gemini-4-hydrogen cooled down:',
        isQuotaOrRateLimitError(err) ? '429 quota' : err instanceof Error ? err.message : err
      );
    }
  }

  // Attempt 3: gemini-3.5-flash-lite fast reliable quota pool
  const liteInteraction = await withTimeout(
    ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      input: params.input as never,
      system_instruction: params.systemInstruction,
      store: false,
    }),
    12000,
    'gemini-3.5-flash-lite'
  );
  return {
    text: liteInteraction.output_text?.trim() || '',
    sources: [],
    modelUsed: 'gemini-3.5-flash-lite',
    usedGoogleSearch: false,
  };
}

interface CachedWeatherGrounding {
  summary: string;
  sources: UrlCitationSource[];
  searchQueries: string[];
  fetchedAt: string;
  provider: 'gemini-search' | 'gemini-agromet-live' | 'open-meteo-fallback';
  expiresAt: number;
}

const weatherGroundingCache = new Map<string, CachedWeatherGrounding>();
const searchAdvisoryCache = new Map<
  string,
  {
    answer: string;
    sources: UrlCitationSource[];
    searchQueries: string[];
    provider: string;
    fetchedAt: string;
    expiresAt: number;
  }
>();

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

async function fetchOpenMeteoStationSeries(lat = 25.33, lng = 88.58): Promise<OpenMeteoStationSeries> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max&timezone=Asia%2FKolkata&past_days=14&forecast_days=7`;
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
    coordinates: `${lat.toFixed(2)}°N, ${lng.toFixed(2)}°E (Tapan Block)`,
    past14dRainMm: Math.round(past14dRainMm * 10) / 10,
    next7dRainMm: Math.round(next7dRainMm * 10) / 10,
    todayTempMinC,
    todayTempMaxC,
    peakRainProbPct,
    dailySeries,
  };
}

async function fetchOpenMeteoFallback(
  lang: 'en' | 'bn',
  villageName: string
): Promise<Omit<CachedWeatherGrounding, 'expiresAt'>> {
  const station = await fetchOpenMeteoStationSeries();
  const futureDays = station.dailySeries.filter((d) => d.isForecast);
  const minTemp = Math.round(Math.min(...futureDays.map((d) => d.tempMinC)));
  const maxTemp = Math.round(Math.max(...futureDays.map((d) => d.tempMaxC)));

  const summary =
    lang === 'bn'
      ? [
          `• অবস্থান: ${villageName} (${station.coordinates}) — Open-Meteo লাইভ স্টেশন ডেটা।`,
          `• আজকের তাপমাত্রা: সর্বনিম্ন ${station.todayTempMinC}°C থেকে সর্বোচ্চ ${station.todayTempMaxC}°C (৭ দিনের পরিসর ${minTemp}°C–${maxTemp}°C)।`,
          `• ৭ দিনের সম্ভাব্য মোট বৃষ্টি: ${station.next7dRainMm.toFixed(1)} মিমি (সর্বোচ্চ বৃষ্টির সম্ভাবনা ${station.peakRainProbPct}%)।`,
          station.next7dRainMm >= 35
            ? '• কৃষি পরামর্শ: আগামী কয়েক দিনে উল্লেখযোগ্য বৃষ্টির সম্ভাবনা থাকায় নিচু জমির নিকাশি নালা পরিষ্কার রাখুন।'
            : '• কৃষি পরামর্শ: বৃষ্টির মাত্রা কম থাকায় চারার গোড়ায় মাটির আর্দ্রতা পরীক্ষা করে প্রয়োজনে হালকা সেচ দিন এবং ফসল শুকানোর জন্য রোদের সময় ব্যবহার করুন।',
        ].join('\n')
      : [
          `• Location: ${villageName}, Tapan Block (${station.coordinates}) — Live Open-Meteo station feed.`,
          `• Temperature Outlook: Today ${station.todayTempMinC}°C–${station.todayTempMaxC}°C; 7-day range ${minTemp}°C to ${maxTemp}°C.`,
          `• 7-Day Precipitation Outlook: ${station.next7dRainMm.toFixed(1)} mm cumulative forecast (peak daily rain probability ${station.peakRainProbPct}%).`,
          station.next7dRainMm >= 35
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
      {
        title: 'IMD Mausam — West Bengal Meteorological Bulletin',
        uri: 'https://mausam.imd.gov.in/',
      },
    ],
    searchQueries: [`Open-Meteo 7-day forecast ${villageName} (25.33N, 88.58E)`],
    fetchedAt: new Date().toISOString(),
    provider: 'open-meteo-fallback',
  };
}

interface CachedRainfallSearch {
  answer: string;
  sources: UrlCitationSource[];
  station: OpenMeteoStationSeries | null;
  provider: 'gemini-interactions-search' | 'gemini-station-intelligence' | 'open-meteo-google-fallback';
  fetchedAt: string;
  googleSearchUrl: string;
  expiresAt: number;
}

const rainfallSearchCache = new Map<string, CachedRainfallSearch>();

function buildCuratedAgrometSources(query: string, villageName: string): UrlCitationSource[] {
  return [
    {
      title: `Google Search: ${query.slice(0, 48)}`,
      uri: `https://www.google.com/search?q=${encodeURIComponent(`${query} ${villageName} Dakshin Dinajpur West Bengal`)}`,
    },
    {
      title: 'IMD Mausam — India Meteorological Department',
      uri: 'https://mausam.imd.gov.in/',
    },
    {
      title: 'Matirkatha — Dept. of Agriculture, West Bengal',
      uri: 'https://matirkatha.net/',
    },
    {
      title: 'Open-Meteo Live Tapan Block Station (25.33°N, 88.58°E)',
      uri: 'https://open-meteo.com/',
    },
  ];
}

/* -------------------------------------------------------------------------- */
/* Bilingual BM25 Fallback Engine (Only used if gemini-embedding-2 hits 429)  */
/* -------------------------------------------------------------------------- */

const AGRI_SYNONYMS: Record<string, string[]> = {
  dry: ['drought', 'crack', 'cracks', 'arid', 'upland', 'irrigation', 'শুষ্ক', 'খরা', 'ফাটল', 'সেচ'],
  wet: ['waterlogged', 'flood', 'flooding', 'rain', 'bund', 'drainage', 'জলাবদ্ধ', 'বৃষ্টি', 'নিকাশি', 'বন্যা'],
  yellow: ['yellowing', 'chlorosis', 'leaf', 'stress', 'nitrogen', 'হলুদ', 'পাতা'],
  paddy: ['rice', 'aman', 'boro', 'aus', 'ধান', 'আমন', 'বোরো'],
  soil: ['loamy', 'clay', 'moisture', 'sandy', 'মাটি', 'আর্দ্রতা'],
};

function expandTerms(text: string): string[] {
  const tokens = text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 2);
  const expanded = new Set<string>(tokens);
  for (const tok of tokens) {
    for (const [root, syns] of Object.entries(AGRI_SYNONYMS)) {
      if (tok === root || syns.includes(tok)) {
        expanded.add(root);
        syns.forEach((s) => expanded.add(s));
      }
    }
  }
  return Array.from(expanded);
}

/* -------------------------------------------------------------------------- */
/* Server Bootstrap                                                           */
/* -------------------------------------------------------------------------- */

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({limit: '25mb'}));

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({status: 'ok'});
  });

  /* ------------------------------------------------------------------------ */
  /* Auth Endpoints (Universal Email + Password Registration/Login)            */
  /* ------------------------------------------------------------------------ */

  app.get('/api/auth/session', async (req: Request, res: Response) => {
    const token = extractRequestToken(req);
    const session = token ? verifySessionToken(token) : null;
    if (!session) {
      res.json({authenticated: false, user: null});
      return;
    }
    res.json({
      authenticated: true,
      user: {
        uid: session.uid,
        email: session.email,
        displayName: session.displayName,
        villageBlock: session.villageBlock,
      },
    });
  });

  app.post('/api/auth/register', async (req: Request, res: Response) => {
    if (!isTrustedOriginOrHeader(req)) {
      res.status(403).json({error: 'Untrusted origin.'});
      return;
    }
    const {displayName, email, password, villageBlock = 'Tapan Block'} = req.body as {
      displayName?: string;
      email?: string;
      password?: string;
      villageBlock?: string;
    };

    const cleanEmail = String(email || '').trim().toLowerCase().slice(0, 160);
    const cleanName = String(displayName || '').trim().slice(0, 80);
    const cleanVillage = String(villageBlock || 'Tapan Block').trim().slice(0, 80) || 'Tapan Block';
    const rawPassword = String(password || '');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({error: 'Please enter a valid email address.', code: 'auth/invalid-email'});
      return;
    }
    if (rawPassword.length < 6) {
      res.status(400).json({
        error: 'Password must be at least 6 characters long.',
        code: 'auth/weak-password',
      });
      return;
    }

    const accounts = await readAccounts();
    if (accounts.some((a) => a.email === cleanEmail)) {
      res.status(409).json({
        error: 'An account with this email already exists. Please sign in instead.',
        code: 'auth/email-already-in-use',
      });
      return;
    }

    const now = new Date().toISOString();
    const uid = `jc_${crypto.randomBytes(10).toString('hex')}`;
    const resolvedName = cleanName || cleanEmail.split('@')[0] || 'JolChhobi User';

    const newAccount: StoredAccount = {
      uid,
      email: cleanEmail,
      displayName: resolvedName,
      villageBlock: cleanVillage,
      passwordHash: hashPassword(rawPassword),
      createdAt: now,
      updatedAt: now,
    };

    accounts.push(newAccount);
    await writeAccounts(accounts);

    const token = signSessionToken({
      uid: newAccount.uid,
      email: newAccount.email,
      displayName: newAccount.displayName,
      villageBlock: newAccount.villageBlock,
      exp: Date.now() + SESSION_TTL_MS,
    });
    emitSessionCookie(res, token);

    res.status(201).json({
      token,
      user: {
        uid: newAccount.uid,
        email: newAccount.email,
        displayName: newAccount.displayName,
        villageBlock: newAccount.villageBlock,
      },
    });
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    if (!isTrustedOriginOrHeader(req)) {
      res.status(403).json({error: 'Untrusted origin.'});
      return;
    }
    const {email, password} = req.body as {email?: string; password?: string};
    const cleanEmail = String(email || '').trim().toLowerCase().slice(0, 160);
    const rawPassword = String(password || '');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || !rawPassword) {
      res.status(400).json({
        error: 'Please enter a valid email and password.',
        code: 'auth/invalid-credential',
      });
      return;
    }

    const accounts = await readAccounts();
    const account = accounts.find((a) => a.email === cleanEmail);
    if (!account || !verifyPassword(rawPassword, account.passwordHash)) {
      res.status(401).json({
        error: 'Incorrect email or password. New here? Switch to Create Account to sign up with any email.',
        code: 'auth/invalid-credential',
      });
      return;
    }

    const token = signSessionToken({
      uid: account.uid,
      email: account.email,
      displayName: account.displayName,
      villageBlock: account.villageBlock,
      exp: Date.now() + SESSION_TTL_MS,
    });
    emitSessionCookie(res, token);

    res.json({
      token,
      user: {
        uid: account.uid,
        email: account.email,
        displayName: account.displayName,
        villageBlock: account.villageBlock,
      },
    });
  });

  app.post('/api/auth/reset-password', async (req: Request, res: Response) => {
    if (!isTrustedOriginOrHeader(req)) {
      res.status(403).json({error: 'Untrusted origin.'});
      return;
    }
    const {email, newPassword} = req.body as {email?: string; newPassword?: string};
    const cleanEmail = String(email || '').trim().toLowerCase().slice(0, 160);
    const rawPassword = String(newPassword || '');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({error: 'Please enter a valid email address.'});
      return;
    }
    if (rawPassword.length < 6) {
      res.status(400).json({error: 'New password must be at least 6 characters.'});
      return;
    }

    const accounts = await readAccounts();
    const idx = accounts.findIndex((a) => a.email === cleanEmail);
    if (idx === -1) {
      res.status(404).json({
        error: 'No local email account found yet for this address. Switch to Create Account to register in one step.',
      });
      return;
    }

    accounts[idx] = {
      ...accounts[idx],
      passwordHash: hashPassword(rawPassword),
      updatedAt: new Date().toISOString(),
    };
    await writeAccounts(accounts);

    res.json({ok: true});
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    if (!isTrustedOriginOrHeader(req)) {
      res.status(403).json({error: 'Untrusted origin.'});
      return;
    }
    clearSessionCookie(res);
    res.json({ok: true});
  });

  /* ------------------------------------------------------------------------ */
  /* 1. Live Agricultural & Weather Advisory (Gemini 4 + Live Station/Search) */
  /* ------------------------------------------------------------------------ */

  app.post('/api/ai/search-advisory', async (req: Request, res: Response) => {
    const {query, lang = 'en', fieldContext = ''} = req.body as {
      query?: string;
      lang?: 'en' | 'bn';
      fieldContext?: string;
    };

    if (!query || typeof query !== 'string' || !query.trim()) {
      res.status(400).json({error: 'Please enter a search question.'});
      return;
    }

    const safeLang: 'en' | 'bn' = lang === 'bn' ? 'bn' : 'en';
    const cleanQuery = query.trim();
    const cacheKey = `${safeLang}:${cleanQuery.toLowerCase()}:${fieldContext.slice(0, 80)}`;

    const cached = searchAdvisoryCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({
        answer: cached.answer,
        sources: cached.sources,
        searchQueries: cached.searchQueries,
        provider: cached.provider,
        fetchedAt: cached.fetchedAt,
      });
      return;
    }

    let station: OpenMeteoStationSeries | null = null;
    try {
      station = await fetchOpenMeteoStationSeries();
    } catch {
      station = null;
    }

    const languageDirective =
      safeLang === 'bn'
        ? 'Respond clearly in Bengali (বাংলা) with 4–5 crisp, practical headings or bullets suited for rural farmers and agricultural students in Tapan Block, Dakshin Dinajpur, West Bengal.'
        : 'Respond clearly in plain, practical English with 4–5 crisp headings or bullets suited for farmers, agricultural students, and extension workers in Tapan Block, Dakshin Dinajpur, West Bengal.';

    const stationBrief = station
      ? `Live Open-Meteo Tapan Block Station (25.33°N, 88.58°E, fetched ${station.fetchedAt}): Past 14d rain=${station.past14dRainMm}mm, Next 7d forecast rain=${station.next7dRainMm}mm (peak daily prob ${station.peakRainProbPct}%), Today temp=${station.todayTempMinC}°C–${station.todayTempMaxC}°C.`
      : 'Open-Meteo live telemetry temporarily unreachable.';

    const systemPrompt = [
      'You are an agricultural meteorology & crop-stress research advisor for JolChhobi (Tapan Block, Dakshin Dinajpur, West Bengal, India).',
      'Ground your answer in the live Open-Meteo Tapan Block weather readings provided, regional IMD/WB Krishi/ICAR agrometeorological practices for Sub-Himalayan / Gangetic West Bengal paddy, mustard, wheat, and vegetable cultivation, and the farmer diary context if included.',
      'Be scientifically careful: never claim guaranteed yields or diagnose crop disease definitively without lab inspection.',
      languageDirective,
    ].join(' ');

    const fullPrompt = [
      `Today's date (IST): ${new Date().toLocaleDateString('en-CA', {timeZone: 'Asia/Kolkata'})}.`,
      stationBrief,
      fieldContext ? `Farmer's local diary context:\n${fieldContext}` : '',
      `User query: ${cleanQuery}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    try {
      const result = await runGeminiInteraction({
        input: fullPrompt,
        systemInstruction: systemPrompt,
        tryGoogleSearch: true,
      });

      const sources =
        result.sources.length > 0
          ? result.sources
          : buildCuratedAgrometSources(cleanQuery, 'Tapan Block');

      const payload = {
        answer: result.text,
        sources,
        searchQueries: [cleanQuery, 'Dakshin Dinajpur Tapan Block IMD Agromet'],
        provider: result.usedGoogleSearch ? 'gemini-search' : `${result.modelUsed}-agromet`,
        fetchedAt: new Date().toISOString(),
        expiresAt: Date.now() + 15 * 60 * 1000,
      };
      searchAdvisoryCache.set(cacheKey, payload);

      res.json({
        answer: payload.answer,
        sources: payload.sources,
        searchQueries: payload.searchQueries,
        provider: payload.provider,
        fetchedAt: payload.fetchedAt,
      });
    } catch (err: unknown) {
      // Final Open-Meteo + Agromet portal resilience if all Gemini models hit quota simultaneously
      if (station) {
        const answer =
          safeLang === 'bn'
            ? [
                `• প্রশ্ন: "${cleanQuery}" (তপন ব্লক, দক্ষিণ দিনাজপুর)`,
                `• Open-Meteo লাইভ স্টেশন (${station.coordinates}): গত ১৪ দিনে ${station.past14dRainMm} মিমি বৃষ্টি, আগামী ৭ দিনে ${station.next7dRainMm} মিমি বৃষ্টি (সর্বোচ্চ সম্ভাবনা ${station.peakRainProbPct}%)।`,
                `• আজকের তাপমাত্রা: ${station.todayTempMinC}°C থেকে ${station.todayTempMaxC}°C।`,
                `• পরামর্শ: নিচের IMD, মাটির কথা (WB Krishi) এবং Google Search লিংক থেকে সাম্প্রতিক বুলেটিন সরাসরি দেখুন।`,
              ].join('\n')
            : [
                `• Topic: "${cleanQuery}" (Tapan Block, Dakshin Dinajpur)`,
                `• Live Open-Meteo Station (${station.coordinates}): Past 14d rain ${station.past14dRainMm} mm; next 7d forecast ${station.next7dRainMm} mm (peak probability ${station.peakRainProbPct}%).`,
                `• Today's Temperature: ${station.todayTempMinC}°C to ${station.todayTempMaxC}°C.`,
                `• Reference Links: Open the verified IMD Mausam, Matirkatha (WB Krishi), and Google Search links below for regional advisories.`,
              ].join('\n');
        res.json({
          answer,
          sources: buildCuratedAgrometSources(cleanQuery, 'Tapan Block'),
          searchQueries: [cleanQuery],
          provider: 'open-meteo-station-fallback',
          fetchedAt: new Date().toISOString(),
        });
        return;
      }

      const formatted = formatGeminiError(err, 'Failed to run agricultural advisory.');
      res.status(formatted.status).json({error: formatted.message});
    }
  });

  /**
   * 1b. Live 7-Day Tapan Block Weather & Agromet Grounding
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

    let station: OpenMeteoStationSeries | null = null;
    try {
      station = await fetchOpenMeteoStationSeries();
    } catch {
      station = null;
    }

    try {
      const todayIso = new Date().toLocaleDateString('en-CA', {timeZone: 'Asia/Kolkata'});
      const languageDirective =
        safeLang === 'bn'
          ? 'Write a concise 4-bullet summary in clear Bengali (বাংলা) covering expected temperature range, rainfall/humidity outlook, and 2 practical farmer tips.'
          : 'Write a concise 4-bullet summary in plain English covering expected temperature range, rainfall/humidity outlook, and 2 practical farmer tips.';

      const stationBrief = station
        ? `Live Open-Meteo telemetry (${station.coordinates}): Today ${station.todayTempMinC}-${station.todayTempMaxC}°C, Past 14d rain=${station.past14dRainMm}mm, Next 7d rain=${station.next7dRainMm}mm (peak prob ${station.peakRainProbPct}%).`
        : '';

      const prompt = [
        `Today's date is ${todayIso}.`,
        `Location: ${safeVillage}, Tapan Block, Dakshin Dinajpur, West Bengal, India.`,
        stationBrief,
        `Analyze the 7-day weather outlook and agrometeorological recommendations for paddy, mustard, wheat, and vegetable plots.`,
        languageDirective,
      ]
        .filter(Boolean)
        .join(' ');

      const result = await runGeminiInteraction({
        input: prompt,
        systemInstruction:
          'You are a rural agricultural weather assistant for Dakshin Dinajpur, West Bengal. Ground every numerical temperature and rainfall figure in the live Open-Meteo station feed or live Google Search results; never invent station numbers.',
        tryGoogleSearch: true,
      });

      const sources =
        result.sources.length > 0
          ? result.sources
          : buildCuratedAgrometSources('7-day weather forecast', safeVillage);

      const payload: CachedWeatherGrounding = {
        summary: result.text,
        sources,
        searchQueries: [`7-day weather ${safeVillage} Tapan Block Dakshin Dinajpur`],
        fetchedAt: new Date().toISOString(),
        provider: result.usedGoogleSearch ? 'gemini-search' : 'gemini-agromet-live',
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
    sources: UrlCitationSource[];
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
      const dailyCompact = days
        .map((d) => `${d.date}: ${d.tempMinC}-${d.tempMaxC}°C, ${d.rainMm}mm (${d.rainProbPct}%)`)
        .join(' | ');

      const sysPrompt =
        safeLang === 'bn'
          ? 'আপনি পশ্চিমবঙ্গের দক্ষিণ দিনাজপুর জেলার তপন ব্লকের কৃষি আবহাওয়া বিশেষজ্ঞ। লাইভ স্টেশন ৭ দিনের বৃষ্টি ও তাপমাত্রা তথ্যের ভিত্তিতে ৩টি সংক্ষিপ্ত ও কার্যকর কৃষি পরামর্শ বাংলায় লিখুন।'
          : 'You are an agronomy weather assistant for Tapan Block, Dakshin Dinajpur, West Bengal. Synthesize the 7-day live station rainfall/temperature forecast into 3 crisp, practical field recommendations.';

      const inputPrompt = [
        `Village: ${safeVillage}, Tapan Block, Dakshin Dinajpur (${coordLabel}).`,
        `7-day live station series: ${dailyCompact}`,
        diaryContext ? `Farmer Diary Context: ${diaryContext}` : '',
        `Provide temperature/rain risk highlights and crop management advice for paddy, mustard, wheat, or vegetables.`,
      ]
        .filter(Boolean)
        .join('\n');

      const result = await runGeminiInteraction({
        input: inputPrompt,
        systemInstruction: sysPrompt,
        tryGoogleSearch: true,
      });

      const sources: UrlCitationSource[] = [
        ...result.sources,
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
      ];

      const entry: VillageForecastCacheEntry = {
        villageName: safeVillage,
        coordinates: coordLabel,
        days,
        aiAdvisory: result.text,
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
   * 1d. Rainfall Monitor AI + Google Search + Live Weather Data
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
      const todayIso = new Date().toLocaleDateString('en-CA', {timeZone: 'Asia/Kolkata'});
      const stationBrief = station
        ? `Live Open-Meteo station (${station.coordinates}): Past 14d rain=${station.past14dRainMm}mm, Next 7d rain=${station.next7dRainMm}mm, Today=${station.todayTempMinC}-${station.todayTempMaxC}°C, Peak 7d rain prob=${station.peakRainProbPct}%.`
        : '';

      const systemInstruction =
        safeLang === 'bn'
          ? 'আপনি দক্ষিণ দিনাজপুর জেলার তপন ব্লকের কৃষি আবহাওয়া ও বৃষ্টিপাত গবেষক। Open-Meteo লাইভ স্টেশন ডেটা এবং ব্যবহারকারীর স্থানীয় ডায়েরি তুলনা করে সহজ বাংলায় ৪-৫টি বুলেট পয়েন্টে কার্যকর বিশ্লেষণ দিন।'
          : 'You are an agricultural rainfall & meteorology assistant for Tapan Block, Dakshin Dinajpur, West Bengal. Compare live Open-Meteo station readings and the local diary context in 4–5 crisp, practical bullets.';

      const inputPrompt = [
        `Date: ${todayIso}. Location: ${safeVillage}, Tapan Block, Dakshin Dinajpur, West Bengal.`,
        stationBrief,
        diaryContext ? `Local Diary Summary: ${diaryContext}` : '',
        `Search Question: ${cleanQuery}`,
      ]
        .filter(Boolean)
        .join('\n');

      const result = await runGeminiInteraction({
        input: inputPrompt,
        systemInstruction,
        tryGoogleSearch: true,
      });

      const sources: UrlCitationSource[] = [
        ...result.sources,
        {
          title: 'Open-Meteo Live Station (Tapan Block 25.33°N, 88.58°E)',
          uri: 'https://open-meteo.com/',
        },
        {
          title: `Google Search: ${safeVillage} IMD Rainfall & Weather`,
          uri: googleSearchUrl,
        },
      ];

      const payload: CachedRainfallSearch = {
        answer: result.text,
        sources,
        station,
        provider: result.usedGoogleSearch
          ? 'gemini-interactions-search'
          : 'gemini-station-intelligence',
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
   * 2. Analyze Docs & Files (gemini-4-hydrogen Interactions API + Office XML/Text support)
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

      const approxBytes = Math.floor((dataBase64.length * 3) / 4);
      if (approxBytes > 15 * 1024 * 1024) {
        res.status(413).json({error: 'File is too large. Please upload a document under 15 MB.'});
        return;
      }

      const langNote =
        lang === 'bn'
          ? 'Write your entire analysis in clear Bengali (বাংলা), keeping exact numbers and dates from the document.'
          : 'Write your analysis in clear, structured English, preserving exact numbers, dates, and measurements from the document.';

      const taskInstruction = question?.trim()
        ? `User question about "${fileName || 'uploaded document'}": ${question.trim()}\n\nAlso provide:\n1. Concise summary of the document\n2. Key extracted metrics, dates, rainfall/soil/crop figures, or recommendations\n3. Direct, grounded answer to the user's question (cite exact figures/sections from the document).`
        : `Analyze "${fileName || 'uploaded document'}" thoroughly and provide:\n1. Concise Executive Summary\n2. Key Extracted Data & Metrics (rainfall figures, crop advisories, dates, locations, or tables)\n3. Actionable Field Takeaways for Tapan Block farmers and agricultural students.`;

      const decodedBuf = Buffer.from(dataBase64, 'base64');
      let extractedPlainText = '';

      if (mimeType === 'text/plain' || mimeType === 'text/csv') {
        extractedPlainText = decodedBuf.toString('utf8').slice(0, 30000);
      } else if (mimeType !== 'application/pdf') {
        extractedPlainText = extractOfficeXmlText(decodedBuf);
      }

      const systemInstruction = `You are a careful agricultural document analyst for JolChhobi (Tapan Block, Dakshin Dinajpur). ${langNote}`;

      try {
        const inputBlocks: Array<Record<string, unknown>> = extractedPlainText
          ? [
              {
                type: 'text',
                text: `Document (${fileName || 'uploaded file'}, ${mimeType}):\n\n${extractedPlainText}\n\n${taskInstruction}`,
              },
            ]
          : [
              {
                type: 'document',
                mime_type: mimeType,
                data: dataBase64,
              },
              {
                type: 'text',
                text: taskInstruction,
              },
            ];

        const result = await runGeminiInteraction({
          input: inputBlocks,
          systemInstruction,
        });

        res.json({
          fileName: fileName || 'document',
          analysis: result.text,
          modelUsed: result.modelUsed,
        });
      } catch (innerErr) {
        if (extractedPlainText) {
          const lines = extractedPlainText
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean)
            .slice(0, 14);
          res.json({
            fileName: fileName || 'document',
            analysis: `Extracted key document lines (${lines.length} lines shown):\n\n${lines.join('\n')}`,
            modelUsed: 'local-text-extractor',
          });
          return;
        }
        throw innerErr;
      }
    } catch (err: unknown) {
      const formatted = formatGeminiError(err, 'Failed to analyze uploaded document.');
      console.warn('[analyze-document]', formatted.status, formatted.message);
      res.status(formatted.status).json({error: formatted.message});
    }
  });

  /**
   * 3. Smart Search & Match (gemini-embedding-2 with bilingual agronomy BM25 fallback)
   */
  app.post('/api/ai/semantic-search', async (req: Request, res: Response) => {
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

    try {
      const ai = getGenAIClient();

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
      if (query && query.trim()) {
        const qTerms = expandTerms(query);
        const ranked = cappedDocs
          .map((doc) => {
            const haystack = `${doc.title} ${doc.subtitle} ${doc.text}`.toLowerCase();
            let hits = 0;
            for (const term of qTerms) {
              if (haystack.includes(term)) hits += 1;
            }
            const ratio = qTerms.length > 0 ? hits / Math.min(qTerms.length, 6) : 0;
            const sim = Math.round(Math.min(96, Math.max(8, ratio * 92)) * 10) / 10;
            return {
              id: doc.id,
              type: doc.type,
              date: doc.date,
              title: doc.title,
              subtitle: doc.subtitle,
              snippet: doc.text,
              similarity: sim,
            };
          })
          .filter((r) => r.similarity > 10)
          .sort((a, b) => b.similarity - a.similarity)
          .slice(0, 12);

        res.json({
          model: 'bilingual-agronomy-matcher',
          evaluatedCount: cappedDocs.length,
          matches: ranked,
        });
        return;
      }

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
