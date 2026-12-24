import {
  DAY_MINUTES,
  absolute,
  addDays,
  dayNumber,
  isTime,
  minuteOf,
  momentFrom,
  weekdayOf,
  type Moment,
} from './time';

/** `to` at or before `from` means it closes after midnight. */
export type Range = { from: string; to: string };
/** Dates that differ from the regular week. No ranges means closed. */
export type Special = { from: string; until: string; ranges: Range[]; note: string };
export type Hours = { week: Range[][]; specials: Special[] };

export type Status =
  /** `until` is null when it stays open for more than a day. */
  { open: true; until: Moment | null } | { open: false; next: Moment | null };

/** How far ahead we look for the next opening: long enough for a season's closure. */
const LOOK_AHEAD_DAYS = 120;

/** The special dates that apply on a day. When several do, the shortest (most specific) wins. */
export function specialOn({ specials }: Hours, day: string): Special | null {
  const length = (s: Special) => dayNumber(s.until) - dayNumber(s.from);
  const matching = specials.filter((s) => s.from <= day && day <= s.until);
  return matching.sort((a, b) => length(a) - length(b))[0] ?? null;
}

export function rangesOn(hours: Hours, day: string): Range[] {
  const ranges = specialOn(hours, day)?.ranges ?? hours.week[weekdayOf(day)] ?? [];
  return ranges
    .filter((r) => isTime(r.from) && isTime(r.to))
    .sort((a, b) => a.from.localeCompare(b.from));
}

/** Openings as minutes, joined where one starts before the last has ended. */
function openings(hours: Hours, firstDay: string, days: number) {
  const joined: { start: number; end: number }[] = [];
  for (let i = 0; i < days; i++) {
    const day = addDays(firstDay, i);
    for (const { from, to } of rangesOn(hours, day)) {
      const start = absolute(day, minuteOf(from));
      const end = absolute(day, minuteOf(to)) + (to <= from ? DAY_MINUTES : 0);
      const last = joined.at(-1);
      if (last && start <= last.end) last.end = Math.max(last.end, end);
      else joined.push({ start, end });
    }
  }
  return joined;
}

export function statusOf(hours: Hours, now: Moment): Status {
  const at = absolute(now.day, now.minute);
  // Start yesterday, for places that close after midnight.
  const list = openings(hours, addDays(now.day, -1), LOOK_AHEAD_DAYS);
  const current = list.find((o) => o.start <= at && at < o.end);
  if (current) {
    return { open: true, until: current.end - at > DAY_MINUTES ? null : momentFrom(current.end) };
  }
  const next = list.find((o) => o.start > at);
  return { open: false, next: next ? momentFrom(next.start) : null };
}
