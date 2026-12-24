import type { CalendarEntry } from './calendarFile';

/**
 * Proposed for the SDK (ADR 0012): a link that opens Google Calendar with the event filled in, in the
 * account someone uses there. Nothing is sent until they press it. Google uses its own reminder.
 */
export function googleCalendarLink({
  title,
  place,
  details,
  day,
  time,
  minutes,
  weekly,
}: CalendarEntry): string {
  const start = Date.parse(`${day}T${time}:00Z`);
  const wallClock = (at: number) => new Date(at).toISOString().replace(/[-:]|\.\d+Z$/g, '');
  const query = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${wallClock(start)}/${wallClock(start + minutes * 60_000)}`,
    ctz: ZONE,
    stz: ZONE,
    etz: ZONE,
  });
  if (place) query.set('location', place);
  if (details) query.set('details', details);
  if (weekly) {
    const until = weekly.until ? `;UNTIL=${weekly.until.replaceAll('-', '')}T235959Z` : '';
    query.set('recur', `RRULE:FREQ=WEEKLY${until}`);
  }
  return `https://calendar.google.com/calendar/render?${query.toString()}`;
}

const ZONE = 'Asia/Jerusalem';
