import type { AppRecord } from '@zikim/sdk';
import type { BoardEvent, Notice, Place } from './data';
import { groupEvents } from './schedule';
import { specialOn } from './hours';
import { addDays, type Moment } from './time';

export type SummaryTexts = {
  heading: string;
  important: string;
  events: string;
  hours: string;
  notices: string;
  nothing: string;
  cancelled: string;
  closed: string;
  dayName: (day: string) => string;
  time: (value: string) => string;
  placeName: (place: Place) => string;
};

/** The coming week as plain text for a chat group. `*…*` is bold in WhatsApp. */
export function buildSummary(
  texts: SummaryTexts,
  places: AppRecord<Place>[],
  events: AppRecord<BoardEvent>[],
  notices: AppRecord<Notice>[],
  now: Moment,
): string {
  const range = (from: string, to: string) =>
    to ? `${texts.time(from)}-${texts.time(to)}` : texts.time(from);
  const noticeLine = ({ data }: AppRecord<Notice>) =>
    `• ${data.title}${data.details ? `: ${data.details}` : ''}`;

  const groups = groupEvents(events, now);
  const eventLines = [...groups.today, ...groups.week].map(({ record: { data }, when }) => {
    const line = [`${texts.dayName(when.day)} ${range(data.from, data.to)}`, data.title, data.place]
      .filter(Boolean)
      .join(' · ');
    return `• ${when.cancelled ? `${texts.cancelled}: ` : ''}${line}`;
  });

  // Only hours that differ from the regular week: that's the news.
  const hourLines = places.flatMap(({ data }) =>
    Array.from({ length: 7 }, (_, i) => addDays(now.day, i)).flatMap((day) => {
      const special = specialOn(data, day);
      if (!special) return [];
      const times = special.ranges.map((r) => range(r.from, r.to)).join(', ') || texts.closed;
      const note = special.note ? ` (${special.note})` : '';
      return [`• ${texts.placeName(data)}, ${texts.dayName(day)}: ${times}${note}`];
    }),
  );

  const important = notices.filter((n) => n.data.important).map(noticeLine);
  const other = notices.filter((n) => !n.data.important).map(noticeLine);
  const parts = (
    [
      [texts.important, important],
      [texts.events, eventLines],
      [texts.hours, hourLines],
      [texts.notices, other],
    ] as const
  )
    .filter(([, lines]) => lines.length > 0)
    .map(([title, lines]) => [`*${title}*`, ...lines].join('\n'));
  return [`*${texts.heading}*`, ...(parts.length > 0 ? parts : [texts.nothing])].join('\n\n');
}
