import { useEffect, useRef, useState } from 'react';
import { useAppT, useCollection, useSettings, type AppRecord } from '@zikim/sdk';
import {
  Alert,
  Button,
  Card,
  Group,
  IconBubble,
  Section,
  Select,
  Stack,
  StateMessage,
  Text,
} from '@zikim/ui';
import type { CustomerSource } from '../customerSource';
import { PURCHASES, type Product, type Purchase } from '../data';
import { cartLines, isBlocked, totalOf, type Cart } from '../logic';
import {
  AdultsBadge,
  HubListClosed,
  isolate,
  ListIsFull,
  LoadFailed,
  LoadingRows,
  SaveFailed,
  useCustomerLabel,
  useMoney,
  useSaving,
} from '../parts';
import { dayOf } from '../report';
import type { StatementSync } from '../statements';
import { CustomerName } from './Customers';
import type { ProductList } from './SellerSide';

/** The same in every language; the buttons' spoken names say what they do. */
const MINUS = '−';
const PLUS = '+';

export function Sell({
  customers: source,
  products,
  sync,
  onAddCustomer,
  onAddProduct,
}: {
  customers: CustomerSource;
  products: ProductList;
  sync: StatementSync;
  onAddCustomer: () => void;
  onAddProduct: () => void;
}) {
  const { t } = useAppT();
  const { locale } = useSettings();
  const money = useMoney();
  const purchases = useCollection<Purchase>(PURCHASES);
  const { busy, failed, run } = useSaving();
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [cart, setCart] = useState<Cart>({});
  const undoing = useSaving();
  const [saved, setSaved] = useState<Saved | null>(null);
  const nameOf = useCustomerLabel();
  const top = useRef<HTMLDivElement>(null);
  const message = useRef<HTMLDivElement>(null);
  const savedId = saved?.record.id;
  // The save button is gone now, so keyboard and screen reader users continue from the message.
  useEffect(() => {
    if (savedId) message.current?.focus({ preventScroll: true });
  }, [savedId]);

  const { customers } = source;
  const onSale = products.list
    .filter((p) => p.data.active)
    .sort((a, b) => a.data.name.localeCompare(b.data.name, locale));
  const customer = customers.find((c) => c.id === customerId) ?? null;
  const lines = cartLines(cart, onSale, customer);
  const total = totalOf(lines);

  function change(productId: string, by: number) {
    setSaved(null);
    setCart((now) => ({ ...now, [productId]: Math.max(0, (now[productId] ?? 0) + by) }));
  }

  async function save() {
    if (!customer || lines.length === 0) return;
    const purchase: Purchase = {
      customerId: customer.id,
      customerName: customer.name,
      day: dayOf(new Date()),
      lines,
      voided: false,
    };
    // On failure the customer and the products stay chosen, to try again.
    let record: AppRecord<Purchase> | undefined;
    const ok = await run(async () => {
      record = await purchases.add(purchase, { visibility: 'private' });
    });
    if (!ok || !record) return;
    sync.purchaseChanged(customer.id);
    setSaved({ record, name: customer.name, total, undone: false });
    setCart({});
    setCustomerId(null);
  }

  /** Cancels the sale that was just saved. It stays in the history, marked as cancelled. */
  async function undo({ record }: Saved) {
    const cancelled = { ...record.data, voided: true };
    if (!(await undoing.run(() => purchases.update(record.id, cancelled)))) return;
    sync.purchaseChanged(record.data.customerId);
    setSaved((now) => (now?.record.id === record.id ? { ...now, undone: true } : now));
  }

  function nextSale() {
    setSaved(null);
    top.current?.scrollIntoView({ block: 'center' });
    top.current?.querySelector('input')?.focus({ preventScroll: true });
  }

  const failedToLoad = source.status === 'error' || products.status === 'error';
  if (failedToLoad) {
    return (
      <LoadFailed
        onRetry={() => {
          source.reload();
          products.reload();
        }}
      />
    );
  }
  if (source.status === 'loading' && customers.length === 0) return <LoadingRows />;
  if (products.status === 'loading' && products.list.length === 0) return <LoadingRows />;
  if (onSale.length === 0) {
    return (
      <StateMessage
        icon="🏷️"
        title={t('sell.noProducts')}
        message={t('sell.noProductsHint')}
        action={{ label: t('sell.toProducts'), onClick: onAddProduct }}
      />
    );
  }
  if (customers.length === 0) {
    return (
      <StateMessage
        icon="👥"
        title={t('sell.noCustomers')}
        message={t('sell.noCustomersHint')}
        action={{ label: t('sell.toCustomers'), onClick: onAddCustomer }}
      />
    );
  }

  return (
    <Stack gap="lg">
      <Section title={t('sell.who')} icon="👤">
        <div ref={top}>
          <Select
            label={t('sell.customer')}
            placeholder={t('sell.customerPlaceholder')}
            searchable
            clearable={false}
            nothingFoundMessage={t('customers.noMatch')}
            data={[...customers]
              .sort((a, b) => a.name.localeCompare(b.name, locale))
              .map((c) => ({
                value: c.id,
                label: c.child ? t('sell.childOption', { name: nameOf(c) }) : nameOf(c),
              }))}
            value={customerId}
            onChange={(value) => {
              setSaved(null);
              setCustomerId(value);
            }}
          />
        </div>
        {customer && (
          <Group>
            <CustomerName customer={customer} />
          </Group>
        )}
        {customer && !customer.canBeCharged && <Text>{t('sell.noApproval')}</Text>}
        {source.hubListClosed && <HubListClosed />}
        {source.full && <ListIsFull />}
      </Section>

      <Section title={t('sell.what')} icon="🍻">
        {products.full && <ListIsFull />}
        <Stack gap="sm" component="ul" m={0} p={0} style={{ listStyle: 'none' }}>
          {onSale.map(({ id, data }) => (
            <ProductRow
              key={id}
              product={data}
              qty={cart[id] ?? 0}
              blocked={isBlocked(data, customer)}
              onChange={(by) => change(id, by)}
            />
          ))}
        </Stack>
      </Section>

      {/* Always in sight, however long the list of products is. */}
      <Card
        shadow="md"
        padding="md"
        style={{
          position: 'sticky',
          bottom: 'calc(env(safe-area-inset-bottom) + var(--mantine-spacing-xs))',
          zIndex: 10,
        }}
      >
        {saved ? (
          <Stack gap="sm">
            <Group ref={message} tabIndex={-1} role="status" justify="space-between" gap="sm">
              <Text fw={600} style={{ flex: '1 1 10rem', overflowWrap: 'anywhere' }}>
                {t(saved.undone ? 'sell.undone' : 'sell.saved', {
                  name: isolate(saved.name),
                  total: money(saved.total),
                })}
              </Text>
              {!saved.undone && (
                <Button
                  variant="default"
                  loading={undoing.busy}
                  aria-label={t('sell.undoOf', { name: saved.name })}
                  onClick={() => void undo(saved)}
                >
                  {t('sell.undo')}
                </Button>
              )}
            </Group>
            {undoing.failed && (
              <Alert color="red" variant="light" role="alert">
                <Text>{t('sell.undoFailed')}</Text>
              </Alert>
            )}
            {/* In the place of the save button, so a double press never cancels the sale. */}
            <Button disabled={undoing.busy} onClick={nextSale}>
              {t('sell.next')}
            </Button>
          </Stack>
        ) : (
          <Stack gap="sm">
            <Group justify="space-between" gap="xs" aria-live="polite">
              <Text fw={600} style={{ overflowWrap: 'anywhere' }}>
                {customer ? <bdi>{nameOf(customer)}</bdi> : t('sell.total')}
              </Text>
              <Text fw={700} fz="xl">
                {money(total)}
              </Text>
            </Group>
            {failed && <SaveFailed />}
            {(!customer || lines.length === 0) && (
              <Text c="dimmed">{t(customer ? 'sell.chooseProducts' : 'sell.chooseCustomer')}</Text>
            )}
            <Button
              loading={busy}
              disabled={!customer || lines.length === 0}
              onClick={() => void save()}
            >
              {t('sell.save')}
            </Button>
          </Stack>
        )}
      </Card>
    </Stack>
  );
}

type Saved = { record: AppRecord<Purchase>; name: string; total: number; undone: boolean };

/** Room for the bar at the bottom, so a focused button never hides behind it. */
const ABOVE_BAR = { scrollMarginBlockEnd: '14rem' };

function ProductRow({
  product,
  qty,
  blocked,
  onChange,
}: {
  product: Product;
  qty: number;
  blocked: boolean;
  onChange: (by: number) => void;
}) {
  const { t } = useAppT();
  const money = useMoney();
  return (
    <Card component="li" shadow="none" bg="sand.0" padding="md">
      <Group justify="space-between" gap="md">
        <Group gap="md" wrap="nowrap" miw={0} style={{ flex: '1 1 12rem' }}>
          <IconBubble size="md">{product.emoji}</IconBubble>
          <Stack gap={2} miw={0} style={{ overflowWrap: 'anywhere' }}>
            <Group gap="xs">
              <Text fw={600}>
                <bdi>{product.name}</bdi>
              </Text>
              {product.adultsOnly && <AdultsBadge />}
            </Group>
            <Text c="dimmed">{money(product.priceAgorot)}</Text>
          </Stack>
        </Group>
        {blocked ? (
          <Text fw={600}>{t('sell.notForChildren')}</Text>
        ) : (
          <Group gap="sm" wrap="nowrap">
            <Button
              variant="default"
              px="md"
              miw="3.5rem"
              fz="xl"
              disabled={qty === 0}
              style={ABOVE_BAR}
              aria-label={t('sell.lessOf', { name: product.name })}
              onClick={() => onChange(-1)}
            >
              {MINUS}
            </Button>
            <Text fw={700} fz="lg" miw="2ch" ta="center" aria-live="polite">
              {qty}
            </Text>
            <Button
              variant="light"
              px="md"
              miw="3.5rem"
              fz="xl"
              style={ABOVE_BAR}
              aria-label={t('sell.moreOf', { name: product.name })}
              onClick={() => onChange(1)}
            >
              {PLUS}
            </Button>
          </Group>
        )}
      </Group>
    </Card>
  );
}
