import { useContext, useState } from 'react';
import { UserContext, useApp } from '@zikim/sdk';

export type Side = 'team' | 'resident';

/**
 * Which side of the app to show. Only people chosen as admins of this app get the team's side.
 * `useCurrentUser().isAppAdmin` is also true for every hub admin, who shouldn't get it automatically.
 *
 * TEMPORARY, for testing: while the app is dev-only, anyone signed in can switch between the two
 * sides (`canSwitch`). It stops by itself once the manifest includes "prod". It changes only what
 * is shown: without being an admin of this app, you still see only the sales you recorded, and you
 * can't change events someone else created.
 *
 * The SDK means `UserContext` for the hub and for tests, so it is read only here, until the SDK
 * offers this itself. This decides what is shown; the database rules decide what can be read.
 */
export function useSide() {
  const user = useContext(UserContext);
  const { manifest } = useApp();
  const canSwitch = user !== null && !manifest.environments.includes('prod');
  const [chosen, setSide] = useState<Side>('team');
  const isTeam = user?.appAdminOf.includes(manifest.slug) ?? false;
  const side: Side = canSwitch ? chosen : isTeam ? 'team' : 'resident';
  return { side, canSwitch, setSide } as const;
}
