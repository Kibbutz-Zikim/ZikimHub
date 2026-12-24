/** The culture events' rules, without any screens: prices, the ticket cart, dates and the summary. */
import type { CultureEvent, SaleLine, TicketSale, TicketType } from './data';

/** How many of each ticket type: type ID to quantity. */
export type Cart = Readonly<Record<string, number>>;

/** Shekels as typed ("40", "40.5", "40,50") to whole agorot, or null if it isn't a price. */
export function parsePrice(text: string): number | null {
  const match = /^(\d{1,5})(?:[.,](\d{1,2}))?$/.exec(text.trim());
  return match ? Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0')) : null;
}

/** A saved price as text for the price field. */
export function priceText(agorot: number): string {
  return agorot % 100 === 0 ? String(agorot / 100) : (agorot / 100).toFixed(2);
}

/** Today on this device, written the way the date field writes it. */
export function dateKey(now: Date): string {
  const twoDigits = (part: number) => String(part).padStart(2, '0');
  return `${now.getFullYear()}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}`;
}

export type EventGroup = 'upcoming' | 'past' | 'cancelled';

/** Today counts as upcoming: an evening event is on sale until the day ends. */
export function groupOf(event: CultureEvent, today: string): EventGroup {
  if (event.cancelled) return 'cancelled';
  return event.date >= today ? 'upcoming' : 'past';
}

/** Soonest first. For past events, reverse it. */
export function byWhen(a: { data: CultureEvent }, b: { data: CultureEvent }): number {
  return `${a.data.date}T${a.data.time}`.localeCompare(`${b.data.date}T${b.data.time}`);
}

/** What will be saved: only ticket types the event still has, at today's prices. */
export function cartLines(cart: Cart, types: readonly TicketType[]): SaleLine[] {
  return types
    .filter((type) => (cart[type.id] ?? 0) > 0)
    .map((type) => ({
      typeId: type.id,
      name: type.name,
      priceAgorot: type.priceAgorot,
      quantity: cart[type.id]!,
    }));
}

export const totalOf = (lines: readonly SaleLine[]) =>
  lines.reduce((sum, line) => sum + line.priceAgorot * line.quantity, 0);

/** Names one line of a sale: a ticket type at the price it was sold for. */
export const lineKey = (line: SaleLine) => `${line.typeId}@${line.priceAgorot}`;

/** Names every single ticket of a sale, so each can be marked on its own. */
export const ticketKeys = (sale: TicketSale) =>
  sale.lines.flatMap((line) =>
    Array.from({ length: line.quantity }, (_, at) => `${lineKey(line)}#${at}`),
  );

/** How many tickets of a sale already came in. Never more than were bought. */
export const usedTickets = (sale: TicketSale) =>
  ticketKeys(sale).filter((key) => sale.used?.includes(key)).length;

export const ticketsOf = (lines: readonly SaleLine[]) =>
  lines.reduce((sum, line) => sum + line.quantity, 0);

/** One column of the summary. A type sold at two prices is two columns, so nothing is averaged. */
export type SoldType = {
  key: string;
  typeId: string;
  name: string;
  priceAgorot: number;
  quantity: number;
};

export type PersonTotal = {
  customerId: string;
  customerName: string;
  /** Column key to quantity. */
  quantityByType: Record<string, number>;
  tickets: number;
  totalAgorot: number;
};

export type EventSummary = {
  types: SoldType[];
  people: PersonTotal[];
  tickets: number;
  totalAgorot: number;
};

/**
 * One event's sales that weren't cancelled, added up per person and per ticket type.
 * Columns follow the order of the event's ticket types, so every export looks the same.
 */
export function summarize(
  event: CultureEvent,
  sales: readonly TicketSale[],
  locale: string,
): EventSummary {
  const types = new Map<string, SoldType>();
  const people = new Map<string, PersonTotal>();
  for (const sale of sales.filter((each) => !each.cancelled)) {
    const person = people.get(sale.customerId) ?? {
      customerId: sale.customerId,
      customerName: sale.customerName,
      quantityByType: {},
      tickets: 0,
      totalAgorot: 0,
    };
    people.set(sale.customerId, person);
    for (const { typeId, name, priceAgorot, quantity } of sale.lines) {
      const key = lineKey({ typeId, name, priceAgorot, quantity });
      const type = types.get(key) ?? { key, typeId, name, priceAgorot, quantity: 0 };
      types.set(key, type);
      type.quantity += quantity;
      person.quantityByType[key] = (person.quantityByType[key] ?? 0) + quantity;
      person.tickets += quantity;
      person.totalAgorot += quantity * priceAgorot;
    }
  }
  const order = (type: SoldType) => {
    const index = event.ticketTypes.findIndex((current) => current.id === type.typeId);
    return index === -1 ? event.ticketTypes.length : index;
  };
  const rows = [...people.values()].sort((a, b) =>
    a.customerName.localeCompare(b.customerName, locale),
  );
  return {
    types: [...types.values()].sort((a, b) => order(a) - order(b) || a.priceAgorot - b.priceAgorot),
    people: rows,
    tickets: rows.reduce((sum, person) => sum + person.tickets, 0),
    totalAgorot: rows.reduce((sum, person) => sum + person.totalAgorot, 0),
  };
}
