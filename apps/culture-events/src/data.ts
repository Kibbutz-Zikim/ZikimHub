/**
 * What the culture events app saves. Events are readable by all members, so they can see what is
 * coming. Ticket sales are added as `private`: only the app's admins read who bought what.
 */
import type { AppRecord, Locale } from '@zikim/sdk';

export const EVENTS = 'events';
export const SALES = 'sales';
export const PASSES = 'passes';

/** The most records the SDK returns for one list. */
export const MAX_RECORDS = 500;
export const MAX_TICKET_TYPES = 5;

export type TicketType = {
  /** Stays the same when the name or price changes, so old sales still point at it. */
  id: string;
  name: string;
  /** Whole agorot, so sums are exact. Zero is a free ticket. */
  priceAgorot: number;
};

export type CultureEvent = {
  name: string;
  /** As the date and time fields give them: "2027-01-14" and "20:30". */
  date: string;
  time: string;
  place: string;
  description: string;
  /** The language the name, place and description were written in, for `UserText`. */
  lang: Locale;
  emoji: string;
  ticketTypes: TicketType[];
  /** Events are never deleted, so their sales stay readable. */
  cancelled: boolean;
};

/** The name and price are copied at the time of sale, so later changes don't rewrite history. */
export type SaleLine = { typeId: string; name: string; priceAgorot: number; quantity: number };

export type TicketSale = {
  eventId: string;
  customerId: string;
  /** Keeps the sale readable if the person's charge approval ends. Never their number. */
  customerName: string;
  lines: SaleLine[];
  /** A sale is never deleted either: it stays in the list, out of the totals. */
  cancelled: boolean;
  /** The tickets that already came in, each by its `ticketKey`. Missing means none. */
  used?: string[];
};

/**
 * What the buyer can read about their own purchase, to show their tickets and the code for the
 * door. Readable by every member, because the SDK can't yet share a record with one person: so no
 * names and no prices here. What counts at the door is the sale, which only the team can read.
 */
export type TicketPass = {
  saleId: string;
  eventId: string;
  customerId: string;
  lines: { name: string; quantity: number }[];
  cancelled: boolean;
};

// Any member can technically add a record to any collection, so skip ones that don't fit.
const isText = (value: unknown): value is string => typeof value === 'string' && value !== '';
const isCount = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0;
const isDate = (value: unknown) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
const isTime = (value: unknown) => typeof value === 'string' && /^\d{2}:\d{2}$/.test(value);

export const validEvents = (records: AppRecord<CultureEvent>[]) =>
  records.filter(
    ({ data }) =>
      isText(data.name) &&
      isDate(data.date) &&
      isTime(data.time) &&
      Array.isArray(data.ticketTypes) &&
      data.ticketTypes.length > 0 &&
      data.ticketTypes.every(
        (type) => isText(type?.id) && isText(type.name) && isCount(type.priceAgorot),
      ),
  );

export const validPasses = (records: AppRecord<TicketPass>[]) =>
  records.filter(
    ({ data }) =>
      isText(data.saleId) &&
      isText(data.eventId) &&
      Array.isArray(data.lines) &&
      data.lines.every((line) => isText(line?.name) && isCount(line.quantity)),
  );

export const validSales = (records: AppRecord<TicketSale>[]) =>
  records.filter(
    ({ data }) =>
      isText(data.eventId) &&
      isText(data.customerId) &&
      Array.isArray(data.lines) &&
      data.lines.length > 0 &&
      data.lines.every(
        (line) =>
          isText(line?.typeId) &&
          isText(line.name) &&
          isCount(line.priceAgorot) &&
          isCount(line.quantity),
      ),
  );
