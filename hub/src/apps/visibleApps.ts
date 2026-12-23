import type { HubUser } from '@zikim/sdk';
import type { RegisteredApp } from './registeredApp';

/**
 * The apps this person sees and may open. This decides what is shown, not what is allowed:
 * access to data is decided by the database rules.
 */
export function visibleApps(
  apps: RegisteredApp[],
  user: HubUser | null,
  developerMode: boolean,
): RegisteredApp[] {
  // Sign-in is off (tests, a local build without a backend): everything except admin screens.
  if (!user) return apps.filter((app) => app.audience !== 'hubAdmins');
  return apps.filter(
    ({ manifest, audience }) =>
      manifest.roles.includes(user.kind) &&
      (audience !== 'hubAdmins' || user.isHubAdmin) &&
      (!manifest.developerOnly || developerMode),
  );
}
