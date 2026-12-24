/**
 * Times are saved as Israel wall-clock text, `YYYY-MM-DDTHH:mm`, and dates as `YYYY-MM-DD`.
 * Text in this form sorts and compares correctly with `<` and `>`. The arithmetic here never uses
 * the device's own time zone.
 */
const TIME = /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/;
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;
const MINUTE = 60_000;

export const DAY_MINUTES = 24 * 60;

/** The same wall-clock reading, as if it were UTC. Format it with `timeZone: 'UTC'`. */
export function toUtcDate(time: string): Date {
  return new Date(`${time.length === 10 ? `${time}T00:00` : time}:00Z`);
}

function fromUtcDate(date: Date): string {
  return date.toISOString().slice(0, 16);
}

export function isDate(value: unknown): value is string {
  return typeof value === 'string' && value.length === 10 && isTime(`${value}T00:00`);
}

/** True for a real moment: 30 February isn't one. */
export function isTime(value: unknown): value is string {
  if (typeof value !== 'string' || !TIME.test(value)) return false;
  const date = toUtcDate(value);
  return !Number.isNaN(date.getTime()) && fromUtcDate(date) === value;
}

/** `HH:mm`. */
export function isClock(value: unknown): value is string {
  return typeof value === 'string' && CLOCK.test(value);
}

/** Now in Israel, wherever the device is. */
export function nowInIsrael(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jerusalem',
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`;
}

export const dateOf = (time: string): string => time.slice(0, 10);
export const clockOf = (time: string): string => time.slice(11, 16);
export const monthOf = (time: string): string => time.slice(0, 7);

export function addMinutes(time: string, minutes: number): string {
  return fromUtcDate(new Date(toUtcDate(time).getTime() + minutes * MINUTE));
}

export function addDays(date: string, days: number): string {
  return dateOf(addMinutes(`${date}T00:00`, days * DAY_MINUTES));
}

export function addMonths(month: string, months: number): string {
  const index = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + months;
  return `${String(Math.floor(index / 12)).padStart(4, '0')}-${String((index % 12) + 1).padStart(2, '0')}`;
}

export function minutesBetween(start: string, end: string): number {
  return (toUtcDate(end).getTime() - toUtcDate(start).getTime()) / MINUTE;
}

/** 0 is Sunday. */
export function weekdayOf(date: string): number {
  return toUtcDate(date).getUTCDay();
}

export type TimeRange = { start: string; end: string };

/** 20:00 to 02:00 ends the next day; so does a closing time equal to the opening time. */
export function rangeFrom(date: string, from: string, to: string): TimeRange {
  return { start: `${date}T${from}`, end: `${to > from ? date : addDays(date, 1)}T${to}` };
}

/** Whether to say "the next day" beside the end time. */
export function endsNextDay({ start, end }: TimeRange): boolean {
  return dateOf(end) > dateOf(start);
}
