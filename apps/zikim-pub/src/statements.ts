/**
 * How customers see their own purchases.
 *
 * A purchase belongs to the seller who saved it and is private, so the customer can't read it, and
 * making it readable by everyone would show who drank what. Instead, each customer has one private
 * record of their own, a statement. Only they and the pub's admins can read it, and the seller's side
 * copies their purchases into it. The purchases stay the only source for totals and reports: a
 * customer could change their own copy, but nobody else ever uses it.
 */
import { useCallback, useEffect } from 'react';
import { useCollection, type AppRecord, type Collection } from '@zikim/sdk';
import {
  MAX_RECORDS,
  PURCHASES,
  STATEMENTS,
  validPurchases,
  type Purchase,
  type Statement,
  type StatementEntry,
} from './data';

/** Below the database's limit of 16,384 bytes per record. */
const MAX_BYTES = 14_000;

/**
 * About how much room a purchase takes in the database, on the high side. The database stores JSON in
 * its own format, where every field and number takes more room than its text.
 */
function storedSize(entry: StatementEntry): number {
  const text = new TextEncoder().encode(JSON.stringify(entry)).length;
  return text + 60 + entry.lines.length * 48;
}

type Purchases = Pick<Collection<Purchase>, 'list'>;
type Statements = Pick<Collection<Statement>, 'list' | 'update'>;

/** An empty statement, before the seller's side has filled it. */
export const newStatement = (customerId: string): Statement => ({
  customerId,
  entries: [],
  upTo: null,
  complete: true,
});

/** A customer's purchases, newest first, as many as fit in one record. */
export function buildStatement(customerId: string, records: AppRecord<Purchase>[]): Statement {
  const sorted = [...records].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const entries: StatementEntry[] = [];
  let bytes = 0;
  for (const { data, createdAt } of sorted) {
    const entry: StatementEntry = {
      at: createdAt,
      lines: data.lines.map(({ name, priceAgorot, qty }) => ({ name, priceAgorot, qty })),
      voided: data.voided === true,
    };
    bytes += storedSize(entry);
    if (bytes > MAX_BYTES) break;
    entries.push(entry);
  }
  return {
    customerId,
    entries,
    upTo: records.reduce((last, r) => (r.updatedAt > last ? r.updatedAt : last), ''),
    complete: entries.length === records.length && records.length < MAX_RECORDS,
  };
}

/** Anyone can write any ID in a record, so a statement counts only if its owner is the customer. */
const isGenuine = (record: AppRecord<Statement>) =>
  record.ownerId !== null && record.ownerId === record.data.customerId;

/** Copies one customer's purchases to their statement, if they have opened the app before. */
export async function syncCustomer(
  statements: Statements,
  purchases: Purchases,
  customerId: string,
): Promise<void> {
  const own = (await statements.list({ where: { customerId } })).filter(isGenuine);
  if (own.length === 0) return;
  const records = validPurchases(
    await purchases.list({ where: { customerId }, limit: MAX_RECORDS }),
  );
  const next = buildStatement(customerId, records);
  for (const { id } of own) await statements.update(id, next);
}

/** Fills new statements, and catches up on any that missed a purchase or a cancellation. */
export async function syncAll(statements: Statements, purchases: Purchases): Promise<void> {
  const all = (await statements.list({ limit: MAX_RECORDS })).filter(isGenuine);
  if (all.length === 0) return;
  const lastChange = new Map<string, string>();
  for (const { data, updatedAt } of await purchases.list({ limit: MAX_RECORDS })) {
    if (updatedAt > (lastChange.get(data.customerId) ?? '')) {
      lastChange.set(data.customerId, updatedAt);
    }
  }
  const behind = all.filter(
    ({ data }) => data.upTo === null || (lastChange.get(data.customerId) ?? '') > data.upTo,
  );
  for (const customerId of new Set(behind.map((r) => r.data.customerId))) {
    await syncCustomer(statements, purchases, customerId);
  }
}

/**
 * For the seller's side. A failed copy never disturbs the sale: the purchase itself is saved, and
 * the copy is made again the next time the seller's side opens.
 */
export function useStatementSync(): (customerId: string) => Promise<void> {
  const statements = useCollection<Statement>(STATEMENTS);
  const purchases = useCollection<Purchase>(PURCHASES);
  return useCallback(
    (customerId) => syncCustomer(statements, purchases, customerId).catch(() => undefined),
    [statements, purchases],
  );
}

export function useSyncAllOnOpen(): void {
  const statements = useCollection<Statement>(STATEMENTS);
  const purchases = useCollection<Purchase>(PURCHASES);
  useEffect(() => {
    syncAll(statements, purchases).catch(() => undefined);
  }, [statements, purchases]);
}
