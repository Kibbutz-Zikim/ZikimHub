import type { AppRecord, Locale } from '@zikim/sdk';
import {
  BUILT_IN,
  ICONS,
  isBuiltIn,
  type HelpRequest,
  type Offer,
  type TopicChange,
  type Volunteer,
} from './data';

export type RequestRecord = AppRecord<HelpRequest>;
export type OfferRecord = AppRecord<Offer>;

/** A request together with the volunteers who offered. */
export type Entry = {
  request: RequestRecord;
  /** Who is coming, if anyone. */
  offer: OfferRecord | null;
  /** Who is asked to step in if that person can't make it. */
  backup: OfferRecord | null;
  /** Someone who had it and then couldn't make it, as long as that still matters. */
  cancelled: OfferRecord | null;
  /** The reader had it and gave it back. */
  leftByMe: boolean;
  state: 'open' | 'taken' | 'done';
  /** The backup moved up but hasn't said they're coming. They may not know yet. */
  awaiting: boolean;
  /** Marked urgent, or someone cancelled and the day is close. */
  urgent: boolean;
};

/** A day as "2026-12-31", in the reader's own time zone. */
export function dayKey(date: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** The local date for a day key. (`new Date("2026-12-31")` would be midnight in London.) */
export function dayDate(key: string): Date {
  const [year = 1970, month = 1, day = 1] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function addDays(key: string, days: number): string {
  const date = dayDate(key);
  date.setDate(date.getDate() + days);
  return dayKey(date);
}

/**
 * Offers that still count, first come first served: the first one has the request and the second is
 * the backup. When the first cancels or is turned down, the backup moves up and has to confirm.
 */
export function standingOffers(request: RequestRecord, offers: OfferRecord[]): OfferRecord[] {
  return offers
    .filter(
      (o) =>
        o.data.requestId === request.id &&
        !o.data.cancelled &&
        o.ownerId !== null &&
        o.ownerId !== request.ownerId &&
        !request.data.declined.includes(o.id),
    )
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}

export function toEntries(
  requests: RequestRecord[],
  offers: OfferRecord[],
  today: string,
): Entry[] {
  return requests.map((request) => {
    const [offer = null, backup = null] = standingOffers(request, offers);
    const lastCancelled = offers
      .filter((o) => o.data.requestId === request.id && o.data.cancelled)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
    // Someone who offered after the cancellation isn't replacing anybody.
    const cancelled =
      lastCancelled && (!offer || offer.createdAt < lastCancelled.updatedAt) ? lastCancelled : null;
    const awaiting = !!offer?.data.backup && !offer.data.confirmed && !offer.data.done;
    return {
      request,
      offer,
      backup,
      cancelled,
      leftByMe: offers.some((o) => o.isMine && o.data.cancelled && o.data.requestId === request.id),
      state: !offer ? 'open' : offer.data.done ? 'done' : 'taken',
      awaiting,
      urgent:
        request.data.urgent || ((!offer || awaiting) && !!cancelled && isSoon(request.data, today)),
    };
  });
}

/** Today or tomorrow. */
export function isSoon(request: HelpRequest, today: string): boolean {
  return request.date !== null && request.date >= today && request.date <= addDays(today, 1);
}

export function isPast(request: HelpRequest, today: string): boolean {
  return request.date !== null && request.date < today;
}

/** Whether a request suits what a volunteer said they can do, and when. */
export function suits(request: HelpRequest, volunteer: Volunteer): boolean {
  return (
    volunteer.kinds.includes(request.kind) &&
    (request.date === null || volunteer.days.includes(dayDate(request.date).getDay())) &&
    (request.part === 'any' || volunteer.parts.includes(request.part))
  );
}

/** Urgent first, then the nearest day, then whoever has waited longest. */
export function bySoonest(a: Entry, b: Entry): number {
  const [x, y] = [a.request, b.request];
  return (
    Number(b.urgent) - Number(a.urgent) ||
    (x.data.date ?? '9999').localeCompare(y.data.date ?? '9999') ||
    x.createdAt.localeCompare(y.createdAt)
  );
}

const HOUR_MS = 60 * 60 * 1000;

/**
 * Nobody is coming and time is short, so an app admin should step in: someone cancelled, the day has
 * passed, it waited two hours for help today or tomorrow, or it waited a whole day. A backup who
 * hasn't confirmed counts as nobody: at once when the day is close, otherwise after a day.
 */
export function needsAttention(entry: Entry, now: Date): boolean {
  const { data, createdAt, updatedAt } = entry.request;
  const today = dayKey(now);
  const since = (time: string) => now.getTime() - new Date(time).getTime();
  if (entry.awaiting) {
    return (
      isSoon(data, today) ||
      isPast(data, today) ||
      since(entry.cancelled?.updatedAt ?? updatedAt) > 24 * HOUR_MS
    );
  }
  if (entry.state !== 'open') return false;
  const waited = since(createdAt);
  return (
    entry.cancelled !== null ||
    isPast(data, today) ||
    waited > (isSoon(data, today) ? 2 : 24) * HOUR_MS
  );
}

export type Topic = {
  key: string;
  icon: string;
  /** Null for built-in topics, whose names are translated. */
  names: Partial<Record<Locale, string>> | null;
  hidden: boolean;
};

/** The starting topics plus the admins' changes, oldest first; the latest change to a topic wins. */
export function toTopics(changes: AppRecord<TopicChange>[]): Topic[] {
  const topics = new Map<string, Topic>(
    BUILT_IN.map((key) => [key, { key, icon: ICONS[key], names: null, hidden: false }]),
  );
  for (const { data } of changes) {
    const builtIn = isBuiltIn(data.key);
    topics.set(data.key, {
      key: data.key,
      icon: builtIn ? ICONS[data.key as keyof typeof ICONS] : (data.icon ?? ICONS.other),
      names: builtIn ? null : (data.names ?? {}),
      hidden: data.hidden,
    });
  }
  return [...topics.values()];
}
