/**
 * What the pub saves. Collection names and record types live here, so the screens stay simple.
 * Only `products` is readable by all members; the rest is added as `private` (pub admins).
 */
import type { AppRecord } from '@zikim/sdk';
import { openForTesting } from './access';

/** Only pub admins can write these: the database refuses anyone else (ADR 0019). */
const adminOnly = (name: string) => (openForTesting ? name : `admin-${name}`);
export const PRODUCTS = adminOnly('products');
export const CUSTOMERS = adminOnly('customers');
export const FAMILIES = adminOnly('families');
export const PURCHASES = adminOnly('purchases');

/** Each customer owns these themselves, so they can't be admin-only. */
export const STATEMENTS = 'statements';
export const FAMILY_STATEMENTS = 'family-statements';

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

// A record can hold anything, so skip ones that don't fit instead of crashing a screen or the report.
const isText = (v: unknown): v is string => typeof v === 'string' && v !== '';
const isCount = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0;
const isFlag = (v: unknown): v is boolean => typeof v === 'boolean';
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

export const validProducts = (records: AppRecord<Product>[]) =>
  records.filter(
    ({ data }) =>
      isText(data.name) &&
      isCount(data.priceAgorot) &&
      isText(data.emoji) &&
      isFlag(data.adultsOnly) &&
      isFlag(data.active),
  );

export const validCustomers = (records: AppRecord<CustomerData>[]) =>
  records.filter(({ data }) => isText(data.name) && isFlag(data.child));

export const validFamilies = (records: AppRecord<Family>[]) =>
  records.filter(({ data }) => Array.isArray(data.customerIds) && data.customerIds.every(isText));

const isLine = (line: unknown) =>
  isObject(line) && isText(line.name) && isCount(line.priceAgorot) && isCount(line.qty);

export const validPurchases = (records: AppRecord<Purchase>[]) =>
  records.filter(
    ({ data }) =>
      isText(data.customerId) &&
      // Missing in the earliest records; the report then says "unknown".
      (data.customerName === undefined || typeof data.customerName === 'string') &&
      isFlag(data.voided) &&
      Array.isArray(data.lines) &&
      data.lines.every(isLine),
  );

const isEntry = (entry: unknown) =>
  isObject(entry) &&
  isText(entry.at) &&
  !Number.isNaN(Date.parse(entry.at)) &&
  isFlag(entry.voided) &&
  Array.isArray(entry.lines) &&
  entry.lines.every(isLine);

/** Customers own their copies and could change them, so these are checked too. */
export const isStatement = (data: Partial<Statement>) =>
  Array.isArray(data.entries) && data.entries.every(isEntry);

export const isFamilyStatement = (data: Partial<FamilyStatement>) =>
  isStatement(data) &&
  Array.isArray(data.members) &&
  data.members.every((m: unknown) => isObject(m) && isText(m.id) && isText(m.name));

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

export type FamilyMember = { id: string; name: string; child: boolean; emoji: string | null };

/** A customer's copy of their relatives' purchases. Empty for someone without a linked family. */
export type FamilyStatement = {
  customerId: string;
  /** The family record it was made from, so a copy whose link is gone can be found and emptied. */
  familyId: string | null;
  /** The relatives, without the customer. */
  members: FamilyMember[];
  /** Everyone's together, newest first. `who` is a place in `members`. */
  entries: (StatementEntry & { who: number })[];
  upTo: string | null;
  /** False when older purchases didn't fit. What is missing is older than the last entry. */
  complete: boolean;
};
