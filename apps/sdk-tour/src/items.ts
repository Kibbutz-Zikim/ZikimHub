/**
 * The "Saving data" demo's records: coloured shapes in a shared jar, saved with the SDK's record
 * store in the collection `tour-items`. Names, types and the small pure helpers live here so the
 * section itself stays simple (the `zikim-app` skill suggests one module for this).
 */
import type { AppRecord } from '@zikim/sdk';

export const ITEMS_COLLECTION = 'tour-items';

export const SHAPE_IDS = ['circle', 'square', 'heart'] as const;
export const COLOUR_IDS = ['blue', 'green', 'yellow', 'red', 'purple'] as const;

export type ShapeId = (typeof SHAPE_IDS)[number];
export type ColourId = (typeof COLOUR_IDS)[number];

/**
 * What one record holds. A `type`, not an `interface`: record data must fit
 * `Record<string, unknown>`, and TypeScript only lets type aliases do that.
 */
export type TourItem = { shape: ShapeId; colour: ColourId };

const EMOJI: Record<ShapeId, Record<ColourId, string>> = {
  circle: { blue: '🔵', green: '🟢', yellow: '🟡', red: '🔴', purple: '🟣' },
  square: { blue: '🟦', green: '🟩', yellow: '🟨', red: '🟥', purple: '🟪' },
  heart: { blue: '💙', green: '💚', yellow: '💛', red: '❤️', purple: '💜' },
};

export function emojiFor(item: TourItem): string {
  return EMOJI[item.shape][item.colour];
}

/**
 * Records come from the database, so check them before trusting their shape: an older version of
 * the app, or a bug, may have saved something else.
 */
export function isTourItem(data: unknown): data is TourItem {
  if (data === null || typeof data !== 'object') return false;
  const { shape, colour } = data as Record<string, unknown>;
  return SHAPE_IDS.includes(shape as ShapeId) && COLOUR_IDS.includes(colour as ColourId);
}

/** Only the records the demo can show. */
export function validItems(records: AppRecord<TourItem>[]): AppRecord<TourItem>[] {
  return records.filter((r) => isTourItem(r.data));
}

/**
 * How long ago something was added, in a form that reads well in all four languages.
 * Hebrew writes one or two minutes or hours as "לפני שעה (1)" (a known issue), so the demo says
 * "just now", then the time of day, then whole days.
 */
export type WhenAdded =
  { kind: 'now' } | { kind: 'today'; at: Date } | { kind: 'days'; days: number };

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export function whenAdded(createdAt: string, now: Date = new Date()): WhenAdded {
  const at = new Date(createdAt);
  const ago = now.getTime() - at.getTime();
  if (ago < MINUTE) return { kind: 'now' };
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  if (at >= startOfToday) return { kind: 'today', at };
  const startOfThatDay = new Date(at);
  startOfThatDay.setHours(0, 0, 0, 0);
  return {
    kind: 'days',
    days: Math.round((startOfToday.getTime() - startOfThatDay.getTime()) / DAY),
  };
}
