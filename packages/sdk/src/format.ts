import type { Locale } from './locales';
import { useSettings } from './settings';

/** "yesterday", "in 3 days". Hebrew data adds the digit to some words, "לפני שעה (1)": drop it. */
export function formatRelative(locale: Locale, value: number, unit: Intl.RelativeTimeFormatUnit) {
  const text = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(value, unit);
  return locale === 'he' ? text.replace(/\s*\([12]\)$/, '') : text;
}

/** Locale-aware formatting. Never format dates or numbers by hand (ADR 0008). */
export function useFormat() {
  const { locale } = useSettings();
  return {
    date: (value: Date | number, options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' }) =>
      new Intl.DateTimeFormat(locale, options).format(value),
    time: (value: Date | number, options: Intl.DateTimeFormatOptions = { timeStyle: 'short' }) =>
      new Intl.DateTimeFormat(locale, options).format(value),
    number: (value: number, options?: Intl.NumberFormatOptions) =>
      new Intl.NumberFormat(locale, options).format(value),
    relative: (value: number, unit: Intl.RelativeTimeFormatUnit) =>
      formatRelative(locale, value, unit),
  };
}
