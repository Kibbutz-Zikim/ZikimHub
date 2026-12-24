import { useMemo, useState } from 'react';
import {
  useAppT,
  useCollection,
  useFormat,
  useRecords,
  useSettings,
  type AppRecord,
} from '@zikim/sdk';
import { Avatar, Badge, Button, Card, Group, Section, Select, Stack, Text, Title } from '@zikim/ui';
import {
  FAMILIES,
  MAX_RECORDS,
  PURCHASES,
  validFamilies,
  type Family,
  type Purchase,
} from '../data';
import {
  familyOf,
  linkCandidates,
  linkChange,
  sumPurchases,
  totalOf,
  unlinkChange,
  type Customer,
  type FamilyChange,
} from '../logic';
import { DateFilter, useDates, type Dates } from '../dates';
import {
  isolate,
  ListIsFull,
  LoadFailed,
  LoadingRows,
  SaveFailed,
  useCustomerLabel,
  useMoney,
  useSaving,
} from '../parts';
import { PurchaseCard, useWhen } from '../PurchaseCard';
import { startOf } from '../report';
import type { StatementSync } from '../statements';
import { usePurchases } from '../usePurchases';
import { CustomerName } from './Customers';

/** Lines a borderless button's text up with the text around it, like the kit's back button. */
const FLUSH = 'calc(var(--mantine-spacing-md) * -1)';

/** One customer: what they bought, and their family. */
export function CustomerCard({
  customer,
  customers,
  sync,
  onBack,
  onEdit,
  onOpen,
}: {
  customer: Customer;
  customers: Customer[];
  sync: StatementSync;
  onBack: () => void;
  /** Missing for hub users: their details are managed in the hub. */
  onEdit?: () => void;
  onOpen: (customerId: string) => void;
}) {
  const { t } = useAppT();
  const loaded = useRecords<Family>(FAMILIES, { limit: MAX_RECORDS });
  const families = useMemo(() => validFamilies(loaded.records), [loaded.records]);
  const familyIds = familyOf(families, customer.id)?.data.customerIds ?? [];
  const relatives = customers.filter((c) => c.id !== customer.id && familyIds.includes(c.id));
  const dates = useDates();
  const purchases = usePurchases([customer.id, ...relatives.map((c) => c.id)]);

  return (
    <Stack gap="lg">
      <Group justify="space-between">
        <Button variant="subtle" ms={FLUSH} onClick={onBack}>
          {t('customers.back')}
        </Button>
        {onEdit && (
          <Button variant="default" onClick={onEdit}>
            {t('customers.editTitle')}
          </Button>
        )}
      </Group>
      <Group gap="md" wrap="nowrap">
        <Avatar name={customer.name} seed={customer.id} emoji={customer.emoji} size="lg" />
        <Stack gap={2} miw={0} align="flex-start" style={{ overflowWrap: 'anywhere' }}>
          <Title order={2}>
            <bdi>{customer.name}</bdi>
          </Title>
          {customer.code && <Text c="dimmed">{t('customers.code', { code: customer.code })}</Text>}
          {customer.child && (
            <Badge variant="light" color="sunset">
              {t('customers.child')}
            </Badge>
          )}
        </Stack>
      </Group>
      <PurchaseHistory dates={dates} customer={customer} purchases={purchases} sync={sync} />
      <FamilySection
        dates={dates}
        customer={customer}
        customers={customers}
        relatives={relatives}
        families={families}
        status={loaded.status}
        reload={loaded.reload}
        purchases={purchases}
        sync={sync}
        onOpen={onOpen}
      />
    </Stack>
  );
}

type Purchases = ReturnType<typeof usePurchases>;

function PurchaseHistory({
  dates,
  customer,
  purchases,
  sync,
}: {
  dates: Dates;
  customer: Customer;
  purchases: Purchases;
  sync: StatementSync;
}) {
  const { t } = useAppT();
  const money = useMoney();
  const collection = useCollection<Purchase>(PURCHASES);
  const { busy, failed, run } = useSaving();
  const records = purchases.history[customer.id];
  const shown = (records ?? []).filter((r) => dates.includes(r.createdAt));

  async function setVoided(record: AppRecord<Purchase>, voided: boolean) {
    if (!(await run(() => collection.update(record.id, { ...record.data, voided })))) return;
    sync.purchaseChanged(customer.id);
    purchases.reload();
  }

  return (
    <Section title={t('history.title')} icon="🧾">
      {purchases.status === 'error' ? (
        <LoadFailed onRetry={purchases.reload} />
      ) : !records ? (
        <LoadingRows />
      ) : records.length === 0 ? (
        <Text c="dimmed">{t('history.empty')}</Text>
      ) : (
        <>
          <DateFilter dates={dates} />
          <Group justify="space-between" aria-live="polite">
            <Text fw={600}>{t('history.total')}</Text>
            <Text fw={700} fz="xl">
              {money(sumPurchases(shown.map((r) => r.data)))}
            </Text>
          </Group>
          {records.length >= MAX_RECORDS && <ListIsFull />}
          {failed && <SaveFailed />}
          {!dates.problem && shown.length === 0 && <Text c="dimmed">{t('mine.noneInRange')}</Text>}
          <Stack gap="sm" component="ul" m={0} p={0} style={{ listStyle: 'none' }}>
            {shown.map((record) => (
              <PurchaseRow
                key={record.id}
                record={record}
                busy={busy || purchases.status === 'loading'}
                onVoid={(voided) => void setVoided(record, voided)}
              />
            ))}
          </Stack>
        </>
      )}
    </Section>
  );
}

function PurchaseRow({
  record,
  busy,
  onVoid,
}: {
  record: AppRecord<Purchase>;
  busy: boolean;
  onVoid: (voided: boolean) => void;
}) {
  const { t } = useAppT();
  const money = useMoney();
  const { lines, voided } = record.data;
  const when = useWhen()(record.createdAt);
  const total = money(totalOf(lines));
  return (
    <PurchaseCard purchase={{ at: record.createdAt, lines, voided }}>
      <Text c="dimmed" fz="sm">
        {t('history.soldBy', { name: isolate(record.ownerName ?? t('history.formerMember')) })}
      </Text>
      <Group>
        <Button
          variant="subtle"
          ms={FLUSH}
          color={voided ? undefined : 'red'}
          disabled={busy}
          aria-label={t(voided ? 'history.restoreOf' : 'history.voidOf', { when, total })}
          onClick={() => onVoid(!voided)}
        >
          {t(voided ? 'history.restore' : 'history.void')}
        </Button>
      </Group>
    </PurchaseCard>
  );
}

function FamilySection({
  dates,
  customer,
  customers,
  relatives,
  families,
  status,
  reload,
  purchases,
  sync,
  onOpen,
}: {
  dates: Dates;
  customer: Customer;
  customers: Customer[];
  relatives: Customer[];
  families: AppRecord<Family>[];
  status: 'loading' | 'ready' | 'error';
  reload: () => void;
  purchases: Purchases;
  sync: StatementSync;
  onOpen: (customerId: string) => void;
}) {
  const { t } = useAppT();
  const { locale } = useSettings();
  const money = useMoney();
  const nameOf = useCustomerLabel();
  const format = useFormat();
  const day = (value: string) => format.date(startOf(value), { dateStyle: 'medium' });
  const collection = useCollection<Family>(FAMILIES);
  const { busy, failed, run } = useSaving();
  const [chosen, setChosen] = useState<string | null>(null);
  const waiting = busy || status === 'loading';
  const candidates = linkCandidates(families, customers, customer.id).sort((a, b) =>
    a.name.localeCompare(b.name, locale),
  );

  async function apply(change: FamilyChange | null) {
    if (!change) return;
    const before = familyOf(families, customer.id)?.data.customerIds ?? [customer.id];
    const after = change.kind === 'remove' ? [] : change.customerIds;
    const ok = await run(() => {
      if (change.kind === 'remove') return collection.remove(change.id);
      const data: Family = { customerIds: change.customerIds };
      return change.kind === 'add'
        ? collection.add(data, { visibility: 'private' })
        : collection.update(change.id, data);
    });
    if (!ok) return;
    sync.familyChanged([...new Set([...before, ...after])]);
    setChosen(null);
    reload();
  }

  const spent = (id: string) => {
    const records = purchases.history[id];
    return records
      ? sumPurchases(records.filter((r) => dates.includes(r.createdAt)).map((r) => r.data))
      : null;
  };
  const totals = [customer, ...relatives].map((c) => spent(c.id));
  const familyTotal = totals.every((n) => n !== null)
    ? totals.reduce<number>((sum, n) => sum + (n ?? 0), 0)
    : null;

  return (
    <Section title={t('family.title')} description={t('family.hint')} icon="🏡">
      {status === 'error' ? (
        <LoadFailed onRetry={reload} />
      ) : status === 'loading' && families.length === 0 ? (
        <LoadingRows />
      ) : (
        <>
          {relatives.length === 0 && <Text c="dimmed">{t('family.empty')}</Text>}
          {relatives.length > 0 && (
            <>
              {familyTotal !== null && purchases.status !== 'error' && !dates.problem && (
                <Group justify="space-between">
                  <Stack gap={2}>
                    <Text fw={600}>{t('family.total')}</Text>
                    <Text c="dimmed" fz="sm">
                      {t('dates.shown', {
                        from: day(dates.range.from),
                        to: day(dates.range.to),
                      })}
                    </Text>
                  </Stack>
                  <Text fw={700} fz="xl">
                    {money(familyTotal)}
                  </Text>
                </Group>
              )}
              <Stack gap="sm" component="ul" m={0} p={0} style={{ listStyle: 'none' }}>
                {relatives.map((relative) => {
                  const total = spent(relative.id);
                  return (
                    <Card key={relative.id} component="li" shadow="none" bg="sand.0" padding="md">
                      <Group justify="space-between" gap="md">
                        <CustomerName customer={relative} />
                        {total !== null && !dates.problem && <Text fw={600}>{money(total)}</Text>}
                        <Group gap="sm">
                          <Button
                            variant="default"
                            aria-label={t('customers.openOf', { name: relative.name })}
                            onClick={() => onOpen(relative.id)}
                          >
                            {t('customers.open')}
                          </Button>
                          <Button
                            variant="subtle"
                            color="red"
                            disabled={waiting}
                            aria-label={t('family.unlinkOf', { name: relative.name })}
                            onClick={() => void apply(unlinkChange(families, relative.id))}
                          >
                            {t('family.unlink')}
                          </Button>
                        </Group>
                      </Group>
                    </Card>
                  );
                })}
              </Stack>
            </>
          )}
          {failed && <SaveFailed />}
          {candidates.length > 0 ? (
            <Stack gap="md">
              <Select
                label={t('family.choose')}
                placeholder={t('sell.customerPlaceholder')}
                searchable
                nothingFoundMessage={t('customers.noMatch')}
                data={candidates.map((c) => ({ value: c.id, label: nameOf(c) }))}
                value={chosen}
                onChange={setChosen}
              />
              <Button
                variant="light"
                loading={busy}
                disabled={!chosen || waiting}
                onClick={() => chosen && void apply(linkChange(families, customer.id, chosen))}
              >
                {t('family.link')}
              </Button>
            </Stack>
          ) : (
            <Text c="dimmed">{t('family.nobodyToLink')}</Text>
          )}
        </>
      )}
    </Section>
  );
}
