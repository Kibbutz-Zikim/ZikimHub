/**
 * What a manager can change about a service. Changes never cancel bookings: when some upcoming ones
 * no longer fit, the manager is shown them first and decides.
 */
import {
  LIST_LIMIT,
  getService,
  guarded,
  loadBlocks,
  refuse,
  type Context,
  type Outcome,
} from './actions';
import { isBlock, isBooking, type Block, type BookingRecord, type Service } from './data';
import { canManageService } from './permissions';
import { bookingsHurtByChange, bookingsInBlock } from './rules';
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
  return { ok: true as const, service: service.data };
}

async function findAffected(
  { store }: Context,
  serviceId: string,
  pick: (bookings: BookingRecord[]) => BookingRecord[],
  accepted: Accepted,
): Promise<Affected | null> {
  const lists = await Promise.all(
    (['pending', 'approved'] as const).map((status) =>
      store.bookings.list({ where: { serviceId, status }, limit: LIST_LIMIT }),
    ),
  );
  const complete = lists.every((list) => list.length < LIST_LIMIT);
  const bookings = pick(lists.flat().filter((b) => isBooking(b.data))).sort((a, b) =>
    a.data.start.localeCompare(b.data.start),
  );
  const isNew = bookings.some((b) => !accepted?.includes(b.id)) || (!complete && !accepted);
  return isNew ? { ok: false, reason: 'affects', bookings, complete } : null;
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
      id,
      (list) =>
        bookingsHurtByChange(list, opened.service, { ...opened.service, ...patch }, context.now()),
      accepted,
    );
    if (affected) return affected;
    // Read again right before saving, so a change made meanwhile in other settings is kept.
    const latest = await openService(context, id);
    if (!latest.ok) return latest;
    await context.store.services.update(id, { ...latest.service, ...patch });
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
      block.serviceId,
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
