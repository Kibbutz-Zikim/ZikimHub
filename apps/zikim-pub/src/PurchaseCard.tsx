import type { ReactNode } from 'react';
import { useAppT, useFormat } from '@zikim/sdk';
import { Badge, Card, Group, Stack, Text } from '@zikim/ui';
import type { StatementEntry } from './data';
import { totalOf } from './logic';
import { useMoney } from './parts';

/** "24 December 2026 at 21:30". */
export function useWhen() {
  const { t } = useAppT();
  const format = useFormat();
  return (iso: string) => {
    const at = new Date(iso);
    return t('history.when', {
      date: format.date(at, { day: 'numeric', month: 'long', year: 'numeric' }),
      time: format.time(at),
    });
  };
}

/** One purchase in a list: when, what and how much. `children` goes below. */
export function PurchaseCard({
  purchase,
  children,
}: {
  purchase: StatementEntry;
  children?: ReactNode;
}) {
  const { t } = useAppT();
  const money = useMoney();
  const when = useWhen();
  const { at, lines, voided } = purchase;
  return (
    <Card component="li" shadow="none" bg="sand.0" padding="md">
      <Stack gap="xs">
        <Group justify="space-between" gap="xs">
          <Text fw={600}>{when(at)}</Text>
          <Group gap="xs">
            {voided && <Badge variant="outline">{t('history.voided')}</Badge>}
            <Text fw={700} td={voided ? 'line-through' : undefined}>
              {money(totalOf(lines))}
            </Text>
          </Group>
        </Group>
        {lines.map((line, i) => (
          <Group key={i} justify="space-between" gap="xs">
            <Text style={{ overflowWrap: 'anywhere' }}>
              <bdi>{line.name}</bdi>
            </Text>
            <Text>{t('history.line', { qty: line.qty, price: money(line.priceAgorot) })}</Text>
          </Group>
        ))}
        {children}
      </Stack>
    </Card>
  );
}
