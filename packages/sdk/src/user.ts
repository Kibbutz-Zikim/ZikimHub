import { createContext, useContext, useMemo } from 'react';
import { AppContext, type HubRole } from './app';

/**
 * What the hub knows about the signed-in person. Provided by the hub; sub-apps read it through
 * `useCurrentUser()`. Never contains an email or phone number (ADR 0007).
 */
export interface HubUser {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  /** An emoji the person chose to show instead of their initials. */
  avatarEmoji: string | null;
  /** `member` for adults, `child` for a guardian-managed profile. */
  kind: HubRole;
  isHubAdmin: boolean;
  /** Slugs of the sub-apps this person administers. */
  appAdminOf: readonly string[];
}

/** For the hub and for tests only: provides `useCurrentUser()`. */
export const UserContext = createContext<HubUser | null>(null);

/** The signed-in person, as a sub-app sees them. */
export interface CurrentUser {
  /** Stable ID; use it to link your app's records to a person. */
  id: string;
  displayName: string;
  /** A short-lived link to their photo, or null. Show it with the kit's `Avatar`. */
  avatarUrl: string | null;
  /** An emoji they chose instead of initials, or null. */
  avatarEmoji: string | null;
  /** `['member']` or `['child']`. */
  roles: HubRole[];
  /** Whether this person may manage this sub-app (its own admins, plus hub admins). */
  isAppAdmin: boolean;
}

/**
 * The signed-in person, or `null` when there is none (sign-in turned off, e.g. in tests or the
 * public showcase). Contains no contact details: to reach someone, use the SDK's notification
 * service when it arrives.
 */
export function useCurrentUser(): CurrentUser | null {
  const user = useContext(UserContext);
  const app = useContext(AppContext);
  const slug = app?.manifest.slug;
  return useMemo(() => {
    if (!user) return null;
    return {
      id: user.id,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      avatarEmoji: user.avatarEmoji,
      roles: [user.kind],
      isAppAdmin: user.isHubAdmin || (slug !== undefined && user.appAdminOf.includes(slug)),
    };
  }, [user, slug]);
}
