import { createContext, useContext, useMemo } from 'react';
import { AppContext, type HubRole } from './app';

/**
 * What the hub knows about the signed-in person. Provided by the hub; sub-apps read it through
 * `useCurrentUser()`. Never contains an email or phone number (ADR 0007, ADR 0020).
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
  /** Has charge approval (ADR 0018). Their number is never part of this. */
  canBeCharged?: boolean;
  /** May see other people's charge numbers, besides hub admins, who always may. */
  seesChargeNumbers?: boolean;
  /** Added a phone number in their profile (ADR 0020). The number is never part of this. */
  hasPhone?: boolean;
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
  /**
   * Whether they agreed to be charged through the kibbutz account system. Your app decides what
   * someone without it can do; say what the alternative is, such as paying in cash.
   * `useCurrentUser()` always sets it; optional only so a hand-made `CurrentUser` keeps compiling.
   */
  canBeCharged?: boolean;
  /** Whether they may see charge numbers with `useChargeNumbers()`. Not the same as `isAppAdmin`. */
  seesChargeNumbers?: boolean;
  /**
   * Whether they added a phone number in their hub profile, so your app's admins can call them.
   * It is optional: your app must also work for someone without one.
   */
  hasPhone?: boolean;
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
      canBeCharged: user.canBeCharged === true,
      seesChargeNumbers: user.isHubAdmin || user.seesChargeNumbers === true,
      hasPhone: user.hasPhone === true,
    };
  }, [user, slug]);
}
