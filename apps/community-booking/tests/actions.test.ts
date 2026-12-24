import { beforeEach, describe, expect, it } from 'vitest';
import {
  approveBooking,
  cancelAsManager,
  cancelMyBooking,
  readBooking,
  rejectBooking,
  requestBooking,
  rescheduleBooking,
  type Context,
} from '../src/actions';
import type { Service } from '../src/data';
import type { BookingForm } from '../src/rules';
import { TEMPLATES } from '../src/templates';
import { COURT, HALL, booking, person } from './fixtures';

const PARTY: BookingForm = {
  start: '2026-12-31T20:00',
  end: '2027-01-01T02:00',
  eventType: 'Birthday',
  participants: 30,
  phone: '',
};
const GAME: BookingForm = {
  start: '2026-12-25T09:00',
  end: '2026-12-25T10:00',
  eventType: '',
  participants: null,
  phone: '',
};

let resident: ReturnType<typeof person>;
let neighbour: ReturnType<typeof person>;
let manager: ReturnType<typeof person>;
let otherManager: ReturnType<typeof person>;

async function open(service: Service): Promise<string> {
  return (await manager.store.services.add(service)).id;
}

async function book(who: Context, serviceId: string, form = PARTY): Promise<string> {
  const result = await requestBooking(who, serviceId, form, 'en');
  if (!result.ok) throw new Error(`Not booked: ${result.reason}`);
  return result.booking.id;
}

const statusOf = async (id: string) => (await resident.store.bookings.get(id))?.data.status;
const statuses = async () =>
  (await resident.store.bookings.list({ order: 'oldest' })).map((b) => b.data.status);

beforeEach(() => {
  localStorage.clear();
  // New people each time: the local store also remembers records in memory.
  resident = person('u1');
  neighbour = person('u2');
  manager = person('manager-1', true);
  otherManager = person('manager-2', true);
});

describe('asking for a time', () => {
  it('waits for the manager, and keeps personal details out of the shared record', async () => {
    const id = await book(resident, await open(HALL));
    const record = await resident.store.bookings.get(id);
    expect(record?.data.status).toBe('pending');
    expect(JSON.stringify(record?.data)).not.toContain('Birthday');
    const details = await resident.store.details.get(record!.data.detailsId);
    expect(details).toMatchObject({
      visibility: 'private',
      data: { eventType: 'Birthday', participants: 30 },
    });
  });

  it('lets a second person ask while the first is waiting, but not once approved', async () => {
    const hall = await open(HALL);
    const first = await book(resident, hall);
    await book(neighbour, hall);
    expect(await approveBooking(manager, first)).toMatchObject({ ok: true });
    expect(await requestBooking(neighbour, hall, PARTY, 'en')).toEqual({
      ok: false,
      reason: 'taken',
    });
  });

  it('sees a booking from last month that ends in this one', async () => {
    const hall = await open(HALL);
    await approveBooking(manager, await book(resident, hall));
    const newYear = { ...PARTY, start: '2027-01-01T01:00', end: '2027-01-01T02:00' };
    expect(await requestBooking(neighbour, hall, newYear, 'en')).toEqual({
      ok: false,
      reason: 'taken',
    });
  });

  it('refuses guests, switched-off services, blocked times and missing answers', async () => {
    const hall = await open(HALL);
    expect(await requestBooking({ ...resident, me: null }, hall, PARTY, 'en')).toMatchObject({
      reason: 'notAllowed',
    });
    expect(
      await requestBooking(resident, await open({ ...HALL, active: false }), PARTY, 'en'),
    ).toMatchObject({ reason: 'inactive' });
    expect(await requestBooking(resident, hall, { ...PARTY, eventType: '' }, 'en')).toMatchObject({
      reason: 'fields',
    });
    await manager.store.blocks.add({
      serviceId: hall,
      start: '2026-12-31T00:00',
      end: '2027-01-01T00:00',
      reason: '',
      lang: 'en',
    });
    expect(await requestBooking(resident, hall, PARTY, 'en')).toMatchObject({ problem: 'blocked' });
    expect(await statuses()).toEqual([]);
  });

  it('removes the details when the booking itself is not saved', async () => {
    const hall = await open(HALL);
    const { store } = resident;
    const broken = {
      ...store,
      bookings: { ...store.bookings, add: () => Promise.reject(new Error('offline')) },
    };
    expect(await requestBooking({ ...resident, store: broken }, hall, PARTY, 'en')).toEqual({
      ok: false,
      reason: 'failed',
    });
    expect(await store.details.list()).toEqual([]);
  });

  it('never trusts a list that may be cut off', async () => {
    const court = await open(COURT);
    const { store } = resident;
    const full = Array.from({ length: 500 }, (_, i) =>
      booking('2026-12-26T09:00', '2026-12-26T10:00', { id: `b${i}`, serviceId: court }),
    );
    const crowded = {
      ...store,
      bookings: { ...store.bookings, list: () => Promise.resolve(full) },
    };
    expect(await requestBooking({ ...resident, store: crowded }, court, GAME, 'en')).toEqual({
      ok: false,
      reason: 'tooMany',
    });
  });
});

describe('automatic approval', () => {
  it('approves a free slot at once, and the next one too', async () => {
    const court = await open(COURT);
    expect(await statusOf(await book(resident, court, GAME))).toBe('approved');
    const next = { ...GAME, start: '2026-12-25T10:00', end: '2026-12-25T11:00' };
    expect(await statusOf(await book(neighbour, court, next))).toBe('approved');
  });

  it('keeps exactly one when two people book together', async () => {
    const court = await open(COURT);
    const results = await Promise.all([
      requestBooking(resident, court, GAME, 'en'),
      requestBooking(neighbour, court, GAME, 'en'),
    ]);
    // Both were saved: neither saw the other beforehand.
    expect((await statuses()).sort()).toEqual(['approved', 'cancelled']);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.find((r) => !r.ok)).toEqual({ ok: false, reason: 'taken' });
  });

  it('does not leave a booking approved when it could not be checked', async () => {
    const court = await open(COURT);
    const { store } = resident;
    let saved = false;
    const flaky = {
      ...store,
      bookings: {
        ...store.bookings,
        add: (...args: Parameters<typeof store.bookings.add>) => {
          saved = true;
          return store.bookings.add(...args);
        },
        list: (...args: Parameters<typeof store.bookings.list>) =>
          saved ? Promise.reject(new Error('offline')) : store.bookings.list(...args),
      },
    };
    expect(await requestBooking({ ...resident, store: flaky }, court, GAME, 'en')).toEqual({
      ok: false,
      reason: 'failed',
    });
    expect(await statuses()).toEqual(['cancelled']);
  });
});

describe('managing', () => {
  it('is closed to residents and to the manager of another service', async () => {
    const id = await book(resident, await open(HALL));
    for (const who of [resident, otherManager, { ...manager, me: null }]) {
      for (const act of [approveBooking, rejectBooking, cancelAsManager]) {
        expect(await act(who, id)).toEqual({ ok: false, reason: 'notAllowed' });
      }
      expect(await rescheduleBooking(who, id, PARTY)).toEqual({ ok: false, reason: 'notAllowed' });
    }
    expect(await statusOf(id)).toBe('pending');
  });

  it('refuses to approve two bookings for the same time', async () => {
    const hall = await open(HALL);
    const [first, second] = [await book(resident, hall), await book(neighbour, hall)];
    expect(await approveBooking(manager, first)).toMatchObject({ ok: true });
    expect(await approveBooking(manager, second)).toEqual({ ok: false, reason: 'taken' });
    expect(await statusOf(second)).toBe('pending');
  });

  it('goes back to waiting when a clash turns up right after approval', async () => {
    const hall = await open(HALL);
    const id = await book(resident, hall);
    const { store } = manager;
    const racing = {
      ...store,
      bookings: {
        ...store.bookings,
        update: async (...args: Parameters<typeof store.bookings.update>) => {
          if (args[1].status === 'approved') {
            const time = { start: PARTY.start, end: PARTY.end, month: '2026-12', serviceId: hall };
            const rival = await neighbour.store.bookings.add({
              ...time,
              detailsId: 'x',
              status: 'approved',
            });
            await store.approvals.add({ ...time, bookingId: rival.id });
          }
          return store.bookings.update(...args);
        },
      },
    };
    expect(await approveBooking({ ...manager, store: racing }, id)).toEqual({
      ok: false,
      reason: 'taken',
    });
    expect(await statusOf(id)).toBe('pending');
  });

  it('refuses to approve a blocked time or one that has passed', async () => {
    const hall = await open(HALL);
    const id = await book(resident, hall);
    expect(await approveBooking({ ...manager, now: () => PARTY.start }, id)).toEqual({
      ok: false,
      reason: 'tooLate',
    });
    await manager.store.blocks.add({
      serviceId: hall,
      start: PARTY.start,
      end: PARTY.end,
      reason: '',
      lang: 'en',
    });
    expect(await approveBooking(manager, id)).toEqual({
      ok: false,
      reason: 'time',
      problem: 'blocked',
    });
  });

  it('rejects with a message, and a rejected booking stays rejected', async () => {
    const id = await book(resident, await open(HALL));
    expect(await rejectBooking(manager, id, { text: ' Sorry ', lang: 'en' })).toEqual({
      ok: true,
      noteFailed: false,
    });
    const { detailsId } = (await resident.store.bookings.get(id))!.data;
    expect((await resident.store.details.get(detailsId))?.data).toMatchObject({
      managerNote: 'Sorry',
      eventType: 'Birthday',
    });
    expect(await approveBooking(manager, id)).toEqual({ ok: false, reason: 'tooLate' });
    expect(await cancelMyBooking(resident, id)).toEqual({ ok: false, reason: 'tooLate' });
  });

  it('says when the change was made but the message was not saved', async () => {
    const id = await book(resident, await open(HALL));
    const { store } = manager;
    const broken = {
      ...store,
      details: { ...store.details, update: () => Promise.reject(new Error('offline')) },
    };
    expect(
      await rejectBooking({ ...manager, store: broken }, id, { text: 'Hi', lang: 'en' }),
    ).toEqual({ ok: true, noteFailed: true });
    expect(await statusOf(id)).toBe('rejected');
  });
});

describe('moving a booking', () => {
  const later = { start: '2027-01-02T20:00', end: '2027-01-03T01:00' };

  it('keeps the status and the old time, and may overlap its own old time', async () => {
    const id = await book(resident, await open(HALL));
    await approveBooking(manager, id);
    expect(
      await rescheduleBooking(manager, id, { ...PARTY, end: '2027-01-01T01:00' }),
    ).toMatchObject({ ok: true });
    expect(await rescheduleBooking(manager, id, later)).toMatchObject({ ok: true });
    expect((await resident.store.bookings.get(id))?.data).toMatchObject({
      ...later,
      month: '2027-01',
      status: 'approved',
      previousStart: PARTY.start,
      previousEnd: '2027-01-01T01:00',
    });
  });

  it('checks the new time like a new booking', async () => {
    const hall = await open(HALL);
    const id = await book(resident, hall);
    await approveBooking(manager, await book(neighbour, hall, { ...PARTY, ...later }));
    expect(await rescheduleBooking(manager, id, later)).toEqual({ ok: false, reason: 'taken' });
    expect(
      await rescheduleBooking(manager, id, { start: '2027-01-05T04:00', end: '2027-01-05T06:00' }),
    ).toMatchObject({ problem: 'closed' });
    await cancelMyBooking(resident, id);
    expect(
      await rescheduleBooking(manager, id, { start: '2027-01-06T10:00', end: '2027-01-06T12:00' }),
    ).toEqual({ ok: false, reason: 'tooLate' });
  });
});

describe('cancelling', () => {
  it('is for your own bookings, and frees the time', async () => {
    const court = await open(COURT);
    const id = await book(resident, court, GAME);
    expect(await cancelMyBooking(neighbour, id)).toEqual({ ok: false, reason: 'notAllowed' });
    expect(await cancelMyBooking(resident, id)).toEqual({ ok: true });
    expect(await statusOf(await book(neighbour, court, GAME))).toBe('approved');
  });

  it('is closed once the time has come, for managers too', async () => {
    const id = await book(resident, await open(HALL));
    await approveBooking(manager, id);
    const now = () => PARTY.start;
    expect(await cancelMyBooking({ ...resident, now }, id)).toEqual({
      ok: false,
      reason: 'tooLate',
    });
    expect(await cancelAsManager({ ...manager, now }, id)).toEqual({
      ok: false,
      reason: 'tooLate',
    });
  });
});

it('runs a third kind of service from its settings alone', async () => {
  const settings: Service = {
    ...HALL,
    name: 'Test workshop',
    timeMode: 'slots',
    slotMinutes: 90,
    allowOvernight: false,
    weekly: [null, { open: '16:00', close: '19:00' }, null, null, null, null, null],
    eventTypeField: 'optional',
    participantsField: 'off',
  };
  const workshop = await open(settings);
  const monday = {
    start: '2026-12-28T17:30',
    end: '2026-12-28T19:00',
    eventType: '',
    participants: 5,
    phone: '',
  };
  const id = await book(resident, workshop, monday);
  expect(await approveBooking(manager, id)).toMatchObject({ ok: true });
  const { detailsId } = (await resident.store.bookings.get(id))!.data;
  expect((await resident.store.details.get(detailsId))?.data.participants).toBeNull();
  const sunday = { ...monday, start: '2026-12-27T17:30', end: '2026-12-27T19:00' };
  expect(await requestBooking(resident, workshop, sunday, 'en')).toMatchObject({
    problem: 'closed',
  });
});

it('saves a phone number privately, and only when the profile has none', async () => {
  const hall = await open({ ...HALL, phoneField: 'required' });
  const phone = '050-000-0000';
  expect(await requestBooking(resident, hall, PARTY, 'en')).toMatchObject({
    reason: 'fields',
    fields: ['phone'],
  });
  const detailsOf = async (id: string) =>
    resident.store.details.get((await resident.store.bookings.get(id))!.data.detailsId);
  const written = await detailsOf(await book(resident, hall, { ...PARTY, phone }));
  // The database shows private records only to their owner and the app's managers. The local
  // stand-in used here doesn't, so check how it was saved, and that nothing shared has the number.
  expect(written).toMatchObject({ visibility: 'private', data: { phone } });
  expect(JSON.stringify(await resident.store.bookings.list())).not.toContain(phone);

  const withProfile = { ...neighbour, me: { ...neighbour.me!, hasPhone: true } };
  const other = await detailsOf(await book(withProfile, hall, { ...PARTY, phone }));
  expect(other?.data).not.toHaveProperty('phone');
});

describe('approvals', () => {
  /** What anyone can do outside the app's screens: change their own booking. */
  async function forge(who: Context, id: string, patch: object) {
    const record = (await who.store.bookings.get(id))!;
    await who.store.bookings.update(id, { ...record.data, ...patch });
  }
  const trusted = async (hall: string, id: string) => {
    const service = (await manager.store.services.get(hall))!;
    return (await readBooking(manager.store, service, id))?.data.status;
  };
  const approvals = async () => (await resident.store.approvals.list()).map((a) => a.data);

  it('count only when the manager gave them, and block nobody otherwise', async () => {
    const hall = await open(HALL);
    const mine = await book(resident, hall);
    await forge(resident, mine, { status: 'approved' });
    expect(await trusted(hall, mine)).toBe('pending');
    const other = await book(neighbour, hall);
    expect(await approveBooking(manager, other)).toMatchObject({ ok: true });
    expect(await trusted(hall, other)).toBe('approved');
    expect(await approveBooking(manager, mine)).toEqual({ ok: false, reason: 'taken' });
  });

  it('are for the time the manager saw', async () => {
    const hall = await open(HALL);
    const id = await book(resident, hall);
    await approveBooking(manager, id);
    await forge(resident, id, { end: '2027-01-01T01:00' });
    expect(await trusted(hall, id)).toBe('pending');
    // The manager can still say yes to the new time, and the old approval goes away.
    expect(await approveBooking(manager, id)).toMatchObject({ ok: true });
    expect(await trusted(hall, id)).toBe('approved');
    expect(await approvals()).toMatchObject([{ bookingId: id, end: '2027-01-01T01:00' }]);
  });

  it('move with the booking, and are gone once it is cancelled', async () => {
    const hall = await open(HALL);
    const id = await book(resident, hall);
    await approveBooking(manager, id);
    const range = { start: '2027-02-02T20:00', end: '2027-02-02T22:00' };
    expect(await rescheduleBooking(manager, id, range)).toMatchObject({ ok: true });
    expect(await trusted(hall, id)).toBe('approved');
    expect(await approvals()).toMatchObject([{ bookingId: id, ...range }]);
    await cancelAsManager(manager, id);
    await forge(resident, id, { status: 'approved' });
    expect(await trusted(hall, id)).toBe('pending');
  });

  it('cannot be brought back into a time that was given to someone else', async () => {
    const hall = await open(HALL);
    const id = await book(resident, hall);
    await approveBooking(manager, id);
    await cancelMyBooking(resident, id);
    const next = await book(neighbour, hall);
    await approveBooking(manager, next);
    await forge(resident, id, { status: 'approved' });
    expect(await trusted(hall, id)).toBe('pending');
    expect(await trusted(hall, next)).toBe('approved');
  });

  it('are not left behind when approving fails', async () => {
    const hall = await open(HALL);
    const id = await book(resident, hall);
    const { store } = manager;
    const update = () => Promise.reject(new Error('offline'));
    const broken = { ...store, bookings: { ...store.bookings, update } };
    expect(await approveBooking({ ...manager, store: broken }, id)).toEqual({
      ok: false,
      reason: 'failed',
    });
    expect(await approvals()).toEqual([]);
  });

  it('are not needed where the app approves by itself', async () => {
    const court = await open(COURT);
    expect(await trusted(court, await book(resident, court, GAME))).toBe('approved');
    expect(await approvals()).toEqual([]);
  });
});

describe('the two sports courts', () => {
  const COURT_3H: Service = { ...COURT, managerId: 'manager-1', maxMinutes: 180 };
  const from9 = (hours: number): BookingForm => ({ ...GAME, end: `2026-12-25T${9 + hours}:00` });

  it('come from templates that allow one to three hours, approved at once', async () => {
    for (const id of ['football', 'tennis'] as const) {
      const court = await open({ ...COURT, ...TEMPLATES[id] });
      const booked = await requestBooking(resident, court, from9(3), 'en');
      expect(booked).toMatchObject({ ok: true, booking: { data: { status: 'approved' } } });
      const start = '2026-12-26T09:00';
      expect(
        await requestBooking(resident, court, { ...GAME, start, end: '2026-12-26T13:00' }, 'en'),
      ).toEqual({ ok: false, reason: 'time', problem: 'tooLong' });
    }
  });

  it('have separate calendars', async () => {
    const football = await open(COURT_3H);
    const tennis = await open(COURT_3H);
    await book(resident, football, from9(3));
    await book(neighbour, tennis, from9(3));
    expect(await statuses()).toEqual(['approved', 'approved']);
  });

  it('refuse a time that touches part of a longer booking, and allow the hour after it', async () => {
    const court = await open(COURT_3H);
    await book(resident, court, from9(3));
    const at = (start: number, end: number) =>
      requestBooking(
        neighbour,
        court,
        { ...GAME, start: `2026-12-25T${start}:00`, end: `2026-12-25T${end}:00` },
        'en',
      );
    expect(await at(11, 13)).toEqual({ ok: false, reason: 'taken' });
    expect(await at(12, 14)).toMatchObject({ ok: true });
  });

  it('keep one booking when different lengths are booked together', async () => {
    const court = await open(COURT_3H);
    const results = await Promise.all([
      requestBooking(resident, court, from9(3), 'en'),
      requestBooking(neighbour, court, from9(1), 'en'),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.find((r) => !r.ok)).toMatchObject({ reason: 'taken' });
    expect((await statuses()).filter((status) => status === 'approved')).toHaveLength(1);
  });

  it('keep the earlier booking even when it is saved more slowly', async () => {
    const court = await open(COURT_3H);
    // The database stamps a booking when saving begins; others see it only once saving ends.
    let isSaved = false;
    const { bookings } = neighbour.store;
    const early = await resident.store.bookings.add({
      serviceId: court,
      detailsId: 'd1',
      start: GAME.start,
      end: GAME.end,
      month: '2026-12',
      status: 'approved',
    });
    // In the same millisecond the ID would decide, not the order.
    await new Promise((resolve) => setTimeout(resolve, 5));
    neighbour.store.bookings = {
      ...bookings,
      list: async (options) =>
        (await bookings.list(options)).filter((b) => isSaved || b.id !== early.id),
    };
    setTimeout(() => (isSaved = true), 30);
    expect(await requestBooking({ ...neighbour, settleMs: 80 }, court, from9(2), 'en')).toEqual({
      ok: false,
      reason: 'taken',
    });
    expect(await statusOf(early.id)).toBe('approved');
  });

  it('are free again after a cancellation', async () => {
    const court = await open(COURT_3H);
    const id = await book(resident, court, from9(2));
    expect(await cancelMyBooking(resident, id)).toEqual({ ok: true });
    await book(neighbour, court, from9(2));
  });
});
