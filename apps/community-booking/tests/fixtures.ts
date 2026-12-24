import {
  createLocalDataBackend,
  type AppRecord,
  type Collection,
  type DataBackend,
} from '@zikim/sdk';
import type { Context } from '../src/actions';
import {
  APPROVALS,
  BLOCKS,
  BOOKINGS,
  BOOKING_DETAILS,
  SERVICES,
  type Booking,
  type BookingRecord,
  type Service,
} from '../src/data';
import type { Store } from '../src/store';
import { monthOf } from '../src/time';

export const NOW = '2026-12-24T12:00';
const everyDay = (open: string, close: string) =>
  Array.from({ length: 7 }, () => ({ open, close }));

/** Free hours until after midnight, and a manager who answers each request. */
export const HALL: Service = {
  managerId: 'manager-1',
  name: 'Test hall',
  icon: '🏠',
  lang: 'en',
  active: true,
  approval: 'manual',
  timeMode: 'free',
  slotMinutes: 60,
  maxMinutes: 480,
  allowOvernight: true,
  weekly: everyDay('08:00', '02:00'),
  bookableFrom: null,
  bookableUntil: null,
  eventTypeField: 'required',
  participantsField: 'required',
  phoneField: 'off',
  rulesText: '',
  equipmentText: '',
  keyText: '',
  costText: '',
  moreText: '',
};

/** One-hour slots, approved on the spot. */
export const COURT: Service = {
  ...HALL,
  managerId: 'manager-2',
  name: 'Test court',
  approval: 'auto',
  timeMode: 'slots',
  maxMinutes: 60,
  allowOvernight: false,
  weekly: everyDay('08:00', '22:00'),
  eventTypeField: 'off',
  participantsField: 'optional',
};

export function booking(
  start: string,
  end: string,
  more: Partial<Booking> & Partial<Pick<BookingRecord, 'id' | 'createdAt' | 'isMine'>> = {},
): BookingRecord {
  const {
    id = `${start}/${end}`,
    createdAt = '2026-12-01T10:00:00Z',
    isMine = false,
    ...data
  } = more;
  return {
    id,
    createdAt,
    updatedAt: createdAt,
    ownerId: 'u1',
    ownerName: 'Tester One',
    isMine,
    visibility: 'members',
    data: {
      serviceId: 's1',
      detailsId: 'd1',
      start,
      end,
      month: monthOf(start),
      status: 'approved',
      ...data,
    },
  };
}

function collection<T extends Record<string, unknown>>(
  backend: DataBackend,
  name: string,
): Collection<T> {
  const app = 'community-booking';
  return {
    list: (options = {}) => backend.list(app, name, options) as Promise<AppRecord<T>[]>,
    get: (id) => backend.get(app, name, id) as Promise<AppRecord<T> | null>,
    add: (data, options) =>
      backend.add(app, name, data, options?.visibility ?? 'members') as Promise<AppRecord<T>>,
    update: (id, data) => backend.update(app, name, id, data) as Promise<AppRecord<T>>,
    remove: (id) => backend.remove(app, name, id),
  };
}

/** One made-up person's view of the shared records. All of them see the same local storage. */
export function person(id: string, isAppAdmin = false, now = NOW): Context & { store: Store } {
  const backend = createLocalDataBackend(id, `Tester ${id}`);
  return {
    now: () => now,
    settleMs: 0,
    me: {
      id,
      displayName: `Tester ${id}`,
      avatarUrl: null,
      avatarEmoji: null,
      roles: ['member'],
      isAppAdmin,
      canBeCharged: false,
      seesChargeNumbers: false,
    },
    store: {
      services: collection(backend, SERVICES),
      blocks: collection(backend, BLOCKS),
      bookings: collection(backend, BOOKINGS),
      approvals: collection(backend, APPROVALS),
      details: collection(backend, BOOKING_DETAILS),
    },
  };
}
