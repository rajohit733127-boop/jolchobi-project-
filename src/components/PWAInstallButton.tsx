import React, {useState} from 'react';
import {CheckCircle2, Download, Share, Smartphone, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWA';
import {useApp} from '../context/AppContext';

interface Props {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<Props> = ({compact = false}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const {t, lang} = useApp();
  const isBn = lang === 'bn';
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold active:scale-[0.98] transition-[background-color,transform] duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
          isInstallable
            ? 'bg-[#0284C7] hover:bg-[#0369A1] text-white shadow-xs'
            : 'border border-[#0284C7]/35 bg-[#E0F2FE]/70 dark:bg-[#0C2D42] text-[#0369A1] dark:text-[#38BDF8] hover:bg-[#BAE6FD]/70 dark:hover:bg-[#133D59]'
        } ${compact ? 'px-3 py-1.5 text-xs min-h-[36px]' : 'px-4 py-2.5 text-sm min-h-[44px]'}`}
      >
        {isIOS ? (
          <Share className="w-4 h-4 shrink-0" />
        ) : (
          <Download className="w-4 h-4 shrink-0" />
        )}
        <span>{isIOS ? t.status.installIOS : t.status.installApp}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md rounded-t-[28px] sm:rounded-[24px] bg-white dark:bg-[#13201A] border border-black/[0.08] dark:border-white/[0.1] p-6 shadow-2xl space-y-4"
          >
            <div className="w-10 h-1.5 rounded-full bg-black/15 dark:bg-white/20 mx-auto sm:hidden" />

            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-[#0284C7] text-white flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </span>
                <div>
                  <h3
                    id="pwa-install-title"
                    className="font-display text-base sm:text-lg font-bold text-[#102B1D] dark:text-[#F4F8F5]"
                  >
                    {isIOS
                      ? t.status.iosGuideTitle
                      : isBn
                        ? 'জলছবি অ্যাপ (PWA) ইনস্টল করুন'
                        : 'Install JolChhobi as an App (PWA)'}
                  </h3>
                  <p className="text-xs text-[#51665B] dark:text-[#9CB1A6]">
                    {isBn
                      ? 'অফলাইনেও ফোনের হোম স্ক্রিন থেকে সরাসরি ব্যবহার করুন'
                      : 'Runs standalone offline directly from your Home Screen or Desktop'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label={t.common.close}
                className="p-1.5 rounded-lg text-[#51665B] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-sm text-[#4E6056] dark:text-[#C5D4CC] list-decimal list-inside">
                <li>{t.status.iosGuideStep1}</li>
                <li>{t.status.iosGuideStep2}</li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-xs sm:text-sm text-[#4E6056] dark:text-[#C5D4CC] list-decimal list-inside">
                <li>
                  {isBn
                    ? 'ব্রাউজারের উপরের ডানদিকে (অথবা ঠিকানা বারে) থাকা Install আইকন বা ⋮ মেনুতে ট্যাপ করুন।'
                    : 'Open this app in Chrome, Edge, or Android Chrome (outside preview iframe if embedded) and tap the Install icon in the address bar or ⋮ menu.'}
                </li>
                <li>
                  {isBn
                    ? '"Install App" বা "Add to Home Screen" বেছে নিন।'
                    : 'Choose "Install JolChhobi" or "Add to Home Screen" to launch full-screen offline.'}
                </li>
              </ol>
            )}

            <div className="rounded-xl bg-[#F4F8F6] dark:bg-[#192821] px-3 py-2.5 flex items-center gap-2 text-xs text-[#146B3A] dark:text-[#4ADE80]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                {isBn
                  ? 'PWA ম্যানিফেস্ট, অফলাইন ক্যাশ ও আইকন প্রস্তুত'
                  : 'Manifest, Offline IndexedDB & App Icons Ready'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-[#0284C7] text-white text-sm font-semibold hover:bg-[#0369A1] transition-colors cursor-pointer"
            >
              {t.common.close}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
