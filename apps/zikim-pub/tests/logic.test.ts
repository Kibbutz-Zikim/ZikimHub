import { describe, expect, it } from 'vitest';
import type { Product, Purchase } from '../src/data';
import {
  cartLines,
  familyOf,
  isBlocked,
  linkCandidates,
  linkChange,
  parsePrice,
  priceText,
  sumPurchases,
  totalOf,
  unlinkChange,
} from '../src/logic';

const product = (over: Partial<Product> = {}): Product => ({
  name: 'Juice',
  priceAgorot: 850,
  emoji: '🥤',
  adultsOnly: false,
  active: true,
  ...over,
});
const person = (id: string, isChild = false) => ({
  id,
  name: id,
  child: isChild,
  emoji: null,
  canBeCharged: false,
});
const adult = person('a');
const child = person('c', true);

describe('prices', () => {
  it('reads shekels as whole agorot', () => {
    expect(parsePrice('12')).toBe(1200);
    expect(parsePrice(' 12.5 ')).toBe(1250);
    expect(parsePrice('19,90')).toBe(1990);
    expect(parsePrice('0.29')).toBe(29);
  });

  it.each(['', '0', '-3', 'abc', '1.234', '1,000', '1e3', '123456'])('refuses "%s"', (text) => {
    expect(parsePrice(text)).toBeNull();
  });

  it('shows a saved price the way it is typed', () => {
    expect(priceText(1250)).toBe('12.50');
    expect(priceText(1200)).toBe('12');
    expect(parsePrice(priceText(1905))).toBe(1905);
  });
});

describe('the cart', () => {
  const products = [
    { id: 'juice', data: product() },
    { id: 'beer', data: product({ name: 'Beer', priceAgorot: 2000, adultsOnly: true }) },
    { id: 'old', data: product({ name: 'Old', active: false }) },
  ];
  const cart = { juice: 2, beer: 1, old: 3, missing: 1 };

  it('copies the name and price, and skips what is not on sale', () => {
    const lines = cartLines(cart, products, adult);
    expect(lines).toEqual([
      { productId: 'juice', name: 'Juice', priceAgorot: 850, qty: 2 },
      { productId: 'beer', name: 'Beer', priceAgorot: 2000, qty: 1 },
    ]);
    expect(totalOf(lines)).toBe(3700);
  });

  it('never includes 18+ products for a child', () => {
    expect(cartLines(cart, products, child).map((l) => l.productId)).toEqual(['juice']);
    expect(isBlocked(product({ adultsOnly: true }), child)).toBe(true);
    expect(isBlocked(product({ adultsOnly: true }), adult)).toBe(false);
    expect(isBlocked(product(), child)).toBe(false);
  });
});

it('leaves cancelled purchases out of the total', () => {
  const lines = [{ productId: 'p', name: 'P', priceAgorot: 500, qty: 2 }];
  const purchases: Purchase[] = [
    { customerId: 'a', customerName: 'A', day: '2026-12-24', lines, voided: false },
    { customerId: 'a', customerName: 'A', day: '2026-12-24', lines, voided: true },
  ];
  expect(sumPurchases(purchases)).toBe(1000);
});

describe('families', () => {
  const families = [
    { id: 'f1', data: { customerIds: ['a', 'b'] } },
    { id: 'f2', data: { customerIds: ['x', 'y', 'z'] } },
  ];
  const people = ['a', 'b', 'c', 'd', 'x', 'y', 'z'].map((id) => person(id));

  it('starts a family when neither has one', () => {
    expect(linkChange(families, 'c', 'd')).toEqual({ kind: 'add', customerIds: ['c', 'd'] });
  });

  it('joins the family either of them already has', () => {
    const joined = { kind: 'update', id: 'f1', customerIds: ['a', 'b', 'c'] };
    expect(linkChange(families, 'a', 'c')).toEqual(joined);
    expect(linkChange(families, 'c', 'a')).toEqual(joined);
  });

  it('does not merge two families or link someone to themselves', () => {
    expect(linkChange(families, 'a', 'x')).toBeNull();
    expect(linkChange(families, 'a', 'b')).toBeNull();
    expect(linkChange(families, 'c', 'c')).toBeNull();
  });

  it('offers only people who can be linked', () => {
    expect(linkCandidates(families, people, 'a').map((p) => p.id)).toEqual(['c', 'd']);
    expect(linkCandidates(families, people, 'c').map((p) => p.id)).toEqual(
      people.map((p) => p.id).filter((id) => id !== 'c'),
    );
  });

  it('removes one person, and the family when only one would be left', () => {
    expect(unlinkChange(families, 'y')).toEqual({
      kind: 'update',
      id: 'f2',
      customerIds: ['x', 'z'],
    });
    expect(unlinkChange(families, 'a')).toEqual({ kind: 'remove', id: 'f1' });
    expect(unlinkChange(families, 'c')).toBeNull();
    expect(familyOf(families, 'c')).toBeUndefined();
  });
});
