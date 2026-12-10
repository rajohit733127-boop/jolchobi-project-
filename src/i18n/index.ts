import {en, type TranslationDict} from './en';
import {bn} from './bn';

export type Language = 'en' | 'bn';

export const translations: Record<Language, TranslationDict> = {
  en,
  bn,
};

export function formatLocalizedDate(isoDate: string, lang: Language): string {
  if (!isoDate) return '—';
  const parsed = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00` : isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat(lang === 'bn' ? 'bn-IN' : 'en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function formatRainfallValue(mm: number, unit: 'mm' | 'in', lang: Language): string {
  const value = unit === 'in' ? mm / 25.4 : mm;
  const formatted = value.toLocaleString(lang === 'bn' ? 'bn-IN' : 'en-IN', {
    minimumFractionDigits: unit === 'in' ? 2 : 1,
    maximumFractionDigits: unit === 'in' ? 2 : 1,
  });
  const suffix = unit === 'in' ? (lang === 'bn' ? 'ইঞ্চি' : 'in') : (lang === 'bn' ? 'মিমি' : 'mm');
  return `${formatted} ${suffix}`;
}

export type {TranslationDict};
