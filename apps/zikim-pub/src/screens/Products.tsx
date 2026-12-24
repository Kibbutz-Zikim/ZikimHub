import { useState, type FormEvent } from 'react';
import { useAppT, useCollection, useSettings } from '@zikim/sdk';
import {
  Button,
  Card,
  Group,
  IconBubble,
  Modal,
  Section,
  Select,
  Stack,
  StateMessage,
  Switch,
  Text,
  TextInput,
} from '@zikim/ui';
import { PRODUCTS, type Product } from '../data';
import { parsePrice, priceText } from '../logic';
import {
  AdultsBadge,
  ListIsFull,
  LoadFailed,
  LoadingRows,
  SaveFailed,
  useMoney,
  useSaving,
} from '../parts';
import type { ProductList } from './SellerSide';

/** The pictures to choose from. The keys are in the translations. */
const PICTURES = {
  beer: '🍺',
  wine: '🍷',
  cocktail: '🍸',
  soft: '🥤',
  water: '💧',
  hot: '☕',
  pizza: '🍕',
  fries: '🍟',
  snack: '🥨',
  sweet: '🍫',
  other: '🍽️',
} as const;

type Editing = { id: string | null; data: Product };
const EMPTY: Product = { name: '', priceAgorot: 0, emoji: '🍺', adultsOnly: false, active: true };

export function Products({ products }: { products: ProductList }) {
  const { t } = useAppT();
  const { locale } = useSettings();
  const money = useMoney();
  const [editing, setEditing] = useState<Editing | null>(null);
  const collection = useCollection<Product>(PRODUCTS);
  const { busy, failed, run } = useSaving();
  /** The last product whose stock was switched, to say next to it if that failed. */
  const [switched, setSwitched] = useState<string | null>(null);
  const add = () => setEditing({ id: null, data: EMPTY });

  async function setActive(id: string, data: Product, active: boolean) {
    setSwitched(id);
    if (await run(() => collection.update(id, { ...data, active }))) products.reload();
  }

  // By name only: a product shouldn't jump away when its stock is switched.
  const sorted = [...products.list].sort((a, b) => a.data.name.localeCompare(b.data.name, locale));

  return (
    <>
      {products.status === 'error' ? (
        <LoadFailed onRetry={products.reload} />
      ) : products.status === 'loading' && sorted.length === 0 ? (
        <LoadingRows />
      ) : sorted.length === 0 ? (
        <StateMessage
          icon="🏷️"
          title={t('products.empty')}
          message={t('products.emptyHint')}
          action={{ label: t('products.add'), onClick: add }}
        />
      ) : (
        <Section title={t('products.title')} icon="🏷️">
          <Button onClick={add}>{t('products.add')}</Button>
          {products.full && <ListIsFull />}
          <Stack gap="sm" component="ul" m={0} p={0} style={{ listStyle: 'none' }}>
            {sorted.map(({ id, data }) => (
              <Card key={id} component="li" shadow="none" bg="sand.0" padding="md">
                <Group justify="space-between" gap="md">
                  <Group gap="md" wrap="nowrap" miw={0} style={{ flex: '1 1 12rem' }}>
                    <IconBubble size="md">{data.emoji}</IconBubble>
                    <Stack gap={2} miw={0} style={{ overflowWrap: 'anywhere' }}>
                      <Text fw={600}>
                        <bdi>{data.name}</bdi>
                      </Text>
                      <Group gap="xs">
                        <Text c="dimmed">{money(data.priceAgorot)}</Text>
                        {data.adultsOnly && <AdultsBadge />}
                      </Group>
                    </Stack>
                  </Group>
                  <Group gap="lg">
                    <Switch
                      label={t('products.active')}
                      aria-label={t('products.activeOf', { name: data.name })}
                      checked={data.active}
                      disabled={busy || products.status === 'loading'}
                      styles={{
                        body: { alignItems: 'center' },
                        // A label as tall as a button, so it is easy to press.
                        label: { minHeight: '3rem', display: 'flex', alignItems: 'center' },
                      }}
                      onChange={(e) => void setActive(id, data, e.currentTarget.checked)}
                    />
                    <Button
                      variant="default"
                      aria-label={t('products.editOf', { name: data.name })}
                      onClick={() => setEditing({ id, data })}
                    >
                      {t('common.edit')}
                    </Button>
                  </Group>
                </Group>
                {failed && switched === id && <SaveFailed />}
              </Card>
            ))}
          </Stack>
        </Section>
      )}
      <Modal
        opened={editing !== null}
        onClose={() => setEditing(null)}
        title={t(editing?.id ? 'products.editTitle' : 'products.add')}
      >
        {editing && (
          <ProductForm
            editing={editing}
            onDone={() => {
              setEditing(null);
              products.reload();
            }}
          />
        )}
      </Modal>
    </>
  );
}

function ProductForm({ editing, onDone }: { editing: Editing; onDone: () => void }) {
  const { t } = useAppT();
  const products = useCollection<Product>(PRODUCTS);
  const { busy, failed, run } = useSaving();
  const { id, data } = editing;
  const [name, setName] = useState(data.name);
  const [price, setPrice] = useState(id ? priceText(data.priceAgorot) : '');
  const [emoji, setEmoji] = useState(data.emoji);
  const [adultsOnly, setAdultsOnly] = useState(data.adultsOnly);
  const [active, setActive] = useState(data.active);
  const [checked, setChecked] = useState(false);

  const cleanName = name.trim();
  const priceAgorot = parsePrice(price);

  async function save(event: FormEvent) {
    event.preventDefault();
    setChecked(true);
    if (!cleanName || priceAgorot === null) return;
    const next: Product = { name: cleanName, priceAgorot, emoji, adultsOnly, active };
    const ok = await run(() =>
      id ? products.update(id, next) : products.add(next, { visibility: 'members' }),
    );
    if (ok) onDone();
  }

  return (
    <form onSubmit={(e) => void save(e)} noValidate>
      <Stack gap="lg">
        <TextInput
          label={t('products.name')}
          value={name}
          maxLength={60}
          dir="auto"
          data-autofocus
          error={checked && !cleanName && t('products.nameMissing')}
          onChange={(e) => setName(e.currentTarget.value)}
        />
        <TextInput
          label={t('products.price')}
          description={t('products.priceHint')}
          value={price}
          maxLength={8}
          inputMode="decimal"
          error={checked && priceAgorot === null && t('products.priceBad')}
          onChange={(e) => setPrice(e.currentTarget.value)}
        />
        <Select
          label={t('products.picture')}
          data={Object.entries(PICTURES).map(([key, value]) => ({
            value,
            label: `${value} ${t(`pictures.${key}`)}`,
          }))}
          value={emoji}
          allowDeselect={false}
          onChange={(value) => value && setEmoji(value)}
        />
        <Switch
          label={t('products.adultsOnly')}
          description={t('products.adultsOnlyHint')}
          checked={adultsOnly}
          onChange={(e) => setAdultsOnly(e.currentTarget.checked)}
        />
        <Switch
          label={t('products.active')}
          description={t('products.activeHint')}
          checked={active}
          onChange={(e) => setActive(e.currentTarget.checked)}
        />
        {failed && <SaveFailed />}
        <Button type="submit" loading={busy}>
          {t('products.save')}
        </Button>
      </Stack>
    </form>
  );
}
