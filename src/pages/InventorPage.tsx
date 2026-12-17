import React from 'react';
import {ArrowUpRight, Award, ExternalLink, Presentation} from 'lucide-react';
import {Link} from 'react-router-dom';
import {useApp} from '../context/AppContext';
import {INVENTOR_PORTFOLIO_URL, MyInventorSection} from '../components/MyInventorSection';

export const InventorPage: React.FC = () => {
  const {lang} = useApp();
  const isBn = lang === 'bn';

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="space-y-1">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#103824] dark:text-[#F4F8F5]">
          {isBn ? 'আমার উদ্ভাবক' : 'My Inventor'}
        </h1>
        <p className="text-xs sm:text-sm text-[#53685D] dark:text-[#9EB3A7]">
          {isBn
            ? 'জলছবি অ্যাপ্লিকেশনের নির্মাতা, বিদ্যালয় ও অফিশিয়াল পোর্টফোলিও পরিচিতি।'
            : 'Meet the student developer behind JolChhobi, school heritage, and official portfolio.'}
        </p>
      </div>

      <MyInventorSection />

      {/* Direct Portfolio Preview & Quick Actions */}
      <section className="rounded-[24px] border border-black/[0.07] dark:border-white/[0.09] bg-white/95 dark:bg-[#121E18]/95 p-5 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-5 items-center">
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#146B3A] dark:text-[#4ADE80]">
            <Award className="w-4 h-4" />
            <span>{isBn ? 'অফিশিয়াল পোর্টফোলিও' : 'Official Developer Portfolio'}</span>
          </div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#103824] dark:text-white">
            rohitroy.lovable.app
          </h2>
          <p className="text-xs sm:text-sm font-light text-[#53685D] dark:text-[#9EB3A7] leading-relaxed">
            {isBn
              ? 'রোহিত রায়ের অন্যান্য বিজ্ঞান ও প্রযুক্তি প্রকল্প, গবেষণা ও যোগাযোগের বিবরণ দেখতে সরাসরি পোর্টফোলিও ওয়েবসাইট দেখুন।'
              : 'Explore Rohit Roy’s full engineering portfolio, school innovation projects, and direct contact links on his official website.'}
          </p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <a
              href={INVENTOR_PORTFOLIO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold active:scale-[0.98] transition-[transform,background-color]"
            >
              <span>{isBn ? 'পোর্টফোলিও খুলুন' : 'Open rohitroy.lovable.app'}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <Link
              to="/"
              className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-[#F5F8F6] dark:bg-[#192921] text-xs font-semibold text-[#103824] dark:text-white hover:bg-[#EAF3ED]"
            >
              <Presentation className="w-3.5 h-3.5 text-[#146B3A] dark:text-[#4ADE80]" />
              <span>{isBn ? 'হোম পেজে ফিরুন' : 'Back to Home & 2-Min PPT'}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="rounded-2xl bg-[#F4F8F6] dark:bg-[#17251E] p-4 space-y-2 text-xs">
          <div className="flex justify-between py-2 border-b border-black/[0.06] dark:border-white/[0.07]">
            <span className="text-[#53685D] dark:text-[#9EB3A7]">
              {isBn ? 'ডেভেলপার' : 'Developer Name'}
            </span>
            <strong className="text-[#103824] dark:text-white">Rohit Roy</strong>
          </div>
          <div className="flex justify-between py-2 border-b border-black/[0.06] dark:border-white/[0.07] gap-3 text-right">
            <span className="text-[#53685D] dark:text-[#9EB3A7] shrink-0">
              {isBn ? 'বিদ্যালয়' : 'School'}
            </span>
            <strong className="text-[#103824] dark:text-white">
              PM SHRI Jawahar Navodaya Vidyalaya
            </strong>
          </div>
          <div className="flex justify-between py-2">
            <span className="text-[#53685D] dark:text-[#9EB3A7]">
              {isBn ? 'ওয়েবসাইট' : 'Portfolio Web'}
            </span>
            <a
              href={INVENTOR_PORTFOLIO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono-num font-semibold text-[#0284C7] dark:text-[#38BDF8] hover:underline"
            >
              https://rohitroy.lovable.app/
            </a>
          </div>
        </div>
      </section>
    </div>
  );
};
