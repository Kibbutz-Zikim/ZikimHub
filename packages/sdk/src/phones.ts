import { useCallback } from 'react';
import type { DataBackend } from './data';
import { usePermitted, type PermittedStatus } from './permitted';
import { useCurrentUser } from './user';

export type PhoneNumbersState = {
  status: PermittedStatus;
  /** Person ID to phone number. Someone who hasn't added one is missing. Text: digits, maybe a `+`. */
  phones: Readonly<Record<string, string>>;
  reload: () => void;
};

const NONE = {};

/**
 * The phone numbers of these people (use the records' `ownerId`), so your app's admins can call them
 * about something they did in your app (ADR 0020). Only for your app's admins and hub admins, and
 * only for people with a record in your app. The number is optional, so always handle someone
 * without one. **Never save it in a record**, and never ask people to type it in your app.
 */
export function usePhoneNumbers(userIds: readonly string[]): PhoneNumbersState {
  const isAppAdmin = useCurrentUser()?.isAppAdmin === true;
  const idsKey = JSON.stringify([...new Set(userIds)].filter(Boolean).sort());
  const load = useCallback(
    async (backend: DataBackend): Promise<Record<string, string>> => {
      const ids = JSON.parse(idsKey) as string[];
      if (ids.length === 0) return {};
      if (!backend.phoneNumbers) throw new Error('This data backend has no phone numbers.');
      return backend.phoneNumbers(ids);
    },
    [idsKey],
  );
  const { status, value, reload } = usePermitted(isAppAdmin, load);
  return { status, phones: value ?? NONE, reload };
}
