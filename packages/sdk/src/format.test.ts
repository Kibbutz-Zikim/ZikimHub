import { describe, expect, it } from 'vitest';
import { formatRelative } from './format';
import { SUPPORTED_LOCALES } from './locales';

describe('formatRelative', () => {
  it('leaves out the digit Hebrew data adds after words', () => {
    expect(formatRelative('he', -1, 'hour')).toBe('לפני שעה');
    expect(formatRelative('he', -2, 'hour')).toBe('לפני שעתיים');
    expect(formatRelative('he', 1, 'minute')).toBe('בעוד דקה');
  });

  it('keeps numbers that carry the meaning', () => {
    expect(formatRelative('he', -11, 'day')).toContain('11');
    expect(formatRelative('en', -2, 'hour')).toBe('2 hours ago');
  });

  it('never shows a bracketed digit in any language', () => {
    const units = ['second', 'minute', 'hour', 'day', 'week', 'month', 'quarter', 'year'] as const;
    for (const locale of SUPPORTED_LOCALES)
      for (const unit of units)
        for (const value of [-12, -2, -1, 0, 1, 2, 12])
          expect(formatRelative(locale, value, unit)).not.toMatch(/\(/);
  });
});
