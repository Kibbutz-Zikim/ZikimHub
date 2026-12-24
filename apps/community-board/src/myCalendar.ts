import type { AppRecord } from '@zikim/sdk';
import { REMINDERS, type BoardEvent, type Follows, type Reminder, type Signup } from './data';
import { lengthOf, nextOccurrence, occurrenceOn, occurrencesBetween, repeats } from './schedule';
import type { CalendarEntry } from './shared-candidate/calendarFile';
import { absolute, addDays, type Moment } from './time';
import { dayOf, subscribed } from './whatsNew';

/** Something for a person's own calendar: an event with all its dates, or only one of them. */
export type Item = {
  /** The event's id, followed by the day when it is only one. */
  key: string;
  record: AppRecord<BoardEvent>;
  /** Null: all its dates, except `skip`: those on which they can't come. */
  day: string | null;
  skip: string[];
};

export const itemOf = (
  record: AppRecord<BoardEvent>,
  day: string | null,
  skip: string[] = [],
): Item =>
  day && repeats(record.data)
    ? { key: `${record.id}-${day}`, record, day, skip: [] }
    : { key: record.id, record, day: null, skip };

/** How far ahead to look for the first date that isn't cancelled. */
const AHEAD_DAYS = 90;

/** Everything still to come that someone signed up for, follows or gets through a category. */
export function myItems(
  events: AppRecord<BoardEvent>[],
  signups: AppRecord<Signup>[],
  follows: Follows,
  now: Moment,
): Item[] {
  const at = absolute(now.day, now.minute);
  return events.flatMap((record) => {
    const event = record.data;
    if (!nextOccurrence(event, now)) return [];
    const mine = signups.filter((signup) => signup.data.eventId === record.id);
    const whole =
      follows.events.includes(record.id) ||
      subscribed(event, follows) ||
      mine.some((signup) => !signup.data.day || !repeats(event));
    if (whole) {
      return [itemOf(record, null, mine.find((signup) => !signup.data.day)?.data.except)];
    }
    const days = new Set(mine.map((signup) => dayOf(signup.data, event)));
    return [...days].flatMap((day) => {
      if (!day) return [];
      const when = occurrenceOn(event, day);
      return when.end > at && !when.cancelled ? [itemOf(record, day)] : [];
    });
  });
}

/** Those that weren't offered to the calendar yet, or are at another time since. */
export const notAdded = (items: Item[], { added }: Follows, now: Moment): Item[] =>
  items.filter((item) => {
    const since = added[item.key];
    const { time, dates } = item.record.data.changed;
    // Another date being added or removed says nothing about this one.
    const moved = time > (since ?? '') || (!item.day && dates > (since ?? ''));
    return (!since || moved) && entriesOf(item, 'none', now).length > 0;
  });

/** What goes in the calendar file. Cancelled dates and dates that have passed stay out. */
export function entriesOf(
  { key, record, day, skip }: Item,
  remind: Reminder,
  now: Moment,
): CalendarEntry[] {
  const event = record.data;
  const at = absolute(now.day, now.minute);
  const entry = (id: string, date: string): CalendarEntry => ({
    id,
    title: event.title,
    place: event.place,
    details: event.details,
    day: date,
    time: event.from,
    minutes: lengthOf(event),
    remindBefore: REMINDERS[remind],
    changedAt: new Date(record.updatedAt),
  });
  if (day) return [entry(key, day)];
  const last = event.weekly ? addDays(now.day, AHEAD_DAYS) : '9999-12-31';
  const first = event.weekly ? (nextOccurrence(event, now)?.day ?? now.day) : event.day;
  const dates = occurrencesBetween(event, first, first > last ? first : last)
    .filter((when) => !when.cancelled && when.end > at && !skip.includes(when.day))
    .map((when) => when.day);
  if (!event.weekly) {
    return dates.map((date) => entry(repeats(event) ? `${record.id}-${date}` : key, date));
  }
  const weekly = { until: event.until, except: [...event.cancelled, ...skip] };
  return dates.slice(0, 1).map((date) => ({ ...entry(key, date), weekly }));
}

/** `added` with these offered now, and without events that are over or gone. */
export function markAdded(
  { added }: Follows,
  items: Item[],
  events: AppRecord<BoardEvent>[],
  now: Moment,
): Record<string, string> {
  const current = events.filter(({ data }) => nextOccurrence(data, now)).map(({ id }) => id);
  const at = new Date().toISOString();
  return Object.fromEntries([
    ...Object.entries(added).filter(([key]) => current.some((id) => key.startsWith(id))),
    ...items.map(({ key }) => [key, at]),
  ]);
}
