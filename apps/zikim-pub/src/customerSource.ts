import { useMemo } from 'react';
import { useChargeablePeople, useCollection, useRecords } from '@zikim/sdk';
import { CUSTOMERS, MAX_RECORDS, validCustomers, type CustomerData } from './data';
import { tellApart, type Customer } from './logic';

/**
 * Where customers come from: hub users with charge approval, plus people the pub's admin added by
 * hand (children, and anyone without approval). Charge numbers stop here: the screens never get
 * them, because others can see the seller's screen.
 */
export function useCustomers() {
  const hub = useChargeablePeople();
  const collection = useCollection<CustomerData>(CUSTOMERS);
  const added = useRecords<CustomerData>(CUSTOMERS, { limit: MAX_RECORDS });

  const customers = useMemo<Customer[]>(
    () =>
      tellApart([
        ...hub.people.map((person) => ({
          id: person.id,
          name: person.displayName,
          // The hub's list doesn't say how old anyone is, so checking age stays with the seller.
          child: false,
          emoji: person.avatarEmoji,
          canBeCharged: true,
        })),
        ...validCustomers(added.records).map(({ id, data }) => ({
          id,
          name: data.name,
          child: data.child === true,
          emoji: null,
          canBeCharged: false,
        })),
      ]),
    [hub.people, added.records],
  );

  const statuses = [hub.status, added.status];
  const status = statuses.includes('error')
    ? 'error'
    : statuses.includes('loading')
      ? 'loading'
      : 'ready';

  function reload() {
    hub.reload();
    added.reload();
  }

  /** Adds or changes someone added by hand. Hub users are managed in the hub. */
  async function save(id: string | null, data: CustomerData) {
    if (id) await collection.update(id, data);
    else await collection.add(data, { visibility: 'private' });
    added.reload();
  }

  return {
    status,
    customers,
    /** This admin may not see the hub's list, so only people added by hand are here. */
    hubListClosed: hub.status === 'notAllowed',
    full: added.records.length >= MAX_RECORDS,
    reload,
    save,
  } as const;
}

export type CustomerSource = ReturnType<typeof useCustomers>;
