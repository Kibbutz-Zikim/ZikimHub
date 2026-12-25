/**
 * What this app saves. Every record is `private`: only the resident who reported and the app's
 * managers can read it. Phone numbers are never saved here (ADR 0020).
 */
import type { AppRecord } from '@zikim/sdk';
import { isPosition, type Position } from './shared-candidate/currentPosition';

export const REPORTS = 'reports';
/** Kept apart from the reports, so a list of reports stays small and quick to load. */
export const PHOTOS = 'photos';
/** One record per resident: up to when they have seen the updates on their reports. */
export const SEEN = 'seen';
/** One record per person: which parts of the tutorial they have been shown. */
export const TUTORIAL = 'tutorial';

export const PRIVATE = { visibility: 'private' } as const;
/** The most the record store returns at once. */
export const LIST_LIMIT = 500;

export const CATEGORIES = [
  'plumbing',
  'gardening',
  'electricity',
  'home',
  'communications',
] as const;
export const URGENCIES = ['urgent', 'normal', 'low'] as const;
export const OPEN_STATUSES = ['new', 'read'] as const;
export const CLOSED_STATUSES = ['handled', 'notRelevant'] as const;
export const STATUSES = [...OPEN_STATUSES, ...CLOSED_STATUSES] as const;

export type Category = (typeof CATEGORIES)[number];
export type Urgency = (typeof URGENCIES)[number];
export type Status = (typeof STATUSES)[number];

export type Report = {
  category: Category;
  urgency: Urgency;
  location: string;
  /** The exact place, if the resident chose to add it. */
  position?: Position;
  description: string;
  /** The language the resident was using, for `UserText`. */
  lang: string;
  status: Status;
  /** Follows from `status`. Saved too, so open reports can be loaded without the whole history. */
  open: boolean;
  photoId: string | null;
};
export type Photo = { dataUrl: string };
export type Seen = { until: string };
export type TutorialPart = 'resident' | 'manager';
export type TutorialSeen = { parts: TutorialPart[] };

export type ReportRecord = AppRecord<Report>;

const isOneOf = (options: readonly string[], value: unknown) =>
  typeof value === 'string' && options.includes(value);

/** Anyone signed in can save a record, so one that doesn't fit is skipped instead of breaking a screen. */
export function isReport(data: Record<string, unknown>): data is Report {
  return (
    isOneOf(CATEGORIES, data.category) &&
    isOneOf(URGENCIES, data.urgency) &&
    isOneOf(STATUSES, data.status) &&
    typeof data.location === 'string' &&
    (data.position === undefined || isPosition(data.position)) &&
    typeof data.description === 'string' &&
    typeof data.lang === 'string' &&
    (data.photoId === null || typeof data.photoId === 'string')
  );
}

export const isPhoto = (data: Record<string, unknown>): data is Photo =>
  typeof data.dataUrl === 'string' && /^data:image\/(webp|jpeg);base64,/.test(data.dataUrl);
