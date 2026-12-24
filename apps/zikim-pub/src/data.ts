/**
 * What the pub saves. Collection names and record types live here, so the screens stay simple.
 * Only `products` is readable by all members; the rest is added as `private` (pub admins).
 */
import type { AppRecord } from '@zikim/sdk';

export const PRODUCTS = 'products';
export const CUSTOMERS = 'customers';
export const FAMILIES = 'families';
export const PURCHASES = 'purchases';
export const STATEMENTS = 'statements';

/** The most records the SDK returns for one list. */
export const MAX_RECORDS = 500;

export type Product = {
  name: string;
  /** Whole agorot, so sums are exact. */
  priceAgorot: number;
  emoji: string;
  /** 18+: can't be sold to a child. */
  adultsOnly: boolean;
  /** False hides it from the sale screen. Products are never deleted. */
  active: boolean;
};

export type CustomerData = { name: string; child: boolean };

/** People who are shown together. Each keeps their own purchases. */
export type Family = { customerIds: string[] };

/** The name and price are copied at the time of sale, so later changes don't rewrite history. */
export type PurchaseLine = { productId: string; name: string; priceAgorot: number; qty: number };

export type Purchase = {
  customerId: string;
  /** Keeps the purchase readable if the customer's charge approval ends. Never their number. */
  customerName: string;
  /** The local day of the sale ("2026-12-24"), so a report can load one day at a time. */
  day: string;
  lines: PurchaseLine[];
  voided: boolean;
};

// Any member can technically add a record to any collection, so skip ones that don't fit.
const isText = (v: unknown): v is string => typeof v === 'string' && v !== '';
const isCount = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0;

export const validProducts = (records: AppRecord<Product>[]) =>
  records.filter(({ data }) => isText(data.name) && isCount(data.priceAgorot));

export const validCustomers = (records: AppRecord<CustomerData>[]) =>
  records.filter(({ data }) => isText(data.name));

export const validFamilies = (records: AppRecord<Family>[]) =>
  records.filter(({ data }) => Array.isArray(data.customerIds) && data.customerIds.every(isText));

export const validPurchases = (records: AppRecord<Purchase>[]) =>
  records.filter(
    ({ data }) =>
      Array.isArray(data.lines) &&
      data.lines.every((l) => isText(l?.name) && isCount(l.priceAgorot) && isCount(l.qty)),
  );

export type StatementEntry = {
  /** ISO timestamp of the purchase. */
  at: string;
  lines: Pick<PurchaseLine, 'name' | 'priceAgorot' | 'qty'>[];
  voided: boolean;
};

/** A customer's own copy of their purchases. See statements.ts for why it exists. */
export type Statement = {
  customerId: string;
  /** Newest first. */
  entries: StatementEntry[];
  /** The latest change it includes, or null until the seller's side filled it. */
  upTo: string | null;
  /** False when older purchases didn't fit. */
  complete: boolean;
};
