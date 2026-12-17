import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {AnimatePresence, motion} from 'motion/react';
import {
  ArrowRight,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  CloudRain,
  Download,
  Globe,
  Layers,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Presentation,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sprout,
  Timer,
  WifiOff,
} from 'lucide-react';
import {jsPDF} from 'jspdf';
import {useApp} from '../context/AppContext';
import {JolChhobiLogo} from './Logo';
import heroPaddyImg from '../assets/images/hero_tapan_paddy_sky_1796887814478.jpg';
import prototypeImg from '../assets/images/jolchhobi_field_prototype_1797257881249.jpg';
import gaugeImg from '../assets/images/field_rain_gauge_1796887815144.jpg';
import soilImg from '../assets/images/sample_paddy_soil_1796887829389.jpg';

const SLIDE_DURATION_SEC = 15; // 8 slides × 15s = exact 2:00 (120s) judge tour

interface SlideData {
  num: string;
  timeRange: string;
  kicker: string;
  title: string;
  subtitle: string;
  points: string[];
  accent: string;
  icon: typeof Presentation;
  visual: 'hero' | 'problem' | 'prototype' | 'offline' | '3d' | 'analytics' | 'bilingual' | 'impact';
  ctaTo?: string;
  ctaLabel?: string;
}

interface JudgeTourPPTProps {
  externalFullscreenTrigger?: number;
}

export const JudgeTourPPT: React.FC<JudgeTourPPTProps> = ({externalFullscreenTrigger = 0}) => {
  const {lang, notify} = useApp();
  const isBn = lang === 'bn';

  const [current, setCurrent] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsedInSlide, setElapsedInSlide] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const slides: SlideData[] = useMemo(
    () =>
      isBn
        ? [
            {
              num: '০১',
              timeRange: '0:00 – 0:15',
              kicker: 'সেবা ফার্স্ট ইনোভেশন প্রোগ্রাম · তপন ব্লক, দক্ষিণ দিনাজপুর',
              title: 'জলছবি: গ্রামীণ বৃষ্টিপাত ও ফসল-চাপ ডায়েরি',
              subtitle:
                'বৃষ্টিপাত নথিভুক্তকরণ, জমি বোঝা এবং গ্রামীণ কৃষি জ্ঞান সংরক্ষণের সম্পূর্ণ অফলাইন-ফার্স্ট ওয়েব অ্যাপ ও প্রোটোটাইপ।',
              points: [
                'নির্মাতা: Rohit Roy · PM SHRI Jawahar Navodaya Vidyalaya',
                'দুর্বল নেটওয়ার্কযুক্ত গ্রামীণ জমির জন্য বিশেষভাবে নির্মিত',
                'সম্পূর্ণ বাংলা ও ইংরেজি দ্বিভাষিক ইন্টারফেস',
              ],
              accent: 'from-[#0E4D2F] via-[#146B3A] to-[#45A432]',
              icon: Presentation,
              visual: 'hero',
            },
            {
              num: '০২',
              timeRange: '0:15 – 0:30',
              kicker: 'মাঠ-পর্যায়ের বাস্তব সমস্যা',
              title: 'জেলা গড় বৃষ্টিপাত গ্রামের বাস্তব চিত্র দেখায় না',
              subtitle:
                'তপন ব্লকের এক গ্রামে ভারী বর্ষণ হলেও ৫ কিমি দূরের জমিতে খরা বা চারা শুকিয়ে যেতে পারে।',
              points: [
                'মৌসুমি বৃষ্টি ও জলাবদ্ধতার কোনো গ্রামভিত্তিক স্থায়ী রেকর্ড থাকে না',
                'অনুমান ও যন্ত্রে মাপা তথ্যের পার্থক্য না থাকায় ভুল সিদ্ধান্ত হয়',
                'অনিশ্চিত মোবাইল নেটওয়ার্কে সাধারণ ক্লাউড অ্যাপ অচল হয়ে পড়ে',
              ],
              accent: 'from-[#B45309] via-[#D97706] to-[#F59E0B]',
              icon: CloudRain,
              visual: 'problem',
            },
            {
              num: '০৩',
              timeRange: '0:30 – 0:45',
              kicker: 'হার্ডওয়্যার থেকে অ্যাপ প্রোটোটাইপ',
              title: 'স্বল্পমূল্যের বাঁশের মাঠ স্টেশন ও মোবাইল ডায়েরি',
              subtitle:
                'স্থানীয় বাঁশের ত্রিপদী স্ট্যান্ডে মিলিমিটার বৃষ্টিমাপক, মাটির আর্দ্রতা প্রোব এবং জলছবি অ্যাপের সমন্বয়।',
              points: [
                'সহজলভ্য ও সাশ্রয়ী উপকরণে প্রতিটি গ্রামে স্থাপনযোগ্য',
                'বৃষ্টিমাপক যন্ত্রের পাঠ সরাসরি মিমি এককে ডায়েরিতে সংরক্ষণ',
                'জমির ছবি ও মাটির স্পর্শভিত্তিক অবস্থা একই সাথে নথিভুক্ত',
              ],
              accent: 'from-[#0284C7] via-[#0EA5E9] to-[#0D9488]',
              icon: Layers,
              visual: 'prototype',
            },
            {
              num: '০৪',
              timeRange: '0:45 – 1:00',
              kicker: 'অফলাইন-ফার্স্ট ও বৈজ্ঞানিক স্বচ্ছতা',
              title: 'শূন্য ইন্টারনেটে কাজ করে এবং কখনো ভুয়া ডেটা বানায় না',
              subtitle:
                'প্রতিটি রেকর্ড ব্রাউজারের স্থানীয় IndexedDB-তে তাৎক্ষণিক সেভ হয় এবং কৃষকের গোপনীয়তা সুরক্ষিত থাকে।',
              points: [
                'তথ্যহীন দিনকে কখনো ০ মিমি হিসেবে গণনা করা হয় না',
                'যন্ত্রে মাপা, কৃষকের অনুমান ও অন্যের তথ্য আলাদা লেবেলে থাকে',
                'স্বয়ংক্রিয় অপ্রমাণিত রোগ নির্ণয় নয় — কেবল নির্ভরযোগ্য পর্যবেক্ষণ',
              ],
              accent: 'from-[#15803D] via-[#16A34A] to-[#0D9488]',
              icon: WifiOff,
              visual: 'offline',
            },
            {
              num: '০৫',
              timeRange: '1:00 – 1:15',
              kicker: 'ইন্টারেক্টিভ 3D মডেল ও তাৎক্ষণিক সতর্কতা',
              title: 'লাইভ 3D ধানের জমি এবং IMD জল-চাপ সতর্কবার্তা',
              subtitle:
                'স্থানীয় ডেটাবেসের সাথে যুক্ত 3D ধানের জমি ও বৃষ্টিমাপক মডেল এবং রিয়েল-টাইম সতর্কতা ব্যানার।',
              points: [
                'বৃষ্টির পরিমাণ, মাটির জলাবদ্ধতা ও ফসলের ধাপ 3D দৃশ্যে প্রতিফলিত হয়',
                'IMD ৬৪.৫ মিমি ভারী বৃষ্টি ও ফসল জল-চাপ সতর্কতা স্বয়ংক্রিয়ভাবে দেখায়',
                'ড্যাশবোর্ড থেকে এক ক্লিকেই গ্রামভিত্তিক ঝুঁকি বিশ্লেষণ',
              ],
              accent: 'from-[#0369A1] via-[#0284C7] to-[#14B8A6]',
              icon: Sparkles,
              visual: '3d',
              ctaTo: '/dashboard',
              ctaLabel: 'ড্যাশবোর্ড দেখুন',
            },
            {
              num: '০৬',
              timeRange: '1:15 – 1:30',
              kicker: 'কৃষি বিশ্লেষণ ও ৭ দিনের পূর্বাভাস',
              title: 'তপন ব্লক আবহাওয়া সিমুলেশন ও ফলন বিশ্লেষণ',
              subtitle:
                'দক্ষিণ দিনাজপুরের জলবায়ু ও Hargreaves ET₀ ভিত্তিক ৭ দিনের কৃষি আবহাওয়া ও মাসিক বৃষ্টির চার্ট।',
              points: [
                '৭ দিনের বৃষ্টি বনাম বাষ্পীভবন (ET₀) এবং মাঠের কাজের উপযুক্ত সময়',
                'মাসিক, সাপ্তাহিক ও ফসলের ধাপভিত্তিক তুলনামূলক গ্রাফ',
                'ব্যাখ্যাযোগ্য ফলন সিমুলেটর — "যদি অতিরিক্ত বৃষ্টি হয়" পরীক্ষা',
              ],
              accent: 'from-[#4338CA] via-[#4F46E5] to-[#0284C7]',
              icon: BarChart3,
              visual: 'analytics',
              ctaTo: '/analytics',
              ctaLabel: 'বিশ্লেষণ খুলুন',
            },
            {
              num: '০৭',
              timeRange: '1:30 – 1:45',
              kicker: 'মানচিত্র, দ্বিভাষিক সুবিধা ও রিপোর্ট এক্সপোর্ট',
              title: 'গ্রাম মানচিত্র, কৃষি বুদ্ধিমত্তা ও PDF/CSV রিপোর্ট',
              subtitle:
                'কৃষক, শিক্ষার্থী ও কৃষি সম্প্রসারণ কর্মীদের জন্য এক ক্লিকে প্রতিবেদন, গুগল ম্যাপ ও ব্যাকআপ।',
              points: [
                'তপন ব্লকের ইন্টারেক্টিভ মানচিত্রে গ্রামভিত্তিক বৃষ্টির অবস্থান',
                'কৃষি সম্প্রসারণ অফিসের উপযোগী PDF রিপোর্ট ও CSV/JSON ব্যাকআপ',
                'Google ও Email/Password সাইন-ইন সহ নিরাপদ অ্যাকাউন্ট সুবিধা',
              ],
              accent: 'from-[#0F766E] via-[#14B8A6] to-[#16A34A]',
              icon: Globe,
              visual: 'bilingual',
              ctaTo: '/reports',
              ctaLabel: 'রিপোর্ট দেখুন',
            },
            {
              num: '০৮',
              timeRange: '1:45 – 2:00',
              kicker: 'জাতীয় স্তরের প্রভাব ও লাইভ ডেমো',
              title: 'প্রতিটি গ্রামীণ ব্লকে সম্প্রসারণযোগ্য উদ্ভাবন',
              subtitle:
                'শূন্য সার্ভার খরচে স্থানীয়ভাবে চলতে সক্ষম — ভারতের যেকোনো গ্রামীণ কৃষি ব্লকে সহজেই প্রয়োগযোগ্য।',
              points: [
                'কৃষকদের জন্য স্থায়ী মৌসুমি বৃষ্টি ও ফসলের স্মৃতিভাণ্ডার',
                'কৃষি শিক্ষার্থী ও গবেষকদের জন্য স্বচ্ছ ও গোপনীয়তা-সুরক্ষিত ডেটাসেট',
                'এখনই নিচের বোতামে ক্লিক করে লাইভ ড্যাশবোর্ড বা নতুন এন্ট্রি পরীক্ষা করুন',
              ],
              accent: 'from-[#0E4D2F] via-[#16A34A] to-[#57BA3B]',
              icon: ShieldCheck,
              visual: 'impact',
              ctaTo: '/dashboard',
              ctaLabel: 'লাইভ ডেমো শুরু করুন',
            },
          ]
        : [
            {
              num: '01',
              timeRange: '0:00 – 0:15',
              kicker: 'SEVA First Innovation Program · Tapan Block, Dakshin Dinajpur',
              title: 'JolChhobi: Village Rainfall & Crop-Stress Diary',
              subtitle:
                'An offline-first rural agricultural monitoring PWA & low-cost field prototype built to capture micro-local rainfall and protect crop decisions.',
              points: [
                'Created by Rohit Roy · PM SHRI Jawahar Navodaya Vidyalaya',
                'Engineered for low-connectivity villages in West Bengal & beyond',
                'Instant English & Bengali (বাংলা) interface for rural accessibility',
              ],
              accent: 'from-[#0E4D2F] via-[#146B3A] to-[#45A432]',
              icon: Presentation,
              visual: 'hero',
            },
            {
              num: '02',
              timeRange: '0:15 – 0:30',
              kicker: 'The Grassroots Problem',
              title: 'District Averages Miss Village-Level Rain Variability',
              subtitle:
                'In rural blocks like Tapan, one village can face seedling waterlogging while a plot 5 km away suffers dry stress.',
              points: [
                'No permanent plot-level diary of rainfall timing, sowing, or drainage',
                'Unverified guesses get mixed with measured rain-gauge readings',
                'Cloud-only farming apps fail in fields with weak mobile signal',
              ],
              accent: 'from-[#B45309] via-[#D97706] to-[#F59E0B]',
              icon: CloudRain,
              visual: 'problem',
            },
            {
              num: '03',
              timeRange: '0:30 – 0:45',
              kicker: 'Hardware-to-App Field Prototype',
              title: 'Low-Cost Bamboo Field Station + Mobile Diary',
              subtitle:
                'Pairs a handcrafted bamboo tripod rain gauge & soil moisture probe directly with the offline JolChhobi smartphone diary.',
              points: [
                'Replicable at minimal cost using locally available rural materials',
                'Direct millimeter rain-gauge calibration logged alongside soil feel',
                'Compressed field photographs stored locally in IndexedDB',
              ],
              accent: 'from-[#0284C7] via-[#0EA5E9] to-[#0D9488]',
              icon: Layers,
              visual: 'prototype',
            },
            {
              num: '04',
              timeRange: '0:45 – 1:00',
              kicker: 'Offline-First & Scientific Integrity',
              title: '100% Offline PWA That Never Fabricates Field Data',
              subtitle:
                'Every rainfall, crop-stage, and soil entry saves instantly to device storage with strict scientific honesty.',
              points: [
                'Unrecorded days are never silently treated as 0 mm rainfall',
                'Explicitly separates Rain Gauge, Farmer Estimate, and Reported logs',
                'Privacy-first: personal farmer names never leak into village comparisons',
              ],
              accent: 'from-[#15803D] via-[#16A34A] to-[#0D9488]',
              icon: WifiOff,
              visual: 'offline',
            },
            {
              num: '05',
              timeRange: '1:00 – 1:15',
              kicker: 'Interactive 3D Field Twin & Real-Time Warnings',
              title: 'Live 3D Paddy Scene & IMD Water-Stress Alerts',
              subtitle:
                'Our WebGL 3D rice field reacts directly to local IndexedDB logs while flagging IMD heavy-rain & crop water-stress risks.',
              points: [
                '3D rain gauge water level, paddy height, and standing water update live',
                'Automatic IMD 64.5 mm heavy-rain & 35 mm waterlogging advisories',
                'Real-time crop water-stress index with village-level breakdown',
              ],
              accent: 'from-[#0369A1] via-[#0284C7] to-[#14B8A6]',
              icon: Sparkles,
              visual: '3d',
              ctaTo: '/dashboard',
              ctaLabel: 'Open Dashboard',
            },
            {
              num: '06',
              timeRange: '1:15 – 1:30',
              kicker: 'Agromet Forecast & Explainable Analytics',
              title: '7-Day Tapan Block Forecast & Yield Sensitivity Model',
              subtitle:
                'Combines Dakshin Dinajpur climatology + Hargreaves ET₀ modeling with interactive monthly charts and live search grounding.',
              points: [
                '7-day Rain vs. ET₀ balance with daily field-operation windows',
                'Interactive monthly rainfall trends & crop-stage condition charts',
                'What-if rainfall & soil drainage simulator for transparent planning',
              ],
              accent: 'from-[#4338CA] via-[#4F46E5] to-[#0284C7]',
              icon: BarChart3,
              visual: 'analytics',
              ctaTo: '/analytics',
              ctaLabel: 'Explore Analytics',
            },
            {
              num: '07',
              timeRange: '1:30 – 1:45',
              kicker: 'Spatial Maps, AI Hub & Extension Reports',
              title: 'Village Maps, Field Intelligence & PDF/CSV Exports',
              subtitle:
                'Built for real extension workflows with interactive village mapping, smart diary search, and one-tap printable reports.',
              points: [
                'Interactive Google Map showing Tapan Block villages & stress levels',
                'Extension-ready PDF field summaries + full CSV & JSON backups',
                'Google and Email/Password authentication for secure user profiles',
              ],
              accent: 'from-[#0F766E] via-[#14B8A6] to-[#16A34A]',
              icon: Globe,
              visual: 'bilingual',
              ctaTo: '/reports',
              ctaLabel: 'View Reports',
            },
            {
              num: '08',
              timeRange: '1:45 – 2:00',
              kicker: 'National Scalability & Live Judge Walkthrough',
              title: 'Zero-Cost Grassroots Impact Across Rural India',
              subtitle:
                'Ready to scale from Tapan Block to any agricultural block with zero mandatory subscription cost and full offline resilience.',
              points: [
                'Empowers farmers, agricultural students, extension workers & researchers',
                'Bridges grassroots hardware observations with modern spatial analytics',
                'Click below to explore the live Sample Dashboard or log a test entry',
              ],
              accent: 'from-[#0E4D2F] via-[#16A34A] to-[#57BA3B]',
              icon: ShieldCheck,
              visual: 'impact',
              ctaTo: '/dashboard',
              ctaLabel: 'Launch Live Demo',
            },
          ],
    [isBn]
  );

  const totalDurationSec = slides.length * SLIDE_DURATION_SEC;
  const elapsedTotalSec = Math.min(totalDurationSec, current * SLIDE_DURATION_SEC + elapsedInSlide);
  const remainingSec = Math.max(0, totalDurationSec - elapsedTotalSec);

  const formatClock = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const goNext = useCallback(() => {
    setElapsedInSlide(0);
    setCurrent((prev) => {
      if (prev >= slides.length - 1) {
        setIsPlaying(false);
        return prev;
      }
      return prev + 1;
    });
  }, [slides.length]);

  const goPrev = useCallback(() => {
    setElapsedInSlide(0);
    setCurrent((prev) => Math.max(0, prev - 1));
  }, []);

  const handleRestart = useCallback(() => {
    setCurrent(0);
    setElapsedInSlide(0);
    setIsPlaying(true);
  }, []);

  useEffect(() => {
    if (externalFullscreenTrigger > 0) {
      setFullscreen(true);
      setCurrent(0);
      setElapsedInSlide(0);
      setIsPlaying(true);
    }
  }, [externalFullscreenTrigger]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setElapsedInSlide((prev) => {
        if (prev + 0.25 >= SLIDE_DURATION_SEC) {
          setCurrent((slideIdx) => {
            if (slideIdx >= slides.length - 1) {
              setIsPlaying(false);
              return slideIdx;
            }
            return slideIdx + 1;
          });
          return 0;
        }
        return prev + 0.25;
      });
    }, 250);
    return () => window.clearInterval(timer);
  }, [isPlaying, slides.length]);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreen(false);
      else if (e.key === 'ArrowRight') goNext();
      else if (e.key === 'ArrowLeft') goPrev();
      else if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreen, goNext, goPrev]);

  const handleDownloadDeck = () => {
    setExportingPdf(true);
    try {
      const pdf = new jsPDF({orientation: 'landscape', unit: 'pt', format: [960, 540]});
      slides.forEach((s, idx) => {
        if (idx > 0) pdf.addPage([960, 540], 'landscape');

        // Soft mint-cream slide canvas
        pdf.setFillColor(244, 250, 246);
        pdf.rect(0, 0, 960, 540, 'F');

        // Top forest header strip
        pdf.setFillColor(14, 77, 47);
        pdf.rect(0, 0, 960, 74, 'F');

        pdf.setTextColor(255, 255, 255);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(18);
        pdf.text('JolChhobi — 2-Minute Judge Presentation Deck', 40, 44);

        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(12);
        pdf.text(`Slide ${idx + 1} / ${slides.length}  |  ${s.timeRange}`, 920, 44, {
          align: 'right',
        });

        // Kicker
        pdf.setTextColor(20, 107, 58);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(12);
        pdf.text(s.kicker, 48, 122);

        // Slide Title
        pdf.setTextColor(16, 56, 36);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(28);
        const titleLines = pdf.splitTextToSize(s.title, 860);
        pdf.text(titleLines, 48, 160);

        // Subtitle
        pdf.setTextColor(65, 92, 77);
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(15);
        const subLines = pdf.splitTextToSize(s.subtitle, 840);
        const subY = 160 + titleLines.length * 34 + 10;
        pdf.text(subLines, 48, subY);

        // Key bullets
        let bulletY = subY + subLines.length * 22 + 28;
        s.points.forEach((pt, pIdx) => {
          pdf.setFillColor(20, 107, 58);
          pdf.circle(58, bulletY - 5, 5, 'F');
          pdf.setTextColor(16, 56, 36);
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(15);
          const ptLines = pdf.splitTextToSize(`${pIdx + 1}. ${pt}`, 820);
          pdf.text(ptLines, 74, bulletY);
          bulletY += ptLines.length * 22 + 14;
        });

        // Footer attribution
        pdf.setDrawColor(210, 228, 214);
        pdf.line(48, 492, 912, 492);
        pdf.setTextColor(92, 114, 102);
        pdf.setFontSize(11);
        pdf.text(
          'Made by Rohit Roy · PM SHRI Jawahar Navodaya Vidyalaya · SEVA First Innovation Program (Tapan Block, Dakshin Dinajpur)',
          48,
          516
        );
      });

      pdf.save('JolChhobi_2Min_Judge_Presentation.pdf');
      notify(
        isBn
          ? '২ মিনিটের প্রেজেন্টেশন স্লাইড ডেক (PDF) ডাউনলোড হয়েছে।'
          : '2-Minute Judge Presentation Deck (16:9 PDF) downloaded.',
        'success'
      );
    } catch {
      notify(isBn ? 'স্লাইড ডেক তৈরি করা যায়নি।' : 'Could not export presentation PDF.', 'error');
    } finally {
      setExportingPdf(false);
    }
  };

  const slide = slides[current];
  const SlideIcon = slide.icon;
  const slideProgressPct = Math.min(100, (elapsedInSlide / SLIDE_DURATION_SEC) * 100);

  const renderSlideVisual = (s: SlideData) => {
    if (s.visual === 'prototype') {
      return (
        <div className="grid grid-cols-2 gap-2.5 h-full min-h-[175px] sm:min-h-[220px]">
          <div className="relative rounded-2xl overflow-hidden border border-white/20 shadow-md">
            <img
              src={prototypeImg}
              alt="JolChhobi field prototype"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-2.5 py-2 text-[10px] sm:text-[11px] font-semibold text-white">
              {isBn ? 'মাঠ প্রোটোটাইপ' : 'Field Prototype'}
            </div>
          </div>
          <div className="relative rounded-2xl overflow-hidden border border-white/20 shadow-md">
            <img
              src={gaugeImg}
              alt="Village rain gauge"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-2.5 py-2 text-[10px] sm:text-[11px] font-semibold text-white">
              {isBn ? 'বৃষ্টিমাপক যন্ত্র' : 'Rain Gauge'}
            </div>
          </div>
        </div>
      );
    }

    if (s.visual === 'hero' || s.visual === 'impact') {
      return (
        <div className="relative rounded-2xl overflow-hidden border border-white/20 shadow-md h-full min-h-[175px] sm:min-h-[220px]">
          <img
            src={heroPaddyImg}
            alt="Tapan Block green paddy landscape"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0A2F1D]/85 via-[#0A2F1D]/25 to-transparent flex flex-col justify-between p-3.5">
            <div className="w-fit rounded-xl bg-white/95 p-1.5 shadow-sm">
              <JolChhobiLogo size={32} />
            </div>
            <div className="text-white space-y-0.5">
              <div className="font-display text-sm sm:text-base font-bold">
                {isBn ? 'তপন ব্লক, দক্ষিণ দিনাজপুর' : 'Tapan Block, Dakshin Dinajpur'}
              </div>
              <div className="text-[11px] text-[#CBEBD6]">
                {isBn
                  ? 'রোহিত রায় · পিএম শ্রী জওহর নবোদয় বিদ্যালয়'
                  : 'Rohit Roy · PM SHRI Jawahar Navodaya Vidyalaya'}
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (s.visual === 'offline' || s.visual === 'problem') {
      return (
        <div className="relative rounded-2xl overflow-hidden border border-white/20 shadow-md h-full min-h-[175px] sm:min-h-[220px]">
          <img
            src={s.visual === 'problem' ? gaugeImg : soilImg}
            alt="Field observation reference"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-3.5 flex flex-col justify-end text-white">
            <div className="text-xs font-semibold">
              {s.visual === 'problem'
                ? isBn
                  ? 'গ্রামভিত্তিক সূক্ষ্ম বৃষ্টিপাতের পার্থক্য'
                  : 'Micro-Local Village Rain Variability'
                : isBn
                  ? 'স্থানীয় IndexedDB স্টোরেজ · ০% নেটওয়ার্কেও সচল'
                  : 'Local IndexedDB Storage · 0% Signal Ready'}
            </div>
            <div className="text-[11px] text-white/80 mt-0.5">
              {s.visual === 'problem'
                ? isBn
                  ? 'প্রতিটি জমির নিজস্ব বৃষ্টি ও মাটির ডায়েরি'
                  : 'Every plot needs its own verified rain & soil memory'
                : isBn
                  ? 'তথ্যহীন দিন ≠ ০ মিমি · স্বচ্ছ উৎস চিহ্নিতকরণ'
                  : 'Missing days ≠ 0 mm · Explicit source labelling'}
            </div>
          </div>
        </div>
      );
    }

    // Structured Architecture / Metrics visual card for 3D, Analytics, Bilingual slides
    const metricCards =
      s.visual === '3d'
        ? [
            {k: isBn ? '3D ফিল্ড টুইন' : '3D Field Twin', v: 'WebGL + Live DB'},
            {k: isBn ? 'IMD ভারী বৃষ্টি' : 'IMD Heavy Rain', v: '≥ 64.5 mm/day'},
            {k: isBn ? 'জলাবদ্ধতা সীমা' : 'Waterlogging Alert', v: '≥ 35 mm/day'},
            {k: isBn ? 'ফসল জল-চাপ' : 'Crop Water-Stress', v: isBn ? 'রিয়েল-টাইম' : 'Live Index'},
          ]
        : s.visual === 'analytics'
          ? [
              {k: isBn ? 'আবহাওয়া মডেল' : 'Agromet Forecast', v: '7-Day ET₀'},
              {k: isBn ? 'মাসিক ট্রেন্ড' : 'Monthly Trends', v: 'Recharts'},
              {k: isBn ? 'ফলন সিমুলেটর' : 'Yield Simulator', v: isBn ? 'ব্যাখ্যাযোগ্য' : 'What-If'},
              {k: isBn ? 'IMD যাচাই' : 'Live Verification', v: 'Web Search'},
            ]
          : [
              {k: isBn ? 'ভাষা সহায়তা' : 'Bilingual UI', v: 'EN + বাংলা'},
              {k: isBn ? 'মানচিত্র' : 'Spatial View', v: 'Google Maps'},
              {k: isBn ? 'রিপোর্ট এক্সপোর্ট' : 'Exports', v: 'PDF · CSV · JSON'},
              {k: isBn ? 'অ্যাকাউন্ট' : 'Auth Security', v: 'Google + Email'},
            ];

    return (
      <div className="grid grid-cols-2 gap-2.5 h-full content-center">
        {metricCards.map((m) => (
          <div
            key={m.k}
            className="rounded-2xl bg-white/14 backdrop-blur-sm border border-white/20 p-3 text-white flex flex-col justify-between min-h-[78px]"
          >
            <div className="text-[11px] text-white/80 font-medium">{m.k}</div>
            <div className="font-mono-num text-sm sm:text-base font-bold leading-tight mt-1">
              {m.v}
            </div>
          </div>
        ))}
      </div>
    );
  };

  const deckBody = (
    <div
      className={
        fullscreen
          ? 'fixed inset-0 z-50 bg-[#0A1F14]/96 backdrop-blur-md p-3 sm:p-6 flex flex-col justify-center items-center overflow-y-auto'
          : 'rounded-[24px] border border-[#CDE3D2] dark:border-[#244132] bg-white dark:bg-[#13221B] p-4 sm:p-5 shadow-[0_10px_30px_-18px_rgba(14,77,47,0.22)] space-y-3.5'
      }
    >
      <div className={fullscreen ? 'w-full max-w-5xl space-y-3.5' : 'space-y-3.5'}>
        {/* Compact PPT Header & 2:00 Timer Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#0E4D2F] to-[#49AA34] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Presentation className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                className={`font-display text-base sm:text-lg font-bold leading-tight truncate ${
                  fullscreen ? 'text-white' : 'text-[#103824] dark:text-white'
                }`}
              >
                {isBn ? 'বিচারকদের জন্য ২ মিনিটের PPT ট্যুর' : '2-Minute Judge Tour (Interactive PPT)'}
              </h2>
              <p
                className={`text-[11px] truncate ${
                  fullscreen ? 'text-[#BEE3CB]' : 'text-[#4E6056] dark:text-[#A3B5AC]'
                }`}
              >
                {isBn
                  ? `স্লাইড ${current + 1}/${slides.length} · স্বয়ংক্রিয় ১৫ সেকেন্ড/স্লাইড · মোট ২:০০ মিনিট`
                  : `Slide ${current + 1} of ${slides.length} · 15s per slide · Full 2:00 project walkthrough`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Live 2:00 Countdown Clock */}
            <div
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-mono-num font-semibold border ${
                fullscreen
                  ? 'bg-white/10 border-white/15 text-[#A7F3D0]'
                  : 'bg-[#EEF8F0] dark:bg-[#192D23] border-[#CBE5D1] dark:border-[#264234] text-[#0E4D2F] dark:text-[#6EE7B7]'
              }`}
            >
              <Timer className="w-3.5 h-3.5" />
              <span>{formatClock(remainingSec)}</span>
            </div>

            <button
              type="button"
              onClick={() => {
                if (!isPlaying && current === slides.length - 1) {
                  handleRestart();
                } else {
                  setIsPlaying((p) => !p);
                }
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#146B3A] to-[#47A534] hover:from-[#0F552E] hover:to-[#3A8E29] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs cursor-pointer whitespace-nowrap"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>
                {isPlaying
                  ? isBn
                    ? 'বিরতি'
                    : 'Pause'
                  : isBn
                    ? 'ট্যুর চালান'
                    : 'Play 2m Tour'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleRestart}
              aria-label={isBn ? 'আবার শুরু করুন' : 'Restart tour'}
              title={isBn ? 'আবার শুরু করুন' : 'Restart 2-minute tour'}
              className={`min-h-[36px] min-w-[36px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                fullscreen
                  ? 'border-white/15 bg-white/10 text-white hover:bg-white/20'
                  : 'border-[#DCECE0] dark:border-[#264234] bg-[#F7FCF8] dark:bg-[#192D23] text-[#103824] dark:text-[#D5E8DC] hover:bg-[#EAF6ED]'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={handleDownloadDeck}
              disabled={exportingPdf}
              className={`min-h-[36px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                fullscreen
                  ? 'border-white/15 bg-white/10 text-white hover:bg-white/20'
                  : 'border-[#DCECE0] dark:border-[#264234] bg-[#F7FCF8] dark:bg-[#192D23] text-[#103824] dark:text-[#D5E8DC] hover:bg-[#EAF6ED]'
              }`}
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {exportingPdf ? '...' : isBn ? 'ডেক ডাউনলোড' : 'Download PPT PDF'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setFullscreen((v) => !v)}
              aria-label={fullscreen ? 'Exit fullscreen presentation' : 'Fullscreen presentation'}
              className={`min-h-[36px] min-w-[36px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                fullscreen
                  ? 'border-white/15 bg-white/15 text-white hover:bg-white/25'
                  : 'border-[#DCECE0] dark:border-[#264234] bg-[#F7FCF8] dark:bg-[#192D23] text-[#103824] dark:text-[#D5E8DC] hover:bg-[#EAF6ED]'
              }`}
            >
              {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* 16:9 Presentation Slide Stage */}
        <div
          className={`relative rounded-[20px] overflow-hidden bg-gradient-to-br ${slide.accent} text-white shadow-lg`}
        >
          {/* Animated Top Progress Track (Overall + Per-Slide) */}
          <div className="h-1 w-full bg-black/20">
            <div
              className="h-full bg-[#A7F3D0] transition-[width] duration-200 ease-linear"
              style={{
                width: `${((current + slideProgressPct / 100) / slides.length) * 100}%`,
              }}
            />
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={`${lang}-${current}`}
              initial={{opacity: 0, x: 14}}
              animate={{opacity: 1, x: 0}}
              exit={{opacity: 0, x: -14}}
              transition={{duration: 0.2, ease: [0.16, 1, 0.3, 1]}}
              className={`p-4 sm:p-6 lg:p-7 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center ${
                fullscreen ? 'min-h-[380px] sm:min-h-[430px]' : 'min-h-[260px] sm:min-h-[290px]'
              }`}
            >
              {/* Left Slide Copy */}
              <div className="lg:col-span-7 space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-white/85">
                  <span className="inline-flex items-center gap-1.5 font-mono-num">
                    <SlideIcon className="w-3.5 h-3.5" />
                    <span>{slide.num}</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num">{slide.timeRange}</span>
                  <span aria-hidden="true">·</span>
                  <span>{slide.kicker}</span>
                </div>

                <h3 className="font-display text-xl sm:text-2xl lg:text-[1.85rem] font-bold leading-tight text-white">
                  {slide.title}
                </h3>

                <p className="text-xs sm:text-sm text-white/90 leading-relaxed max-w-2xl">
                  {slide.subtitle}
                </p>

                <ul className="space-y-1.5 pt-0.5">
                  {slide.points.map((pt) => (
                    <li
                      key={pt}
                      className="flex items-start gap-2 text-xs sm:text-[13.5px] text-white/95 leading-snug"
                    >
                      <Sprout className="w-3.5 h-3.5 text-[#BBF7D0] shrink-0 mt-0.5" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>

                {slide.ctaTo && slide.ctaLabel && (
                  <div className="pt-1">
                    <Link
                      to={slide.ctaTo}
                      onClick={() => setFullscreen(false)}
                      className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-1.5 rounded-xl bg-white text-[#0E4D2F] hover:bg-[#F0FDF4] text-xs font-bold shadow-sm transition-colors whitespace-nowrap"
                    >
                      <span>{slide.ctaLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                )}
              </div>

              {/* Right Slide Visual */}
              <div className="lg:col-span-5 h-full">{renderSlideVisual(slide)}</div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Bottom Slide Strip & Prev/Next Controls */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={goPrev}
            disabled={current === 0}
            className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-40 ${
              fullscreen
                ? 'border-white/15 bg-white/10 text-white hover:bg-white/20'
                : 'border-[#DCECE0] dark:border-[#264234] bg-[#F7FCF8] dark:bg-[#192D23] text-[#103824] dark:text-[#D5E8DC] hover:bg-[#EAF6ED]'
            }`}
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="hidden sm:inline">{isBn ? 'পূর্ববর্তী' : 'Prev'}</span>
          </button>

          {/* Compact Clickable Slide Dots / Numbers */}
          <div className="flex items-center gap-1 overflow-x-auto py-0.5">
            {slides.map((s, idx) => {
              const active = idx === current;
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => {
                    setCurrent(idx);
                    setElapsedInSlide(0);
                  }}
                  aria-label={`Slide ${idx + 1}: ${s.title}`}
                  className={`min-h-[30px] min-w-[30px] px-2 rounded-lg text-[11px] font-mono-num font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#146B3A] text-white shadow-xs'
                      : fullscreen
                        ? 'bg-white/10 text-white/75 hover:bg-white/20'
                        : 'bg-[#EEF6F0] dark:bg-[#1B2E24] text-[#4E6056] dark:text-[#A3B5AC] hover:bg-[#DCEEE1]'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={goNext}
            disabled={current === slides.length - 1}
            className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-40 ${
              fullscreen
                ? 'border-white/15 bg-white/10 text-white hover:bg-white/20'
                : 'border-[#DCECE0] dark:border-[#264234] bg-[#F7FCF8] dark:bg-[#192D23] text-[#103824] dark:text-[#D5E8DC] hover:bg-[#EAF6ED]'
            }`}
          >
            <span className="hidden sm:inline">{isBn ? 'পরবর্তী' : 'Next'}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return deckBody;
};
