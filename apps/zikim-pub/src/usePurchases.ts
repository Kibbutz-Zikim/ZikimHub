import { useCallback, useEffect, useState } from 'react';
import { useCollection, type AppRecord } from '@zikim/sdk';
import { MAX_RECORDS, PURCHASES, validPurchases, type Purchase } from './data';

type History = Record<string, AppRecord<Purchase>[]>;

/** The purchases of several people (a family), newest first, by customer ID. */
export function usePurchases(customerIds: readonly string[]) {
  const collection = useCollection<Purchase>(PURCHASES);
  const idsKey = JSON.stringify(customerIds);
  const [attempt, setAttempt] = useState(0);
  const loadKey = `${idsKey}#${attempt}`;
  const [state, setState] = useState<{
    key: string;
    status: 'ready' | 'error';
    history: History;
  } | null>(null);

  useEffect(() => {
    let alive = true;
    const ids = JSON.parse(idsKey) as string[];
    Promise.all(
      ids.map(async (customerId) => {
        const records = await collection.list({ where: { customerId }, limit: MAX_RECORDS });
        return [customerId, validPurchases(records)] as const;
      }),
    ).then(
      (lists) =>
        alive && setState({ key: loadKey, status: 'ready', history: Object.fromEntries(lists) }),
      () =>
        alive && setState((s) => ({ key: loadKey, status: 'error', history: s?.history ?? {} })),
    );
    return () => {
      alive = false;
    };
  }, [collection, idsKey, loadKey]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const status = state?.key === loadKey ? state.status : 'loading';
  return { status, history: state?.history ?? {}, reload } as const;
}
