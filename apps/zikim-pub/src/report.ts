/** The purchases report: which purchases are in it, and what each customer owes in total. */
import type { AppRecord, Collection } from '@zikim/sdk';
import { MAX_RECORDS, validPurchases, type Purchase } from './data';
import { customerCode, totalOf, type Customer } from './logic';

/** The longest report. Busy pubs are loaded one day at a time, so this also limits requests. */
export const MAX_DAYS = 366;
/** How many days to ask for at the same time. */
const AT_ONCE = 8;

/** A local calendar day as "2026-12-24", the format of a date field. */
export function dayOf(date: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** Midnight at the start of a day, in local time. */
export function startOf(day: string): Date {
  return new Date(`${day}T00:00:00`);
}

/** Every day from `from` to `to`, with one more on each side when `around` is 1. */
export function daysBetween(from: string, to: string, around = 0): string[] {
  const days: string[] = [];
  const date = startOf(from);
  date.setDate(date.getDate() - around);
  const last = startOf(to);
  last.setDate(last.getDate() + around);
  for (; date <= last; date.setDate(date.getDate() + 1)) days.push(dayOf(date));
  return days;
}

/** The same day a month earlier, or that month's last day (31 March gives 28 February). */
export function monthBefore(day: string): string {
  const date = startOf(day);
  const dayOfMonth = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() - 1);
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(dayOfMonth, lastDay));
  return dayOf(date);
}

export type RangeProblem = 'missing' | 'order' | 'tooLong';

export function rangeProblem(from: string, to: string): RangeProblem | null {
  if (Number.isNaN(startOf(from).getTime()) || Number.isNaN(startOf(to).getTime())) {
    return 'missing';
  }
  if (from > to) return 'order';
  const days = (startOf(to).getTime() - startOf(from).getTime()) / 86_400_000;
  return days >= MAX_DAYS ? 'tooLong' : null;
}

/**
 * All purchases in a range of days, oldest first. One request returns at most 500 records, so when the
 * newest 500 don't reach back far enough, each day is asked for separately. `complete` is false if
 * even that may have missed some.
 */
export async function loadPurchases(
  collection: Pick<Collection<Purchase>, 'list'>,
  from: string,
  to: string,
): Promise<{ records: AppRecord<Purchase>[]; complete: boolean }> {
  const found = new Map<string, AppRecord<Purchase>>();
  const keep = (records: AppRecord<Purchase>[]) => {
    for (const record of validPurchases(records)) found.set(record.id, record);
  };

  const newest = await collection.list({ limit: MAX_RECORDS });
  keep(newest);
  let complete = true;
  const reachesBack =
    newest.length < MAX_RECORDS || dayOf(new Date(newest.at(-1)!.createdAt)) < from;
  if (!reachesBack) {
    // One day extra on each side, in case the seller's clock differs from the server's.
    const days = daysBetween(from, to, 1);
    for (let i = 0; i < days.length; i += AT_ONCE) {
      const lists = await Promise.all(
        days
          .slice(i, i + AT_ONCE)
          .map((day) => collection.list({ where: { day }, limit: MAX_RECORDS })),
      );
      for (const list of lists) {
        keep(list);
        if (list.length >= MAX_RECORDS) complete = false;
      }
    }
  }

  const records = [...found.values()]
    .filter((record) => {
      const day = dayOf(new Date(record.createdAt));
      return day >= from && day <= to;
    })
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return { records, complete };
}

export type ReportRow = {
  customerId: string;
  name: string;
  /** Tells apart two people with the same name. */
  code: string;
  /** Has charge approval now. */
  canBeCharged: boolean;
  count: number;
  totalAgorot: number;
};
export type Report = {
  customers: ReportRow[];
  purchases: {
    at: Date;
    name: string;
    code: string;
    items: Purchase['lines'];
    totalAgorot: number;
    /** Who recorded it, or null if they left. */
    soldBy: string | null;
  }[];
  totalAgorot: number;
};

/** Cancelled purchases are left out. Someone no longer on the list keeps the name saved with the sale. */
export function buildReport(
  records: AppRecord<Purchase>[],
  customers: readonly Customer[],
  locale: string,
  unknownName: string,
): Report {
  const known = new Map(customers.map((c) => [c.id, c]));
  const rows = new Map<string, ReportRow>();
  const purchases: Report['purchases'] = [];
  for (const { data, createdAt, ownerName } of records) {
    if (data.voided) continue;
    const name = known.get(data.customerId)?.name ?? (data.customerName || unknownName);
    const totalAgorot = totalOf(data.lines);
    const code = customerCode(data.customerId);
    purchases.push({
      at: new Date(createdAt),
      name,
      code,
      items: data.lines,
      totalAgorot,
      soldBy: ownerName,
    });
    const row = rows.get(data.customerId) ?? {
      customerId: data.customerId,
      name,
      code,
      canBeCharged: known.get(data.customerId)?.canBeCharged === true,
      count: 0,
      totalAgorot: 0,
    };
    row.count += 1;
    row.totalAgorot += totalAgorot;
    rows.set(data.customerId, row);
  }
  return {
    customers: [...rows.values()].sort(
      (a, b) => a.name.localeCompare(b.name, locale) || a.code.localeCompare(b.code),
    ),
    purchases,
    totalAgorot: purchases.reduce((sum, p) => sum + p.totalAgorot, 0),
  };
}
