/**
 * Proposed for the SDK (ADR 0012): makes an iCalendar (.ics) file, which the calendar on an iPhone,
 * a Mac, Android or a computer can open. One file can hold many events. Nothing is sent anywhere: the file is made in the browser.
 *
 * Times are wall-clock times in Israel, so a weekly event stays at the same hour when the clocks change.
 */
export type CalendarEntry = {
  /** The same id again updates the entry instead of adding a second one, in calendars that allow it. */
  id: string;
  title: string;
  place?: string;
  details?: string;
  /** "2026-12-31" and "21:00". */
  day: string;
  time: string;
  minutes: number;
  /** Repeats every week, until this day when there is one. */
  weekly?: { until: string; except: string[] };
  /** Reminds this many minutes before the start; null for no reminder. */
  remindBefore: number | null;
  /** When the entry last changed. */
  changedAt: Date;
};

const ZONE = 'Asia/Jerusalem';

/** Israel: summer time from the Friday before the last Sunday of March to the last Sunday of October. */
const ZONE_LINES = [
  'BEGIN:VTIMEZONE',
  `TZID:${ZONE}`,
  'BEGIN:DAYLIGHT',
  'DTSTART:20130329T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=FR;BYMONTHDAY=23,24,25,26,27,28,29',
  'TZOFFSETFROM:+0200',
  'TZOFFSETTO:+0300',
  'TZNAME:IDT',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'DTSTART:20131027T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
  'TZOFFSETFROM:+0300',
  'TZOFFSETTO:+0200',
  'TZNAME:IST',
  'END:STANDARD',
  'END:VTIMEZONE',
];

const escape = (text: string) => text.replace(/[\\;,]/g, '\\$&').replace(/\r\n|\r|\n/g, '\\n');

/** Lines may be at most 75 bytes; a longer one goes on in the next line, after a space. */
function fold(line: string): string {
  const encoder = new TextEncoder();
  let result = '';
  let size = 0;
  for (const letter of line) {
    const bytes = encoder.encode(letter).length;
    if (size + bytes > 74) {
      result += '\r\n ';
      size = 1;
    }
    result += letter;
    size += bytes;
  }
  return result;
}

const compact = (date: Date) => date.toISOString().replace(/[-:]|\.\d+/g, '');

/** "20261231T210000", `minutes` after a day and time on the wall clock. */
const wallClock = (day: string, time: string, minutes = 0) =>
  compact(new Date(Date.parse(`${day}T${time}:00Z`) + minutes * 60_000)).slice(0, -1);

function eventLines(entry: CalendarEntry, now: Date): string[] {
  const { day, time, minutes, weekly, remindBefore } = entry;
  const until = weekly?.until ? `;UNTIL=${weekly.until.replaceAll('-', '')}T235959Z` : '';
  return [
    'BEGIN:VEVENT',
    `UID:${entry.id}@zikimhub`,
    `DTSTAMP:${compact(now)}`,
    `SEQUENCE:${Math.floor(entry.changedAt.getTime() / 1000)}`,
    `DTSTART;TZID=${ZONE}:${wallClock(day, time)}`,
    `DTEND;TZID=${ZONE}:${wallClock(day, time, minutes)}`,
    ...(weekly ? [`RRULE:FREQ=WEEKLY${until}`] : []),
    ...(weekly?.except ?? [])
      .filter((skipped) => skipped >= day)
      .map((skipped) => `EXDATE;TZID=${ZONE}:${wallClock(skipped, time)}`),
    `SUMMARY:${escape(entry.title)}`,
    ...(entry.place ? [`LOCATION:${escape(entry.place)}`] : []),
    ...(entry.details ? [`DESCRIPTION:${escape(entry.details)}`] : []),
    ...(remindBefore === null
      ? []
      : [
          'BEGIN:VALARM',
          'ACTION:DISPLAY',
          `DESCRIPTION:${escape(entry.title)}`,
          `TRIGGER:-PT${remindBefore}M`,
          'END:VALARM',
        ]),
    'END:VEVENT',
  ];
}

export function calendarFile(entries: CalendarEntry[], now = new Date()): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ZikimHub//Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...ZONE_LINES,
    ...entries.flatMap((entry) => eventLines(entry, now)),
    'END:VCALENDAR',
  ];
  return lines.map((line) => `${fold(line)}\r\n`).join('');
}

/** Hands the file to the phone or computer, which offers to add the events to its calendar. */
export function openCalendarFile(entries: CalendarEntry[]): void {
  if (entries.length === 0) return;
  const link = document.createElement('a');
  link.href = `data:text/calendar;charset=utf-8,${encodeURIComponent(calendarFile(entries))}`;
  link.download = 'event.ics';
  document.body.append(link);
  link.click();
  link.remove();
}
