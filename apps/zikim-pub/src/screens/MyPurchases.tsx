import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useAppT, useCollection, useFormat, useRecords, type CurrentUser } from '@zikim/sdk';
import { Button, Card, Group, Section, Stack, StateMessage, Tabs, Text } from '@zikim/ui';
import { PurchaseCard, useWhen } from '../PurchaseCard';
import { DateFilter, useDates, type Dates } from '../dates';
import {
  FAMILY_STATEMENTS,
  STATEMENTS,
  isFamilyStatement,
  isStatement,
  type FamilyStatement,
  type Statement,
  type StatementEntry,
} from '../data';
import { sumPurchases } from '../logic';
import { LoadFailed, LoadingRows, useMoney } from '../parts';
import { dayOf } from '../report';
import { newFamilyStatement, newStatement } from '../statements';
import { CustomerName } from './Customers';

/**
 * My private record in a collection. The first visit makes it, and the seller's side then fills it.
 * `make` must be a function that stays the same between renders.
 */
function useOwnRecord<T extends Statement | FamilyStatement>(
  name: string,
  make: (customerId: string) => T,
  fits: (data: T) => boolean,
  myId: string,
) {
  const collection = useCollection<T>(name);
  const { status, records, reload } = useRecords<T>(name, { mine: true });
  const asked = useRef(false);
  useEffect(() => {
    if (status !== 'ready' || records.length > 0 || asked.current) return;
    asked.current = true;
    collection.add(make(myId), { visibility: 'private' }).catch(() => {
      asked.current = false; // Tried again on the next load.
    });
  }, [status, records.length, collection, make, myId]);

  // Two devices opened together can each make one; the seller's side fills both.
  // One that was filled comes first, then the latest.
  const record = records
    .filter((r) => fits(r.data))
    .sort(
      (a, b) =>
        Number(b.data.upTo !== null) - Number(a.data.upTo !== null) ||
        b.updatedAt.localeCompare(a.updatedAt),
    )[0];
  return { status, data: record?.data, updatedAt: record?.updatedAt, reload };
}

/** The customer's side: what I and my family bought, for the last month or the dates I choose. */
export function MyPurchases({ me }: { me: CurrentUser }) {
  const { t } = useAppT();
  const mine = useOwnRecord<Statement>(STATEMENTS, newStatement, isStatement, me.id);
  const family = useOwnRecord<FamilyStatement>(
    FAMILY_STATEMENTS,
    newFamilyStatement,
    isFamilyStatement,
    me.id,
  );
  const dates = useDates();
  const [tab, setTab] = useState<string | null>('mine');

  const loading = mine.status === 'loading' || family.status === 'loading';
  function reload() {
    mine.reload();
    family.reload();
  }

  if (mine.status === 'error') return <LoadFailed onRetry={reload} />;
  if (loading && !mine.data) return <LoadingRows />;

  const entries = mine.data?.entries ?? [];
  const members = family.data?.members ?? [];
  const familyFailed = family.status === 'error';
  // Until the seller's side has filled the list, an empty one says nothing about purchases.
  const ready = mine.data !== undefined && mine.data.upTo !== null;
  const freshness = (updatedAt: string | undefined) => (
    <Freshness updatedAt={updatedAt} loading={loading} onRefresh={reload} />
  );

  const myList =
    entries.length === 0 ? (
      <StateMessage
        icon={ready || !me.canBeCharged ? '🧾' : '⏳'}
        title={t(ready || !me.canBeCharged ? 'mine.empty' : 'mine.notReady')}
        message={t(
          !me.canBeCharged ? 'mine.noApproval' : ready ? 'mine.emptyHint' : 'mine.notReadyHint',
        )}
        action={{ label: t('mine.refresh'), onClick: reload }}
      />
    ) : (
      <Section
        title={t('mine.title')}
        description={t(members.length > 0 ? 'mine.aboutLinked' : 'mine.about')}
        icon="🧾"
      >
        <DateFilter dates={dates} />
        <PurchaseList dates={dates} entries={entries} />
        <OlderMissing dates={dates} statement={mine.data} />
        {freshness(mine.updatedAt)}
      </Section>
    );

  if (members.length === 0 && !familyFailed) {
    return (
      <Stack gap="lg">
        {myList}
        {entries.length > 0 && <Text c="dimmed">{t('mine.noFamily')}</Text>}
      </Stack>
    );
  }
  return (
    <Tabs value={tab} onChange={setTab}>
      <Tabs.List mb="lg" grow>
        <Tabs.Tab value="mine" mih={48} fz="md" px="xs">
          <span aria-hidden>🧾</span> {t('mine.title')}
        </Tabs.Tab>
        <Tabs.Tab value="family" mih={48} fz="md" px="xs">
          <span aria-hidden>🏡</span> {t('family.title')}
        </Tabs.Tab>
      </Tabs.List>
      <Tabs.Panel value="mine">{myList}</Tabs.Panel>
      <Tabs.Panel value="family">
        {familyFailed || !family.data ? (
          <LoadFailed onRetry={reload} />
        ) : (
          <FamilyPurchases
            family={family.data}
            mine={entries}
            dates={dates}
            freshness={freshness(family.updatedAt)}
          />
        )}
      </Tabs.Panel>
    </Tabs>
  );
}

/** The family's total, each person's part of it, and each person's purchases. */
function FamilyPurchases({
  family,
  mine,
  dates,
  freshness,
}: {
  family: FamilyStatement;
  mine: StatementEntry[];
  dates: Dates;
  freshness: ReactNode;
}) {
  const { t } = useAppT();
  const money = useMoney();
  const [openId, setOpenId] = useState<string | null>(null);
  const people = family.members.map((member, i) => ({
    ...member,
    canBeCharged: false,
    entries: family.entries.filter((e) => e.who === i),
  }));
  const open = people.find((p) => p.id === openId);

  if (open) {
    return (
      <Stack gap="lg">
        <Group>
          <Button variant="default" onClick={() => setOpenId(null)}>
            {t('mine.backToFamily')}
          </Button>
        </Group>
        <Section title={t('history.title')} icon="🧾">
          <Group>
            <CustomerName customer={open} />
          </Group>
          <DateFilter dates={dates} />
          <PurchaseList dates={dates} entries={open.entries} />
          <OlderMissing dates={dates} statement={family} />
          {freshness}
        </Section>
      </Stack>
    );
  }

  const myTotal = sumPurchases(mine.filter((e) => dates.includes(e.at)));
  const rows = people.map((p) => ({
    ...p,
    total: sumPurchases(p.entries.filter((e) => dates.includes(e.at))),
  }));
  return (
    <Section title={t('family.title')} description={t('mine.familyAbout')} icon="🏡">
      <DateFilter dates={dates} />
      {!dates.problem && (
        <>
          <Group justify="space-between" aria-live="polite">
            <Text fw={600}>{t('family.total')}</Text>
            <Text fw={700} fz="xl">
              {money(rows.reduce((sum, p) => sum + p.total, myTotal))}
            </Text>
          </Group>
          <Stack gap="sm" component="ul" m={0} p={0} style={{ listStyle: 'none' }}>
            <Card component="li" shadow="none" bg="sand.0" padding="md">
              <Group justify="space-between" gap="md">
                <Text fw={600}>{t('mine.title')}</Text>
                <Text fw={600}>{money(myTotal)}</Text>
              </Group>
            </Card>
            {rows.map((person) => (
              <Card key={person.id} component="li" shadow="none" bg="sand.0" padding="md">
                <Stack gap="md">
                  <Group justify="space-between" gap="md">
                    <CustomerName customer={person} />
                    <Text fw={600}>{money(person.total)}</Text>
                  </Group>
                  <Button
                    variant="default"
                    aria-label={t('mine.showOf', { name: person.name })}
                    onClick={() => setOpenId(person.id)}
                  >
                    {t('mine.show')}
                  </Button>
                </Stack>
              </Card>
            ))}
          </Stack>
          <OlderMissing dates={dates} statement={family} />
          {freshness}
        </>
      )}
    </Section>
  );
}

/** How fresh the list is, and a way to load it again. */
function Freshness({
  updatedAt,
  loading,
  onRefresh,
}: {
  updatedAt: string | undefined;
  loading: boolean;
  onRefresh: () => void;
}) {
  const { t } = useAppT();
  const when = useWhen();
  return (
    <Group justify="space-between" gap="xs">
      <Text c="dimmed" fz="sm">
        {updatedAt && t('mine.updated', { when: when(updatedAt) })}
      </Text>
      <Button variant="subtle" px="xs" loading={loading} onClick={onRefresh}>
        {t('mine.refresh')}
      </Button>
    </Group>
  );
}

/** One person's purchases in the chosen dates, with their total. */
function PurchaseList({ dates, entries }: { dates: Dates; entries: StatementEntry[] }) {
  const { t } = useAppT();
  const money = useMoney();
  if (dates.problem) return null;
  const shown = entries.filter((e) => dates.includes(e.at));
  return (
    <>
      <Group justify="space-between" aria-live="polite">
        <Text fw={600}>{t('mine.total', { count: shown.filter((e) => !e.voided).length })}</Text>
        <Text fw={700} fz="xl">
          {money(sumPurchases(shown))}
        </Text>
      </Group>
      {shown.length === 0 && <Text c="dimmed">{t('mine.noneInRange')}</Text>}
      <Stack gap="sm" component="ul" m={0} p={0} style={{ listStyle: 'none' }}>
        {shown.map((entry, i) => (
          <PurchaseCard key={`${entry.at}#${i}`} purchase={entry} />
        ))}
      </Stack>
    </>
  );
}

/** Said when the chosen dates reach back to before what the copy holds. */
function OlderMissing({
  dates,
  statement,
}: {
  dates: Dates;
  statement: Pick<Statement, 'entries' | 'complete'> | undefined;
}) {
  const { t } = useAppT();
  const format = useFormat();
  const oldest = statement?.entries.at(-1);
  if (dates.problem || !oldest || statement?.complete !== false) return null;
  if (dates.range.from > dayOf(new Date(oldest.at))) return null;
  return (
    <Text c="dimmed">
      {t('mine.older', { date: format.date(new Date(oldest.at), { dateStyle: 'medium' }) })}
    </Text>
  );
}
