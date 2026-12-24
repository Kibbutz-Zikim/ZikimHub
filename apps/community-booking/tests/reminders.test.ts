import { beforeEach, describe, expect, it } from 'vitest';
import type { Booking } from '../src/data';
import { loadReminders } from '../src/reminders';
import { monthOf } from '../src/time';
import { COURT, HALL, person } from './fixtures';

const NEW_YEARS_EVE = '2026-12-31T12:00';

beforeEach(() => localStorage.clear());

async function setUp(now = '2026-12-24T12:00') {
  const manager = person('manager-1', true, now);
  const hall = await manager.store.services.add(HALL);
  const court = await person('manager-2', true).store.services.add(COURT);
  const add = async (
    who: string,
    serviceId: string,
    start: string,
    end: string,
    status: Booking['status'],
  ) => {
    const time = { serviceId, start, end, month: monthOf(start) };
    const { id } = await person(who).store.bookings.add({ ...time, detailsId: 'd1', status });
    if (status === 'approved') await manager.store.approvals.add({ ...time, bookingId: id });
  };
  const remind = async (who: string, isAppAdmin = false) =>
    loadReminders(person(who, isAppAdmin, now), await manager.store.services.list());
  return { hall, court, add, remind };
}

describe('reminders', () => {
  it('tell a resident about their own approved bookings today and tomorrow, nothing else', async () => {
    const { hall, add, remind } = await setUp();
    await add('u1', hall.id, '2026-12-25T10:00', '2026-12-25T12:00', 'approved');
    await add('u1', hall.id, '2026-12-24T20:00', '2026-12-25T01:00', 'approved');
    // Over, too far ahead, not approved, or someone else's.
    await add('u1', hall.id, '2026-12-24T08:00', '2026-12-24T10:00', 'approved');
    await add('u1', hall.id, '2026-12-26T10:00', '2026-12-26T12:00', 'approved');
    await add('u1', hall.id, '2026-12-25T14:00', '2026-12-25T15:00', 'pending');
    await add('u1', hall.id, '2026-12-25T15:00', '2026-12-25T16:00', 'cancelled');
    await add('u2', hall.id, '2026-12-25T17:00', '2026-12-25T18:00', 'approved');
    const { mine, waiting, managed } = await remind('u1');
    expect(mine.map((m) => [m.day, m.booking.data.start])).toEqual([
      ['today', '2026-12-24T20:00'],
      ['tomorrow', '2026-12-25T10:00'],
    ]);
    expect([...waiting, ...managed]).toEqual([]);
  });

  it('see tomorrow over the end of a month and a year', async () => {
    const { hall, add, remind } = await setUp(NEW_YEARS_EVE);
    await add('u1', hall.id, '2027-01-01T10:00', '2027-01-01T12:00', 'approved');
    expect((await remind('u1')).mine).toMatchObject([{ day: 'tomorrow' }]);
    expect((await remind('manager-1', true)).managed).toMatchObject([
      { day: 'tomorrow', date: '2027-01-01', count: 1 },
    ]);
  });

  it('count for a manager only what is in their own services and can still be answered', async () => {
    const { hall, court, add, remind } = await setUp();
    await add('u1', hall.id, '2027-02-01T10:00', '2027-02-01T12:00', 'pending');
    await add('u2', hall.id, '2026-12-25T10:00', '2026-12-25T12:00', 'pending');
    await add('u2', hall.id, '2026-12-20T10:00', '2026-12-20T12:00', 'pending');
    await add('u1', court.id, '2026-12-25T10:00', '2026-12-25T11:00', 'approved');
    await add('u2', court.id, '2026-12-25T11:00', '2026-12-25T12:00', 'approved');

    const first = await remind('manager-1', true);
    expect(first.waiting.map((w) => [w.service.id, w.count])).toEqual([[hall.id, 2]]);
    expect(first.managed).toEqual([]);
    const second = await remind('manager-2', true);
    expect(second.waiting).toEqual([]);
    expect(second.managed.map((m) => [m.service.id, m.day, m.count])).toEqual([
      [court.id, 'tomorrow', 2],
    ]);
    // Managing takes the hub's permission too, not only the name on the service.
    expect((await remind('manager-1')).waiting).toEqual([]);
  });
});
