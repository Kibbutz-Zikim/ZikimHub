import { describe, expect, it } from 'vitest';
import type { AppRecord } from '@zikim/sdk';
import {
  completeSignups,
  hasContactDetails,
  type BoardEvent,
  type Notice,
  type Signup,
} from '../src/data';
import {
  currentDay,
  currentNotices,
  groupEvents,
  matches,
  nextOccurrence,
  occurrencesBetween,
  weekOf,
} from '../src/schedule';
import { calendarFile, type CalendarEntry } from '../src/shared-candidate/calendarFile';
import { specialOn, statusOf, type Hours, type Range } from '../src/hours';
import { addDays, isDay, momentOf, weekdayOf } from '../src/time';
import { entriesOf, itemOf, markAdded, myItems, notAdded } from '../src/myCalendar';
import {
  NO_FOLLOWS,
  signupsFor,
  stampChanges,
  stampSince,
  subscribed,
  whatsNew,
} from '../src/whatsNew';

// 2026-12-25 is a Friday.
const at = (day: string, time: string) => ({
  day,
  minute: Number(time.slice(0, 2)) * 60 + Number(time.slice(3)),
});
const range = (from: string, to: string): Range => ({ from, to });
const weekdays = range('08:00', '19:00');
const shop: Hours = {
  week: [[weekdays], [weekdays], [weekdays], [weekdays], [weekdays], [range('08:00', '14:00')], []],
  specials: [],
};

describe('time', () => {
  it('uses Israel time in winter and in summer', () => {
    expect(momentOf(Date.UTC(2026, 11, 24, 22, 30))).toEqual({ day: '2026-12-25', minute: 30 });
    expect(momentOf(Date.UTC(2026, 6, 1, 5, 0))).toEqual({ day: '2026-07-01', minute: 480 });
  });
  it('knows weekdays, crosses years and refuses dates that do not exist', () => {
    expect(weekdayOf('2026-12-25')).toBe(5);
    expect(weekdayOf('1969-12-28')).toBe(0);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect([isDay('2026-02-31'), isDay(''), isDay('2028-02-29')]).toEqual([false, false, true]);
  });
});

describe('opening hours', () => {
  it('is open until closing time, and closed from that minute', () => {
    expect(statusOf(shop, at('2026-12-25', '13:59'))).toEqual({
      open: true,
      until: at('2026-12-25', '14:00'),
    });
    expect(statusOf(shop, at('2026-12-25', '14:00'))).toEqual({
      open: false,
      next: at('2026-12-27', '08:00'),
    });
  });
  it('says when it opens later the same day', () => {
    const clinic = {
      ...shop,
      week: shop.week.map(() => [range('16:00', '18:00'), range('08:00', '12:00')]),
    };
    expect(statusOf(clinic, at('2026-12-24', '13:00'))).toEqual({
      open: false,
      next: at('2026-12-24', '16:00'),
    });
  });
  it('stays open after midnight', () => {
    const pub: Hours = { week: [[], [], [], [], [range('21:00', '02:00')], [], []], specials: [] };
    const closing = { open: true, until: at('2026-12-25', '02:00') };
    expect(statusOf(pub, at('2026-12-24', '23:00'))).toEqual(closing);
    expect(statusOf(pub, at('2026-12-25', '01:00'))).toEqual(closing);
    expect(statusOf(pub, at('2026-12-25', '02:00')).open).toBe(false);
  });
  it('lets special dates win over the week, and the shortest win over longer ones', () => {
    const closed = { from: '2026-12-20', until: '2026-12-31', ranges: [], note: 'Holiday' };
    const oneDay = {
      from: '2026-12-25',
      until: '2026-12-25',
      ranges: [range('10:00', '12:00')],
      note: '',
    };
    const hours = { ...shop, specials: [closed, oneDay] };
    expect(statusOf(hours, at('2026-12-25', '11:00')).open).toBe(true);
    expect(statusOf(hours, at('2026-12-25', '12:30'))).toEqual({
      open: false,
      next: at('2027-01-01', '08:00'),
    });
    expect(specialOn(hours, '2026-12-24')).toBe(closed);
  });
  it('copes with a place that never closes, and one with no hours', () => {
    const always = { week: shop.week.map(() => [range('00:00', '00:00')]), specials: [] };
    expect(statusOf(always, at('2026-12-25', '11:00'))).toEqual({ open: true, until: null });
    expect(statusOf({ week: [], specials: [] }, at('2026-12-25', '11:00'))).toEqual({
      open: false,
      next: null,
    });
  });
});

const event = (changes: Partial<BoardEvent>): BoardEvent => ({
  title: 'Test',
  type: 'community',
  audiences: [],
  signup: true,
  changed: { time: '', dates: '', place: '' },
  dates: [],
  place: '',
  host: '',
  reasons: {},
  statusAt: {},
  details: '',
  day: '2026-12-25',
  from: '20:00',
  to: '22:00',
  weekly: false,
  until: '',
  cancelled: [],
  lang: 'en',
  example: false,
  ...changes,
});
const record = <T extends Record<string, unknown>>(id: string, data: T): AppRecord<T> => ({
  id,
  data,
  ownerId: 'u1',
  ownerName: 'Tester One',
  isMine: true,
  visibility: 'members',
  createdAt: `2026-12-2${id}T10:00:00Z`,
  updatedAt: `2026-12-2${id}T10:00:00Z`,
});

describe('events', () => {
  it('disappears when it ends, or two hours after it starts', () => {
    expect(nextOccurrence(event({}), at('2026-12-25', '21:59'))).not.toBeNull();
    expect(nextOccurrence(event({}), at('2026-12-25', '22:00'))).toBeNull();
    expect(nextOccurrence(event({ to: '' }), at('2026-12-25', '21:59'))).not.toBeNull();
    expect(nextOccurrence(event({ to: '' }), at('2026-12-25', '22:00'))).toBeNull();
  });
  it('moves a weekly event to next week, until its last day', () => {
    const weekly = event({ weekly: true, until: '2027-01-08' });
    expect(nextOccurrence(weekly, at('2026-12-25', '21:00'))?.day).toBe('2026-12-25');
    expect(nextOccurrence(weekly, at('2026-12-25', '22:00'))?.day).toBe('2027-01-01');
    expect(nextOccurrence(weekly, at('2027-01-08', '22:00'))).toBeNull();
  });
  it('cancels one week only', () => {
    const weekly = event({ weekly: true, cancelled: ['2026-12-25'] });
    expect(nextOccurrence(weekly, at('2026-12-25', '10:00'))?.cancelled).toBe(true);
    expect(nextOccurrence(weekly, at('2026-12-26', '10:00'))?.cancelled).toBe(false);
  });
  it('groups by today, this week and later, soonest first', () => {
    const groups = groupEvents(
      [
        record('1', event({ day: '2027-01-01' })),
        record('2', event({ day: '2026-12-31' })),
        record('3', event({ from: '18:00', to: '' })),
        record('4', event({ day: '2026-12-24', from: '21:00', to: '02:00' })),
        record('5', event({ day: '2026-12-20' })),
      ],
      at('2026-12-25', '01:00'),
    );
    const ids = (list: { record: { id: string } }[]) => list.map((i) => i.record.id);
    expect(ids(groups.today)).toEqual(['4', '3']);
    expect(ids(groups.week)).toEqual(['2']);
    expect(ids(groups.later)).toEqual(['1']);
  });
  it('shows every date within a week, and otherwise only the next one', () => {
    const days = (dates: string[]) => {
      const list = [record('1', event({ day: '2026-12-25', dates }))];
      const groups = groupEvents(list, at('2026-12-25', '10:00'));
      return [...groups.today, ...groups.week, ...groups.later].map(({ when }) => when.day);
    };
    expect(days(['2026-12-28', '2027-01-28'])).toEqual(['2026-12-25', '2026-12-28']);
    const later = [record('1', event({ day: '2027-01-10', dates: ['2027-01-12'] }))];
    expect(groupEvents(later, at('2026-12-25', '10:00')).later).toHaveLength(1);
  });
  it('knows which day to show after the dates changed', () => {
    const now = at('2026-12-25', '10:00');
    const several = event({ day: '2026-12-30', dates: ['2027-01-30'] });
    expect(currentDay(several, '2027-01-30', now)).toBe('2027-01-30');
    expect(currentDay(several, '2027-01-12', now)).toBe('2026-12-30');
    expect(currentDay(event({ day: '2026-12-20' }), '2026-12-19', now)).toBe('2026-12-20');
  });
});

describe('sign-ups written by anyone', () => {
  const load = (data: Record<string, unknown>) =>
    completeSignups([record('1', data as unknown as Signup)]).map((r) => r.data);
  it('leaves out broken ones, and repairs what it can', () => {
    expect(load({ eventId: '1', day: 'x' })).toEqual([]);
    expect(load({ eventId: 1, day: '' })).toEqual([]);
    expect(load({ eventId: '1', day: '', except: 5, people: 5000, title: {} })).toEqual([
      { eventId: '1', day: '', except: [], people: 8, title: '', example: false },
    ]);
    expect(load({ eventId: '1', day: '2026-12-25', people: -3 })[0]?.people).toBe(1);
  });
  it('counts each person once', () => {
    const data = { eventId: '1', day: '2026-12-25', except: [], people: 2, title: '' };
    const twice = ['2', '3'].map((id) => record<Signup>(id, { ...data, example: false }));
    expect(signupsFor(twice, record('1', event({})), '2026-12-25')).toHaveLength(1);
  });
});

describe('notices', () => {
  const notice = (until: string, important = false): Notice => ({
    title: 'Test',
    details: '',
    until,
    important,
    lang: 'en',
    example: false,
  });
  it('shows a notice through its last day, important ones first', () => {
    const list = currentNotices(
      [
        record('1', notice('2026-12-25', true)),
        record('2', notice('2026-12-25')),
        record('3', notice('2026-12-24')),
        record('4', notice('2026-12-30')),
      ],
      '2026-12-25',
    );
    expect(list.map((r) => r.id)).toEqual(['1', '4', '2']);
  });
});

describe('events that repeat', () => {
  const evenings = event({ day: '2026-12-25', dates: ['2027-02-19', '2027-01-22'] });
  it('is on at every chosen date, in order, and over after the last', () => {
    const next = (day: string, time: string) => nextOccurrence(evenings, at(day, time))?.day;
    expect(next('2026-12-25', '21:00')).toBe('2026-12-25');
    expect(next('2026-12-25', '22:00')).toBe('2027-01-22');
    expect(next('2027-02-19', '22:00')).toBeUndefined();
    expect(occurrencesBetween(evenings, '2027-01-01', '2027-12-31').map((o) => o.day)).toEqual([
      '2027-01-22',
      '2027-02-19',
    ]);
  });
});

describe('the week', () => {
  it('runs from Sunday to Saturday, across months and years', () => {
    const days = weekOf([], '2026-12-30').map(({ day }) => day);
    expect([days[0], days[6], days.length]).toEqual(['2026-12-27', '2027-01-02', 7]);
    expect(weekOf([], '2026-12-27')[0]?.day).toBe('2026-12-27');
  });
  it('shows each event on its days, earliest first, cancelled ones included', () => {
    const weekly = event({
      day: '2026-12-11',
      weekly: true,
      until: '2027-01-08',
      cancelled: ['2026-12-18'],
    });
    const early = event({ day: '2026-12-25', from: '08:00', to: '' });
    const week = (day: string) =>
      weekOf([record('1', weekly), record('2', early)], day).flatMap((d) =>
        d.events.map(
          ({ record: r, when }) => `${r.id} ${d.day}${when.cancelled ? ' cancelled' : ''}`,
        ),
      );
    expect(week('2026-12-06')).toEqual(['1 2026-12-11']);
    expect(week('2026-12-14')).toEqual(['1 2026-12-18 cancelled']);
    expect(week('2026-12-25')).toEqual(['2 2026-12-25', '1 2026-12-25']);
    expect(week('2027-01-10')).toEqual([]);
  });
  it('counts an event for everyone as suitable for any audience', () => {
    const youth = { type: null, audience: 'youth' } as const;
    expect(matches(event({}), youth)).toBe(true);
    expect(matches(event({ audiences: ['babies'] }), youth)).toBe(false);
    expect(matches(event({}), { type: 'sport', audience: null })).toBe(false);
  });
});

describe('what is new for someone', () => {
  const now = at('2026-12-25', '11:00');
  const signup = (eventId: string, day: string, example = false) =>
    record<Signup>('4', { eventId, day, except: [], people: 1, title: 'Test', example });
  const kinds = (...args: Parameters<typeof whatsNew>) => whatsNew(...args).map((n) => n.kind);
  const changed = { time: '', dates: '', place: '' };

  it('reminds from the day before until the event is over', () => {
    const on = (day: string) => [record('1', event({ day }))];
    expect(kinds(on('2026-12-26'), [signup('1', '2026-12-26')], NO_FOLLOWS, now)).toEqual(['soon']);
    expect(kinds(on('2026-12-27'), [signup('1', '2026-12-27')], NO_FOLLOWS, now)).toEqual([]);
    expect(
      kinds(on('2026-12-25'), [signup('1', '2026-12-25')], NO_FOLLOWS, at('2026-12-25', '22:00')),
    ).toEqual([]);
  });
  it('tells about changes made after signing up, until they are read', () => {
    const moved = event({
      day: '2027-01-10',
      changed: { ...changed, time: '2026-12-25T08:00:00Z' },
    });
    const list = [record('1', moved)];
    // They signed up for another day; a one-time event has only one.
    const mine = [signup('1', '2027-01-03')];
    expect(whatsNew(list, mine, NO_FOLLOWS, now)).toMatchObject([
      { kind: 'changed', day: '2027-01-10', changes: ['time'], at: '2026-12-25T08:00:00Z' },
    ]);
    const seen = { ...NO_FOLLOWS, seenAt: '2026-12-25T08:00:00Z' };
    expect(whatsNew(list, mine, seen, now)).toEqual([]);
    const before = { ...changed, time: '2026-12-24T08:00:00Z' };
    expect(whatsNew([record('1', { ...moved, changed: before })], mine, NO_FOLLOWS, now)).toEqual(
      [],
    );
  });
  it('keeps saying that an event is cancelled when it is today or tomorrow', () => {
    const off = event({
      day: '2026-12-26',
      cancelled: ['2026-12-26'],
      statusAt: { '2026-12-26': '2026-12-25T08:00:00Z' },
    });
    const seen = { ...NO_FOLLOWS, seenAt: '2026-12-25T09:00:00Z' };
    expect(kinds([record('1', off)], [signup('1', '2026-12-26')], seen, now)).toEqual([
      'cancelled',
    ]);
  });
  it('does not mix up the weeks of a weekly event', () => {
    const weekly = event({
      day: '2026-12-20',
      weekly: true,
      cancelled: ['2026-12-27'],
      statusAt: { '2026-12-27': '2026-12-25T08:00:00Z' },
    });
    const list = [record('1', weekly)];
    expect(kinds(list, [signup('1', '2026-12-27')], NO_FOLLOWS, now)).toEqual(['cancelled']);
    expect(kinds(list, [signup('1', '2027-01-03')], NO_FOLLOWS, now)).toEqual([]);
  });
  it('tells people when an event they signed up for was deleted', () => {
    expect(kinds([], [signup('9', '2026-12-30')], NO_FOLLOWS, now)).toEqual(['removed']);
    expect(kinds([], [signup('9', '2026-12-24')], NO_FOLLOWS, now)).toEqual([]);
    expect(kinds([], [signup('9', '2026-12-30', true)], NO_FOLLOWS, now)).toEqual([]);
  });
  it('announces new events that match, but not their own', () => {
    const wants = { ...NO_FOLLOWS, audiences: ['babies' as const] };
    const babies = event({ day: '2026-12-30', audiences: ['babies'] });
    const theirs = { ...record('1', babies), isMine: false };
    expect(kinds([theirs], [], wants, now)).toEqual(['new']);
    expect(kinds([{ ...theirs, isMine: true }], [], wants, now)).toEqual([]);
    expect(kinds([theirs], [], NO_FOLLOWS, now)).toEqual([]);
    expect(kinds([theirs], [], { ...wants, seenAt: theirs.createdAt }, now)).toEqual([]);
  });
  it('subscribes to subjects and audiences separately', () => {
    const wants = { types: ['sport' as const], audiences: ['youth' as const] };
    const gets = (changes: Partial<BoardEvent>) =>
      subscribed(event(changes), { ...NO_FOLLOWS, ...wants });
    expect(gets({ type: 'sport', audiences: ['seniors'] })).toBe(true);
    expect(gets({ type: 'party', audiences: ['youth', 'adults'] })).toBe(true);
    // For everyone isn't the same as for teens.
    expect(gets({ type: 'party' })).toBe(false);
  });
  it('reminds of events in a category, and tells when they change', () => {
    const wants = { ...NO_FOLLOWS, types: ['community' as const], seenAt: '2026-12-25T00:00:00Z' };
    const theirs = (changes: Partial<BoardEvent>) => [
      { ...record('1', event(changes)), isMine: false },
    ];
    expect(kinds(theirs({ day: '2026-12-26' }), [], wants, now)).toEqual(['soon']);
    const place = { ...changed, place: '2026-12-25T08:00:00Z' };
    expect(kinds(theirs({ day: '2026-12-30', changed: place }), [], wants, now)).toEqual([
      'changed',
    ]);
    // Already offered to their calendar, so it isn't news.
    const added = { ...wants, seenAt: '', added: { '1': '2026-12-25T08:00:00Z' } };
    expect(kinds(theirs({ day: '2026-12-30' }), [], added, now)).toEqual([]);
  });
  it('follows every date after signing up for all of them', () => {
    const weekly = event({ day: '2026-12-19', weekly: true });
    expect(kinds([record('1', weekly)], [signup('1', '')], NO_FOLLOWS, now)).toEqual(['soon']);
    expect(signupsFor([signup('1', '')], record('1', weekly), '2027-01-09')).toHaveLength(1);
    expect(whatsNew([], [signup('9', '')], NO_FOLLOWS, now)).toMatchObject([
      { kind: 'removed', day: '' },
    ]);
  });
  it('tells about added dates only to those who want all of them', () => {
    const several = event({
      day: '2026-12-30',
      dates: ['2027-01-30'],
      changed: { ...changed, dates: '2026-12-25T08:00:00Z' },
    });
    const list = [record('1', several)];
    expect(kinds(list, [signup('1', '2026-12-30')], NO_FOLLOWS, now)).toEqual([]);
    expect(kinds(list, [signup('1', '')], NO_FOLLOWS, now)).toEqual(['changed']);
  });
  it('follows an event without signing up', () => {
    const follows = { ...NO_FOLLOWS, events: ['1'] };
    expect(kinds([record('1', event({ day: '2026-12-26' }))], [], follows, now)).toEqual(['soon']);
  });
  it('stamps only what really changed', () => {
    const before = event({ changed: { ...changed, place: 'earlier' } });
    const after = { ...before, from: '21:00', details: 'More' };
    expect(stampChanges(before, after, 'now').changed).toEqual({
      time: 'now',
      dates: '',
      place: 'earlier',
    });
    const several = event({ day: '2026-12-25', dates: ['2027-01-22'] });
    const later = { ...several, day: '2027-01-22', dates: ['2027-02-19'] };
    expect(stampChanges(several, later, 'now').changed).toEqual({ ...changed, dates: 'now' });
  });
  it('counts sign-ups per week, and moves them along with the weekday', () => {
    const list = [signup('1', '2026-12-27'), signup('1', '2027-01-03'), signup('2', '2026-12-27')];
    const sundays = record('1', event({ day: '2026-12-20', weekly: true }));
    expect(signupsFor(list, sundays, '2026-12-27')).toHaveLength(1);
    const mondays = record('1', event({ day: '2026-12-21', weekly: true }));
    expect(signupsFor(list, mondays, '2026-12-28')).toHaveLength(1);
    // Moved back a day, their Sunday is now the Saturday before it.
    const saturdays = record('1', event({ day: '2026-12-19', weekly: true }));
    expect(signupsFor(list, saturdays, '2026-12-26')).toHaveLength(1);
  });
  it('never moves people to another date of an event on several dates, but tells them', () => {
    const list = [signup('1', '2027-01-12')];
    const without = record('1', event({ day: '2027-01-05', dates: ['2027-01-26'] }));
    expect(signupsFor(list, without, '2027-01-26')).toEqual([]);
    expect(whatsNew([without], list, NO_FOLLOWS, now)).toMatchObject([
      { kind: 'removed', day: '2027-01-12' },
    ]);
    // The same when a weekly event ends before their date.
    const ended = record('1', event({ day: '2026-12-22', weekly: true, until: '2027-01-05' }));
    expect(kinds([ended], list, NO_FOLLOWS, now)).toEqual(['removed']);
  });
  it('tells when a date of an event that repeats was cancelled, or is on after all', () => {
    const statusAt = { '2027-01-03': '2026-12-25T08:00:00Z' };
    const weekly = event({ day: '2026-12-27', weekly: true, statusAt });
    const off = record('1', { ...weekly, cancelled: ['2027-01-03'] });
    // Right away, although another date comes first.
    expect(whatsNew([off], [signup('1', '')], NO_FOLLOWS, now)).toMatchObject([
      { kind: 'cancelled', day: '2027-01-03' },
    ]);
    const on = [record('1', weekly)];
    expect(whatsNew(on, [signup('1', '2027-01-03')], NO_FOLLOWS, now)).toMatchObject([
      { kind: 'changed', day: '2027-01-03', changes: ['status'] },
    ]);
    expect(kinds(on, [signup('1', '')], NO_FOLLOWS, now)).toEqual(['changed']);
    // Not to someone who can't come on that date anyway.
    const away = signup('1', '');
    away.data.except = ['2027-01-03'];
    expect(kinds([off], [away], NO_FOLLOWS, now)).toEqual([]);
  });
  it('does not present what happened before someone subscribed as news', () => {
    const place = { ...changed, place: '2026-12-24T08:00:00Z' };
    const theirs = { ...record('1', event({ day: '2026-12-30', changed: place })), isMine: false };
    const wants = { ...NO_FOLLOWS, types: ['community' as const] };
    const since = { community: '2026-12-25T07:00:00Z' };
    expect(kinds([theirs], [], { ...wants, since }, now)).toEqual([]);
    expect(
      kinds([theirs], [], { ...NO_FOLLOWS, events: ['1'], since: { '1': since.community } }, now),
    ).toEqual([]);
  });
  it('tells people when an event they only follow was deleted', () => {
    const follows = { ...NO_FOLLOWS, events: ['9'], titles: { '9': 'Gone' } };
    expect(whatsNew([], [], follows, now)).toMatchObject([{ kind: 'removed', title: 'Gone' }]);
  });
  it('remembers since when someone gets each kind of update', () => {
    const before = { ...NO_FOLLOWS, types: ['sport' as const], since: { sport: 'a' } };
    const after = { ...before, types: ['sport' as const, 'party' as const] };
    expect(stampSince(before, after, 'b').since).toEqual({ sport: 'a', party: 'b' });
    expect(stampSince(before, NO_FOLLOWS, 'b').since).toEqual({});
  });
});

describe('the calendar file', () => {
  const entry: CalendarEntry = {
    id: 'abc',
    title: 'Test',
    day: '2026-12-31',
    time: '21:30',
    minutes: 270,
    remindBefore: 60,
    changedAt: new Date('2026-12-24T10:00:00Z'),
  };
  const lines = (changes: Partial<CalendarEntry> = {}) =>
    calendarFile([{ ...entry, ...changes }], new Date('2026-12-25T09:00:00.123Z')).split('\r\n');

  it('has Israel times, a reminder, and an end after midnight on the next day', () => {
    expect(lines()).toEqual(
      expect.arrayContaining([
        'UID:abc@zikimhub',
        'DTSTAMP:20261225T090000Z',
        'DTSTART;TZID=Asia/Jerusalem:20261231T213000',
        'DTEND;TZID=Asia/Jerusalem:20270101T020000',
        'TRIGGER:-PT60M',
      ]),
    );
    expect(lines({ remindBefore: null })).not.toContain('BEGIN:VALARM');
    expect(lines().join()).not.toContain('RRULE:FREQ=WEEKLY');
  });
  it('repeats weekly, without the cancelled weeks that are still to come', () => {
    const weekly = { until: '2027-02-28', except: ['2026-12-24', '2027-01-07'] };
    const file = lines({ weekly });
    expect(file).toContain('RRULE:FREQ=WEEKLY;UNTIL=20270228T235959Z');
    expect(file.filter((line) => line.startsWith('EXDATE'))).toEqual([
      'EXDATE;TZID=Asia/Jerusalem:20270107T213000',
    ]);
    expect(lines({ weekly: { until: '', except: [] } })).toContain('RRULE:FREQ=WEEKLY');
  });
  it('escapes text and keeps every line within 75 bytes, without breaking letters', () => {
    const details = `One, two; three\\\nBEGIN:VEVENT ${'שלום 🎉 '.repeat(20)}`;
    const file = lines({ details });
    expect(Math.max(...file.map((line) => new TextEncoder().encode(line).length))).toBeLessThan(76);
    // Nothing someone types can start a line of its own.
    expect(file.filter((line) => line === 'BEGIN:VEVENT')).toHaveLength(1);
    const whole = file.join('\r\n').replaceAll('\r\n ', '');
    expect(whole).toContain('DESCRIPTION:One\\, two\\; three\\\\\\nBEGIN:VEVENT שלום 🎉');
    expect(whole).not.toContain('\uFFFD');
  });
});

describe('what goes in a personal calendar', () => {
  const now = at('2026-12-25', '11:00');
  const signup = (eventId: string, day: string) =>
    record<Signup>('4', { eventId, day, except: [], people: 1, title: 'Test', example: false });
  const weekly = record('1', event({ day: '2026-12-04', weekly: true, cancelled: ['2026-12-25'] }));
  const several = record('2', event({ day: '2026-12-20', dates: ['2026-12-28', '2027-01-28'] }));
  const once = record('3', event({ type: 'sport', day: '2026-12-31' }));
  const all = [weekly, several, once];
  const keys = (...args: Parameters<typeof myItems>) => myItems(...args).map(({ key }) => key);

  it('takes one date, a whole event or a category', () => {
    expect(keys(all, [], NO_FOLLOWS, now)).toEqual([]);
    expect(keys(all, [signup('1', '2027-01-01')], NO_FOLLOWS, now)).toEqual(['1-2027-01-01']);
    // The cancelled week stays out.
    expect(keys(all, [signup('1', '2026-12-25')], NO_FOLLOWS, now)).toEqual([]);
    expect(keys(all, [signup('1', ''), signup('3', '2026-12-31')], NO_FOLLOWS, now)).toEqual([
      '1',
      '3',
    ]);
    expect(keys(all, [], { ...NO_FOLLOWS, events: ['2'] }, now)).toEqual(['2']);
    expect(keys(all, [], { ...NO_FOLLOWS, types: ['community'] }, now)).toEqual(['1', '2']);
  });
  it('repeats a weekly event from its next date, and lists several dates one by one', () => {
    expect(entriesOf(itemOf(weekly, null), 'hour', now)).toMatchObject([
      { id: '1', day: '2027-01-01', remindBefore: 60, weekly: { except: ['2026-12-25'] } },
    ]);
    const days = entriesOf(itemOf(several, null), 'none', now);
    expect(days.map(({ id, day }) => [id, day])).toEqual([
      ['2-2026-12-28', '2026-12-28'],
      ['2-2027-01-28', '2027-01-28'],
    ]);
    expect(entriesOf(itemOf(weekly, '2027-01-08'), 'none', now)).toMatchObject([
      { id: '1-2027-01-08', day: '2027-01-08', remindBefore: null },
    ]);
  });
  it("leaves out the dates on which someone can't come", () => {
    const away = signup('2', '');
    away.data.except = ['2026-12-28'];
    const [item] = myItems(all, [away], NO_FOLLOWS, now);
    expect(item && entriesOf(item, 'none', now).map(({ day }) => day)).toEqual(['2027-01-28']);
  });
  it('offers each event once, and again when its time changes', () => {
    const follows = { ...NO_FOLLOWS, types: ['sport' as const] };
    const offered = (record3: typeof once, added: Record<string, string>) => {
      const choices = { ...follows, added };
      return notAdded(myItems([record3], [], choices, now), choices, now).length;
    };
    const added = { '3': '2026-12-25T08:00:00Z' };
    expect([offered(once, {}), offered(once, added)]).toEqual([1, 0]);
    const time = (when: string) => ({
      ...once,
      data: { ...once.data, changed: { time: when, dates: '', place: '' } },
    });
    expect(offered(time('2026-12-25T09:00:00Z'), added)).toBe(1);
    expect(offered(time('2026-12-25T07:00:00Z'), added)).toBe(0);
    expect(offered({ ...once, data: { ...once.data, cancelled: ['2026-12-31'] } }, {})).toBe(0);
  });
  it('forgets events that are over or gone', () => {
    const before = { ...NO_FOLLOWS, added: { '1': 'a', '2-2026-12-28': 'b', '9': 'c' } };
    const after = markAdded(before, [itemOf(once, null)], all, now);
    expect(Object.keys(after).sort()).toEqual(['1', '2-2026-12-28', '3']);
  });
});

describe('contact details', () => {
  it('finds phone numbers and emails, and leaves dates and prices alone', () => {
    // Made-up numbers, joined here so that no real-looking number is in the code.
    const digits = '0'.repeat(7);
    expect(hasContactDetails(`Call 050-${digits}`)).toBe(true);
    expect(hasContactDetails(`+972 50 ${digits}`)).toBe(true);
    expect(hasContactDetails('someone@example.test')).toBe(true);
    expect(hasContactDetails('25/12/2026 20:00-22:00, 50 ₪', 'Room 12')).toBe(false);
    expect(hasContactDetails('25.12.2026 20:00', '05-01-2027 08:00-12:00')).toBe(false);
    expect(hasContactDetails('Open 09.00-12.00 16.00-19.00')).toBe(false);
  });
  it('sees numbers however they are written, but not in the links of maps', () => {
    const digits = '0'.repeat(7);
    for (const text of [
      `050 – ${digits}`,
      `050־${digits}`,
      `972-50-${digits}`,
      `(050) ${digits}`,
    ]) {
      expect(hasContactDetails(text)).toBe(true);
    }
    expect(hasContactDetails(`https://wa.me/97250${digits}`)).toBe(true);
    expect(hasContactDetails('https://maps.example.test/@31.6000001,34.5000001,17z')).toBe(false);
  });
});
