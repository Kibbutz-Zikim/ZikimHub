import { describe, expect, it } from 'vitest';
import type { CultureEvent, TicketSale } from '../src/data';
import {
  byWhen,
  cartLines,
  dateKey,
  groupOf,
  parsePrice,
  priceText,
  summarize,
  ticketsOf,
  totalOf,
} from '../src/logic';

const ADULT = { id: 'adult', name: 'Adult', priceAgorot: 4000 };
const CHILD = { id: 'child', name: 'Child', priceAgorot: 0 };

const CONCERT: CultureEvent = {
  name: 'Concert',
  date: '2030-01-14',
  time: '20:30',
  place: '',
  description: '',
  lang: 'en',
  emoji: '🎵',
  ticketTypes: [ADULT, CHILD],
  cancelled: false,
};

const sale = (
  customerId: string,
  customerName: string,
  lines: TicketSale['lines'],
  cancelled = false,
): TicketSale => ({ eventId: 'e1', customerId, customerName, lines, cancelled });

describe('prices', () => {
  it.each([
    ['40', 4000],
    ['40.5', 4050],
    ['40,50', 4050],
    [' 7 ', 700],
    ['0', 0],
  ])('reads %s', (text, agorot) => expect(parsePrice(text)).toBe(agorot));

  it.each(['', 'free', '-3', '4.555', '1e3'])('refuses %s', (text) =>
    expect(parsePrice(text)).toBeNull(),
  );

  it('writes a saved price back for the field', () => {
    expect(priceText(4000)).toBe('40');
    expect(priceText(4050)).toBe('40.50');
  });
});

describe('dates', () => {
  it('writes today the way the date field does', () => {
    expect(dateKey(new Date(2030, 0, 4, 23, 59))).toBe('2030-01-04');
  });

  it('keeps an event upcoming through its own day', () => {
    expect(groupOf(CONCERT, '2030-01-13')).toBe('upcoming');
    expect(groupOf(CONCERT, '2030-01-14')).toBe('upcoming');
    expect(groupOf(CONCERT, '2030-01-15')).toBe('past');
    expect(groupOf({ ...CONCERT, cancelled: true }, '2030-01-13')).toBe('cancelled');
  });

  it('sorts by day and then by hour', () => {
    const at = (date: string, time: string) => ({ data: { ...CONCERT, date, time } });
    const sorted = [at('2030-02-01', '09:00'), at('2030-01-14', '20:30'), at('2030-01-14', '10:00')]
      .sort(byWhen)
      .map(({ data }) => `${data.date} ${data.time}`);
    expect(sorted).toEqual(['2030-01-14 10:00', '2030-01-14 20:30', '2030-02-01 09:00']);
  });
});

describe('the ticket cart', () => {
  it('saves only chosen types, with the name and price of the moment', () => {
    const lines = cartLines({ adult: 2, child: 0, gone: 3 }, CONCERT.ticketTypes);
    expect(lines).toEqual([{ typeId: 'adult', name: 'Adult', priceAgorot: 4000, quantity: 2 }]);
    expect(totalOf(lines)).toBe(8000);
    expect(ticketsOf(lines)).toBe(2);
  });
});

describe('the summary of an event', () => {
  const adult = (quantity: number, priceAgorot = 4000) => ({
    typeId: 'adult',
    name: 'Adult',
    priceAgorot,
    quantity,
  });
  const child = (quantity: number) => ({
    typeId: 'child',
    name: 'Child',
    priceAgorot: 0,
    quantity,
  });

  it('adds up per person and per ticket type, without cancelled sales', () => {
    const summary = summarize(
      CONCERT,
      [
        sale('p2', 'Mango', [child(1), adult(1)]),
        sale('p1', 'Lemon', [adult(2)]),
        sale('p1', 'Lemon', [child(3)]),
        sale('p3', 'Kiwi', [adult(5)], true),
      ],
      'en',
    );
    expect(summary.tickets).toBe(7);
    expect(summary.totalAgorot).toBe(12000);
    expect(summary.people.map((person) => person.customerName)).toEqual(['Lemon', 'Mango']);
    expect(summary.people[0]).toMatchObject({
      tickets: 5,
      totalAgorot: 8000,
      quantityByType: { 'adult@4000': 2, 'child@0': 3 },
    });
    // The event's order, not the order of the sales.
    expect(summary.types.map((type) => [type.name, type.quantity])).toEqual([
      ['Adult', 3],
      ['Child', 4],
    ]);
  });

  it('keeps a type sold at two prices as two columns, and a removed type last', () => {
    const summary = summarize(
      CONCERT,
      [
        sale('p1', 'Lemon', [{ typeId: 'old', name: 'Guest', priceAgorot: 6000, quantity: 1 }]),
        sale('p1', 'Lemon', [adult(1, 5000)]),
        sale('p2', 'Mango', [adult(2)]),
      ],
      'en',
    );
    expect(summary.types.map((type) => type.key)).toEqual(['adult@4000', 'adult@5000', 'old@6000']);
    expect(summary.totalAgorot).toBe(8000 + 5000 + 6000);
  });
});
