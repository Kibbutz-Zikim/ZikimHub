import type { AppRecord } from '@zikim/sdk';
import type { BoardEvent, Change, Follows, Signup } from './data';
import {
  daysOf,
  nextExcept,
  nextOccurrence,
  occurrenceOn,
  occurrencesBetween,
  repeats,
} from './schedule';
import { absolute, addDays, daysBetween, type Moment } from './time';

export const NO_FOLLOWS: Follows = {
  types: [],
  audiences: [],
  events: [],
  titles: {},
  since: {},
  seenAt: '',
  calendar: true,
  remind: 'twoHours',
  added: {},
};

/** One line of "new for you". */
export type News = {
  id: string;
  kind: 'removed' | 'cancelled' | 'changed' | 'soon' | 'new';
  title: string;
  /** Empty when every date of an event was deleted. */
  day: string;
  /** Missing when the event was deleted. */
  record?: AppRecord<BoardEvent>;
  /** For `changed`: what is different now. `status`: it was cancelled, and is on after all. */
  changes: (Change | 'status')[];
  /** When it became news; empty for a reminder, which stays until the event is over. */
  at: string;
};

const ORDER = ['removed', 'cancelled', 'changed', 'soon', 'new'] as const;

/** Whether someone subscribed to one of this event's categories. */
export const subscribed = (event: BoardEvent, { types, audiences }: Follows): boolean =>
  types.includes(event.type) || event.audiences.some((audience) => audiences.includes(audience));

/** When someone subscribed to the first of this event's categories. */
const subscribedAt = (event: BoardEvent, { types, audiences, since }: Follows): string =>
  [
    ...types.filter((type) => type === event.type),
    ...audiences.filter((audience) => event.audiences.includes(audience)),
  ]
    .map((name) => since[name] ?? '')
    .sort()[0] ?? '';

/** `next`, with the time at which everything that wasn't in `before` was added. */
export function stampSince(before: Follows, next: Follows, at: string): Follows {
  const names = ({ types, audiences, events }: Follows) => [...types, ...audiences, ...events];
  const old = names(before);
  const since = names(next).map((name) => [name, old.includes(name) ? before.since[name] : at]);
  return { ...next, since: Object.fromEntries(since.filter(([, time]) => time)) };
}

/**
 * What one person should know: changes and reminders for events they signed up for, follow, or get
 * through a category, and new events in their categories. `signups` are their own.
 */
export function whatsNew(
  events: AppRecord<BoardEvent>[],
  signups: AppRecord<Signup>[],
  follows: Follows,
  now: Moment,
): News[] {
  const at = absolute(now.day, now.minute);
  const byId = new Map(events.map((record) => [record.id, record]));
  const news: News[] = [];

  /** `since`: when they asked for it. `whole`: they want every date, except `skip`. */
  const track = (
    record: AppRecord<BoardEvent>,
    day: string,
    since: string,
    whole: boolean,
    skip: string[] = [],
  ) => {
    const event = record.data;
    const known = [follows.seenAt, since, record.createdAt].sort().at(-1) ?? '';
    const base = (date: string) => ({ id: `${record.id} ${date}`, title: event.title, day: date });
    if (whole) {
      // A later date that was cancelled or put back is news right away, not only once it is the next one.
      for (const [date, at] of Object.entries(event.statusAt)) {
        if (date <= day || at <= known || skip.includes(date)) continue;
        const [when] = occurrencesBetween(event, date, date);
        if (when?.cancelled) {
          news.push({ ...base(date), kind: 'cancelled', record, changes: [], at });
        } else if (when) {
          news.push({ ...base(date), kind: 'changed', record, changes: ['status'], at });
        }
      }
    }
    const when = occurrenceOn(event, day);
    if (when.end <= at) return;
    const status = event.statusAt[day] ?? '';
    const times = [
      ...(['time', 'dates', 'place'] as const)
        // Another date was added or taken off: that says nothing about this one.
        .filter((change) => whole || change !== 'dates')
        .map((change) => [change, event.changed[change]] as const),
      ['status', status] as const,
    ].filter(([, time]) => time > known);
    const latest =
      times
        .map(([, time]) => time)
        .sort()
        .at(-1) ?? '';
    const changes = times.map(([change]) => change);
    const item = { ...base(day), record, changes, at: latest };
    const soon = daysBetween(now.day, day) <= 1;
    if (when.cancelled) {
      // Someone about to leave home should see this even if they already read it once.
      if (soon || status > known)
        news.push({ ...item, changes: [], kind: 'cancelled', at: status });
    } else if (changes.length > 0) {
      news.push({ ...item, kind: 'changed' });
    } else if (soon) {
      news.push({ ...item, kind: 'soon', at: '' });
    }
  };
  /** The event, or the date they signed up for, isn't on the board any more. */
  const removed = (id: string, title: string, day: string, at = '') =>
    news.push({ id: `${id} ${day}`, kind: 'removed', title, day, changes: [], at });

  const tracked = new Set<string>();
  for (const { data, createdAt } of signups) {
    const { eventId, title, except } = data;
    const record = byId.get(eventId);
    const every = data.day === '';
    if (!record) {
      if ((every || data.day >= now.day) && !data.example) removed(eventId, title, data.day);
      continue;
    }
    const day = every ? nextExcept(record.data, now, except)?.day : dayOf(data, record.data);
    if (day && !tracked.has(`${eventId} ${day}`)) track(record, day, createdAt, every, except);
    if (!day && !every && data.day >= now.day) removed(eventId, title, data.day);
    // A weekly event that was ended earlier than planned.
    const { dates } = record.data.changed;
    if (every && !nextOccurrence(record.data, now) && dates > createdAt && dates > follows.seenAt) {
      removed(eventId, title, '', dates);
    }
    tracked.add(eventId).add(`${eventId} ${day}`);
  }
  for (const id of follows.events) {
    const title = follows.titles[id];
    if (title && !byId.has(id) && !signups.some((signup) => signup.data.eventId === id)) {
      removed(id, title, '');
    }
  }
  for (const record of events) {
    if (tracked.has(record.id)) continue;
    const { id, createdAt, data } = record;
    const next = nextOccurrence(data, now);
    if (!next) continue;
    if (follows.events.includes(id)) {
      track(record, next.day, follows.since[id] ?? '', true);
    } else if (subscribed(data, follows) && (!record.isMine || data.example)) {
      const since = subscribedAt(data, follows);
      const offered = Object.keys(follows.added).some((key) => key.startsWith(id));
      const known = createdAt <= follows.seenAt || createdAt <= since || offered;
      if (next.cancelled || known) {
        track(record, next.day, since, true);
      } else {
        const { title } = data;
        news.push({ id, kind: 'new', title, day: next.day, record, changes: [], at: createdAt });
      }
    }
  }
  return news.sort(
    (a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || a.day.localeCompare(b.day),
  );
}

/**
 * The day someone is coming, or null when that date was taken off the board. The event may have moved since
 * they signed up: a one-time event has only one day, and a weekly one may be on another weekday now.
 */
export function dayOf({ day }: Signup, event: BoardEvent): string | null {
  if (!repeats(event)) return event.day;
  const around = event.weekly ? 3 : 0;
  return occurrencesBetween(event, addDays(day, -around), addDays(day, around))[0]?.day ?? null;
}

/** Which dates to stamp when an event is saved again, so the people coming are told. */
export function stampChanges(before: BoardEvent, after: BoardEvent, at: string): BoardEvent {
  const differs = (...parts: ((event: BoardEvent) => unknown)[]) =>
    parts.some((part) => JSON.stringify(part(before)) !== JSON.stringify(part(after)));
  // With several dates, the first one leaving the list doesn't move the others.
  const several = (event: BoardEvent) => event.dates.length > 0;
  const moved = !several(before) && !several(after) && differs((event) => event.day);
  const dates = differs(
    (event) => event.weekly,
    (event) => event.until,
    (event) => several(event) && daysOf(event),
  );
  return {
    ...after,
    changed: {
      time: moved || differs((event) => [event.from, event.to]) ? at : before.changed.time,
      dates: dates ? at : before.changed.dates,
      place: differs((event) => event.place) ? at : before.changed.place,
    },
    statusAt: {
      ...before.statusAt,
      ...Object.fromEntries(
        [...before.cancelled, ...after.cancelled]
          .filter((day) => before.cancelled.includes(day) !== after.cancelled.includes(day))
          .map((day) => [day, at]),
      ),
    },
  };
}

/** Everyone who is coming to this event on this day, each person once. */
export function signupsFor(
  signups: AppRecord<Signup>[],
  { id, data }: AppRecord<BoardEvent>,
  day: string,
): AppRecord<Signup>[] {
  const coming = signups.filter(
    (signup) =>
      signup.data.eventId === id &&
      (signup.data.day ? dayOf(signup.data, data) === day : !signup.data.except.includes(day)),
  );
  return coming.filter(
    ({ ownerId }, i) => !ownerId || coming.findIndex((other) => other.ownerId === ownerId) === i,
  );
}

export const isSignedUp = (
  mine: AppRecord<Signup>[],
  event: AppRecord<BoardEvent>,
  day: string,
): boolean => signupsFor(mine, event, day).length > 0;
