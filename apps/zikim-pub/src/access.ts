import { useContext } from 'react';
import { UserContext, useApp } from '@zikim/sdk';
import manifest from '../manifest.json';

/**
 * TEMPORARY, for testing before the pub has admins. Set it to false once a hub admin has chosen them.
 *
 * While it is true and the app is dev-only:
 * - anyone signed in gets the seller's side (without being an admin, they still see only the private
 *   records they added themselves);
 * - records are kept in ordinary collections, which anyone signed in can write to.
 *
 * Otherwise only pub admins get the seller's side, and products, customers, families and purchases move
 * to admin-only collections (ADR 0019), which start out empty.
 */
const OPEN_FOR_TESTING = true;

/** Never open once the manifest includes "prod", whatever the switch says. */
export const openForTesting = OPEN_FOR_TESTING && !manifest.environments.includes('prod');

/**
 * True only for people chosen as admins of the pub. `useCurrentUser().isAppAdmin` is also true for
 * every hub admin, who shouldn't get the seller's side automatically.
 *
 * The SDK means `UserContext` for the hub and for tests, so it is read only here, until the SDK
 * offers this itself. This decides what is shown; the database rules decide what can be read.
 */
export function useIsPubAdmin(): boolean {
  const user = useContext(UserContext);
  const app = useApp().manifest;
  if (openForTesting && user && !app.environments.includes('prod')) return true;
  return user?.appAdminOf.includes(app.slug) ?? false;
}
