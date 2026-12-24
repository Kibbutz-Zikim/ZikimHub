/** The pub's rules, without any screens: prices, the cart, 18+ and families. */
import type { Family, Product, PurchaseLine } from './data';

export type Customer = {
  id: string;
  name: string;
  child: boolean;
  /** The picture they chose in the hub, if any. */
  emoji: string | null;
  /** Has charge approval in the hub. False for people added by hand. */
  canBeCharged: boolean;
  /** Set only when someone else has the same name, to tell them apart. */
  code?: string;
};

/** A short code for a person, the same everywhere in the app and in the report. Not a charge number. */
export const customerCode = (id: string) => id.replaceAll('-', '').slice(-6).toUpperCase();

/** Gives a code to people who share a name. */
export function tellApart(customers: readonly Customer[]): Customer[] {
  const count = new Map<string, number>();
  for (const { name } of customers) count.set(name, (count.get(name) ?? 0) + 1);
  return customers.map((c) => (count.get(c.name)! > 1 ? { ...c, code: customerCode(c.id) } : c));
}

/** The part of a record the rules need. */
type Row<T> = { id: string; data: T };

/** How many of each product: product ID to quantity. */
export type Cart = Readonly<Record<string, number>>;

/** Shekels as typed ("12", "12.5", "12,50") to whole agorot, or null if it isn't a price. */
export function parsePrice(text: string): number | null {
  const match = /^(\d{1,5})(?:[.,](\d{1,2}))?$/.exec(text.trim());
  if (!match) return null;
  const agorot = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return agorot > 0 ? agorot : null;
}

/** A saved price as text for the price field. */
export function priceText(agorot: number): string {
  return agorot % 100 === 0 ? String(agorot / 100) : (agorot / 100).toFixed(2);
}

/** 18+ products can't be sold to a child. */
export function isBlocked(product: Product, customer: Customer | null): boolean {
  return product.adultsOnly && customer?.child === true;
}

/** What will be saved: only products on sale that this customer may buy. */
export function cartLines(
  cart: Cart,
  products: readonly Row<Product>[],
  customer: Customer | null,
): PurchaseLine[] {
  return products
    .filter(({ id, data }) => (cart[id] ?? 0) > 0 && data.active && !isBlocked(data, customer))
    .map(({ id, data }) => ({
      productId: id,
      name: data.name,
      priceAgorot: data.priceAgorot,
      qty: cart[id]!,
    }));
}

export function totalOf(lines: readonly Pick<PurchaseLine, 'priceAgorot' | 'qty'>[]): number {
  return lines.reduce((sum, line) => sum + line.priceAgorot * line.qty, 0);
}

/** The sum of purchases that weren't cancelled. */
export function sumPurchases(
  purchases: readonly { lines: Pick<PurchaseLine, 'priceAgorot' | 'qty'>[]; voided: boolean }[],
): number {
  return purchases.reduce((sum, p) => sum + (p.voided ? 0 : totalOf(p.lines)), 0);
}

export function familyOf(families: readonly Row<Family>[], customerId: string) {
  return families.find((f) => f.data.customerIds.includes(customerId));
}

export type FamilyChange =
  | { kind: 'add'; customerIds: string[] }
  | { kind: 'update'; id: string; customerIds: string[] }
  | { kind: 'remove'; id: string };

/** How to link two people. Null when it can't be done: a person has at most one family. */
export function linkChange(
  families: readonly Row<Family>[],
  a: string,
  b: string,
): FamilyChange | null {
  const [familyA, familyB] = [familyOf(families, a), familyOf(families, b)];
  if (a === b || (familyA && familyB)) return null;
  const family = familyA ?? familyB;
  if (!family) return { kind: 'add', customerIds: [a, b] };
  return {
    kind: 'update',
    id: family.id,
    customerIds: [...family.data.customerIds, familyA ? b : a],
  };
}

/** Who can be linked to this person. */
export function linkCandidates(
  families: readonly Row<Family>[],
  customers: readonly Customer[],
  customerId: string,
): Customer[] {
  return customers.filter((c) => linkChange(families, customerId, c.id) !== null);
}

/** How to take a person out of their family. A family of one is removed. */
export function unlinkChange(
  families: readonly Row<Family>[],
  customerId: string,
): FamilyChange | null {
  const family = familyOf(families, customerId);
  if (!family) return null;
  const customerIds = family.data.customerIds.filter((id) => id !== customerId);
  return customerIds.length < 2
    ? { kind: 'remove', id: family.id }
    : { kind: 'update', id: family.id, customerIds };
}
