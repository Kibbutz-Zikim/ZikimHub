/**
 * Everything that saves or changes a booking. The database has no locks, so each action reads the
 * latest records just before it writes, and looks again right after where two people could collide.
 * That makes a double booking very unlikely, not impossible.
 */
import type { CurrentUser } from '@zikim/sdk';
import {
  checkApprovals,
  dropApproval,
  dropApprovalsOf,
  dropReplacedApprovals,
  grantApproval,
} from './approvals';
import {
  isBlock,
  isBooking,
  isBookingDetails,
  isService,
  type Booking,
  type BookingRecord,
  type BookingStatus,
  type Lang,
  type ServiceRecord,
} from './data';
import { canManageService } from './permissions';
import {
  canChangeStatus,
  canResidentCancel,
  fieldProblems,
  hasStarted,
  isEarlier,
  isUpcoming,
  overlapping,
  overlaps,
  phoneMode,
  timeProblem,
  type BookingForm,
  type FieldProblem,
  type TimeProblem,
} from './rules';
import { listAll, type Loaded, type Store } from './store';
import { addMonths, monthOf, type TimeRange } from './time';

/** What the caller is, and the clock. `now` is asked again for every check. */
export type Context = {
  store: Store;
  me: CurrentUser | null;
  now: () => string;
  /** How long to wait before the second look for a clash. Tests shorten it. */
  settleMs?: number;
};

/** Long enough for a booking someone else sent at the same moment to be saved and seen. */
const SETTLE_MS = 800;

/**
 * Waiting and approved bookings that touch these months. A booking is filed under the month it
 * starts in, so the month before is read too: one from 31 January may end on 1 February.
 */
export async function loadBookings(
  store: Store,
  service: ServiceRecord,
  months: string[],
): Promise<Loaded<BookingRecord>> {
  const wanted = [...new Set(months.flatMap((month) => [addMonths(month, -1), month]))];
  const lists = await Promise.all(
    wanted.flatMap((month) =>
      (['pending', 'approved'] as const).map((status) =>
        listAll(store.bookings, isBooking, { where: { serviceId: service.id, month, status } }),
      ),
    ),
  );
  const checked = await checkApprovals(
    store,
    [service],
    lists.flatMap((list) => list.records),
  );
  return {
    records: checked.records,
    complete: checked.complete && lists.every((list) => list.complete),
  };
}

export function loadBlocks(store: Store, serviceId: string) {
  return listAll(store.blocks, isBlock, { where: { serviceId } });
}

export async function getService(store: Store, id: string): Promise<ServiceRecord | null> {
  const record = await store.services.get(id);
  return record && isService(record.data) ? record : null;
}

/** As saved: "approved" may be only what the person wrote. Managers' actions use `readBooking`. */
async function getBooking(store: Store, id: string): Promise<BookingRecord | null> {
  const record = await store.bookings.get(id);
  return record && isBooking(record.data) ? record : null;
}

/** A booking of this service, with a status that can be trusted. */
export async function readBooking(
  store: Store,
  service: ServiceRecord,
  id: string,
): Promise<BookingRecord | null> {
  const booking = await getBooking(store, id);
  if (!booking || booking.data.serviceId !== service.id) return null;
  return (await checkApprovals(store, [service], [booking])).records[0] ?? null;
}

/** The approved bookings in the way right now, or `null` when we can't be sure we saw them all. */
async function findConflicts(
  store: Store,
  service: ServiceRecord,
  range: TimeRange,
  ignoreId?: string,
): Promise<BookingRecord[] | null> {
  const months = [monthOf(range.start), monthOf(range.end)];
  const { records, complete } = await loadBookings(store, service, months);
  return complete ? overlapping(records, range, 'approved', ignoreId) : null;
}

export type Refusal =
  /** Gone, or its data can't be read. */
  | { ok: false; reason: 'notFound' }
  | { ok: false; reason: 'notAllowed' }
  | { ok: false; reason: 'inactive' }
  /** Its status or start time no longer allows this. */
  | { ok: false; reason: 'tooLate' }
  | { ok: false; reason: 'fields'; fields: FieldProblem[] }
  | { ok: false; reason: 'time'; problem: TimeProblem }
  /** An approved booking is at the same time. */
  | { ok: false; reason: 'taken' }
  /** Too many records to be sure the time is free. */
  | { ok: false; reason: 'tooMany' }
  | { ok: false; reason: 'failed' }
  /** Saved, but we couldn't check for a clash, nor undo it. The person should look at the booking. */
  | { ok: false; reason: 'unsure' };

export type Outcome<T = object> = ({ ok: true } & T) | Refusal;

export const refuse = (reason: Exclude<Refusal['reason'], 'fields' | 'time'>): Refusal => ({
  ok: false,
  reason,
});

/** A lost connection becomes an answer the screen can show, never an unhandled error. */
export async function guarded<T, Other = never>(
  work: () => Promise<Outcome<T> | Other>,
): Promise<Outcome<T> | Other> {
  try {
    return await work();
  } catch {
    return refuse('failed');
  }
}

/** `update` replaces everything, so read the record again and change only these fields. */
async function patchBooking(store: Store, id: string, patch: Partial<Booking>): Promise<void> {
  const record = await getBooking(store, id);
  if (!record) throw new Error('Booking not found.');
  await store.bookings.update(id, { ...record.data, ...patch });
}

// ---- Residents ----

export function requestBooking(
  { store, me, now, settleMs = SETTLE_MS }: Context,
  serviceId: string,
  form: BookingForm,
  lang: Lang,
): Promise<Outcome<{ booking: BookingRecord }>> {
  return guarded(async () => {
    if (!me) return refuse('notAllowed');
    const [record, blocks] = await Promise.all([
      getService(store, serviceId),
      loadBlocks(store, serviceId),
    ]);
    if (!record) return refuse('notFound');
    const service = record.data;
    if (!service.active) return refuse('inactive');
    const fields = fieldProblems(service, form, me.hasPhone);
    if (fields.length > 0) return { ok: false, reason: 'fields', fields };
    const range = { start: form.start, end: form.end };
    const problem = timeProblem(
      service,
      range,
      blocks.records.map((b) => b.data),
      now(),
    );
    if (problem) return { ok: false, reason: 'time', problem };
    if (!blocks.complete) return refuse('tooMany');
    const conflicts = await findConflicts(store, record, range);
    if (!conflicts) return refuse('tooMany');
    if (conflicts.length > 0) return refuse('taken');

    const writesPhone = phoneMode(service) !== 'off' && !me.hasPhone && form.phone.trim() !== '';
    const details = await store.details.add(
      {
        serviceId,
        eventType: service.eventTypeField === 'off' ? '' : form.eventType.trim(),
        participants: service.participantsField === 'off' ? null : form.participants,
        ...(writesPhone && { phone: form.phone.trim() }),
        managerNote: '',
        lang,
      },
      { visibility: 'private' },
    );
    let booking: BookingRecord;
    try {
      booking = await store.bookings.add({
        serviceId,
        detailsId: details.id,
        ...range,
        month: monthOf(range.start),
        status: service.approval === 'auto' ? 'approved' : 'pending',
      });
    } catch {
      // Nobody can see leftover details, so failing to remove them changes nothing for the person.
      await store.details.remove(details.id).catch(() => undefined);
      return refuse('failed');
    }
    if (booking.data.status === 'pending') return { ok: true, booking };
    return settleAutoApproval(store, record, booking, settleMs);
  });
}

/**
 * Two people may have booked together. The earlier booking stays; the later one gives way. It looks
 * twice: a slow connection can save an earlier booking just after the first look.
 */
async function settleAutoApproval(
  store: Store,
  service: ServiceRecord,
  booking: BookingRecord,
  settleMs: number,
): Promise<Outcome<{ booking: BookingRecord }>> {
  let conflicts: BookingRecord[] | null = null;
  let checked = false;
  try {
    const look = () => findConflicts(store, service, booking.data, booking.id);
    conflicts = await look();
    if (conflicts && !conflicts.some((other) => isEarlier(other, booking))) {
      await new Promise((resolve) => setTimeout(resolve, settleMs));
      conflicts = await look();
    }
    checked = true;
  } catch {
    // Handled below: a booking we couldn't check doesn't stay approved.
  }
  if (conflicts && !conflicts.some((other) => isEarlier(other, booking))) {
    return { ok: true, booking };
  }
  try {
    await patchBooking(store, booking.id, { status: 'cancelled' });
  } catch {
    return refuse('unsure');
  }
  if (!checked) return refuse('failed');
  return refuse(conflicts ? 'taken' : 'tooMany');
}

export function cancelMyBooking({ store, me, now }: Context, id: string): Promise<Outcome> {
  return guarded(async () => {
    const record = await getBooking(store, id);
    if (!record) return refuse('notFound');
    if (!me || !record.isMine) return refuse('notAllowed');
    if (!canResidentCancel(record, now())) return refuse('tooLate');
    await store.bookings.update(id, { ...record.data, status: 'cancelled' });
    return { ok: true };
  });
}

// ---- Managers ----

/** `noteFailed`: the change was made, but the message to the person wasn't saved. */
export type ManagerOutcome = Outcome<{ noteFailed: boolean }>;
export type Note = { text: string; lang: Lang };

async function openForManager({ store, me }: Context, id: string) {
  const saved = await getBooking(store, id);
  const service = saved && (await getService(store, saved.data.serviceId));
  if (!service) return refuse('notFound');
  if (!canManageService(service, me)) return refuse('notAllowed');
  const booking = await readBooking(store, service, id);
  return booking ? { ok: true as const, booking, service } : refuse('notFound');
}

async function saveNote(store: Store, booking: Booking, note?: Note): Promise<ManagerOutcome> {
  if (!note?.text.trim()) return { ok: true, noteFailed: false };
  try {
    const record = await store.details.get(booking.detailsId);
    if (!record || !isBookingDetails(record.data) || record.data.serviceId !== booking.serviceId) {
      return { ok: true, noteFailed: true };
    }
    await store.details.update(record.id, {
      ...record.data,
      managerNote: note.text.trim(),
      noteLang: note.lang,
    });
    return { ok: true, noteFailed: false };
  } catch {
    return { ok: true, noteFailed: true };
  }
}

function closeBooking(
  context: Context,
  id: string,
  status: Extract<BookingStatus, 'rejected' | 'cancelled'>,
  note?: Note,
): Promise<ManagerOutcome> {
  return guarded(async () => {
    const opened = await openForManager(context, id);
    if (!opened.ok) return opened;
    const { data } = opened.booking;
    if (!canChangeStatus(data.status, status)) return refuse('tooLate');
    // Saying no to a request whose time has passed is fine; cancelling what already happened isn't.
    if (status === 'cancelled' && hasStarted(data, context.now())) return refuse('tooLate');
    await context.store.bookings.update(id, { ...data, status });
    await dropApprovalsOf(context.store, id, data.serviceId);
    return saveNote(context.store, data, note);
  });
}

export const rejectBooking = (context: Context, id: string, note?: Note) =>
  closeBooking(context, id, 'rejected', note);

export const cancelAsManager = (context: Context, id: string, note?: Note) =>
  closeBooking(context, id, 'cancelled', note);

/** Looks again after a change, and undoes it when another approved booking turned up meanwhile. */
async function confirmOrUndo(
  store: Store,
  service: ServiceRecord,
  id: string,
  data: Booking,
  undo: Partial<Booking>,
): Promise<Refusal | null> {
  let reason: 'taken' | 'tooMany' | 'failed' = 'failed';
  try {
    const conflicts = await findConflicts(store, service, data, id);
    if (conflicts?.length === 0) return null;
    reason = conflicts ? 'taken' : 'tooMany';
  } catch {
    // Couldn't look, so don't leave an unchecked change in place.
  }
  try {
    await patchBooking(store, id, undo);
  } catch {
    return refuse('unsure');
  }
  return refuse(reason);
}

/** Saves what a manager decided, with the proof when it's approved, and undoes both on a clash. */
async function saveDecision(
  store: Store,
  service: ServiceRecord,
  id: string,
  data: Booking,
  undo: Partial<Booking>,
): Promise<Refusal | null> {
  const approval = data.status === 'approved' ? await grantApproval(store, id, data) : null;
  let undone: Refusal | null;
  try {
    await store.bookings.update(id, data);
    undone = await confirmOrUndo(store, service, id, data, undo);
  } catch (error) {
    if (approval) await dropApproval(store, approval.id);
    throw error;
  }
  if (approval && undone) await dropApproval(store, approval.id);
  else if (approval) await dropReplacedApprovals(store, approval.id, id, data);
  return undone;
}

export function approveBooking(context: Context, id: string, note?: Note): Promise<ManagerOutcome> {
  return guarded(async () => {
    const { store, now } = context;
    const opened = await openForManager(context, id);
    if (!opened.ok) return opened;
    const { serviceId, start, end } = opened.booking.data;
    const blocks = await loadBlocks(store, serviceId);
    if (blocks.records.some((block) => overlaps(block.data, { start, end }))) {
      return { ok: false, reason: 'time', problem: 'blocked' };
    }
    const conflicts = await findConflicts(store, opened.service, { start, end }, id);
    if (!conflicts || !blocks.complete) return refuse('tooMany');
    if (conflicts.length > 0) return refuse('taken');

    // Read it once more: the person may have cancelled while we were checking.
    const latest = await readBooking(store, opened.service, id);
    if (!latest) return refuse('notFound');
    if (!canChangeStatus(latest.data.status, 'approved') || hasStarted(latest.data, now())) {
      return refuse('tooLate');
    }
    const approved: Booking = { ...latest.data, status: 'approved' };
    const undo = { status: 'pending' } as const;
    const undone = await saveDecision(store, opened.service, id, approved, undo);
    return undone ?? saveNote(store, approved, note);
  });
}

/** Moves a waiting or approved booking. Its status stays; the old time is kept to show the change. */
export function rescheduleBooking(
  context: Context,
  id: string,
  range: TimeRange,
  note?: Note,
): Promise<ManagerOutcome> {
  return guarded(async () => {
    const { store, now } = context;
    const opened = await openForManager(context, id);
    if (!opened.ok) return opened;
    if (!isUpcoming(opened.booking.data, now())) return refuse('tooLate');
    const { serviceId } = opened.booking.data;
    const blocks = await loadBlocks(store, serviceId);
    const problem = timeProblem(
      opened.service.data,
      range,
      blocks.records.map((b) => b.data),
      now(),
    );
    if (problem) return { ok: false, reason: 'time', problem };
    const conflicts = await findConflicts(store, opened.service, range, id);
    if (!conflicts || !blocks.complete) return refuse('tooMany');
    if (conflicts.length > 0) return refuse('taken');

    const latest = await readBooking(store, opened.service, id);
    if (!latest) return refuse('notFound');
    if (!isUpcoming(latest.data, now())) return refuse('tooLate');
    const { start, end, month, previousStart, previousEnd } = latest.data;
    if (start === range.start && end === range.end) return saveNote(store, latest.data, note);
    const moved: Booking = {
      ...latest.data,
      start: range.start,
      end: range.end,
      month: monthOf(range.start),
      previousStart: start,
      previousEnd: end,
    };
    const undo = { start, end, month, previousStart, previousEnd };
    const undone = await saveDecision(store, opened.service, id, moved, undo);
    return undone ?? saveNote(store, moved, note);
  });
}
