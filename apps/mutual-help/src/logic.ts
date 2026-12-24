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

/** A request together with the volunteer who took it, if anyone did. */
export type Entry = {
  request: RequestRecord;
  offer: OfferRecord | null;
  /** While open: the last volunteer who took it and then couldn't make it. */
  cancelled: OfferRecord | null;
  state: 'open' | 'taken' | 'done';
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

/** The first volunteer to offer gets the request, unless the requester turned them down. */
export function winningOffer(request: RequestRecord, offers: OfferRecord[]): OfferRecord | null {
  const valid = offers.filter(
    (o) =>
      o.data.requestId === request.id &&
      !o.data.cancelled &&
      o.ownerId !== null &&
      o.ownerId !== request.ownerId &&
      !request.data.declined.includes(o.id),
  );
  valid.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  return valid[0] ?? null;
}

export function toEntries(requests: RequestRecord[], offers: OfferRecord[]): Entry[] {
  return requests.map((request) => {
    const offer = winningOffer(request, offers);
    const cancelled = offer
      ? undefined
      : offers
          .filter((o) => o.data.requestId === request.id && o.data.cancelled)
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
    return {
      request,
      offer,
      cancelled: cancelled ?? null,
      state: !offer ? 'open' : offer.data.done ? 'done' : 'taken',
    };
  });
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
    Number(y.data.urgent) - Number(x.data.urgent) ||
    (x.data.date ?? '9999').localeCompare(y.data.date ?? '9999') ||
    x.createdAt.localeCompare(y.createdAt)
  );
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Open for over a day, or its day has passed: an app admin should look at it. */
export function needsAttention(entry: Entry, now: Date): boolean {
  return (
    entry.state === 'open' &&
    (isPast(entry.request.data, dayKey(now)) ||
      now.getTime() - new Date(entry.request.createdAt).getTime() > DAY_MS)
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
