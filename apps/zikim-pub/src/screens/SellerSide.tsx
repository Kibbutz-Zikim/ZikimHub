import { useMemo, useState } from 'react';
import { useAppT, useRecords } from '@zikim/sdk';
import { Tabs } from '@zikim/ui';
import { useCustomers } from '../customerSource';
import { MAX_RECORDS, PRODUCTS, validProducts, type Product } from '../data';
import { useStatementSync } from '../statements';
import { Customers } from './Customers';
import { Products } from './Products';
import { ReportScreen } from './ReportScreen';
import { Sell } from './Sell';

const TABS = ['sell', 'customers', 'products', 'report'] as const;
type Tab = (typeof TABS)[number];
const ICONS: Record<Tab, string> = { sell: '🛒', customers: '👥', products: '🏷️', report: '📊' };

/** Products and customers are loaded once here, so a change in one tab shows in the others. */
export function SellerSide() {
  const { t } = useAppT();
  const [tab, setTab] = useState<Tab>('sell');
  const customers = useCustomers();
  const everyoneKnown = customers.status === 'ready' && !customers.hubListClosed;
  const sync = useStatementSync(everyoneKnown ? customers.customers : null);
  const loaded = useRecords<Product>(PRODUCTS, { limit: MAX_RECORDS });
  const products = {
    status: loaded.status,
    reload: loaded.reload,
    full: loaded.records.length >= MAX_RECORDS,
    list: useMemo(() => validProducts(loaded.records), [loaded.records]),
  };

  return (
    <Tabs value={tab} onChange={(value) => setTab((value as Tab | null) ?? 'sell')}>
      <Tabs.List mb="lg" grow>
        {TABS.map((id) => (
          <Tabs.Tab key={id} value={id} mih={48} fz="md" px="xs">
            <span aria-hidden>{ICONS[id]}</span> {t(`tabs.${id}`)}
          </Tabs.Tab>
        ))}
      </Tabs.List>
      <Tabs.Panel value="sell">
        <Sell
          customers={customers}
          products={products}
          sync={sync}
          onAddCustomer={() => setTab('customers')}
          onAddProduct={() => setTab('products')}
        />
      </Tabs.Panel>
      {/* Not kept in the background: a customer's history is loaded fresh each time. */}
      <Tabs.Panel value="customers">
        {tab === 'customers' && <Customers source={customers} sync={sync} />}
      </Tabs.Panel>
      <Tabs.Panel value="products">
        <Products products={products} />
      </Tabs.Panel>
      <Tabs.Panel value="report">
        <ReportScreen customers={customers} />
      </Tabs.Panel>
    </Tabs>
  );
}

export type ProductList = {
  status: 'loading' | 'ready' | 'error';
  reload: () => void;
  full: boolean;
  list: ReturnType<typeof validProducts>;
};
