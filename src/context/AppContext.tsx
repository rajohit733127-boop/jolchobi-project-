import React, {createContext, useCallback, useContext, useEffect, useMemo, useState} from 'react';
import {useLiveQuery} from 'dexie-react-hooks';
import {db} from '../db/database';
import {getSetting, setSetting} from '../db/services';
import {translations, type Language, type TranslationDict} from '../i18n';
import type {RainfallUnit} from '../types/models';

export type ThemeMode = 'light' | 'dark';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error' | 'info';
}

interface AppContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: TranslationDict;
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  rainfallUnit: RainfallUnit;
  setRainfallUnit: (unit: RainfallUnit) => void;
  showSampleData: boolean;
  setShowSampleData: (show: boolean) => void;
  lastBackupAt: string | null;
  backupRecommended: boolean;
  toast: ToastMessage | null;
  notify: (text: string, tone?: 'success' | 'error' | 'info') => void;
  dismissToast: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function readInitialLocal<T extends string>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(`jc_${key}`);
    return (v as T) || fallback;
  } catch {
    return fallback;
  }
}

export const AppProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [lang, setLangState] = useState<Language>(() => readInitialLocal<Language>('lang', 'en'));
  const [theme, setThemeState] = useState<ThemeMode>(() => readInitialLocal<ThemeMode>('theme', 'light'));
  const [rainfallUnit, setRainfallUnitState] = useState<RainfallUnit>(() =>
    readInitialLocal<RainfallUnit>('rainfallUnit', 'mm')
  );
  const [showSampleData, setShowSampleDataState] = useState<boolean>(
    () => readInitialLocal<string>('showSampleData', 'false') === 'true'
  );
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Hydrate settings from IndexedDB
  useEffect(() => {
    let active = true;
    (async () => {
      const [dbLang, dbTheme, dbUnit, dbSample] = await Promise.all([
        getSetting('lang'),
        getSetting('theme'),
        getSetting('rainfallUnit'),
        getSetting('showSampleData'),
      ]);
      if (!active) return;
      if (dbLang === 'en' || dbLang === 'bn') setLangState(dbLang);
      if (dbTheme === 'light' || dbTheme === 'dark') setThemeState(dbTheme);
      if (dbUnit === 'mm' || dbUnit === 'in') setRainfallUnitState(dbUnit);
      if (dbSample === 'true' || dbSample === 'false') setShowSampleDataState(dbSample === 'true');
    })();
    return () => {
      active = false;
    };
  }, []);

  // Sync theme to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('jc_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  // Sync language to <html lang>
  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem('jc_lang', lang);
    } catch {
      // ignore
    }
  }, [lang]);

  // Live query for backup recommendation status
  const backupMeta = useLiveQuery(async () => {
    const [lastBackupRow, lastModRow, realRainCount, realCropCount, realObsCount, sampleSettingRow] =
      await Promise.all([
        db.settings.get('lastBackupAt'),
        db.settings.get('lastModifiedAt'),
        db.rainfallRecords.filter((r) => !r.isSample).count(),
        db.cropRecords.filter((r) => !r.isSample).count(),
        db.fieldObservations.filter((r) => !r.isSample).count(),
        db.settings.get('showSampleData'),
      ]);
    const hasReal = realRainCount + realCropCount + realObsCount > 0;
    const lastBackupAt = lastBackupRow?.value ?? null;
    const lastModifiedAt = lastModRow?.value ?? null;
    const backupRecommended =
      hasReal && (!lastBackupAt || (!!lastModifiedAt && lastModifiedAt > lastBackupAt));
    return {
      lastBackupAt,
      backupRecommended,
      dbShowSample: sampleSettingRow?.value,
    };
  }, []);

  useEffect(() => {
    if (backupMeta?.dbShowSample === 'true' || backupMeta?.dbShowSample === 'false') {
      const next = backupMeta.dbShowSample === 'true';
      setShowSampleDataState(next);
      try {
        localStorage.setItem('jc_showSampleData', String(next));
      } catch {
        // ignore
      }
    }
  }, [backupMeta?.dbShowSample]);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    setSetting('lang', next).catch(() => {});
  }, []);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
    setSetting('theme', next).catch(() => {});
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      setSetting('theme', next).catch(() => {});
      return next;
    });
  }, []);

  const setRainfallUnit = useCallback((unit: RainfallUnit) => {
    setRainfallUnitState(unit);
    try {
      localStorage.setItem('jc_rainfallUnit', unit);
    } catch {
      // ignore
    }
    setSetting('rainfallUnit', unit).catch(() => {});
  }, []);

  const setShowSampleData = useCallback((show: boolean) => {
    setShowSampleDataState(show);
    try {
      localStorage.setItem('jc_showSampleData', String(show));
    } catch {
      // ignore
    }
    setSetting('showSampleData', String(show)).catch(() => {});
  }, []);

  const notify = useCallback((text: string, tone: 'success' | 'error' | 'info' = 'success') => {
    setToast({id: Date.now(), text, tone});
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const value = useMemo<AppContextValue>(
    () => ({
      lang,
      setLang,
      t: translations[lang],
      theme,
      setTheme,
      toggleTheme,
      rainfallUnit,
      setRainfallUnit,
      showSampleData,
      setShowSampleData,
      lastBackupAt: backupMeta?.lastBackupAt ?? null,
      backupRecommended: backupMeta?.backupRecommended ?? false,
      toast,
      notify,
      dismissToast,
    }),
    [
      lang,
      setLang,
      theme,
      setTheme,
      toggleTheme,
      rainfallUnit,
      setRainfallUnit,
      showSampleData,
      setShowSampleData,
      backupMeta,
      toast,
      notify,
      dismissToast,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
