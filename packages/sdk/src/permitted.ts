import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DataContext, createLocalDataBackend, type DataBackend } from './data';
import { UserContext } from './user';

/** `notAllowed`: this person may not see these. The database enforces it too. */
export type PermittedStatus = 'loading' | 'ready' | 'error' | 'notAllowed';

/** Loads something only some people can get. `load` must be memoized. Not exported to apps. */
export function usePermitted<T>(allowed: boolean, load: (backend: DataBackend) => Promise<T>) {
  const provided = useContext(DataContext);
  const user = useContext(UserContext);
  const userId = user?.id;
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
  let status: PermittedStatus = 'ready';
  if (!allowed) status = 'notAllowed';
  else if (answer?.request !== request) status = 'loading';
  else if (value === null) status = 'error';
  return { status, value, reload };
}
