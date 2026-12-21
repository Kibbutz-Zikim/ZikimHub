import type { Locale } from '@zikim/sdk';

/**
 * SDK proposal candidate: the same formatter `useFormat()` returns, but for a locale you choose.
 *
 * `useFormat()` always formats in the resident's language. The tour needs every language side by
 * side, so this mirrors `useFormat()` (same defaults, same `numeric: 'auto'`) with an explicit
 * locale. If the SDK gains `useFormat(locale?)` or `formatterFor(locale)`, delete this file and
 * import that instead.
 */
export function formatterFor(locale: Locale) {
  return {
    date: (value: Date | number, options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' }) =>
      new Intl.DateTimeFormat(locale, options).format(value),
    time: (value: Date | number, options: Intl.DateTimeFormatOptions = { timeStyle: 'short' }) =>
      new Intl.DateTimeFormat(locale, options).format(value),
    number: (value: number, options?: Intl.NumberFormatOptions) =>
      new Intl.NumberFormat(locale, options).format(value),
    relative: (value: number, unit: Intl.RelativeTimeFormatUnit) =>
      new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(value, unit),
  };
}

export type Formatter = ReturnType<typeof formatterFor>;
