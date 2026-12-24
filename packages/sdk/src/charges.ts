import { useCallback, useContext, useMemo } from 'react';
import type { ChargeablePerson, DataBackend } from './data';
import { usePermitted, type PermittedStatus } from './permitted';
import { useSettings } from './settings';
import { UserContext } from './user';

/**
 * Charge numbers (ADR 0018): a member's number in the kibbutz's account system. The app never
 * charges anyone; someone with permission uses the numbers to do that outside the app.
 */

/** `notAllowed`: this person may not see charge numbers. The database enforces it too. */
export type ChargeStatus = PermittedStatus;

export type ChargeNumbersState = {
  status: ChargeStatus;
  /** Person ID to number. Someone without charge approval is missing. Text: keep leading zeros. */
  numbers: Readonly<Record<string, string>>;
  reload: () => void;
};

export type ChargeablePeopleState = {
  status: ChargeStatus;
  /** Everyone with charge approval, sorted by name. */
  people: readonly ChargeablePerson[];
  reload: () => void;
};

const NONE = {};
const NOBODY: readonly ChargeablePerson[] = [];

function useMaySeeNumbers(): boolean {
  const user = useContext(UserContext);
  return user !== null && (user.isHubAdmin || user.seesChargeNumbers === true);
}

/**
 * The charge numbers of these people (use the records' `ownerId`), for the few allowed to see them:
 * hub admins, and people a hub admin gave the permission. Show them or put them in a file for
 * whoever does the charging. **Never save them in a record**: other people could read it there.
 */
export function useChargeNumbers(userIds: readonly string[]): ChargeNumbersState {
  const idsKey = JSON.stringify([...new Set(userIds)].sort());
  const load = useCallback(
    async (backend: DataBackend): Promise<Record<string, string>> => {
      const ids = JSON.parse(idsKey) as string[];
      if (ids.length === 0) return {};
      if (!backend.chargeNumbers) throw new Error('This data backend has no charge numbers.');
      return backend.chargeNumbers(ids);
    },
    [idsKey],
  );
  const { status, value, reload } = usePermitted(useMaySeeNumbers(), load);
  return { status, numbers: value ?? NONE, reload };
}

async function loadPeople(backend: DataBackend): Promise<ChargeablePerson[]> {
  if (!backend.chargeablePeople) throw new Error('This data backend has no list of people.');
  return backend.chargeablePeople();
}

/**
 * Everyone with charge approval, for an app where staff pick a person, such as a bartender adding a
 * drink. Only for the few allowed to see charge numbers, like `useChargeNumbers`. It isn't a list of
 * all residents: people without charge approval are not in it.
 */
export function useChargeablePeople(): ChargeablePeopleState {
  const { locale } = useSettings();
  const { status, value, reload } = usePermitted(useMaySeeNumbers(), loadPeople);
  const people = useMemo(
    () =>
      value
        ? [...value].sort((a, b) => a.displayName.localeCompare(b.displayName, locale))
        : NOBODY,
    [value, locale],
  );
  return { status, people, reload };
}
