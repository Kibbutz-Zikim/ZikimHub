import type { BoardEvent, Notice, Place } from './data';
import type { Range } from './hours';
import { addDays, weekdayOf } from './time';

/**
 * Made-up content for a demo, every item marked as an example. The kinds of activities are typical of
 * a kibbutz; the times and places are invented on purpose, because this code is public.
 */
export function buildExamples(t: (key: string) => string, today: string, lang: string) {
  const common = { lang, example: true };
  const range = (from: string, to: string): Range => ({ from, to });
  const week = (weekday: Range[], friday: Range[], saturday: Range[]) => [
    ...Array.from({ length: 5 }, () => weekday),
    friday,
    saturday,
  ];
  const place = (changes: Partial<Place> & Pick<Place, 'kind' | 'week'>): Place => ({
    ...common,
    name: '',
    note: '',
    specials: [],
    confirmedOn: today,
    ...changes,
  });
  const event = (
    key: string,
    day: string,
    [from, to]: [string, string],
    changes: Partial<BoardEvent> & Pick<BoardEvent, 'type'>,
  ): BoardEvent => ({
    ...common,
    title: t(`examples.${key}.title`),
    place: t(`examples.${key}.place`),
    host: '',
    details: '',
    audiences: [],
    signup: true,
    changed: { time: '', dates: '', place: '' },
    day,
    dates: [],
    from,
    to,
    weekly: false,
    until: '',
    cancelled: [],
    reasons: {},
    statusAt: {},
    ...changes,
  });
  const inDays = (days: number) => addDays(today, days);
  /** The next time it is this weekday (0 is Sunday), today included. */
  const next = (weekday: number) => inDays((weekday - weekdayOf(today) + 7) % 7);
  const weekly = { weekly: true };

  const places: Place[] = [
    place({
      kind: 'shop',
      week: week([range('07:30', '19:00')], [range('07:30', '14:00')], [range('10:00', '12:00')]),
    }),
    place({
      kind: 'clinic',
      week: week([range('08:30', '12:00'), range('14:00', '15:30')], [], []),
      note: t('examples.clinicNote'),
    }),
    place({
      kind: 'post',
      week: [[range('09:00', '11:00')], [], [range('16:00', '18:00')], [], [], [], []],
      confirmedOn: addDays(today, -45),
    }),
    place({
      kind: 'cafe',
      week: week([range('09:00', '16:00')], [range('09:00', '16:00')], [range('10:00', '17:00')]),
      specials: [
        {
          from: addDays(today, 2),
          until: addDays(today, 2),
          ranges: [],
          note: t('examples.cafeClosed'),
        },
      ],
    }),
  ];
  const events: BoardEvent[] = [
    // Every week.
    event('yoga', next(0), ['07:30', '08:30'], { ...weekly, type: 'sport', audiences: ['adults'] }),
    event('kidsCafe', next(1), ['17:00', '18:30'], {
      ...weekly,
      type: 'community',
      audiences: ['families'],
    }),
    event('yoga', next(2), ['07:30', '08:30'], { ...weekly, type: 'sport', audiences: ['adults'] }),
    event('babies', next(3), ['10:30', '12:00'], {
      ...weekly,
      type: 'community',
      audiences: ['babies'],
    }),
    event('fitness', next(4), ['17:30', '18:30'], {
      ...weekly,
      type: 'sport',
      audiences: ['youth'],
    }),
    event('market', next(5), ['08:00', '12:00'], { ...weekly, type: 'market', signup: false }),
    // On several dates.
    event('barTalk', inDays(5), ['20:30', '22:30'], {
      dates: [inDays(33), inDays(68)],
      type: 'culture',
      audiences: ['adults'],
      details: t('examples.barTalk.details'),
    }),
    // Once.
    event('lanterns', inDays(1), ['17:00', '19:00'], {
      type: 'holiday',
      audiences: ['families', 'youth'],
      cancelled: [inDays(1)],
      reasons: { [inDays(1)]: t('examples.lanterns.reason') },
    }),
    event('party', inDays(7), ['21:30', '02:00'], { type: 'party', audiences: ['adults'] }),
    event('cleanup', inDays(9), ['08:30', '11:00'], {
      type: 'volunteer',
      details: t('examples.cleanup.details'),
    }),
    event('macrame', inDays(11), ['19:00', '21:00'], { type: 'craft', audiences: ['adults'] }),
    event('talk', inDays(13), ['10:00', '11:30'], { type: 'culture', audiences: ['seniors'] }),
  ];
  const notice = (key: string, days: number, important: boolean): Notice => ({
    ...common,
    title: t(`examples.${key}.title`),
    details: t(`examples.${key}.details`),
    until: addDays(today, days),
    important,
  });
  return { places, events, notices: [notice('water', 1, true), notice('garden', 7, false)] };
}
