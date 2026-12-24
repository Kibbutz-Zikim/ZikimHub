import type { CurrentUser } from '@zikim/sdk';
import type { ServiceRecord } from './data';

type Me = Pick<CurrentUser, 'id' | 'isAppAdmin'> | null;

/**
 * The only place that decides who manages a service. Every management screen and action asks here.
 * The hub itself only knows "manager of the whole app", so this separation is in the app alone.
 */
export function canManageService(service: Pick<ServiceRecord, 'data'>, me: Me): boolean {
  return me !== null && me.isAppAdmin && service.data.managerId === me.id;
}

/**
 * A manager may leave, and the hub can't tell the app who else runs it. So any of the app's managers
 * can take a service over, after a question. They see its bookings only once they have.
 */
export function canTakeOverService(service: Pick<ServiceRecord, 'data'>, me: Me): boolean {
  return me !== null && me.isAppAdmin && service.data.managerId !== me.id;
}

/** Whoever creates a service becomes its manager. One person may manage several. */
export function canCreateService(me: Me): boolean {
  return me !== null && me.isAppAdmin;
}
