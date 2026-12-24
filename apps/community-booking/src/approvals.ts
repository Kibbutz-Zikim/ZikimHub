/**
 * People own their bookings, so anyone could write "approved" on their own outside the app's
 * screens. When a service needs its manager's approval, a booking counts as approved only with a
 * matching record in a collection that only the app's admins can write, for exactly the same time.
 */
import {
  isApproval,
  type Approval,
  type Booking,
  type BookingRecord,
  type ServiceRecord,
} from './data';
import { overlaps } from './rules';
import { listAll, type Loaded, type Store } from './store';
import { addMonths, monthOf } from './time';

type ServiceRules = Pick<ServiceRecord, 'id' | 'data'>;

const proof = (bookingId: string, { start, end }: Pick<Booking, 'start' | 'end'>) =>
  `${bookingId} ${start} ${end}`;

async function loadApprovals(store: Store, serviceId: string, months: string[]) {
  const lists = await Promise.all(
    [...new Set(months)].map((month) =>
      listAll(store.approvals, isApproval, { where: { serviceId, month } }),
    ),
  );
  return {
    records: lists.flatMap((list) => list.records),
    complete: lists.every((list) => list.complete),
  };
}

/** The same bookings, where one that only claims to be approved is waiting for the manager. */
export async function checkApprovals(
  store: Store,
  services: ServiceRules[],
  bookings: BookingRecord[],
): Promise<Loaded<BookingRecord>> {
  const manual = new Set(services.filter((s) => s.data.approval === 'manual').map((s) => s.id));
  const needsProof = ({ data }: BookingRecord) =>
    data.status === 'approved' && manual.has(data.serviceId);
  const months = new Map<string, string[]>();
  for (const { data } of bookings.filter(needsProof)) {
    months.set(data.serviceId, [...(months.get(data.serviceId) ?? []), data.month]);
  }
  const lists = await Promise.all([...months].map(([id, list]) => loadApprovals(store, id, list)));
  const proven = new Set(
    lists.flatMap((list) => list.records.map(({ data }) => proof(data.bookingId, data))),
  );
  return {
    records: bookings.map((booking) =>
      needsProof(booking) && !proven.has(proof(booking.id, booking.data))
        ? { ...booking, data: { ...booking.data, status: 'pending' } }
        : booking,
    ),
    complete: lists.every((list) => list.complete),
  };
}

export async function grantApproval(store: Store, bookingId: string, data: Booking) {
  const { serviceId, start, end, month } = data;
  return store.approvals.add({ bookingId, serviceId, start, end, month } satisfies Approval);
}

/** Leftovers do no harm by themselves, so failing to remove one doesn't undo what was done. */
export async function dropApproval(store: Store, id: string): Promise<void> {
  await store.approvals.remove(id).catch(() => undefined);
}

/** After a manager declines or cancels: it can't be switched back to approved. */
export async function dropApprovalsOf(store: Store, bookingId: string, serviceId: string) {
  try {
    const old = await listAll(store.approvals, isApproval, { where: { serviceId, bookingId } });
    await Promise.all(old.records.map((record) => dropApproval(store, record.id)));
  } catch {
    // See dropApproval.
  }
}

/**
 * Once `keepId` is in place: removes this booking's older approvals, and those of cancelled bookings
 * at the same time, so they can't come back into a time that now belongs to someone else.
 */
export async function dropReplacedApprovals(
  store: Store,
  keepId: string,
  bookingId: string,
  data: Booking,
) {
  try {
    const month = monthOf(data.start);
    const old = await loadApprovals(store, data.serviceId, [
      addMonths(month, -1),
      month,
      monthOf(data.end),
      monthOf(data.previousStart ?? data.start),
    ]);
    const replaced = old.records.filter(
      (a) => a.id !== keepId && (a.data.bookingId === bookingId || overlaps(a.data, data)),
    );
    await Promise.all(replaced.map((record) => dropApproval(store, record.id)));
  } catch {
    // See dropApproval.
  }
}
