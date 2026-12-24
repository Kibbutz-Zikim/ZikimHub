import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  DataContext,
  createLocalDataBackend,
  type ChargeablePerson,
  type DataBackend,
} from './data';
import { useSettings } from './settings';
import { UserContext } from './user';

/**
 * Charge numbers (ADR 0018): a member's number in the kibbutz's account system. The app never
 * charges anyone; someone with permission uses the numbers to do that outside the app.
 */

/** `notAllowed`: this person may not see charge numbers. The database enforces it too. */
export type ChargeStatus = 'loading' | 'ready' | 'error' | 'notAllowed';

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

/** Loads something only people who may see charge numbers can get. `load` must be memoized. */
function usePermitted<T>(load: (backend: DataBackend) => Promise<T>) {
  const provided = useContext(DataContext);
  const user = useContext(UserContext);
  const userId = user?.id;
  const allowed = user !== null && (user.isHubAdmin || user.seesChargeNumbers === true);
  const backend = useMemo(
    () => provided ?? createLocalDataBackend(userId, user?.displayName),
    [provided, userId, user?.displayName],
  );
  const [attempt, setAttempt] = useState(0);
  // A new object whenever anything that affects the result changes, so an old answer never shows.
  const request = useMemo(
    () => ({ run: () => load(backend), userId, attempt }),
    [load, backend, userId, attempt],
  );
  const [answer, setAnswer] = useState<{ request: object; value: T | null } | null>(null);

  useEffect(() => {
    if (!allowed) return;
    let alive = true;
    request.run().then(
      (value) => alive && setAnswer({ request, value }),
      () => alive && setAnswer({ request, value: null }),
    );
    return () => {
      alive = false;
    };
  }, [allowed, request]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const value = allowed && answer?.request === request ? answer.value : null;
  let status: ChargeStatus = 'ready';
  if (!allowed) status = 'notAllowed';
  else if (answer?.request !== request) status = 'loading';
  else if (value === null) status = 'error';
  return { status, value, reload };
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
  const { status, value, reload } = usePermitted(load);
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
  const { status, value, reload } = usePermitted(loadPeople);
  const people = useMemo(
    () =>
      value
        ? [...value].sort((a, b) => a.displayName.localeCompare(b.displayName, locale))
        : NOBODY,
    [value, locale],
  );
  return { status, people, reload };
}
