import type { AppRecord } from '@zikim/sdk';
import type { Audience, BoardEvent, EventType, Notice } from './data';
import {
  DAY_MINUTES,
  absolute,
  addDays,
  daysBetween,
  minuteOf,
  momentFrom,
  weekdayOf,
  type Moment,
} from './time';

const WEEK_MINUTES = 7 * DAY_MINUTES;
/** How long an event without an end time is taken to last. */
const ASSUMED_MINUTES = 120;

export type Occurrence = { day: string; start: number; end: number; cancelled: boolean };

/** How long it lasts, in minutes. An end before the start is after midnight. */
export function lengthOf({ from, to }: Pick<BoardEvent, 'from' | 'to'>): number {
  if (!to) return ASSUMED_MINUTES;
  return minuteOf(to) - minuteOf(from) + (to <= from ? DAY_MINUTES : 0);
}

/** Whether it is on more than once. */
export const repeats = ({ weekly, dates }: BoardEvent): boolean => weekly || dates.length > 0;

/** The days of an event that isn't weekly, in order. */
export const daysOf = ({ day, dates }: BoardEvent): string[] =>
  [...new Set([day, ...dates])].sort();

/** This event on one of its days. */
export function occurrenceOn(event: BoardEvent, day: string): Occurrence {
  const start = absolute(day, minuteOf(event.from));
  return { day, start, end: start + lengthOf(event), cancelled: event.cancelled.includes(day) };
}

/** The time this event is on now or next, or null when it is over. */
export function nextOccurrence(event: BoardEvent, now: Moment): Occurrence | null {
  const at = absolute(now.day, now.minute);
  if (!event.weekly) {
    const all = daysOf(event).map((day) => occurrenceOn(event, day));
    return all.find((when) => when.end > at) ?? null;
  }
  const first = occurrenceOn(event, event.day);
  if (Number.isNaN(first.end)) return null;
  if (first.end > at) return first;
  const weeks = Math.floor((at - first.end) / WEEK_MINUTES) + 1;
  const { day } = momentFrom(first.start + weeks * WEEK_MINUTES);
  return event.until && day > event.until ? null : occurrenceOn(event, day);
}

/** The last day an event was on, once it is over. */
export const lastDay = (event: BoardEvent): string =>
  event.weekly && event.until
    ? addDays(event.day, Math.floor(Math.max(0, daysBetween(event.day, event.until)) / 7) * 7)
    : (daysOf(event).at(-1) ?? event.day);

/** The day to show for an event whose dates may have changed since this day was chosen. */
export const currentDay = (event: BoardEvent, day: string, now: Moment): string =>
  occurrencesBetween(event, day, day).length > 0
    ? day
    : (nextOccurrence(event, now)?.day ?? lastDay(event));

/** The next time that isn't one of these days. */
export function nextExcept(event: BoardEvent, now: Moment, skip: string[]): Occurrence | null {
  const next = nextOccurrence(event, now);
  if (!next || !skip.includes(next.day)) return next;
  // Looking further than the days to skip is never needed.
  const last = addDays([...skip].sort().at(-1) ?? next.day, event.weekly ? 7 : 366);
  return occurrencesBetween(event, next.day, last).find((when) => !skip.includes(when.day)) ?? null;
}

/** Every day from `first` to `last` on which this event takes place, past ones included. */
export function occurrencesBetween(event: BoardEvent, first: string, last: string): Occurrence[] {
  if (Number.isNaN(occurrenceOn(event, event.day).end)) return [];
  if (!event.weekly) {
    return daysOf(event)
      .filter((day) => day >= first && day <= last)
      .map((day) => occurrenceOn(event, day));
  }
  const end = event.until && event.until < last ? event.until : last;
  const weeks = Math.max(0, Math.ceil(daysBetween(event.day, first) / 7));
  const days: Occurrence[] = [];
  for (let day = addDays(event.day, weeks * 7); day <= end; day = addDays(day, 7)) {
    days.push(occurrenceOn(event, day));
  }
  return days;
}

/** An event for everyone suits any audience. */
export const suits = (event: BoardEvent, audience: Audience | null): boolean =>
  !audience || event.audiences.length === 0 || event.audiences.includes(audience);

export const matches = (
  event: BoardEvent,
  filter: { type: EventType | null; audience: Audience | null },
): boolean => (!filter.type || event.type === filter.type) && suits(event, filter.audience);

export type Upcoming = { record: AppRecord<BoardEvent>; when: Occurrence };
export type Groups = { today: Upcoming[]; week: Upcoming[]; later: Upcoming[] };

/**
 * Everything still to come, soonest first, in the groups the board shows. An event that is on more than once
 * in the coming week is there each time; otherwise only its next date is.
 */
export function groupEvents(records: AppRecord<BoardEvent>[], now: Moment): Groups {
  const groups: Groups = { today: [], week: [], later: [] };
  const at = absolute(now.day, now.minute);
  records
    .flatMap((record) => {
      const next = nextOccurrence(record.data, now);
      if (!next) return [];
      const soon = occurrencesBetween(record.data, next.day, addDays(now.day, 6));
      return [next, ...soon.filter((when) => when.end > at && when.day !== next.day)].map(
        (when) => ({ record, when }),
      );
    })
    .sort((a, b) => a.when.start - b.when.start)
    .forEach((item) => {
      const days = daysBetween(now.day, item.when.day);
      // One that began last night and is still on belongs to today.
      groups[days <= 0 ? 'today' : days < 7 ? 'week' : 'later'].push(item);
    });
  return groups;
}

/** Notices whose last day hasn't passed: important first, then newest. */
export function currentNotices(records: AppRecord<Notice>[], today: string): AppRecord<Notice>[] {
  return records
    .filter((r) => r.data.until >= today)
    .sort(
      (a, b) =>
        Number(b.data.important) - Number(a.data.important) ||
        b.createdAt.localeCompare(a.createdAt),
    );
}

export type WeekDay = { day: string; events: Upcoming[] };

/** The Sunday that begins this day's week. */
export const startOfWeek = (day: string): string => addDays(day, -weekdayOf(day));

/** The seven days of the week that `day` is in, each with its events, earliest first. */
export function weekOf(records: AppRecord<BoardEvent>[], day: string): WeekDay[] {
  const sunday = startOfWeek(day);
  return Array.from({ length: 7 }, (_, weekday) => {
    const date = addDays(sunday, weekday);
    const events = records
      .flatMap((record) =>
        occurrencesBetween(record.data, date, date).map((when) => ({ record, when })),
      )
      .sort((a, b) => a.when.start - b.when.start);
    return { day: date, events };
  });
}
