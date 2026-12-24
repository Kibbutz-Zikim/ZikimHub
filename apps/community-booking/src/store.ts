/** The app's collections, and reading them safely. */
import type { AppRecord, Collection, ListOptions } from '@zikim/sdk';
import type { Approval, Block, Booking, BookingDetails, Service } from './data';

/** The most records one list can return. A list this long may be cut off, so it's never trusted. */
export const LIST_LIMIT = 500;

export type Store = {
  services: Collection<Service>;
  blocks: Collection<Block>;
  bookings: Collection<Booking>;
  approvals: Collection<Approval>;
  details: Collection<BookingDetails>;
};

export type Loaded<T> = { records: T[]; complete: boolean };

export async function listAll<T extends Record<string, unknown>>(
  collection: Collection<T>,
  isValid: (data: unknown) => data is T,
  options: ListOptions,
): Promise<Loaded<AppRecord<T>>> {
  const records = await collection.list({ ...options, limit: LIST_LIMIT });
  return {
    records: records.filter((r) => isValid(r.data)),
    complete: records.length < LIST_LIMIT,
  };
}
