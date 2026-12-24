/**
 * Dates and times on the board are wall-clock times at the kibbutz: a day is "2026-12-25" and a time
 * is "08:30". Calculations use whole minutes, so a reader abroad sees the same board as one at home.
 */
export const TIME_ZONE = 'Asia/Jerusalem';
export const DAY_MINUTES = 24 * 60;

export type Moment = { day: string; minute: number };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export const isTime = (value: string): boolean => TIME.test(value);

/** The kibbutz's date and time at an instant. */
export function momentOf(instant: number): Moment {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(instant);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '0';
  return {
    day: `${part('year')}-${part('month')}-${part('day')}`,
    minute: Number(part('hour')) * 60 + Number(part('minute')),
  };
}

/** Days since 1970, so days can be compared and subtracted. NaN when it isn't a real date. */
export function dayNumber(day: string): number {
  if (!DAY.test(day)) return NaN;
  const time = Date.parse(`${day}T00:00:00Z`);
  // Date.parse accepts nothing like "2026-02-31" in some engines and rolls over in others.
  if (Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== day) return NaN;
  return time / (DAY_MINUTES * 60_000);
}

export const isDay = (value: string): boolean => !Number.isNaN(dayNumber(value));

export function dayFrom(number: number): string {
  return new Date(number * DAY_MINUTES * 60_000).toISOString().slice(0, 10);
}

export const addDays = (day: string, days: number): string => dayFrom(dayNumber(day) + days);
export const daysBetween = (from: string, to: string): number => dayNumber(to) - dayNumber(from);

/** 0 is Sunday. */
export const weekdayOf = (day: string): number => (((dayNumber(day) + 4) % 7) + 7) % 7;

export function minuteOf(time: string): number {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
}

/** Minutes since 1970 on the kibbutz's wall clock. */
export const absolute = (day: string, minute: number): number =>
  dayNumber(day) * DAY_MINUTES + minute;

export function momentFrom(minutes: number): Moment {
  const number = Math.floor(minutes / DAY_MINUTES);
  return { day: dayFrom(number), minute: minutes - number * DAY_MINUTES };
}

/** For formatting only: use it together with `timeZone: 'UTC'`. */
export const dateFor = ({ day, minute }: Moment): Date => new Date(absolute(day, minute) * 60_000);
