/**
 * What the app saves. `services`, `blocks` and `bookings` are readable by all members, so they hold
 * nothing personal. Everything about the event itself is in `booking-details`, which is private:
 * only the person who booked and the app's managers can read it.
 * In the `admin-` collections only the app's managers can write, so everyone can trust them.
 */
import type { AppRecord } from '@zikim/sdk';
import { isClock, isDate, isTime, monthOf } from './time';

export const SERVICES = 'admin-services';
export const BLOCKS = 'admin-blocks';
export const BOOKINGS = 'bookings';
export const APPROVALS = 'admin-approvals';
export const BOOKING_DETAILS = 'booking-details';

const LANGS = ['he', 'en', 'es', 'pt'] as const;
export const FIELD_MODES = ['off', 'optional', 'required'] as const;
const STATUSES = ['pending', 'approved', 'rejected', 'cancelled'] as const;

export type Lang = (typeof LANGS)[number];
export type FieldMode = (typeof FIELD_MODES)[number];
export type BookingStatus = (typeof STATUSES)[number];

/** A closing time at or before the opening time is on the next day. `null` means closed. */
export type DayHours = { open: string; close: string } | null;

export type Service = {
  managerId: string;
  name: string;
  icon: string;
  /** The language the manager wrote the texts in. */
  lang: Lang;
  active: boolean;
  approval: 'manual' | 'auto';
  timeMode: 'free' | 'slots';
  /** With `slots`: bookings start on a slot and take one or more in a row, up to `maxMinutes`. */
  slotMinutes: number;
  maxMinutes: number;
  allowOvernight: boolean;
  /** Seven entries, Sunday first. */
  weekly: DayHours[];
  bookableFrom: string | null;
  bookableUntil: string | null;
  eventTypeField: FieldMode;
  participantsField: FieldMode;
  /** Missing in services saved before it existed: see `phoneMode`. */
  phoneField?: FieldMode;
  rulesText: string;
  equipmentText: string;
  keyText: string;
  costText: string;
  moreText: string;
};

export type Block = { serviceId: string; start: string; end: string; reason: string; lang: Lang };

export type Booking = {
  serviceId: string;
  detailsId: string;
  start: string;
  end: string;
  /** The month it starts in. A booking may end in the next one. */
  month: string;
  status: BookingStatus;
  previousStart?: string;
  previousEnd?: string;
};

/** The manager's yes to one booking at exactly this time. See `approvals.ts`. */
export type Approval = {
  bookingId: string;
  serviceId: string;
  start: string;
  end: string;
  month: string;
};

export type BookingDetails = {
  serviceId: string;
  eventType: string;
  participants: number | null;
  /**
   * Only when the service asks for one and the person has none in their hub profile. Private like the
   * rest of this record: never put it in `bookings`, which everyone can read.
   */
  phone?: string;
  managerNote: string;
  lang: Lang;
  /** The language of `managerNote`, once there is one. */
  noteLang?: Lang;
};

export type ServiceRecord = AppRecord<Service>;
export type BlockRecord = AppRecord<Block>;
export type BookingRecord = AppRecord<Booking>;
export type DetailsRecord = AppRecord<BookingDetails>;

// Records come from a shared database, so check their shape before using them.

type Raw = Record<string, unknown>;
const isObject = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === 'string';
const isId = (v: unknown): v is string => isText(v) && v !== '';
const oneOf = (list: readonly string[], v: unknown) => isText(v) && list.includes(v);
const isCount = (v: unknown) => typeof v === 'number' && Number.isInteger(v) && v > 0;
const isRange = (v: Raw) => isTime(v.start) && isTime(v.end) && v.start < v.end;

function isDayHours(v: unknown): v is DayHours {
  return v === null || (isObject(v) && isClock(v.open) && isClock(v.close));
}

export function isService(v: unknown): v is Service {
  return (
    isObject(v) &&
    isId(v.managerId) &&
    typeof v.active === 'boolean' &&
    typeof v.allowOvernight === 'boolean' &&
    oneOf(LANGS, v.lang) &&
    oneOf(['manual', 'auto'], v.approval) &&
    oneOf(['free', 'slots'], v.timeMode) &&
    isCount(v.slotMinutes) &&
    isCount(v.maxMinutes) &&
    Array.isArray(v.weekly) &&
    v.weekly.length === 7 &&
    v.weekly.every(isDayHours) &&
    (v.bookableFrom === null || isDate(v.bookableFrom)) &&
    (v.bookableUntil === null || isDate(v.bookableUntil)) &&
    oneOf(FIELD_MODES, v.eventTypeField) &&
    oneOf(FIELD_MODES, v.participantsField) &&
    (v.phoneField === undefined || oneOf(FIELD_MODES, v.phoneField)) &&
    [v.name, v.icon, v.rulesText, v.equipmentText, v.keyText, v.costText, v.moreText].every(isText)
  );
}

export function isBlock(v: unknown): v is Block {
  return isObject(v) && isId(v.serviceId) && isRange(v) && isText(v.reason) && oneOf(LANGS, v.lang);
}

export function isBooking(v: unknown): v is Booking {
  return (
    isObject(v) &&
    isId(v.serviceId) &&
    isId(v.detailsId) &&
    isRange(v) &&
    v.month === monthOf(v.start as string) &&
    oneOf(STATUSES, v.status) &&
    (v.previousStart === undefined || isTime(v.previousStart)) &&
    (v.previousEnd === undefined || isTime(v.previousEnd))
  );
}

export function isApproval(v: unknown): v is Approval {
  return isObject(v) && isId(v.bookingId) && isId(v.serviceId) && isRange(v) && isText(v.month);
}

export function isBookingDetails(v: unknown): v is BookingDetails {
  return (
    isObject(v) &&
    isId(v.serviceId) &&
    isText(v.eventType) &&
    (v.participants === null || isCount(v.participants)) &&
    (v.phone === undefined || isText(v.phone)) &&
    isText(v.managerNote) &&
    oneOf(LANGS, v.lang) &&
    (v.noteLang === undefined || oneOf(LANGS, v.noteLang))
  );
}
