/**
 * What a manager can change about a service. Changes never cancel bookings: when some upcoming ones
 * no longer fit, the manager is shown them first and decides.
 */
import { checkApprovals, grantApproval } from './approvals';
import { getService, guarded, loadBlocks, refuse, type Context, type Outcome } from './actions';
import {
  isBlock,
  isBooking,
  type Block,
  type BookingRecord,
  type Service,
  type ServiceRecord,
} from './data';
import { canManageService, canTakeOverService } from './permissions';
import { bookingsHurtByChange, bookingsInBlock } from './rules';
import { listAll } from './store';
import type { TimeRange } from './time';

export type SettingsPatch = Partial<Omit<Service, 'managerId'>>;

/** `complete: false`: there are too many bookings to be sure the list is whole. */
export type Affected = {
  ok: false;
  reason: 'affects';
  bookings: BookingRecord[];
  complete: boolean;
};
export type SettingsOutcome = Outcome | Affected;

/** The bookings the manager saw and accepted. Anything new since then is asked about again. */
type Accepted = string[] | undefined;

async function openService({ store, me }: Context, id: string) {
  const service = await getService(store, id);
  if (!service) return refuse('notFound');
  if (!canManageService(service, me)) return refuse('notAllowed');
  return { ok: true as const, service };
}

async function findAffected(
  { store }: Context,
  service: ServiceRecord,
  pick: (bookings: BookingRecord[]) => BookingRecord[],
  accepted: Accepted,
): Promise<Affected | null> {
  const lists = await Promise.all(
    (['pending', 'approved'] as const).map((status) =>
      listAll(store.bookings, isBooking, { where: { serviceId: service.id, status } }),
    ),
  );
  const checked = await checkApprovals(
    store,
    [service],
    pick(lists.flatMap((list) => list.records)),
  );
  const complete = checked.complete && lists.every((list) => list.complete);
  const bookings = checked.records.sort((a, b) => a.data.start.localeCompare(b.data.start));
  const isNew = bookings.some((b) => !accepted?.includes(b.id)) || (!complete && !accepted);
  return isNew ? { ok: false, reason: 'affects', bookings, complete } : null;
}

/**
 * A service that approved by itself now needs its manager's yes. What it already approved stays
 * approved, so nobody loses a booking.
 */
async function keepApproved({ store, now }: Context, service: ServiceRecord): Promise<boolean> {
  const { records, complete } = await listAll(store.bookings, isBooking, {
    where: { serviceId: service.id, status: 'approved' },
  });
  const manual: ServiceRecord = { ...service, data: { ...service.data, approval: 'manual' } };
  const checked = await checkApprovals(
    store,
    [manual],
    records.filter((b) => b.data.end > now()),
  );
  if (!complete || !checked.complete) return false;
  const unproven = checked.records.filter((b) => b.data.status === 'pending');
  await Promise.all(unproven.map((b) => grantApproval(store, b.id, b.data)));
  return true;
}

export function updateService(
  context: Context,
  id: string,
  patch: SettingsPatch,
  accepted?: string[],
): Promise<SettingsOutcome> {
  return guarded<object, Affected>(async () => {
    const opened = await openService(context, id);
    if (!opened.ok) return opened;
    const affected = await findAffected(
      context,
      opened.service,
      (list) => {
        const { data } = opened.service;
        return bookingsHurtByChange(list, data, { ...data, ...patch }, context.now());
      },
      accepted,
    );
    if (affected) return affected;
    // Read again right before saving, so a change made meanwhile in other settings is kept.
    const latest = await openService(context, id);
    if (!latest.ok) return latest;
    const { data } = latest.service;
    if (data.approval === 'auto' && patch.approval === 'manual') {
      if (!(await keepApproved(context, latest.service))) return refuse('tooMany');
    }
    await context.store.services.update(id, { ...data, ...patch });
    return { ok: true };
  });
}

/** For when a manager leaves or hands a service to someone else. */
export function takeOverService({ store, me }: Context, id: string): Promise<Outcome> {
  return guarded(async () => {
    const service = await getService(store, id);
    if (!service) return refuse('notFound');
    if (!me || !canTakeOverService(service, me)) return refuse('notAllowed');
    await store.services.update(id, { ...service.data, managerId: me.id });
    return { ok: true };
  });
}

export function addBlock(
  context: Context,
  block: Block,
  accepted?: string[],
): Promise<SettingsOutcome> {
  return guarded<object, Affected>(async () => {
    const opened = await openService(context, block.serviceId);
    if (!opened.ok) return opened;
    if (!isBlock(block)) return { ok: false, reason: 'time', problem: 'invalid' };
    if (block.end <= context.now()) return { ok: false, reason: 'time', problem: 'past' };
    const range: TimeRange = block;
    const affected = await findAffected(
      context,
      opened.service,
      (list) => bookingsInBlock(list, range, context.now()),
      accepted,
    );
    if (affected) return affected;
    await context.store.blocks.add({ ...block, reason: block.reason.trim() });
    return { ok: true };
  });
}

export function removeBlock(context: Context, id: string): Promise<Outcome> {
  return guarded(async () => {
    const block = await context.store.blocks.get(id);
    if (!block || !isBlock(block.data)) return refuse('notFound');
    const opened = await openService(context, block.data.serviceId);
    if (!opened.ok) return opened;
    await context.store.blocks.remove(id);
    return { ok: true };
  });
}

/** Closures that aren't over yet, the nearest first. */
export async function loadClosures({ store, now }: Context, serviceId: string) {
  const { records } = await loadBlocks(store, serviceId);
  return records
    .filter((block) => block.data.end > now())
    .sort((a, b) => a.data.start.localeCompare(b.data.start));
}
