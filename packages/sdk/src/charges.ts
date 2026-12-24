import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DataContext, createLocalDataBackend } from './data';
import { UserContext } from './user';

/**
 * Charge numbers (ADR 0018): a member's number in the kibbutz's account system. The app never
 * charges anyone; someone with permission uses the numbers to do that outside the app.
 */
export type ChargeNumbersState = {
  /** `notAllowed`: this person may not see charge numbers. The database enforces it too. */
  status: 'loading' | 'ready' | 'error' | 'notAllowed';
  /** Person ID to number. Someone without charge approval is missing. Text: keep leading zeros. */
  numbers: Readonly<Record<string, string>>;
  reload: () => void;
};

const NONE = {};

/**
 * The charge numbers of these people (use the records' `ownerId`), for the few allowed to see them:
 * hub admins, and people a hub admin gave the permission. Show them or put them in a file for
 * whoever does the charging. **Never save them in a record**: other people could read it there.
 */
export function useChargeNumbers(userIds: readonly string[]): ChargeNumbersState {
  const provided = useContext(DataContext);
  const user = useContext(UserContext);
  const allowed = user !== null && (user.isHubAdmin || user.seesChargeNumbers === true);
  const backend = useMemo(
    () => provided ?? createLocalDataBackend(user?.id, user?.displayName),
    [provided, user?.id, user?.displayName],
  );
  const idsKey = JSON.stringify([...new Set(userIds)].sort());
  const [attempt, setAttempt] = useState(0);
  const loadKey = `${user?.id}#${idsKey}#${attempt}`;
  const [state, setState] = useState<{
    key: string;
    status: 'ready' | 'error';
    numbers: Record<string, string>;
  } | null>(null);

  useEffect(() => {
    if (!allowed) return;
    let alive = true;
    const ids = JSON.parse(idsKey) as string[];
    const load = async () => {
      if (ids.length === 0) return {};
      if (!backend.chargeNumbers) throw new Error('This data backend has no charge numbers.');
      return backend.chargeNumbers(ids);
    };
    load().then(
      (numbers) => alive && setState({ key: loadKey, status: 'ready', numbers }),
      () => alive && setState({ key: loadKey, status: 'error', numbers: {} }),
    );
    return () => {
      alive = false;
    };
  }, [allowed, backend, idsKey, loadKey]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  if (!allowed) return { status: 'notAllowed', numbers: NONE, reload };
  if (!state || state.key !== loadKey) return { status: 'loading', numbers: NONE, reload };
  return { status: state.status, numbers: state.numbers, reload };
}
