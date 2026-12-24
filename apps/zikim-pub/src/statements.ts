/**
 * How customers see their own purchases.
 *
 * A purchase belongs to the seller who saved it and is private, so the customer can't read it, and
 * making it readable by everyone would show who drank what. Instead, each customer has one private
 * record of their own, a statement. Only they and the pub's admins can read it, and the seller's side
 * copies their purchases into it. The purchases stay the only source for totals and reports: a
 * customer could change their own copy, but nobody else ever uses it.
 *
 * Linked families work the same way: a second private record holds the relatives' purchases. Only pub
 * admins can write family records, except while the app is open for testing. Then anyone could add a
 * "family" with a stranger in it, so only families linked by the person running the app count.
 */
import { useEffect, useMemo, useRef } from 'react';
import { useCollection, type AppRecord, type Collection } from '@zikim/sdk';
import { openForTesting } from './access';
import {
  FAMILIES,
  FAMILY_STATEMENTS,
  MAX_RECORDS,
  PURCHASES,
  STATEMENTS,
  isFamilyStatement,
  validFamilies,
  validPurchases,
  type Family,
  type FamilyMember,
  type FamilyStatement,
  type Purchase,
  type Statement,
  type StatementEntry,
} from './data';
import type { Customer } from './logic';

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
type FamilyStatements = Pick<Collection<FamilyStatement>, 'list' | 'update'>;
type Families = Pick<Collection<Family>, 'list'>;

/** An empty statement, before the seller's side has filled it. */
export const newStatement = (customerId: string): Statement => ({
  customerId,
  entries: [],
  upTo: null,
  complete: true,
});

const entryOf = (data: Purchase, at: string): StatementEntry => ({
  at,
  lines: data.lines.map(({ name, priceAgorot, qty }) => ({ name, priceAgorot, qty })),
  voided: data.voided === true,
});

const latestChange = (records: AppRecord<Purchase>[]) =>
  records.reduce((last, r) => (r.updatedAt > last ? r.updatedAt : last), '');

/** A customer's purchases, newest first, as many as fit in one record. */
export function buildStatement(customerId: string, records: AppRecord<Purchase>[]): Statement {
  const sorted = [...records].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const entries: StatementEntry[] = [];
  let bytes = 0;
  for (const { data, createdAt } of sorted) {
    const entry = entryOf(data, createdAt);
    bytes += storedSize(entry);
    if (bytes > MAX_BYTES) break;
    entries.push(entry);
  }
  return {
    customerId,
    entries,
    upTo: latestChange(records),
    complete: entries.length === records.length && records.length < MAX_RECORDS,
  };
}

/** Anyone can write any ID in a record, so a statement counts only if its owner is the customer. */
const isGenuine = (record: AppRecord<Statement> | AppRecord<FamilyStatement>) =>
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

/** An empty copy: before it is filled, and after someone is unlinked. */
export const newFamilyStatement = (customerId: string): FamilyStatement => ({
  customerId,
  familyId: null,
  members: [],
  entries: [],
  upTo: null,
  complete: true,
});

/** The relatives of one person, like on the seller's page: only people who are still customers. */
function relativesOf(
  family: AppRecord<Family>,
  customerId: string,
  people: readonly Customer[],
): FamilyMember[] {
  return people
    .filter((p) => p.id !== customerId && family.data.customerIds.includes(p.id))
    .map(({ id, name, child, emoji }) => ({ id, name, child, emoji }));
}

/**
 * The relatives' purchases, newest first, as many as fit in one record. They share the room, so
 * everyone is complete back to the same moment.
 */
export function buildFamilyStatement(
  customerId: string,
  familyId: string,
  members: FamilyMember[],
  histories: ReadonlyMap<string, AppRecord<Purchase>[]>,
): FamilyStatement {
  const all = members
    .flatMap(({ id }, who) => (histories.get(id) ?? []).map((record) => ({ record, who })))
    .sort((a, b) => b.record.createdAt.localeCompare(a.record.createdAt));
  const entries: FamilyStatement['entries'] = [];
  let bytes = members.reduce(
    (sum, m) => sum + new TextEncoder().encode(JSON.stringify(m)).length + 60,
    0,
  );
  for (const { record, who } of all) {
    const entry = { ...entryOf(record.data, record.createdAt), who };
    bytes += storedSize(entry) + 16;
    if (bytes > MAX_BYTES) break;
    entries.push(entry);
  }
  return {
    customerId,
    familyId,
    members,
    entries,
    upTo: latestChange(all.map((a) => a.record)),
    complete:
      entries.length === all.length &&
      members.every(({ id }) => (histories.get(id)?.length ?? 0) < MAX_RECORDS),
  };
}

const isTrusted = (family: AppRecord<Family>) => !openForTesting || family.isMine;

type FamilyStore = {
  families: Families;
  familyStatements: FamilyStatements;
  purchases: Purchases;
};

/** Updates the family copies of these people and of everyone linked to them. */
export async function syncFamilies(
  { families, familyStatements, purchases }: FamilyStore,
  customerIds: readonly string[],
  people: readonly Customer[],
): Promise<void> {
  const all = validFamilies(await families.list({ limit: MAX_RECORDS }));
  const trusted = all.filter(isTrusted);
  const copiesOf = async (customerId: string) =>
    (await familyStatements.list({ where: { customerId } })).filter(isGenuine);

  // First, take purchases away from people who are no longer linked.
  for (const customerId of customerIds) {
    if (trusted.some((f) => f.data.customerIds.includes(customerId))) continue;
    for (const { id, data } of await copiesOf(customerId)) {
      if (data.familyId === null && isFamilyStatement(data)) continue;
      const linked = all.find((f) => f.id === data.familyId)?.data.customerIds ?? [];
      const stillLinked =
        isFamilyStatement(data) &&
        [customerId, ...data.members.map((m) => m.id)].every((id) => linked.includes(id));
      // Still linked, by someone else who is testing: their app keeps it up to date.
      if (!stillLinked) await familyStatements.update(id, newFamilyStatement(customerId));
    }
  }

  const touched = trusted.filter((f) => f.data.customerIds.some((id) => customerIds.includes(id)));
  for (const family of touched) {
    const ids = family.data.customerIds;
    const copies = (await Promise.all(ids.map(copiesOf))).flat();
    if (copies.length === 0) continue;
    const histories = new Map(
      await Promise.all(
        ids.map(async (customerId) => {
          const records = await purchases.list({ where: { customerId }, limit: MAX_RECORDS });
          return [customerId, validPurchases(records)] as const;
        }),
      ),
    );
    for (const { id, data } of copies) {
      const members = relativesOf(family, data.customerId, people);
      await familyStatements.update(
        id,
        buildFamilyStatement(data.customerId, family.id, members, histories),
      );
    }
  }
}

const sameMembers = (a: readonly FamilyMember[], b: readonly FamilyMember[]) =>
  a.length === b.length &&
  a.every((m) =>
    b.some((n) => m.id === n.id && m.name === n.name && m.child === n.child && m.emoji === n.emoji),
  );

/** Catches up on family copies that missed a purchase, a new link or an unlink. */
export async function syncAllFamilies(
  store: FamilyStore,
  people: readonly Customer[],
): Promise<void> {
  const copies = (await store.familyStatements.list({ limit: MAX_RECORDS })).filter(isGenuine);
  if (copies.length === 0) return;
  const [families, recent] = await Promise.all([
    store.families.list({ limit: MAX_RECORDS }),
    store.purchases.list({ limit: MAX_RECORDS }),
  ]);
  const trusted = validFamilies(families).filter(isTrusted);
  const behind = copies.filter(({ data }) => {
    if (!isFamilyStatement(data)) return true;
    const family = trusted.find((f) => f.data.customerIds.includes(data.customerId));
    if (!family) return data.familyId !== null;
    const members = relativesOf(family, data.customerId, people);
    return (
      data.familyId !== family.id ||
      !sameMembers(data.members, members) ||
      recent.some(
        (p) => p.updatedAt > (data.upTo ?? '') && members.some((m) => m.id === p.data.customerId),
      )
    );
  });
  if (behind.length === 0) return;
  await syncFamilies(store, [...new Set(behind.map((r) => r.data.customerId))], people);
}

export type StatementSync = {
  /** After a sale, a cancellation or a restore. */
  purchaseChanged: (customerId: string) => void;
  /** After linking or unlinking: everyone who was or is in the family. */
  familyChanged: (customerIds: readonly string[]) => void;
};

/**
 * For the seller's side. A failed copy never disturbs the sale: the purchase itself is saved, and
 * the copy is made again the next time the seller's side opens. `people` is null while the full
 * list of customers isn't known; families wait for it, so nobody drops out of a copy by mistake.
 */
export function useStatementSync(people: readonly Customer[] | null): StatementSync {
  const statements = useCollection<Statement>(STATEMENTS);
  const purchases = useCollection<Purchase>(PURCHASES);
  const families = useCollection<Family>(FAMILIES);
  const familyStatements = useCollection<FamilyStatement>(FAMILY_STATEMENTS);
  const store = useMemo(
    () => ({ families, familyStatements, purchases }),
    [families, familyStatements, purchases],
  );

  useEffect(() => {
    syncAll(statements, purchases).catch(() => undefined);
  }, [statements, purchases]);

  const caughtUp = useRef(false);
  useEffect(() => {
    if (!people || caughtUp.current) return;
    caughtUp.current = true;
    syncAllFamilies(store, people).catch(() => undefined);
  }, [store, people]);

  return useMemo(() => {
    const familyChanged = (ids: readonly string[]) => {
      if (people) syncFamilies(store, ids, people).catch(() => undefined);
    };
    return {
      familyChanged,
      purchaseChanged: (customerId) => {
        syncCustomer(statements, purchases, customerId).catch(() => undefined);
        familyChanged([customerId]);
      },
    };
  }, [statements, purchases, store, people]);
}
