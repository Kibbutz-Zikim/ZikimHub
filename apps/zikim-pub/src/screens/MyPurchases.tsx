import { useEffect, useRef, useState } from 'react';
import { useAppT, useCollection, useFormat, useRecords, type CurrentUser } from '@zikim/sdk';
import {
  Alert,
  Button,
  Group,
  Section,
  SimpleGrid,
  Stack,
  StateMessage,
  Text,
  TextInput,
} from '@zikim/ui';
import { PurchaseCard } from '../PurchaseCard';
import { STATEMENTS, type Statement } from '../data';
import { sumPurchases } from '../logic';
import { LoadFailed, LoadingRows, useMoney } from '../parts';
import { dayOf, monthBefore, rangeProblem } from '../report';
import { newStatement } from '../statements';

/** The customer's side: what I bought, for the last month or the dates I choose. */
export function MyPurchases({ me }: { me: CurrentUser }) {
  const { t } = useAppT();
  const format = useFormat();
  const money = useMoney();
  const statements = useCollection<Statement>(STATEMENTS);
  const { status, records, reload } = useRecords<Statement>(STATEMENTS, { mine: true });
  const [today] = useState(() => dayOf(new Date()));
  const lastMonth = { from: monthBefore(today), to: today };
  const [range, setRange] = useState(lastMonth);

  // The first visit makes the private record that the seller's side then fills.
  const asked = useRef(false);
  useEffect(() => {
    if (status !== 'ready' || records.length > 0 || asked.current) return;
    asked.current = true;
    statements.add(newStatement(me.id), { visibility: 'private' }).catch(() => {
      asked.current = false; // Tried again on the next load.
    });
  }, [status, records.length, statements, me.id]);

  // Two devices opened together can each make one; the seller's side fills both.
  const statement = records
    .map((r) => r.data)
    .filter((s) => Array.isArray(s.entries))
    .sort((a, b) => (b.upTo ?? '').localeCompare(a.upTo ?? ''))[0];

  if (status === 'error') return <LoadFailed onRetry={reload} />;
  if (status === 'loading' && !statement) return <LoadingRows />;

  const entries = statement?.entries ?? [];
  if (entries.length === 0) {
    return (
      <StateMessage
        icon="🧾"
        title={t('mine.empty')}
        message={t(me.canBeCharged ? 'mine.emptyHint' : 'mine.noApproval')}
        action={{ label: t('mine.refresh'), onClick: reload }}
      />
    );
  }

  const found = rangeProblem(range.from, range.to);
  // Unlike the seller's report, any length is fine: everything is already here.
  const problem = found === 'tooLong' ? null : found;
  const shown = problem
    ? []
    : entries.filter(({ at }) => {
        const day = dayOf(new Date(at));
        return day >= range.from && day <= range.to;
      });
  const isLastMonth = range.from === lastMonth.from && range.to === lastMonth.to;
  const oldest = entries.at(-1)!;

  return (
    <Section title={t('mine.title')} description={t('mine.about')} icon="🧾">
      <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="md">
        <TextInput
          type="date"
          label={t('report.from')}
          value={range.from}
          onChange={(e) => setRange({ ...range, from: e.currentTarget.value })}
        />
        <TextInput
          type="date"
          label={t('report.to')}
          value={range.to}
          onChange={(e) => setRange({ ...range, to: e.currentTarget.value })}
        />
      </SimpleGrid>
      <Group gap="sm">
        {!isLastMonth && (
          <Button variant="light" onClick={() => setRange(lastMonth)}>
            {t('mine.lastMonth')}
          </Button>
        )}
        <Button variant="default" loading={status === 'loading'} onClick={reload}>
          {t('mine.refresh')}
        </Button>
      </Group>
      {problem ? (
        <Alert color="red" variant="light" role="alert">
          <Text>{t(`report.problem.${problem}`)}</Text>
        </Alert>
      ) : (
        <>
          <Group justify="space-between" aria-live="polite">
            <Text fw={600}>
              {t('mine.total', { count: shown.filter((e) => !e.voided).length })}
            </Text>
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
          {statement?.complete === false && range.from <= dayOf(new Date(oldest.at)) && (
            <Text c="dimmed">
              {t('mine.older', {
                date: format.date(new Date(oldest.at), { dateStyle: 'medium' }),
              })}
            </Text>
          )}
        </>
      )}
    </Section>
  );
}
