import { beforeEach, describe, expect, it } from 'vitest';
import type { DataBackend } from '@zikim/sdk';
import { approveBooking, readBooking, requestBooking } from '../src/actions';
import type { Block, Service } from '../src/data';
import { closedDays, daySegments, overlappingDay, wholeDaysOf } from '../src/rules';
import {
  addBlock,
  loadClosures,
  removeBlock,
  takeOverService,
  updateService,
} from '../src/settings';
import { COURT, HALL, NOW, person } from './fixtures';

const FRIDAY = '2027-01-08';
const FORM = {
  start: `${FRIDAY}T20:00`,
  end: '2027-01-09T01:00',
  eventType: 'Birthday',
  participants: 30,
  phone: '',
};

describe('closing whole days', () => {
  it('takes in the night that began that day, and leaves the night before', () => {
    const block = closedDays(HALL, FRIDAY, FRIDAY);
    expect(block).toEqual({ start: '2027-01-08T02:00', end: '2027-01-09T02:00' });
    const kinds = (date: string) =>
      daySegments(HALL, date, [], [block as Block], NOW).map((s) => s.kind);
    expect(kinds('2027-01-07')).toEqual(['free']);
    expect(kinds(FRIDAY)).toEqual(['blocked']);
    expect(kinds('2027-01-09')).toEqual(['free']);
  });

  it('is shown as dates, over a change of year too, and hours are not', () => {
    const block = closedDays(HALL, '2026-12-31', '2027-01-02');
    expect(wholeDaysOf(HALL, block)).toEqual({ from: '2026-12-31', to: '2027-01-02' });
    const hours = { start: `${FRIDAY}T10:00`, end: `${FRIDAY}T12:00` };
    expect(wholeDaysOf(HALL, hours)).toBeNull();
    const closedAlready: Service = { ...HALL, weekly: HALL.weekly.map(() => null) };
    expect(closedDays(closedAlready, FRIDAY, FRIDAY)).toEqual({
      start: `${FRIDAY}T00:00`,
      end: '2027-01-09T00:00',
    });
  });
});

it('finds a day that closes after the next one opened, around the end of the week too', () => {
  const usual = { open: '08:00', close: '02:00' };
  const week = Array.from({ length: 7 }, () => usual);
  expect(overlappingDay(week)).toBe(-1);
  expect(
    overlappingDay(week.map((d, i) => (i === 0 ? { open: '01:00', close: '20:00' } : d))),
  ).toBe(6);
  expect(overlappingDay(week.map(() => ({ open: '08:00', close: '08:00' })))).toBe(-1);
});

describe('changing a service', () => {
  let hallId: string;
  let bookingId: string;
  const manager = () => person('manager-1', true);

  beforeEach(async () => {
    localStorage.clear();
    hallId = (await manager().store.services.add(HALL)).id;
    const result = await requestBooking(person('u1'), hallId, FORM, 'en');
    if (!result.ok) throw new Error(result.reason);
    bookingId = result.booking.id;
  });
  const hall = async () => (await manager().store.services.get(hallId))?.data;
  const closed = (range = closedDays(HALL, FRIDAY, FRIDAY)): Block => ({
    serviceId: hallId,
    ...range,
    reason: ' Repairs ',
    lang: 'en',
  });

  it('is only for its own manager', async () => {
    for (const other of [person('manager-2', true), person('manager-1'), person('u1')]) {
      const refused = { ok: false, reason: 'notAllowed' };
      expect(await updateService(other, hallId, { active: false })).toEqual(refused);
      expect(await addBlock(other, closed())).toEqual(refused);
    }
    expect(await hall()).toEqual(HALL);
    const [block] = (await addBlock(manager(), closed(), [bookingId]), await closures());
    expect(await removeBlock(person('manager-2', true), block!.id)).toEqual({
      ok: false,
      reason: 'notAllowed',
    });
    expect(await closures()).toHaveLength(1);
  });
  const closures = () => loadClosures(manager(), hallId);

  it('changes only what was edited', async () => {
    await updateService(manager(), hallId, { name: 'New name' });
    await updateService(manager(), hallId, { maxMinutes: 600 });
    expect(await hall()).toEqual({ ...HALL, name: 'New name', maxMinutes: 600 });
  });

  it('shows the bookings that no longer fit, and saves only when accepted', async () => {
    const weekly = HALL.weekly.map((day, i) => (i === 5 ? null : day));
    const asked = await updateService(manager(), hallId, { weekly });
    expect(asked).toMatchObject({
      reason: 'affects',
      complete: true,
      bookings: [{ id: bookingId }],
    });
    expect((await hall())?.weekly).toEqual(HALL.weekly);

    expect(await updateService(manager(), hallId, { weekly }, [bookingId])).toEqual({ ok: true });
    expect((await hall())?.weekly[5]).toBeNull();
    // The booking itself is untouched.
    expect((await manager().store.bookings.get(bookingId))?.data.status).toBe('pending');
  });

  it('asks again when another booking arrived after the manager looked', async () => {
    const more = await requestBooking(person('u2'), hallId, FORM, 'en');
    if (!more.ok) throw new Error(more.reason);
    expect(await addBlock(manager(), closed(), [bookingId])).toMatchObject({
      reason: 'affects',
      bookings: expect.arrayContaining([expect.objectContaining({ id: more.booking.id })]),
    });
    expect(await closures()).toEqual([]);
  });

  it('closes a time: no new bookings, no approvals, until it is removed', async () => {
    expect(await addBlock(manager(), closed(), [bookingId])).toEqual({ ok: true });
    const blocked = { ok: false, reason: 'time', problem: 'blocked' };
    expect(await requestBooking(person('u2'), hallId, FORM, 'en')).toEqual(blocked);
    expect(await approveBooking(manager(), bookingId)).toEqual(blocked);

    const [block] = await closures();
    expect(block?.data.reason).toBe('Repairs');
    expect(await removeBlock(manager(), block!.id)).toEqual({ ok: true });
    expect(await approveBooking(manager(), bookingId)).toMatchObject({ ok: true });
  });

  it('refuses a closure that is over or makes no sense', async () => {
    const past = closed({ start: '2026-12-20T08:00', end: '2026-12-20T10:00' });
    expect(await addBlock(manager(), past)).toMatchObject({ problem: 'past' });
    const backwards = closed({ start: `${FRIDAY}T10:00`, end: `${FRIDAY}T08:00` });
    expect(await addBlock(manager(), backwards)).toMatchObject({ problem: 'invalid' });
  });

  it('stops new bookings when inactive, and keeps the ones there are', async () => {
    expect(await updateService(manager(), hallId, { active: false })).toEqual({ ok: true });
    expect(await requestBooking(person('u2'), hallId, FORM, 'en')).toEqual({
      ok: false,
      reason: 'inactive',
    });
    expect(await approveBooking(manager(), bookingId)).toMatchObject({ ok: true });
  });

  it('keeps what was approved when a service starts to need approval', async () => {
    const court = await manager().store.services.add({ ...COURT, managerId: 'manager-1' });
    const game = { ...FORM, start: `${FRIDAY}T10:00`, end: `${FRIDAY}T11:00` };
    const booked = await requestBooking(person('u1'), court.id, game, 'en');
    if (!booked.ok) throw new Error(booked.reason);
    expect(await updateService(manager(), court.id, { approval: 'manual' })).toEqual({ ok: true });
    const { store } = manager();
    const service = (await store.services.get(court.id))!;
    expect(service.data.approval).toBe('manual');
    expect((await readBooking(store, service, booked.booking.id))?.data.status).toBe('approved');
  });

  it('can move to another of the app’s managers, and only to them', async () => {
    const refused = { ok: false, reason: 'notAllowed' };
    expect(await takeOverService(person('u1'), hallId)).toEqual(refused);
    expect(await takeOverService(manager(), hallId)).toEqual(refused);
    const next = person('manager-2', true);
    expect(await takeOverService(next, hallId)).toEqual({ ok: true });
    expect(await hall()).toEqual({ ...HALL, managerId: 'manager-2' });
    expect(await approveBooking(manager(), bookingId)).toEqual(refused);
    expect(await approveBooking(next, bookingId)).toMatchObject({ ok: true });
  });

  it('says so when saving fails', async () => {
    const context = manager();
    const update: DataBackend['update'] = () => Promise.reject(new Error('offline'));
    context.store.services = { ...context.store.services, update: update as never };
    expect(await updateService(context, hallId, { active: false })).toEqual({
      ok: false,
      reason: 'failed',
    });
  });
});
