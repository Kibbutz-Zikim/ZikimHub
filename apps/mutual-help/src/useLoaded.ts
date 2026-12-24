import { useState } from 'react';
import type { AppRecord, RecordsState } from '@zikim/sdk';

type Data = Record<string, unknown>;

/**
 * The last records that loaded, without those that don't fit, or null if none have loaded yet.
 * "Not loaded" and "nothing there" mean different things here, so the screens must tell them apart.
 */
export function useLoaded<T extends Data>(
  list: RecordsState<T>,
  fits: (data: unknown) => boolean,
): AppRecord<T>[] | null {
  const [seen, setSeen] = useState<{ all: AppRecord<T>[]; fitting: AppRecord<T>[] } | null>(null);
  if (list.status === 'ready' && list.records !== seen?.all) {
    setSeen({ all: list.records, fitting: list.records.filter((r) => fits(r.data)) });
  }
  return seen?.fitting ?? null;
}
