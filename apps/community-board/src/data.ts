import type { AppRecord } from '@zikim/sdk';
import type { Hours } from './hours';
import { isDay } from './time';

/**
 * What this app saves. Records must be `type` aliases, not interfaces. In a collection whose name starts
 * with `admin-`, the database lets only the board's managers write (ADR 0019).
 */
export const PLACES = 'admin-places';
export const EVENTS = 'admin-events';
export const NOTICES = 'admin-notices';
/** Who is coming to what. Everyone signed in can read these: the organiser needs the names. */
export const SIGNUPS = 'signups';
/** One private record per person: what interests them. */
export const FOLLOWS = 'follows';

/** The kinds of place, with their emoji. Names are in the locale files, under `kinds`. */
export const KINDS = {
  shop: '🛒',
  clinic: '🏥',
  pool: '🏊',
  post: '📮',
  cafe: '☕',
  pub: '🍺',
  library: '📚',
  office: '🏢',
  other: '📍',
} as const;
export type Kind = keyof typeof KINDS;

export type Place = Hours & {
  kind: Kind;
  /** Empty: use the kind's own name, which is translated. */
  name: string;
  note: string;
  /** The day someone last said these hours are right. */
  confirmedOn: string;
  /** The language the texts were written in. */
  lang: string;
  /** Made-up content for a demo. */
  example: boolean;
};

/**
 * What an event is about. The colour is a theme colour, used as a light fill with a strong edge;
 * the emoji and the name (under `types` in the locale files) always say the same thing in words.
 */
export const EVENT_TYPES = {
  community: { emoji: '☕', fill: 'zikim.1', edge: 'zikim.7' },
  culture: { emoji: '🎭', fill: 'grape.1', edge: 'grape.9' },
  party: { emoji: '🎉', fill: 'orange.1', edge: 'orange.9' },
  sport: { emoji: '🧘', fill: 'teal.1', edge: 'teal.9' },
  craft: { emoji: '🎨', fill: 'pink.1', edge: 'pink.9' },
  holiday: { emoji: '🏮', fill: 'yellow.1', edge: 'yellow.9' },
  market: { emoji: '🥕', fill: 'sand.1', edge: 'sand.7' },
  volunteer: { emoji: '🌱', fill: 'lime.1', edge: 'lime.9' },
} as const;
export type EventType = keyof typeof EVENT_TYPES;

/** Who an event is meant for. Names are in the locale files, under `audiences`. */
export const AUDIENCES = {
  babies: '👶',
  families: '👨‍👩‍👧',
  youth: '🎒',
  adults: '🧑',
  seniors: '🌻',
  women: '👩',
  men: '👨',
} as const;
export type Audience = keyof typeof AUDIENCES;

/** What people who signed up are told about when it changes. `dates`: when an event that repeats is on. */
export type Change = 'time' | 'dates' | 'place';

export type BoardEvent = {
  title: string;
  type: EventType;
  /** Empty: for everyone. */
  audiences: Audience[];
  /** Whether people can sign up on the board. */
  signup: boolean;
  /** When each of these last changed, as an ISO date and time; empty when it never did. */
  changed: Record<Change, string>;
  place: string;
  /** The person or group behind it, when that isn't whoever posted it. */
  host: string;
  details: string;
  /** The first (or only) day. */
  day: string;
  /** The other days of an event on several dates; empty for a weekly one. */
  dates: string[];
  from: string;
  /** Empty when the end isn't known. */
  to: string;
  weekly: boolean;
  /** The last day of a weekly event; empty when it has none. */
  until: string;
  /** Days on which it is cancelled, and why, for those where someone wrote a reason. */
  cancelled: string[];
  reasons: Record<string, string>;
  /** When each day was last cancelled or put back, as an ISO date and time. */
  statusAt: Record<string, string>;
  lang: string;
  example: boolean;
};

export type Notice = {
  title: string;
  details: string;
  /** The last day it is shown. */
  until: string;
  important: boolean;
  lang: string;
  example: boolean;
};

/** Someone is coming to an event. */
export type Signup = {
  eventId: string;
  /** Empty: every time it is on. */
  day: string;
  /** For every time: the days they can't come after all. */
  except: string[];
  people: number;
  /** Kept so the person can be told if the event is deleted. */
  title: string;
  example: boolean;
};

/** How many minutes before an event a calendar reminds. Names are under `calendarFile.remind`. */
export const REMINDERS = { none: null, hour: 60, twoHours: 120, day: 24 * 60 } as const;
export type Reminder = keyof typeof REMINDERS;

export type Follows = {
  /** The categories someone subscribed to: by subject and by audience. */
  types: EventType[];
  audiences: Audience[];
  /** Events to be told about without signing up, and their names in case one is deleted. */
  events: string[];
  titles: Record<string, string>;
  /** When they subscribed to each of these (ISO): what changed before that isn't news to them. */
  since: Record<string, string>;
  /** News up to this ISO date and time has been read. */
  seenAt: string;
  /** Whether they want events in their own calendar, and with which reminder. */
  calendar: boolean;
  remind: Reminder;
  /** What was already offered to their calendar, and when (ISO). The keys are in myCalendar.ts. */
  added: Record<string, string>;
};

/** An event nobody has filled in yet. */
export const NEW_EVENT: BoardEvent = {
  title: '',
  type: 'community',
  audiences: [],
  signup: true,
  changed: { time: '', dates: '', place: '' },
  place: '',
  host: '',
  details: '',
  day: '',
  dates: [],
  from: '',
  to: '',
  weekly: false,
  until: '',
  cancelled: [],
  reasons: {},
  statusAt: {},
  lang: '',
  example: false,
};

export const MAX_PEOPLE = 8;

/**
 * Sign-ups that are safe to use. Anyone signed in can write their own through the API, so nothing in one is
 * taken for granted: a broken one must not break an event for everyone.
 */
export function completeSignups(records: AppRecord<Signup>[]): AppRecord<Signup>[] {
  return records.flatMap((record) => {
    const { eventId, day, except, people, title, example }: Record<string, unknown> = record.data;
    if (typeof eventId !== 'string' || typeof day !== 'string' || (day && !isDay(day))) return [];
    const data: Signup = {
      eventId,
      day,
      except: Array.isArray(except) ? except.filter((d) => typeof d === 'string' && isDay(d)) : [],
      people: Math.min(MAX_PEOPLE, Math.max(1, Math.floor(Number(people)) || 1)),
      title: typeof title === 'string' ? title : '',
      example: example === true,
    };
    return [{ ...record, data }];
  });
}

/** An object without one of its keys. */
export const without = <T>(all: Record<string, T>, key: string): Record<string, T> =>
  Object.fromEntries(Object.entries(all).filter(([other]) => other !== key));

/** Fills in what a record saved by another version of the app doesn't have. */
export function completeEvent(data: Partial<BoardEvent>): BoardEvent {
  const event = {
    ...NEW_EVENT,
    ...data,
    changed: { ...NEW_EVENT.changed, ...data.changed },
  };
  return event.type in EVENT_TYPES ? event : { ...event, type: NEW_EVENT.type };
}

/** How many days an event on several dates can have. */
export const MAX_DATES = 30;
export const LIMITS = { title: 80, place: 60, details: 600, note: 120 } as const;
/** After this many days without confirmation, the board says the hours may be out of date. */
export const STALE_DAYS = 30;

const EMAIL = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i;
/** Links have long numbers and "@" in them. Those that open a chat with someone do count. */
const LINK = /https?:\/\/(?!(?:wa\.me|api\.whatsapp\.com)\b)\S+/gi;
const FULL_DATE = /\b\d{1,2}([./-])\d{1,2}\1\d{2,4}\b/g;
/** "20:00", "9.30" and "25/12". */
const TIME_OR_DATE = /\b\d{1,2}[.:/]\d{1,2}\b/g;
/** Starts with 0, 972 or +, or is one long number; the usual separators may be in between. */
const PHONE = /(?:\+\d|(?<!\d)(?:0\d|972))(?:[\s()./\-\u2010-\u2015\u05be]{0,3}\d){7,}|\d{9,}/;

/** Contact details must not be saved in records (ADR 0015). */
export const hasContactDetails = (...texts: string[]): boolean =>
  texts.some((text) => {
    const words = text.replace(LINK, ' ');
    return (
      EMAIL.test(words) || PHONE.test(words.replace(FULL_DATE, ' ').replace(TIME_OR_DATE, ' '))
    );
  });
