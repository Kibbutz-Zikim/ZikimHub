import { useMemo, useSyncExternalStore } from 'react';
import { useApp, useCollection, type AppRecord } from '@zikim/sdk';
import { PASSES, SALES, type TicketPass, type TicketSale } from './data';

/** Saves sales together with the pass the buyer reads, so the two never drift apart. */
export function useTicketDesk() {
  const sales = useCollection<TicketSale>(SALES);
  const passes = useCollection<TicketPass>(PASSES);
  return useMemo(
    () => ({
      async sell(sale: TicketSale) {
        const saved = await sales.add(sale, { visibility: 'private' });
        const pass: TicketPass = {
          saleId: saved.id,
          eventId: sale.eventId,
          customerId: sale.customerId,
          lines: sale.lines.map(({ name, quantity }) => ({ name, quantity })),
          cancelled: false,
        };
        try {
          await passes.add(pass, { visibility: 'members' });
        } catch (error) {
          // Without a pass the buyer would have no code, so the sale is taken back to try again.
          await sales.remove(saved.id);
          throw error;
        }
      },
      async setCancelled(sale: AppRecord<TicketSale>, cancelled: boolean) {
        await sales.update(sale.id, { ...sale.data, cancelled });
        const [pass] = await passes.list({ where: { saleId: sale.id }, limit: 1 });
        if (pass) await passes.update(pass.id, { ...pass.data, cancelled });
      },
      setUsed: (sale: AppRecord<TicketSale>, used: string[]) =>
        sales.update(sale.id, { ...sale.data, used }),
      find: (saleId: string) => sales.get(saleId),
    }),
    [sales, passes],
  );
}

const MARK = '#ticket=';

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
};
const openTicketId = () =>
  window.location.hash.startsWith(MARK) ? window.location.hash.slice(MARK.length) : null;

/**
 * The purchase that is open for checking in, if any. It lives in the page address, so scanning a
 * ticket's code with a phone camera opens the app right on that purchase.
 */
export function useOpenTicket() {
  const saleId = useSyncExternalStore(subscribe, openTicketId);
  const open = (id: string | null) => {
    window.location.hash = id ? `${MARK}${id}` : '';
  };
  return [saleId, open] as const;
}

/** The link a ticket's code holds. */
export function useTicketLink() {
  const { basePath } = useApp();
  return (saleId: string) => `${window.location.origin}${basePath}${MARK}${saleId}`;
}
