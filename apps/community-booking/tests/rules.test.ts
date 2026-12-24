import { describe, expect, it } from 'vitest';
import { isBooking, isService, type Service } from '../src/data';
import { canCreateService, canManageService } from '../src/permissions';
import {
  bookingsHurtByChange,
  bookingsInBlock,
  canChangeStatus,
  canResidentCancel,
  dayState,
  daySegments,
  fieldProblems,
  isEarlier,
  isExpired,
  overlaps,
  phoneMode,
  slotEnds,
  slotsOn,
  timeProblem,
  type DayContext,
} from '../src/rules';
import {
  addMonths,
  endsNextDay,
  isTime,
  minutesBetween,
  nowInIsrael,
  rangeFrom,
} from '../src/time';
import { COURT, HALL, NOW, booking } from './fixtures';

const at = (start: string, end: string) => ({ start, end });
const check = (service: Service, start: string, end: string, now = NOW) =>
  timeProblem(service, at(start, end), [], now);

describe('time', () => {
  it('reads the clock in Israel, in winter and in summer time', () => {
    expect(nowInIsrael(new Date('2026-12-31T22:30:00Z'))).toBe('2027-01-01T00:30');
    expect(nowInIsrael(new Date('2026-07-01T21:05:00Z'))).toBe('2026-07-02T00:05');
  });

  it('continues past midnight, over the end of a month and of a year', () => {
    expect(rangeFrom('2026-12-31', '20:00', '02:00')).toEqual(
      at('2026-12-31T20:00', '2027-01-01T02:00'),
    );
    expect(rangeFrom('2028-02-29', '20:00', '02:00').end).toBe('2028-03-01T02:00');
    expect(endsNextDay(rangeFrom('2026-12-31', '20:00', '02:00'))).toBe(true);
    expect(endsNextDay(rangeFrom('2026-12-31', '18:00', '20:00'))).toBe(false);
    expect(minutesBetween('2026-12-31T20:00', '2027-01-01T02:00')).toBe(360);
    expect([addMonths('2027-01', -1), addMonths('2026-12', 1)]).toEqual(['2026-12', '2027-01']);
  });

  it('rejects times that do not exist', () => {
    expect(isTime('2027-02-30T10:00')).toBe(false);
    expect(isTime('2027-02-28T24:00')).toBe(false);
    expect(isTime('2027-02-28T23:59')).toBe(true);
  });
});

describe('overlap', () => {
  const evening = at('2026-12-31T18:00', '2027-01-01T01:00');
  it('finds bookings at the same time, also after midnight', () => {
    expect(overlaps(evening, at('2026-12-31T17:00', '2026-12-31T18:01'))).toBe(true);
    expect(overlaps(evening, at('2027-01-01T00:30', '2027-01-01T03:00'))).toBe(true);
    expect(overlaps(evening, at('2026-12-31T19:00', '2026-12-31T20:00'))).toBe(true);
  });
  it('allows back-to-back bookings', () => {
    expect(overlaps(evening, at('2026-12-31T16:00', '2026-12-31T18:00'))).toBe(false);
    expect(overlaps(evening, at('2027-01-01T01:00', '2027-01-01T02:00'))).toBe(false);
  });
});

describe('allowed times', () => {
  it('accepts a time inside opening hours, also after midnight', () => {
    expect(check(HALL, '2026-12-25T18:00', '2026-12-25T22:00')).toBeNull();
    expect(check(HALL, '2026-12-31T20:00', '2027-01-01T02:00')).toBeNull();
    expect(check(HALL, '2027-01-01T00:00', '2027-01-01T02:00')).toBeNull();
  });

  it('refuses the past, and a time that starts this minute', () => {
    expect(check(HALL, '2026-12-24T11:00', '2026-12-24T13:00')).toBe('past');
    expect(check(HALL, NOW, '2026-12-24T13:00')).toBe('past');
    expect(check(HALL, '2026-12-24T12:01', '2026-12-24T13:00')).toBeNull();
  });

  it('refuses times outside opening hours', () => {
    expect(check(HALL, '2026-12-25T07:00', '2026-12-25T09:00')).toBe('closed');
    expect(check(HALL, '2026-12-25T23:00', '2026-12-26T03:00')).toBe('closed');
    const shutOnFriday = { ...HALL, weekly: HALL.weekly.map((h, day) => (day === 5 ? null : h)) };
    expect(check(shutOnFriday, '2026-12-25T18:00', '2026-12-25T20:00')).toBe('closed');
    // Thursday's opening hours run on into Friday morning.
    expect(check(shutOnFriday, '2026-12-25T00:30', '2026-12-25T01:30')).toBeNull();
  });

  it('joins opening hours that touch at midnight', () => {
    const always = { ...HALL, weekly: HALL.weekly.map(() => ({ open: '00:00', close: '00:00' })) };
    expect(check(always, '2026-12-25T22:00', '2026-12-26T03:00')).toBeNull();
  });

  it('allows crossing midnight only when the service does', () => {
    const dayOnly = { ...HALL, allowOvernight: false };
    expect(check(dayOnly, '2026-12-25T20:00', '2026-12-26T00:30')).toBe('overnight');
    expect(check(dayOnly, '2026-12-25T20:00', '2026-12-26T00:00')).toBeNull();
  });

  it('keeps to the longest time and to the date range', () => {
    expect(check(HALL, '2026-12-25T08:00', '2026-12-25T16:01')).toBe('tooLong');
    const january = { ...HALL, bookableFrom: '2027-01-01', bookableUntil: '2027-01-31' };
    expect(check(january, '2026-12-31T18:00', '2026-12-31T20:00')).toBe('outsideDates');
    expect(check(january, '2027-02-01T18:00', '2027-02-01T20:00')).toBe('outsideDates');
    expect(check(january, '2027-01-31T20:00', '2027-02-01T01:00')).toBeNull();
  });

  it('refuses a blocked time, and allows one right after it', () => {
    const block = {
      ...at('2026-12-25T10:00', '2026-12-25T12:00'),
      serviceId: 's1',
      reason: '',
      lang: 'en' as const,
    };
    const withBlock = (start: string, end: string) =>
      timeProblem(HALL, at(start, end), [block], NOW);
    expect(withBlock('2026-12-25T11:00', '2026-12-25T13:00')).toBe('blocked');
    expect(withBlock('2026-12-25T12:00', '2026-12-25T13:00')).toBeNull();
  });

  it('refuses nonsense', () => {
    expect(check(HALL, '2026-12-25T18:00', '2026-12-25T18:00')).toBe('invalid');
    expect(check(HALL, '', '2026-12-25T18:00')).toBe('invalid');
  });
});

describe('slots', () => {
  it('cuts opening hours into slots and drops a part that is too short', () => {
    const short = { ...COURT, weekly: COURT.weekly.map(() => ({ open: '08:00', close: '10:30' })) };
    expect(slotsOn(short, '2026-12-25').map((s) => s.start.slice(11))).toEqual(['08:00', '09:00']);
  });
  it('accepts exactly one slot', () => {
    expect(check(COURT, '2026-12-25T09:00', '2026-12-25T10:00')).toBeNull();
    expect(check(COURT, '2026-12-25T09:30', '2026-12-25T10:30')).toBe('notASlot');
    expect(check(COURT, '2026-12-25T09:00', '2026-12-25T11:00')).toBe('tooLong');
  });

  it('takes one to three slots in a row when the longest booking is three hours', () => {
    const court: Service = { ...COURT, maxMinutes: 180 };
    const on = (from: string, to: string) => check(court, `2026-12-25T${from}`, `2026-12-25T${to}`);
    expect(on('09:00', '10:00')).toBeNull();
    expect(on('09:00', '11:00')).toBeNull();
    expect(on('09:00', '12:00')).toBeNull();
    expect(on('09:00', '13:00')).toBe('tooLong');
    expect(on('09:00', '10:30')).toBe('notASlot');
    expect(on('09:30', '11:30')).toBe('notASlot');
    expect(on('20:00', '23:00')).toBe('closed');
  });

  it('offers only lengths that are free, until closing time', () => {
    const court: Service = { ...COURT, maxMinutes: 180 };
    const date = '2026-12-25';
    const taken = booking(`${date}T11:00`, `${date}T12:00`);
    const day = { bookings: [taken], blocks: [], now: NOW };
    const ends = (from: string, context: DayContext = day) =>
      slotEnds(court, date, `${date}T${from}`, context).map((end) => end.slice(11));
    expect(ends('09:00')).toEqual(['10:00', '11:00']);
    expect(ends('10:00')).toEqual(['11:00']);
    expect(ends('11:00')).toEqual([]);
    expect(ends('12:00')).toEqual(['13:00', '14:00', '15:00']);
    expect(ends('21:00')).toEqual(['22:00']);
    // Moving that booking: its own time doesn't stand in its way.
    expect(ends('10:00', { ...day, ignoreId: taken.id })).toEqual(['11:00', '12:00', '13:00']);
    expect(slotEnds(COURT, date, `${date}T12:00`, day)).toHaveLength(1);
  });
});

describe('statuses', () => {
  it('moves only in the allowed directions', () => {
    const all = ['pending', 'approved', 'rejected', 'cancelled'] as const;
    const allowed = all.flatMap((a) =>
      all.filter((b) => canChangeStatus(a, b)).map((b) => `${a}>${b}`),
    );
    expect(allowed).toEqual([
      'pending>approved',
      'pending>rejected',
      'pending>cancelled',
      'approved>cancelled',
    ]);
  });

  it('lets residents cancel only their own bookings that have not started', () => {
    const later = ['2026-12-25T10:00', '2026-12-25T11:00'] as const;
    expect(canResidentCancel(booking(...later, { isMine: true }), NOW)).toBe(true);
    expect(canResidentCancel(booking(...later), NOW)).toBe(false);
    expect(canResidentCancel(booking(...later, { isMine: true, status: 'rejected' }), NOW)).toBe(
      false,
    );
    expect(canResidentCancel(booking(NOW, '2026-12-24T13:00', { isMine: true }), NOW)).toBe(false);
  });

  it('notices a request nobody answered in time', () => {
    const { data } = booking('2026-12-24T10:00', '2026-12-24T11:00', { status: 'pending' });
    expect(isExpired(data, NOW)).toBe(true);
    expect(isExpired({ ...data, status: 'approved' }, NOW)).toBe(false);
  });

  it('keeps the earlier of two bookings, then the smaller ID', () => {
    const made = (id: string, createdAt: string) => ({ id, createdAt });
    expect(
      isEarlier(made('b', '2026-12-01T10:00:00.1Z'), made('a', '2026-12-01T10:00:00.2Z')),
    ).toBe(true);
    expect(
      isEarlier(
        made('b', '2026-12-01T10:00:00.12+00:00'),
        made('a', '2026-12-01T10:00:00.120001+00:00'),
      ),
    ).toBe(true);
    expect(isEarlier(made('a', '2026-12-01T10:00:00Z'), made('b', '2026-12-01T10:00:00Z'))).toBe(
      true,
    );
  });
});

describe('what a day looks like', () => {
  const day = '2026-12-25';
  const party = booking('2026-12-25T18:00', '2026-12-25T23:00');

  it('shows free, taken and waiting parts', () => {
    const waiting = booking('2026-12-25T10:00', '2026-12-25T12:00', { status: 'pending' });
    expect(
      daySegments(HALL, day, [party, waiting], [], NOW).map(
        (s) => `${s.start.slice(11)} ${s.kind}`,
      ),
    ).toEqual(['08:00 free', '10:00 pending', '12:00 free', '18:00 taken', '23:00 free']);
    expect(dayState(HALL, day, [party, waiting], [], NOW)).toEqual({
      state: 'free',
      hasPending: true,
    });
  });

  it('is full or closed when nothing can be booked', () => {
    const whole = booking('2026-12-25T08:00', '2026-12-26T02:00');
    expect(dayState(HALL, day, [whole], [], NOW).state).toBe('full');
    const block = { ...whole.data, reason: '', lang: 'en' as const };
    expect(dayState(HALL, day, [], [block], NOW).state).toBe('closed');
    expect(dayState(HALL, '2026-12-23', [], [], NOW).state).toBe('closed');
    expect(dayState({ ...HALL, bookableUntil: '2026-12-24' }, day, [], [], NOW).state).toBe(
      'closed',
    );
  });

  it('starts today from now, and ignores cancelled bookings', () => {
    const cancelled = booking('2026-12-24T14:00', '2026-12-24T15:00', { status: 'cancelled' });
    expect(daySegments(HALL, '2026-12-24', [cancelled], [], NOW).map((s) => s.kind)).toEqual([
      'past',
      'free',
    ]);
  });

  it('never says free when the list may be cut off', () => {
    expect(dayState(HALL, day, [], [], NOW, false).state).toBe('unknown');
  });
});

describe('changes that touch bookings', () => {
  const evening = booking('2026-12-25T20:00', '2026-12-25T22:00');
  const old = booking('2026-12-23T20:00', '2026-12-23T22:00');
  it('lists upcoming bookings hurt by a block or by new hours', () => {
    const block = at('2026-12-01T00:00', '2026-12-31T00:00');
    expect(bookingsInBlock([evening, old], block, NOW)).toEqual([evening]);
    const shorter = { ...HALL, weekly: HALL.weekly.map(() => ({ open: '08:00', close: '21:00' })) };
    expect(bookingsHurtByChange([evening, old], HALL, shorter, NOW)).toEqual([evening]);
    expect(bookingsHurtByChange([evening], HALL, { ...HALL, name: 'New name' }, NOW)).toEqual([]);
  });
});

describe('the form', () => {
  const form = {
    ...at('2026-12-25T10:00', '2026-12-25T11:00'),
    eventType: ' ',
    participants: null,
    phone: '',
  };
  it('asks only for what the service needs', () => {
    expect(fieldProblems(HALL, form)).toEqual(['eventType', 'participants']);
    expect(fieldProblems(COURT, form)).toEqual([]);
    expect(fieldProblems(COURT, { ...form, participants: 0 })).toEqual(['participants']);
  });

  it('needs a full phone number, unless there is one in the profile', () => {
    const withPhone: Service = { ...COURT, phoneField: 'required' };
    for (const phone of ['', '   ', '12345', 'call me', '050-000-000x']) {
      expect(fieldProblems(withPhone, { ...form, phone })).toEqual(['phone']);
    }
    for (const phone of ['050-000-0000', '+972 50 000 0000']) {
      expect(fieldProblems(withPhone, { ...form, phone })).toEqual([]);
    }
    expect(fieldProblems(withPhone, form, true)).toEqual([]);
    expect(fieldProblems({ ...COURT, phoneField: 'optional' }, form)).toEqual([]);
  });

  it('asks for a phone in an event service that was saved before there was a setting', () => {
    const hall: Service = { ...HALL, phoneField: undefined };
    const court: Service = { ...COURT, phoneField: undefined };
    expect(isService(hall) && isService(court)).toBe(true);
    expect([phoneMode(hall), phoneMode(court)]).toEqual(['required', 'off']);
  });
});

describe('permissions', () => {
  const service = { data: HALL };
  it('lets a manager manage only their own service', () => {
    expect(canManageService(service, { id: 'manager-1', isAppAdmin: true })).toBe(true);
    expect(canManageService(service, { id: 'manager-2', isAppAdmin: true })).toBe(false);
  });
  it('gives residents and guests nothing to manage', () => {
    expect(canManageService(service, { id: 'manager-1', isAppAdmin: false })).toBe(false);
    expect(canManageService(service, null)).toBe(false);
    expect(canCreateService({ id: 'u1', isAppAdmin: false })).toBe(false);
    expect(canCreateService(null)).toBe(false);
    expect(canCreateService({ id: 'manager-1', isAppAdmin: true })).toBe(true);
  });
});

describe('record shapes', () => {
  it('refuses records that are not what we save', () => {
    expect(isService(HALL)).toBe(true);
    expect(isService({ ...HALL, slotMinutes: 0 })).toBe(false);
    expect(isService({ ...HALL, weekly: [] })).toBe(false);
    const { data } = booking('2026-12-31T20:00', '2027-01-01T02:00');
    expect(isBooking(data)).toBe(true);
    expect(isBooking({ ...data, month: '2027-01' })).toBe(false);
    expect(isBooking({ ...data, status: 'maybe' })).toBe(false);
    expect(isBooking(null)).toBe(false);
  });
});
