import { describe, expect, it } from 'vitest';
import type { AppRecord, ListOptions } from '@zikim/sdk';
import type { Purchase } from '../src/data';
import { buildReport, dayOf, daysBetween, loadPurchases, rangeProblem } from '../src/report';
import { createXlsx } from '../src/shared-candidate/xlsx';

/** A purchase of ₪10 at noon on a day. */
function purchase(id: string, day: string, over: Partial<Purchase> = {}): AppRecord<Purchase> {
  const at = new Date(`${day}T12:00:00`).toISOString();
  return {
    id,
    data: {
      customerId: 'a',
      customerName: 'Saved name',
      day,
      lines: [{ productId: 'p', name: 'Juice', priceAgorot: 1000, qty: 1 }],
      voided: false,
      ...over,
    },
    ownerId: 'u1',
    ownerName: 'Tester',
    isMine: true,
    visibility: 'private',
    createdAt: at,
    updatedAt: at,
  };
}

/** Behaves like the hub: newest first, at most 500 at a time. */
function store(all: AppRecord<Purchase>[]) {
  const asked: ListOptions[] = [];
  return {
    asked,
    list: async (options: ListOptions = {}) => {
      asked.push(options);
      return all
        .filter((r) => !options.where || r.data.day === options.where.day)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, options.limit ?? 100);
    },
  };
}

describe('dates', () => {
  it('uses local calendar days', () => {
    expect(dayOf(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(daysBetween('2026-12-30', '2027-01-02')).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
    // Across both clock changes in Israel.
    expect(daysBetween('2026-01-01', '2026-12-31')).toHaveLength(365);
  });

  it('checks the range', () => {
    expect(rangeProblem('2026-12-01', '2026-12-01')).toBeNull();
    expect(rangeProblem('', '2026-12-01')).toBe('missing');
    expect(rangeProblem('2026-12-02', '2026-12-01')).toBe('order');
    expect(rangeProblem('2026-01-01', '2026-12-31')).toBeNull();
    expect(rangeProblem('2025-01-01', '2026-12-31')).toBe('tooLong');
  });
});

describe('loading purchases', () => {
  it('includes the first and last day, and nothing outside', async () => {
    const days = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'];
    const hub = store(days.map((day) => purchase(day, day)));
    const { records, complete } = await loadPurchases(hub, '2026-12-02', '2026-12-03');
    expect(records.map((r) => r.id)).toEqual(['2026-12-02', '2026-12-03']);
    expect(complete).toBe(true);
    expect(hub.asked).toHaveLength(1);
  });

  it('finds everything when there are more than 500 purchases', async () => {
    const all = daysBetween('2026-10-01', '2026-10-10').flatMap((day) =>
      Array.from({ length: 120 }, (_, i) => purchase(`${day}-${i}`, day)),
    );
    const { records, complete } = await loadPurchases(store(all), '2026-10-01', '2026-10-10');
    expect(records).toHaveLength(1200);
    expect(complete).toBe(true);
  });

  it('says when one day has too many to load', async () => {
    const all = Array.from({ length: 501 }, (_, i) => purchase(String(i), '2026-10-01'));
    expect((await loadPurchases(store(all), '2026-10-01', '2026-10-01')).complete).toBe(false);
  });
});

it('adds up each customer, skips cancelled ones and keeps names of people who left', () => {
  const report = buildReport(
    [
      purchase('1', '2026-12-01'),
      purchase('2', '2026-12-02'),
      purchase('3', '2026-12-02', { voided: true }),
      purchase('4', '2026-12-03', { customerId: 'gone', customerName: 'Left' }),
    ],
    [{ id: 'a', name: 'Anise', child: false, emoji: null, canBeCharged: true }],
    'en',
    'Unknown',
  );
  expect(report.customers).toEqual([
    { customerId: 'a', name: 'Anise', code: 'A', canBeCharged: true, count: 2, totalAgorot: 2000 },
    {
      customerId: 'gone',
      name: 'Left',
      code: 'GONE',
      canBeCharged: false,
      count: 1,
      totalAgorot: 1000,
    },
  ]);
  expect(report.totalAgorot).toBe(3000);
  expect(report.purchases).toHaveLength(3);
  expect(report.purchases[0]).toMatchObject({ code: 'A', soldBy: 'Tester' });
});

it('writes text as text, escaped, and dates as Excel days', () => {
  const text = new TextDecoder().decode(
    createXlsx([
      {
        name: 'A/B',
        rightToLeft: true,
        widths: [10],
        rows: [
          [{ value: '=1+1 <b> & "x"' }, { value: new Date(2026, 11, 24, 12), style: 'dateTime' }],
          [null, { value: 8.5, style: 'money' }],
        ],
      },
    ]),
  );
  expect(text).toContain('t="inlineStr"><is><t xml:space="preserve">=1+1 &lt;b&gt; &amp; &quot;x');
  expect(text).not.toContain('<f>');
  expect(text).toContain('<c r="B1" s="6"><v>46380.5</v></c>');
  expect(text).toContain('<c r="B2" s="3"><v>8.5</v></c>');
  expect(text).toContain('rightToLeft="1"');
  expect(text).toContain('sheet name="A B"');
});
