import type { Collection } from '@zikim/sdk';
import {
  OPEN_STATUSES,
  PRIVATE,
  URGENCIES,
  type Category,
  type Photo,
  type Report,
  type ReportRecord,
  type Status,
  type TutorialPart,
  type TutorialSeen,
  type Urgency,
} from './data';
import type { Position } from './shared-candidate/currentPosition';

export type Draft = {
  category: Category | null;
  urgency: Urgency;
  location: string;
  position: Position | null;
  description: string;
};
export type DraftField = 'category' | 'location' | 'description';

/** The fields that still need an answer, in the order they appear on the screen. */
export function missingFields(draft: Draft): DraftField[] {
  const missing: DraftField[] = [];
  if (!draft.category) missing.push('category');
  if (!draft.location.trim()) missing.push('location');
  if (!draft.description.trim()) missing.push('description');
  return missing;
}

export const isOpen = (status: Status) => (OPEN_STATUSES as readonly string[]).includes(status);

export async function sendReport(
  reports: Collection<Report>,
  photos: Collection<Photo>,
  draft: Draft & { category: Category },
  photo: string | null,
  lang: string,
): Promise<void> {
  const savedPhoto = photo ? await photos.add({ dataUrl: photo }, PRIVATE) : null;
  try {
    await reports.add(
      {
        category: draft.category,
        urgency: draft.urgency,
        location: draft.location.trim(),
        ...(draft.position && { position: draft.position }),
        description: draft.description.trim(),
        lang,
        status: 'new',
        open: true,
        photoId: savedPhoto?.id ?? null,
      },
      PRIVATE,
    );
  } catch (error) {
    // Don't leave a picture behind that belongs to no report.
    if (savedPhoto) await photos.remove(savedPhoto.id).catch(() => {});
    throw error;
  }
}

/** Reads the report again first, so only its status changes. */
export async function markReport(
  reports: Collection<Report>,
  id: string,
  status: Status,
): Promise<ReportRecord> {
  const current = await reports.get(id);
  if (!current) throw new Error('This report is no longer there.');
  return reports.update(id, { ...current.data, status, open: isOpen(status) });
}

export type Filters = {
  category: Category | null;
  urgency: Urgency | null;
  status: Status | null;
};
export const NO_FILTERS: Filters = { category: null, urgency: null, status: null };

export const filterReports = (records: ReportRecord[], filters: Filters): ReportRecord[] =>
  records.filter(
    ({ data }) =>
      (!filters.category || data.category === filters.category) &&
      (!filters.urgency || data.urgency === filters.urgency) &&
      (!filters.status || data.status === filters.status),
  );

/** Urgent first. Reports of the same urgency keep their order. */
export const urgentFirst = (records: ReportRecord[]): ReportRecord[] =>
  [...records].sort(
    (a, b) => URGENCIES.indexOf(a.data.urgency) - URGENCIES.indexOf(b.data.urgency),
  );

/** Whether a manager changed this report after the resident last looked. */
export const isUpdate = (record: ReportRecord, seenUntil: string): boolean =>
  record.data.status !== 'new' && isLater(record.updatedAt, seenUntil);

/** Compares times, not text: the database and the browser write them differently. */
export const isLater = (time: string, than: string): boolean =>
  than === '' || Date.parse(time) > Date.parse(than);

/** The parts of the tutorial this person hasn't been shown yet. */
export const partsNotSeen = (parts: TutorialPart[], seen: TutorialSeen[]): TutorialPart[] =>
  parts.filter((part) => !seen.some((s) => Array.isArray(s.parts) && s.parts.includes(part)));

/** The newest of these times, or '' when there are none. */
export const latest = (times: string[]): string =>
  times.reduce((newest, time) => (isLater(time, newest) ? time : newest), '');
