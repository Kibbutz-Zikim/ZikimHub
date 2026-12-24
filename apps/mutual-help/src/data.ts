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
};

export type Volunteer = { kinds: string[]; days: number[]; parts: Part[] };

/** Short thanks from a requester to the volunteer. Ready-made, so nobody has to type. */
export const THANKS = 'thanks';
export const THANKS_KINDS = ['thanks', 'saved', 'neighbour'] as const;
export type Thanks = { to: string; kind: (typeof THANKS_KINDS)[number] };

export type TopicChange = {
  key: string;
  /** Taken off the list. Its old requests keep their name. */
  hidden: boolean;
  /** For topics an admin added. */
  icon?: string;
  names?: Partial<Record<Locale, string>>;
};
