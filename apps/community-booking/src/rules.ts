/** The booking rules, as pure functions. They depend only on a service's settings, never on which service it is. */
import type { AppRecord } from '@zikim/sdk';
import type {
  Block,
  Booking,
  BookingRecord,
  BookingStatus,
  DayHours,
  FieldMode,
  Service,
} from './data';
import {
  DAY_MINUTES,
  addDays,
  addMinutes,
  dateOf,
  isTime,
  minutesBetween,
  rangeFrom,
  weekdayOf,
  type TimeRange,
} from './time';

/** Back-to-back ranges (until 18:00, from 18:00) don't overlap. */
export function overlaps(a: TimeRange, b: TimeRange): boolean {
  return a.start < b.end && b.start < a.end;
}

/** Free hours are offered every half hour. */
const STEP_MINUTES = 30;

// ---- Opening hours ----

/** The opening hours that begin on this date. They may end on the next one. */
export function openingOn(service: Service, date: string): TimeRange | null {
  const hours = service.weekly[weekdayOf(date)];
  return hours ? rangeFrom(date, hours.open, hours.close) : null;
}

/** Fully inside opening hours, including hours that began the evening before or run on into the next day's. */
function isOpenDuring(service: Service, range: TimeRange): boolean {
  let covered = range.start;
  for (
    let date = addDays(dateOf(range.start), -1);
    date <= dateOf(range.end);
    date = addDays(date, 1)
  ) {
    const open = openingOn(service, date);
    if (open && open.start <= covered && open.end > covered) covered = open.end;
  }
  return covered >= range.end;
}

/** Crosses midnight. Ending exactly at midnight doesn't count. */
function crossesMidnight(range: TimeRange): boolean {
  return range.end > `${addDays(dateOf(range.start), 1)}T00:00`;
}

/** The fixed slots of the opening hours that begin on this date. */
export function slotsOn(service: Service, date: string): TimeRange[] {
  const open = openingOn(service, date);
  if (!open) return [];
  const slots: TimeRange[] = [];
  for (let start = open.start; ;) {
    const end = addMinutes(start, service.slotMinutes);
    if (end > open.end) return slots;
    const slot = { start, end };
    if (service.allowOvernight || !crossesMidnight(slot)) slots.push(slot);
    start = end;
  }
}

/** One slot, or several in a row from the same day's opening hours. */
function isSlotRun(service: Service, range: TimeRange): boolean {
  const date = dateOf(range.start);
  return [addDays(date, -1), date].some((day) => {
    const slots = slotsOn(service, day);
    return (
      slots.some((slot) => slot.start === range.start) &&
      slots.some((slot) => slot.end === range.end)
    );
  });
}

/** The longest booking. At least one slot, whatever the settings say. */
export function longestBooking(service: Service): number {
  const { timeMode, slotMinutes, maxMinutes } = service;
  return timeMode === 'slots' ? Math.max(slotMinutes, maxMinutes) : maxMinutes;
}

function isInDateRange(service: Service, date: string): boolean {
  return (
    (service.bookableFrom === null || date >= service.bookableFrom) &&
    (service.bookableUntil === null || date <= service.bookableUntil)
  );
}

/** The first day whose hours run into the next day's opening, or -1. */
export function overlappingDay(weekly: DayHours[]): number {
  return weekly.findIndex((hours, day) => {
    const next = weekly[(day + 1) % 7];
    return Boolean(hours && next && hours.close <= hours.open && hours.close > next.open);
  });
}

/**
 * Closing whole days, `from` to `to` inclusive. An evening that runs past midnight belongs to the day
 * it began on: closing Friday closes Friday night, and leaves Thursday night open to its end.
 */
export function closedDays(service: Service, from: string, to: string): TimeRange {
  const midnight = (date: string) => `${date}T00:00`;
  const nightEnd = (date: string) => {
    const end = openingOn(service, date)?.end;
    const next = midnight(addDays(date, 1));
    return end && end > next ? end : next;
  };
  return { start: nightEnd(addDays(from, -1)), end: nightEnd(to) };
}

/** The dates of a block that closes whole days, or `null` when it closes only some hours. */
export function wholeDaysOf(
  service: Service,
  block: TimeRange,
): { from: string; to: string } | null {
  const from = dateOf(block.start);
  for (const to of [addDays(dateOf(block.end), -1), dateOf(block.end)]) {
    if (to < from) continue;
    const { start, end } = closedDays(service, from, to);
    if (start === block.start && end === block.end) return { from, to };
  }
  return null;
}

// ---- Is this time allowed? ----

export type TimeProblem =
  'invalid' | 'past' | 'outsideDates' | 'overnight' | 'tooLong' | 'closed' | 'notASlot' | 'blocked';

/** Everything about a time except other bookings. `null` means it's fine. */
export function timeProblem(
  service: Service,
  range: TimeRange,
  blocks: Block[],
  now: string,
): TimeProblem | null {
  if (!isTime(range.start) || !isTime(range.end) || range.end <= range.start) return 'invalid';
  if (range.start <= now) return 'past';
  if (!isInDateRange(service, dateOf(range.start))) return 'outsideDates';
  if (!service.allowOvernight && crossesMidnight(range)) return 'overnight';
  const minutes = minutesBetween(range.start, range.end);
  if (minutes > DAY_MINUTES) return 'tooLong';
  if (minutes > longestBooking(service)) return 'tooLong';
  if (!isOpenDuring(service, range)) return 'closed';
  if (service.timeMode === 'slots' && !isSlotRun(service, range)) return 'notASlot';
  if (blocks.some((block) => overlaps(block, range))) return 'blocked';
  return null;
}

/** Other bookings with this status at the same time. `ignoreId` is the booking being checked itself. */
export function overlapping(
  bookings: BookingRecord[],
  range: TimeRange,
  status: BookingStatus,
  ignoreId?: string,
): BookingRecord[] {
  return bookings.filter(
    (b) => b.id !== ignoreId && b.data.status === status && overlaps(b.data, range),
  );
}

/** When two people booked the same time together, the earlier record stays; on a tie, the smaller ID. */
export function isEarlier(
  a: Pick<AppRecord, 'id' | 'createdAt'>,
  b: Pick<AppRecord, 'id' | 'createdAt'>,
): boolean {
  const ms = Date.parse(a.createdAt) - Date.parse(b.createdAt);
  if (ms !== 0) return ms < 0;
  // The database is more precise than a millisecond.
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt;
  return a.id < b.id;
}

// ---- Statuses ----

const NEXT: Record<BookingStatus, readonly BookingStatus[]> = {
  pending: ['approved', 'rejected', 'cancelled'],
  approved: ['cancelled'],
  rejected: [],
  cancelled: [],
};

export function canChangeStatus(from: BookingStatus, to: BookingStatus): boolean {
  return NEXT[from].includes(to);
}

export function hasStarted(booking: Booking, now: string): boolean {
  return booking.start <= now;
}

/** A request nobody answered in time. It's shown as such and can't be approved. */
export function isExpired(booking: Booking, now: string): boolean {
  return booking.status === 'pending' && hasStarted(booking, now);
}

/** Waiting or approved, and still ahead: can be cancelled or moved. */
export function isUpcoming(booking: Booking, now: string): boolean {
  return (
    (booking.status === 'pending' || booking.status === 'approved') && !hasStarted(booking, now)
  );
}

export function canResidentCancel(record: BookingRecord, now: string): boolean {
  return record.isMine && isUpcoming(record.data, now);
}

// ---- The request form ----

export type BookingForm = TimeRange & {
  eventType: string;
  participants: number | null;
  phone: string;
};

export type FieldProblem = 'eventType' | 'participants' | 'phone';

/** 9 to 15 digits, however people space them. */
function isPhone(text: string): boolean {
  return /^\+?\d{9,15}$/.test(text.replace(/[\s().-]/g, ''));
}

/** Whether the manager needs a number to call. By default yes for events, no for a game. */
export function phoneMode(service: Service): FieldMode {
  return service.phoneField ?? (service.eventTypeField === 'required' ? 'required' : 'off');
}

/** `hasPhone`: there is a number in their hub profile, so they don't have to write one. */
export function fieldProblems(
  service: Service,
  form: BookingForm,
  hasPhone = false,
): FieldProblem[] {
  const problems: FieldProblem[] = [];
  if (service.eventTypeField === 'required' && !form.eventType.trim()) problems.push('eventType');
  const { participants } = form;
  const bad = participants !== null && !(Number.isInteger(participants) && participants > 0);
  const missing = service.participantsField === 'required' && participants === null;
  if (service.participantsField !== 'off' && (bad || missing)) problems.push('participants');
  const mode = phoneMode(service);
  const phone = form.phone.trim();
  if (mode !== 'off' && !hasPhone && (phone ? !isPhone(phone) : mode === 'required')) {
    problems.push('phone');
  }
  return problems;
}

// ---- What a day looks like ----

export type SegmentKind = 'free' | 'pending' | 'taken' | 'blocked' | 'past';
export type Segment = TimeRange & { kind: SegmentKind };

/**
 * A day's opening hours, cut into parts: the fixed slots, or stretches of time with the same state.
 * It says what is taken, never by whom.
 */
export function daySegments(
  service: Service,
  date: string,
  bookings: BookingRecord[],
  blocks: Block[],
  now: string,
): Segment[] {
  const open = openingOn(service, date);
  if (!open) return [];
  const kindOf = (range: TimeRange): SegmentKind => {
    if (range.start <= now) return 'past';
    if (!isInDateRange(service, dateOf(range.start))) return 'blocked';
    if (blocks.some((b) => overlaps(b, range))) return 'blocked';
    if (overlapping(bookings, range, 'approved').length > 0) return 'taken';
    if (overlapping(bookings, range, 'pending').length > 0) return 'pending';
    return 'free';
  };
  if (service.timeMode === 'slots') {
    return slotsOn(service, date).map((slot) => ({ ...slot, kind: kindOf(slot) }));
  }
  // Today is free from the next half hour, the first time the form offers.
  let next = open.start;
  while (next <= now) next = addMinutes(next, STEP_MINUTES);
  const cuts = new Set([open.start, open.end, next, `${addDays(date, 1)}T00:00`]);
  for (const { start, end } of [...blocks, ...bookings.map((b) => b.data)]) {
    cuts.add(start);
    cuts.add(end);
  }
  const times = [...cuts].filter((time) => time >= open.start && time <= open.end).sort();
  const segments: Segment[] = [];
  times.slice(1).forEach((end, i) => {
    const start = times[i]!;
    const kind = kindOf({ start, end });
    const last = segments.at(-1);
    if (last?.kind === kind) last.end = end;
    else segments.push({ start, end, kind });
  });
  return segments;
}

export type DayState = {
  state: 'free' | 'full' | 'closed' | 'unknown';
  /** Someone is waiting for an answer about part of the day. */
  hasPending: boolean;
};

/** `complete: false` means some bookings weren't loaded, so the day is never called free. */
export function dayState(
  service: Service,
  date: string,
  bookings: BookingRecord[],
  blocks: Block[],
  now: string,
  complete = true,
): DayState {
  const kinds = new Set(
    daySegments(service, date, bookings, blocks, now).map((segment) => segment.kind),
  );
  const hasPending = kinds.has('pending');
  // A waiting request doesn't hold the time, so others may still ask for it.
  if (kinds.has('free') || hasPending) return { state: complete ? 'free' : 'unknown', hasPending };
  return { state: kinds.has('taken') ? 'full' : 'closed', hasPending };
}

// ---- Changes that touch existing bookings ----

/** Upcoming bookings inside a new block. They aren't cancelled: the manager is shown the list first. */
export function bookingsInBlock(
  bookings: BookingRecord[],
  block: TimeRange,
  now: string,
): BookingRecord[] {
  return bookings.filter((b) => isUpcoming(b.data, now) && overlaps(b.data, block));
}

/** Upcoming bookings that were fine with the old settings and aren't with the new ones. */
export function bookingsHurtByChange(
  bookings: BookingRecord[],
  before: Service,
  after: Service,
  now: string,
): BookingRecord[] {
  return bookings.filter(
    ({ data }) =>
      isUpcoming(data, now) &&
      timeProblem(before, data, [], now) === null &&
      timeProblem(after, data, [], now) !== null,
  );
}

// ---- Choosing a time ----

/** Bookings and blocks around a day, and whose own time to ignore when moving a booking. */
export type DayContext = {
  bookings: BookingRecord[];
  blocks: Block[];
  now: string;
  ignoreId?: string;
};

function canBook(service: Service, range: TimeRange, day: DayContext): boolean {
  return (
    timeProblem(service, range, day.blocks, day.now) === null &&
    overlapping(day.bookings, range, 'approved', day.ignoreId).length === 0
  );
}

/** When a booking can begin, every half hour of the opening hours that begin on this date. */
export function startOptions(service: Service, date: string, day: DayContext): string[] {
  const open = openingOn(service, date);
  if (!open) return [];
  const step = Math.min(STEP_MINUTES, service.maxMinutes);
  const starts: string[] = [];
  for (let start = open.start; start < open.end; start = addMinutes(start, step)) {
    const end = addMinutes(start, step);
    if (canBook(service, { start, end: end < open.end ? end : open.end }, day)) starts.push(start);
  }
  return starts;
}

/** When a booking that begins at `start` can end: until closing, the next booking or the longest time. */
export function endOptions(
  service: Service,
  date: string,
  start: string,
  day: DayContext,
): string[] {
  const open = openingOn(service, date);
  if (!open) return [];
  const step = Math.min(STEP_MINUTES, service.maxMinutes);
  const ends: string[] = [];
  for (let end = start; end < open.end;) {
    const next = addMinutes(end, step);
    end = next < open.end ? next : open.end;
    if (!canBook(service, { start, end }, day)) break;
    ends.push(end);
  }
  return ends;
}

/** When a booking that starts on this slot can end: after it, or after more free slots in a row. */
export function slotEnds(service: Service, date: string, start: string, day: DayContext): string[] {
  const ends: string[] = [];
  for (const { end } of slotsOn(service, date)) {
    if (end <= start) continue;
    if (!canBook(service, { start, end }, day)) break;
    ends.push(end);
  }
  return ends;
}

/** The fixed slots of a day that nobody has yet. */
export function freeSlots(service: Service, date: string, day: DayContext): TimeRange[] {
  return slotsOn(service, date).filter((slot) => canBook(service, slot, day));
}
