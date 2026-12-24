/** What is waiting for this person right now. Nothing is sent anywhere: it's shown when they open the app. */
import type { Context } from './actions';
import { checkApprovals } from './approvals';
import { isBooking, type BookingRecord, type ServiceRecord } from './data';
import { canManageService } from './permissions';
import { isUpcoming } from './rules';
import { LIST_LIMIT } from './store';
import { addDays, dateOf, monthOf } from './time';

export type NearDay = 'today' | 'tomorrow';

export type Reminders = {
  /** Requests that a service's manager hasn't answered and still can. */
  waiting: { service: ServiceRecord; count: number }[];
  /** Approved bookings in the services this person manages. */
  managed: { service: ServiceRecord; day: NearDay; date: string; count: number }[];
  /** This person's own approved bookings, the nearest first. */
  mine: { booking: BookingRecord; day: NearDay }[];
};

export async function loadReminders(
  { store, me, now }: Context,
  services: ServiceRecord[],
): Promise<Reminders> {
  const reminders: Reminders = { waiting: [], managed: [], mine: [] };
  if (!me) return reminders;
  const time = now();
  const today = dateOf(time);
  const dates = { today, tomorrow: addDays(today, 1) };
  const months = [...new Set(Object.values(dates).map(monthOf))];

  const approved = async (options: { mine?: boolean; where?: { serviceId: string } }) => {
    const lists = await Promise.all(
      months.map((month) =>
        store.bookings.list({
          ...options,
          where: { ...options.where, month, status: 'approved' },
          limit: LIST_LIMIT,
        }),
      ),
    );
    const ahead = lists.flat().filter((b) => isBooking(b.data) && b.data.end > time);
    const { records } = await checkApprovals(store, services, ahead);
    return records
      .filter((b) => b.data.status === 'approved')
      .sort((a, b) => a.data.start.localeCompare(b.data.start));
  };
  const startsOn = (list: BookingRecord[], day: NearDay) =>
    list.filter((b) => dateOf(b.data.start) === dates[day]);
  const DAYS: NearDay[] = ['today', 'tomorrow'];

  const managed = services.filter((service) => canManageService(service, me));
  const [mine, ...perService] = await Promise.all([
    approved({ mine: true }),
    ...managed.map(async (service) => ({
      service,
      approved: await approved({ where: { serviceId: service.id } }),
      pending: await store.bookings.list({
        where: { serviceId: service.id, status: 'pending' },
        limit: LIST_LIMIT,
      }),
    })),
  ]);
  for (const day of DAYS) {
    reminders.mine.push(...startsOn(mine, day).map((booking) => ({ booking, day })));
    for (const { service, approved: list } of perService) {
      const { length: count } = startsOn(list, day);
      if (count > 0) reminders.managed.push({ service, day, date: dates[day], count });
    }
  }
  for (const { service, pending } of perService) {
    const count = pending.filter((b) => isBooking(b.data) && isUpcoming(b.data, time)).length;
    if (count > 0) reminders.waiting.push({ service, count });
  }
  return reminders;
}
