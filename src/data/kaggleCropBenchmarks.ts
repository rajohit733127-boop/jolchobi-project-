import type {CropCategory, SoilCondition} from '../types/models';

export interface KaggleCropBenchmark {
  id: string;
  category: CropCategory;
  cropNameEn: string;
  cropNameBn: string;
  variety: string;
  seasonEn: string;
  seasonBn: string;
  nitrogenKgHa: number;
  phosphorusKgHa: number;
  potassiumKgHa: number;
  optimalTempMinC: number;
  optimalTempMaxC: number;
  optimalHumidityPct: [number, number];
  optimalPh: [number, number];
  optimalSeasonRainMm: [number, number];
  expectedYieldQHa: [number, number];
  preferredSoils: SoilCondition[];
  droughtThreshold14dMm: number;
  waterlogThreshold3dMm: number;
  kaggleSource: string;
  agronomyTipEn: string;
  agronomyTipBn: string;
}

export const KAGGLE_CROP_BENCHMARKS: KaggleCropBenchmark[] = [
  {
    id: 'kaggle-aman-swarna',
    category: 'paddy',
    cropNameEn: 'Aman Paddy (Rice)',
    cropNameBn: 'আমন ধান',
    variety: 'Swarna (MTU-7029)',
    seasonEn: 'Kharif (Jun–Nov)',
    seasonBn: 'খরিফ (জুন–নভেম্বর)',
    nitrogenKgHa: 80,
    phosphorusKgHa: 40,
    potassiumKgHa: 40,
    optimalTempMinC: 22,
    optimalTempMaxC: 32,
    optimalHumidityPct: [75, 90],
    optimalPh: [5.5, 6.8],
    optimalSeasonRainMm: [1100, 1450],
    expectedYieldQHa: [46, 54],
    preferredSoils: ['moist', 'wet'],
    droughtThreshold14dMm: 35,
    waterlogThreshold3dMm: 140,
    kaggleSource: 'Kaggle Crop Recommendation + WB District Yield Dataset',
    agronomyTipEn:
      'Maintain 2–5 cm standing water during active tillering and panicle initiation; drain gently before harvest.',
    agronomyTipBn:
      'কুশি ছাড়া ও থোড় আসার সময় জমিতে ২–৫ সেমি জল রাখুন; কাটার আগে হালকা নিকাশি করুন।',
  },
  {
    id: 'kaggle-aman-ranjit',
    category: 'paddy',
    cropNameEn: 'Aman Paddy (Aromatic)',
    cropNameBn: 'আমন ধান (সুগন্ধি)',
    variety: 'Ranjit / Tulaipanji',
    seasonEn: 'Kharif (Jul–Nov)',
    seasonBn: 'খরিফ (জুলাই–নভেম্বর)',
    nitrogenKgHa: 70,
    phosphorusKgHa: 35,
    potassiumKgHa: 35,
    optimalTempMinC: 21,
    optimalTempMaxC: 31,
    optimalHumidityPct: [72, 88],
    optimalPh: [5.6, 6.7],
    optimalSeasonRainMm: [1050, 1380],
    expectedYieldQHa: [38, 45],
    preferredSoils: ['moist', 'wet'],
    droughtThreshold14dMm: 32,
    waterlogThreshold3dMm: 130,
    kaggleSource: 'Kaggle Crop Recommendation (Rice) · Dinajpur Calibrated',
    agronomyTipEn:
      'Well-suited to Dakshin Dinajpur alluvial loam; avoid excess nitrogen to prevent lodging in late monsoon gusts.',
    agronomyTipBn:
      'দক্ষিণ দিনাজপুরের দোআঁশ মাটির উপযোগী; ঝোড়ো হাওয়ায় গাছ হেলে পড়া এড়াতে অতিরিক্ত ইউরিয়া এড়িয়ে চলুন।',
  },
  {
    id: 'kaggle-boro-shatabdi',
    category: 'paddy',
    cropNameEn: 'Boro Paddy (Summer Rice)',
    cropNameBn: 'বোরো ধান',
    variety: 'Shatabdi (IET-4786)',
    seasonEn: 'Boro / Rabi (Nov–Apr)',
    seasonBn: 'বোরো / রবি (নভেম্বর–এপ্রিল)',
    nitrogenKgHa: 120,
    phosphorusKgHa: 60,
    potassiumKgHa: 60,
    optimalTempMinC: 18,
    optimalTempMaxC: 32,
    optimalHumidityPct: [65, 84],
    optimalPh: [5.8, 7.2],
    optimalSeasonRainMm: [850, 1180],
    expectedYieldQHa: [54, 62],
    preferredSoils: ['moist', 'wet'],
    droughtThreshold14dMm: 40,
    waterlogThreshold3dMm: 150,
    kaggleSource: 'Kaggle Indian Agricultural Crop Yield Dataset',
    agronomyTipEn:
      'Apply alternate wetting & drying (AWD) irrigation to save 20% groundwater without losing grain filling.',
    agronomyTipBn:
      'সেচ বাঁচাতে পর্যায়ক্রমে ভেজানো ও শুকানো (AWD) পদ্ধতি অনুসরণ করুন—ফলন অটুট থাকবে।',
  },
  {
    id: 'kaggle-tossa-jute',
    category: 'jute',
    cropNameEn: 'Tossa Jute',
    cropNameBn: 'তোষা পাট',
    variety: 'JRO-524 (Navin)',
    seasonEn: 'Pre-Kharif (Mar–Aug)',
    seasonBn: 'প্রাক-খরিফ (মার্চ–আগস্ট)',
    nitrogenKgHa: 60,
    phosphorusKgHa: 30,
    potassiumKgHa: 30,
    optimalTempMinC: 24,
    optimalTempMaxC: 36,
    optimalHumidityPct: [70, 88],
    optimalPh: [5.8, 7.4],
    optimalSeasonRainMm: [600, 920],
    expectedYieldQHa: [27, 32],
    preferredSoils: ['slightly_moist', 'moist'],
    droughtThreshold14dMm: 22,
    waterlogThreshold3dMm: 110,
    kaggleSource: 'Kaggle Crop Recommendation (Jute) · WB Yield Series',
    agronomyTipEn:
      'Sensitive to seedling waterlogging in first 25 days; thrives on warm pre-monsoon Nor’wester showers.',
    agronomyTipBn:
      'প্রথম ২৫ দিন চারা অবস্থায় জল জমলে ক্ষতি হয়; কালবৈশাখীর হালকা বৃষ্টিতে ভালো বাড়ে।',
  },
  {
    id: 'kaggle-mustard-tori',
    category: 'mustard',
    cropNameEn: 'Yellow Mustard',
    cropNameBn: 'হলুদ সরিষা',
    variety: 'Tori B-9 (Benoy)',
    seasonEn: 'Rabi (Oct–Feb)',
    seasonBn: 'রবি (অক্টোবর–ফেব্রুয়ারি)',
    nitrogenKgHa: 60,
    phosphorusKgHa: 30,
    potassiumKgHa: 30,
    optimalTempMinC: 14,
    optimalTempMaxC: 25,
    optimalHumidityPct: [50, 72],
    optimalPh: [6.0, 7.5],
    optimalSeasonRainMm: [120, 240],
    expectedYieldQHa: [12, 16],
    preferredSoils: ['slightly_moist', 'moist'],
    droughtThreshold14dMm: 10,
    waterlogThreshold3dMm: 55,
    kaggleSource: 'Kaggle India Crop Production & Oilseeds Dataset',
    agronomyTipEn:
      'Critical irrigation at branching (25 DAS) and siliqua formation (55 DAS); strictly intolerant to stagnant water.',
    agronomyTipBn:
      'ডালপালা বেরোনো (২৫ দিন) ও শুঁটি গঠনের সময় (৫৫ দিন) হালকা সেচ দিন; জমা জল একদম সহ্য হয় না।',
  },
  {
    id: 'kaggle-wheat-hd2967',
    category: 'wheat',
    cropNameEn: 'Wheat',
    cropNameBn: 'গম',
    variety: 'HD-2967 / DBW-187',
    seasonEn: 'Rabi (Nov–Mar)',
    seasonBn: 'রবি (নভেম্বর–মার্চ)',
    nitrogenKgHa: 120,
    phosphorusKgHa: 60,
    potassiumKgHa: 40,
    optimalTempMinC: 12,
    optimalTempMaxC: 24,
    optimalHumidityPct: [48, 68],
    optimalPh: [6.2, 7.6],
    optimalSeasonRainMm: [240, 380],
    expectedYieldQHa: [34, 42],
    preferredSoils: ['slightly_moist', 'moist'],
    droughtThreshold14dMm: 15,
    waterlogThreshold3dMm: 65,
    kaggleSource: 'Kaggle Crop Yield India (Wheat Benchmark)',
    agronomyTipEn:
      'Ensure crown root initiation (CRI) moisture 21 days after sowing; watch for yellowing after unseasonal winter rain.',
    agronomyTipBn:
      'বোনার ২১ দিন পর শিকড় গজানোর সময় পর্যাপ্ত রস বজায় রাখুন; অসময়ের বৃষ্টিতে জল জমতে দেবেন না।',
  },
  {
    id: 'kaggle-maize-hybrid',
    category: 'maize',
    cropNameEn: 'Maize (Corn)',
    cropNameBn: 'ভুট্টা',
    variety: 'DKC-9081 Hybrid',
    seasonEn: 'Kharif / Rabi',
    seasonBn: 'খরিফ / রবি',
    nitrogenKgHa: 120,
    phosphorusKgHa: 60,
    potassiumKgHa: 50,
    optimalTempMinC: 19,
    optimalTempMaxC: 31,
    optimalHumidityPct: [55, 76],
    optimalPh: [5.8, 7.2],
    optimalSeasonRainMm: [480, 750],
    expectedYieldQHa: [48, 58],
    preferredSoils: ['slightly_moist', 'moist'],
    droughtThreshold14dMm: 22,
    waterlogThreshold3dMm: 80,
    kaggleSource: 'Kaggle Crop Recommendation (Maize)',
    agronomyTipEn:
      'Plant on raised ridges in Tapan upland plots; tasseling stage moisture stress sharply lowers cob filling.',
    agronomyTipBn:
      'তপনের উঁচু জমিতে আল তৈরি করে লাগান; মোচা আসার সময় জলের ঘাটতি হলে দানা কমে যায়।',
  },
  {
    id: 'kaggle-vegetables-potato',
    category: 'vegetables',
    cropNameEn: 'Potato & Brinjal',
    cropNameBn: 'আলু ও বেগুন',
    variety: 'Kufri Jyoti / Muktakeshi',
    seasonEn: 'Rabi / Year-round',
    seasonBn: 'রবি / সারা বছর',
    nitrogenKgHa: 100,
    phosphorusKgHa: 50,
    potassiumKgHa: 50,
    optimalTempMinC: 16,
    optimalTempMaxC: 27,
    optimalHumidityPct: [60, 82],
    optimalPh: [5.5, 6.8],
    optimalSeasonRainMm: [280, 480],
    expectedYieldQHa: [210, 260],
    preferredSoils: ['slightly_moist', 'moist'],
    droughtThreshold14dMm: 18,
    waterlogThreshold3dMm: 50,
    kaggleSource: 'Kaggle Indian Horticulture & Crop Yield Reference',
    agronomyTipEn:
      'Mulch ridges to preserve soil moisture and inspect foliage immediately after humid fog or sudden showers.',
    agronomyTipBn:
      'খড় বা মাটি দিয়ে ভেলি ঢেকে রাখুন; কুয়াশা বা হঠাৎ বৃষ্টির পর পাতায় দাগ বা পচন দেখা যায় কিনা দেখুন।',
  },
];

export function scoreBenchmarkSuitability(
  benchmark: KaggleCropBenchmark,
  recent14dRainMm: number,
  latestSoil: string | undefined,
  loggedCropsOfCategory: number
): {
  score: number;
  status: 'optimal' | 'watch' | 'mismatch';
  reasonEn: string;
  reasonBn: string;
} {
  let score = 68;
  const reasonsEn: string[] = [];
  const reasonsBn: string[] = [];

  if (recent14dRainMm >= benchmark.droughtThreshold14dMm && recent14dRainMm <= benchmark.waterlogThreshold3dMm * 2.1) {
    score += 18;
    reasonsEn.push('14-day rainfall aligns with crop moisture band');
    reasonsBn.push('গত ১৪ দিনের বৃষ্টি এই ফসলের উপযোগী');
  } else if (recent14dRainMm < benchmark.droughtThreshold14dMm) {
    score -= 18;
    reasonsEn.push('Dry gap relative to Kaggle moisture band');
    reasonsBn.push('বৃষ্টি কিছুটা কম—হালকা সেচ প্রয়োজন');
  } else {
    score -= 14;
    reasonsEn.push('High rainfall spike—drainage watch advised');
    reasonsBn.push('অতিরিক্ত বৃষ্টি—নিকাশি ব্যবস্থা পরীক্ষা করুন');
  }

  if (latestSoil && benchmark.preferredSoils.includes(latestSoil as SoilCondition)) {
    score += 10;
    reasonsEn.push('Current soil moisture matches target');
    reasonsBn.push('বর্তমান মাটির আর্দ্রতা অনুকূল');
  } else if (latestSoil === 'waterlogged' && !benchmark.preferredSoils.includes('waterlogged')) {
    score -= 16;
    reasonsEn.push('Waterlogged soil poses root-stress risk');
    reasonsBn.push('জমা জল ফসলের শিকড়ে চাপ সৃষ্টি করতে পারে');
  } else if (latestSoil === 'dry') {
    score -= 12;
    reasonsEn.push('Dry topsoil recorded');
    reasonsBn.push('মাটি শুষ্ক অবস্থায় আছে');
  }

  if (loggedCropsOfCategory > 0) {
    score = Math.min(98, score + 4);
  }

  const clamped = Math.max(25, Math.min(98, score));
  const status = clamped >= 75 ? 'optimal' : clamped >= 52 ? 'watch' : 'mismatch';

  return {
    score: clamped,
    status,
    reasonEn: reasonsEn[0] ?? 'Matched to Tapan Block agronomic baseline.',
    reasonBn: reasonsBn[0] ?? 'তপন ব্লকের কৃষি মানদণ্ডের সাথে সামঞ্জস্যপূর্ণ।',
  };
}
