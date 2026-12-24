import type { Locale } from '@zikim/sdk';

/** What this app saves. Records must be `type` aliases, not interfaces. */

/** Requests for help. Everyone signed in can read them. */
export const REQUESTS = 'requests';
/** "I'll do it", one per volunteer and request. Owned by the volunteer. */
export const OFFERS = 'offers';
/** What a volunteer can help with and when. Private: other residents never see it. */
export const VOLUNTEERS = 'volunteers';

/** Changes to the topics: new ones, and ones taken off the list. `admin-`: only app admins can write. */
export const TOPICS = 'admin-topics';

/** The topics the app starts with. Their names are in the locale files. */
export const BUILT_IN = ['home', 'ride', 'tech', 'other'] as const;
export type BuiltIn = (typeof BUILT_IN)[number];
export const isBuiltIn = (key: string): key is BuiltIn =>
  (BUILT_IN as readonly string[]).includes(key);

export const PARTS = ['morning', 'afternoon', 'evening'] as const;
export type Part = (typeof PARTS)[number];

/** 0 is Sunday, as in `Date.getDay()`. */
export const DAYS = [0, 1, 2, 3, 4, 5, 6] as const;

export const ICONS: Record<BuiltIn, string> = { home: '🔧', ride: '🚗', tech: '📱', other: '💛' };
export const PART_ICONS: Record<Part | 'any', string> = {
  morning: '🌅',
  afternoon: '☀️',
  evening: '🌙',
  any: '🕒',
};

export type HelpRequest = {
  /** A topic's key. */
  kind: string;
  text: string;
  /** The language it was written in. */
  lang: string;
  /** A local day, "2026-12-31", or null when any day is fine. */
  date: string | null;
  part: Part | 'any';
  urgent: boolean;
  /** Asked on behalf of someone else. */
  forOther: boolean;
  /** Who it is for, when an app admin asks for someone who phoned. */
  forName?: string;
  /** Offers the requester turned down, by record ID. */
  declined: string[];
};

export type Offer = {
  requestId: string;
  /** For example, when the volunteer will come. */
  note: string;
  lang: string;
  done: boolean;
  /** The volunteer can't make it after all. Kept so the requester hears about it. */
  cancelled?: boolean;
  /** Offered to step in only if someone else can't make it. */
  backup?: boolean;
  /** The backup knows it's their turn and is coming. */
  confirmed?: boolean;
};

export type Volunteer = { kinds: string[]; days: number[]; parts: Part[] };

/** Short thanks from a requester to the volunteer. Ready-made, so nobody has to type. */
export const THANKS = 'thanks';
export const THANKS_KINDS = ['thanks', 'saved', 'neighbour'] as const;
export type Thanks = {
  to: string;
  /** `quiet`: sorted, but without a message. It still counts as help. */
  kind: (typeof THANKS_KINDS)[number] | 'quiet';
  requestId: string;
};

/** What the volunteer marked as done. Private, and kept apart from offers so those can be tidied. */
export const HELPED = 'helped';
export type Helped = { requestId: string };

export type TopicChange = {
  key: string;
  /** Taken off the list. Its old requests keep their name. */
  hidden: boolean;
  /** For topics an admin added. */
  icon?: string;
  names?: Partial<Record<Locale, string>>;
};

// Anyone signed in can save a record through the hub's API, so check each one's shape and skip those
// that don't fit (ADR 0019).

type Check = (value: unknown) => boolean;
const isText: Check = (v) => typeof v === 'string';
const isFlag: Check = (v) => typeof v === 'boolean';
const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const listOf =
  (check: Check): Check =>
  (v) =>
    Array.isArray(v) && v.every(check);
const maybe =
  (check: Check): Check =>
  (v) =>
    v === undefined || check(v);
const oneOf =
  (options: readonly unknown[]): Check =>
  (v) =>
    options.includes(v);
/** A real day, such as "2026-12-31". */
const isDay: Check = (v) => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const time = Date.parse(`${v}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(v);
};
const shape =
  <T>(checks: Record<keyof T, Check>) =>
  (data: unknown): data is T =>
    isObject(data) && Object.entries<Check>(checks).every(([key, check]) => check(data[key]));

export const isRequest = shape<Required<HelpRequest>>({
  kind: isText,
  text: isText,
  lang: isText,
  date: (v) => v === null || isDay(v),
  part: oneOf([...PARTS, 'any']),
  urgent: isFlag,
  forOther: isFlag,
  forName: maybe(isText),
  declined: listOf(isText),
});
export const isOffer = shape<Required<Offer>>({
  requestId: isText,
  note: isText,
  lang: isText,
  done: isFlag,
  cancelled: maybe(isFlag),
  backup: maybe(isFlag),
  confirmed: maybe(isFlag),
});
export const isVolunteer = shape<Volunteer>({
  kinds: listOf(isText),
  days: listOf(oneOf(DAYS)),
  parts: listOf(oneOf(PARTS)),
});
export const isTopicChange = shape<Required<TopicChange>>({
  key: isText,
  hidden: isFlag,
  icon: maybe(isText),
  names: maybe((v) => isObject(v) && Object.values(v).every(isText)),
});
export const isThanks = shape<Thanks>({
  to: isText,
  kind: oneOf([...THANKS_KINDS, 'quiet']),
  requestId: isText,
});
export const isHelped = shape<Helped>({ requestId: isText });
