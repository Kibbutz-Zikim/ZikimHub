/** Languages every screen must support (ADR 0008). Hebrew is the default. */
export const SUPPORTED_LOCALES = ['he', 'en', 'es', 'pt'] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'he';

/** Each language's own name, shown in the language picker so people recognise their language. */
export const LOCALE_NATIVE_NAMES: Record<Locale, string> = {
  he: 'עברית',
  en: 'English',
  es: 'Español',
  pt: 'Português',
};

const RTL_LOCALES: ReadonlySet<Locale> = new Set<Locale>(['he']);

export type Direction = 'rtl' | 'ltr';

export function directionOf(locale: Locale): Direction {
  return RTL_LOCALES.has(locale) ? 'rtl' : 'ltr';
}

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

/** A text translated into every supported language, e.g. an app name in its manifest. */
export type LocalizedText = Record<Locale, string>;
