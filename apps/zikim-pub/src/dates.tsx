/** Choosing which dates to show. The same on the customer's side, a customer's page and the report. */
import { useState } from 'react';
import { useAppT, useFormat } from '@zikim/sdk';
import { Alert, Button, SimpleGrid, Stack, Text, TextInput } from '@zikim/ui';
import { dayOf, monthBefore, rangeProblem, startOf } from './report';

const PERIODS = ['lastMonth', 'thisMonth', 'threeMonths', 'custom'] as const;
type Period = (typeof PERIODS)[number];
const CHECK = '✓';

/** The chosen dates. Starts with the last month everywhere, so totals on different screens agree. */
export function useDates({ maxYear = false }: { maxYear?: boolean } = {}) {
  const [today] = useState(() => dayOf(new Date()));
  const [period, setPeriod] = useState<Period>('lastMonth');
  const [custom, setCustom] = useState({ from: monthBefore(today), to: today });

  const starts: Record<Exclude<Period, 'custom'>, string> = {
    lastMonth: monthBefore(today),
    thisMonth: `${today.slice(0, 8)}01`,
    threeMonths: monthBefore(monthBefore(monthBefore(today))),
  };
  const range = period === 'custom' ? custom : { from: starts[period], to: today };
  const found = rangeProblem(range.from, range.to);
  const problem = found === 'tooLong' && !maxYear ? null : found;

  return {
    period,
    range,
    problem,
    choose(next: Period) {
      // Other dates start from what is on the screen now.
      if (next === 'custom') setCustom(range);
      setPeriod(next);
    },
    setCustom,
    includes(iso: string) {
      const day = dayOf(new Date(iso));
      return !problem && day >= range.from && day <= range.to;
    },
  };
}
export type Dates = ReturnType<typeof useDates>;

export function DateFilter({ dates, onChange }: { dates: Dates; onChange?: () => void }) {
  const { t } = useAppT();
  const format = useFormat();
  const { period, range, problem } = dates;
  const day = (value: string) => format.date(startOf(value), { dateStyle: 'medium' });
  const edit = (next: typeof range) => {
    dates.setCustom(next);
    onChange?.();
  };
  return (
    <Stack gap="sm">
      <SimpleGrid cols={2} spacing="xs" role="group" aria-label={t('dates.label')}>
        {PERIODS.map((id) => (
          <Button
            key={id}
            variant={id === period ? 'light' : 'default'}
            px="xs"
            fz="md"
            aria-pressed={id === period}
            onClick={() => {
              dates.choose(id);
              onChange?.();
            }}
          >
            {id === period && <span aria-hidden>{CHECK}&nbsp;</span>}
            {t(`dates.${id}`)}
          </Button>
        ))}
      </SimpleGrid>
      {period === 'custom' ? (
        <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="md">
          <TextInput
            type="date"
            label={t('report.from')}
            value={range.from}
            onChange={(e) => edit({ ...range, from: e.currentTarget.value })}
          />
          <TextInput
            type="date"
            label={t('report.to')}
            value={range.to}
            onChange={(e) => edit({ ...range, to: e.currentTarget.value })}
          />
        </SimpleGrid>
      ) : (
        <Text c="dimmed" fz="sm">
          {t('dates.shown', { from: day(range.from), to: day(range.to) })}
        </Text>
      )}
      {problem && (
        <Alert color="red" variant="light" role="alert">
          <Text>{t(`report.problem.${problem}`)}</Text>
        </Alert>
      )}
    </Stack>
  );
}
