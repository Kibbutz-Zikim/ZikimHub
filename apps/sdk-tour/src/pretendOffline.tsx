import { useContext, useMemo, type ReactNode } from 'react';
import { DataContext, UserContext, createLocalDataBackend, type DataBackend } from '@zikim/sdk';

/**
 * Tour only: lets the "Saving data" demo show its error states on purpose.
 *
 * Your app never needs this. `DataContext` is for the hub and for tests; to see your own error
 * state, test it (see `tests/saving.test.tsx`) or turn off your network in the browser.
 */
export function PretendOffline({ offline, children }: { offline: boolean; children: ReactNode }) {
  const provided = useContext(DataContext);
  const user = useContext(UserContext);
  const userKey = user?.id ?? 'local-user';
  // Without a provided backend the SDK keeps records in this browser; this reads the same place.
  const base = useMemo(() => provided ?? createLocalDataBackend(userKey), [provided, userKey]);
  const backend = useMemo(() => (offline ? failing(base) : base), [offline, base]);
  return <DataContext.Provider value={backend}>{children}</DataContext.Provider>;
}

function failing(base: DataBackend): DataBackend {
  const fail = () => Promise.reject(new Error('Pretend network failure'));
  return { ...base, list: fail, get: fail, add: fail, update: fail, remove: fail };
}
