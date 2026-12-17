import React from 'react';
import {
  ArrowUpRight,
  Code2,
  Globe,
  GraduationCap,
  MapPin,
  Sprout,
} from 'lucide-react';
import {useApp} from '../context/AppContext';

export const INVENTOR_PORTFOLIO_URL = 'https://rohitroy.lovable.app/';

interface MyInventorSectionProps {
  compact?: boolean;
}

export const MyInventorSection: React.FC<MyInventorSectionProps> = ({compact = false}) => {
  const {lang} = useApp();
  const isBn = lang === 'bn';

  const pillars = isBn
    ? [
        {
          icon: Sprout,
          title: 'কৃষি ও গ্রামীণ প্রেরণা',
          desc: 'তপন ব্লকের কৃষকদের বর্ষা, খরা ও ফসল-চাপ সহজে নথিভুক্ত করার জন্য স্থানীয় বাংলা ও ইংরেজি ডায়েরি তৈরি।',
        },
        {
          icon: Code2,
          title: 'অফলাইন ও AI প্রযুক্তি',
          desc: 'ইন্টারনেট ছাড়াও IndexedDB-তে সুরক্ষিত রেকর্ড, SHA-256 অখণ্ডতা এবং Gemini আবহাওয়া বুদ্ধিমত্তার সমন্বয়।',
        },
        {
          icon: GraduationCap,
          title: 'শিক্ষার্থীর উদ্ভাবন',
          desc: 'SEVA ফার্স্ট ইনোভেশন প্রোগ্রামের অধীনে PM SHRI Jawahar Navodaya Vidyalaya থেকে বিকশিত।',
        },
      ]
    : [
        {
          icon: Sprout,
          title: 'Built for Rural Farmers',
          desc: 'Designed around the real monsoon and dry-spell challenges of paddy and mustard growers in Dakshin Dinajpur.',
        },
        {
          icon: Code2,
          title: 'Offline-First + Gemini AI',
          desc: 'Combines zero-network IndexedDB logging, SHA-256 verification, 3D field modeling, and live weather intelligence.',
        },
        {
          icon: GraduationCap,
          title: 'Student Innovation',
          desc: 'Crafted at PM SHRI Jawahar Navodaya Vidyalaya under the SEVA First Innovation Program.',
        },
      ];

  return (
    <section
      id="my-inventor"
      aria-label={isBn ? 'আমার উদ্ভাবক — Rohit Roy' : 'My Inventor — Rohit Roy'}
      className="rounded-[24px] border border-black/[0.07] dark:border-white/[0.09] bg-white/95 dark:bg-[#121E18]/95 p-5 sm:p-7 space-y-6 shadow-[0_4px_24px_-12px_rgba(16,56,36,0.1)]"
    >
      {/* Clean Editorial Header & Primary Portfolio Action */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex items-start sm:items-center gap-4 min-w-0">
          {/* Minimalist iOS Squircle Crest */}
          <div
            aria-hidden="true"
            className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-[20px] bg-gradient-to-br from-[#0E4D2F] via-[#146B3A] to-[#0284C7] text-white flex flex-col items-center justify-center shrink-0 shadow-sm"
          >
            <span className="font-display text-2xl sm:text-[26px] font-bold leading-none">R</span>
            <span className="text-[9px] font-mono-num tracking-widest opacity-85 mt-0.5">JNV</span>
          </div>

          <div className="space-y-1 min-w-0">
            <div className="text-[11px] font-semibold tracking-wide text-[#0284C7] dark:text-[#38BDF8]">
              {isBn ? 'আমার উদ্ভাবক · নির্মাতা পরিচিতি' : 'My Inventor · Developer Profile'}
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#103824] dark:text-white leading-tight">
              Rohit Roy
            </h2>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-[#4E6056] dark:text-[#A3B5AC]">
              <span className="font-medium text-[#103824] dark:text-[#D5E8DC]">
                PM SHRI Jawahar Navodaya Vidyalaya
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#16A34A] dark:text-[#4ADE80] shrink-0" />
                {isBn ? 'দক্ষিণ দিনাজপুর, পশ্চিমবঙ্গ' : 'Dakshin Dinajpur, West Bengal'}
              </span>
            </div>
          </div>
        </div>

        {/* Direct Clickable Developer Portfolio CTA */}
        <a
          href={INVENTOR_PORTFOLIO_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-2xl bg-[#103824] hover:bg-[#0B291A] dark:bg-[#1E6B45] dark:hover:bg-[#14532D] text-white text-xs sm:text-sm font-semibold active:scale-[0.98] transition-[transform,background-color] shadow-xs whitespace-nowrap shrink-0"
        >
          <Globe className="w-4 h-4 shrink-0" />
          <span>{isBn ? 'উদ্ভাবকের ওয়েবসাইট দেখুন' : 'Visit Inventor Website'}</span>
          <ArrowUpRight className="w-4 h-4 shrink-0" />
        </a>
      </div>

      {/* Clean Portfolio Address Line + Concise Bio */}
      <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs sm:text-sm font-light text-[#4E6056] dark:text-[#A3B5AC] leading-relaxed max-w-2xl">
          {isBn
            ? 'আমি রোহিত রায় (Rohit Roy), PM SHRI Jawahar Navodaya Vidyalaya-এর একজন শিক্ষার্থী ও ডেভেলপার। গ্রামের কৃষক ও শিক্ষার্থীদের হাতে বিজ্ঞানসম্মত বৃষ্টিপাত ও ফসল-পর্যবেক্ষণ প্রযুক্তি পৌঁছে দিতে জলছবি তৈরি করেছি।'
            : 'Built by Rohit Roy, student innovator and developer at PM SHRI Jawahar Navodaya Vidyalaya, to equip rural villages and students with accessible, scientific rainfall and crop-stress tracking.'}
        </p>

        <a
          href={INVENTOR_PORTFOLIO_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="font-mono-num text-xs font-semibold text-[#0284C7] dark:text-[#38BDF8] hover:underline whitespace-nowrap shrink-0 inline-flex items-center gap-1"
        >
          <span>rohitroy.lovable.app</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </a>
      </div>

      {!compact && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          {pillars.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl bg-[#F5F8F6] dark:bg-[#17251E] p-4 space-y-2"
              >
                <div className="flex items-center gap-2">
                  <Icon className="w-4 h-4 text-[#146B3A] dark:text-[#4ADE80] shrink-0" />
                  <h3 className="font-display text-sm font-bold text-[#103824] dark:text-white">
                    {item.title}
                  </h3>
                </div>
                <p className="text-xs font-light text-[#4E6056] dark:text-[#A3B5AC] leading-relaxed">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
