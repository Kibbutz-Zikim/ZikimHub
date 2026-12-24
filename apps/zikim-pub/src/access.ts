import { useContext } from 'react';
import { UserContext, useApp } from '@zikim/sdk';

/**
 * TEMPORARY, for testing: anyone signed in gets the seller's side while the app is dev-only. It stops
 * by itself once the manifest includes "prod". Set to false to require a pub admin in dev too.
 * It changes only what is shown: without being an admin, you still see only the private records
 * (customers, purchases, families) that you added yourself.
 */
const OPEN_FOR_TESTING = true;

/**
 * True only for people chosen as admins of the pub. `useCurrentUser().isAppAdmin` is also true for
 * every hub admin, who shouldn't get the seller's side automatically.
 *
 * The SDK means `UserContext` for the hub and for tests, so it is read only here, until the SDK
 * offers this itself. This decides what is shown; the database rules decide what can be read.
 */
export function useIsPubAdmin(): boolean {
  const user = useContext(UserContext);
  const { manifest } = useApp();
  if (OPEN_FOR_TESTING && user && !manifest.environments.includes('prod')) return true;
  return user?.appAdminOf.includes(manifest.slug) ?? false;
}
