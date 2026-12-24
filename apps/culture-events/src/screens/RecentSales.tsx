import { useState } from 'react';
import { useAppT, useFormat, type AppRecord } from '@zikim/sdk';
import { Badge, Button, Card, Group, Section, Stack, Text } from '@zikim/ui';
import type { TicketSale } from '../data';
import { ticketsOf, totalOf, usedTickets } from '../logic';
import {
  FLUSH,
  isolate,
  ListIsFull,
  LoadFailed,
  LoadingRows,
  PLAIN_LIST,
  SaveFailed,
  useMoney,
  useSaving,
} from '../parts';
import { useOpenTicket, useTicketDesk } from '../tickets';

const SHOWN_AT_FIRST = 5;

/** The event's sales, newest first: who took which tickets, and a way to cancel a mistake. */
export function RecentSales({
  sales,
  status,
  full,
  reload,
}: {
  sales: AppRecord<TicketSale>[];
  status: 'loading' | 'ready' | 'error';
  full: boolean;
  reload: () => void;
}) {
  const { t } = useAppT();
  const desk = useTicketDesk();
  const [, openTicket] = useOpenTicket();
  const { busy, failed, run } = useSaving();
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? sales : sales.slice(0, SHOWN_AT_FIRST);

  async function setCancelled(sale: AppRecord<TicketSale>, cancelled: boolean) {
    if (await run(() => desk.setCancelled(sale, cancelled))) reload();
  }

  return (
    <Section title={t('recent.title')} icon="🧾">
      {status === 'error' ? (
        <LoadFailed onRetry={reload} />
      ) : status === 'loading' && sales.length === 0 ? (
        <LoadingRows />
      ) : sales.length === 0 ? (
        <Text c="dimmed">{t('recent.empty')}</Text>
      ) : (
        <>
          {full && <ListIsFull />}
          {failed && <SaveFailed />}
          <Stack gap="sm" component="ul" m={0} p={0} style={PLAIN_LIST}>
            {shown.map((sale) => (
              <SaleRow
                key={sale.id}
                sale={sale}
                busy={busy || status === 'loading'}
                onCancel={(cancelled) => void setCancelled(sale, cancelled)}
                onOpen={() => openTicket(sale.id)}
              />
            ))}
          </Stack>
          {!showAll && sales.length > SHOWN_AT_FIRST && (
            <Button variant="default" onClick={() => setShowAll(true)}>
              {t('recent.showAll', { total: sales.length })}
            </Button>
          )}
        </>
      )}
    </Section>
  );
}

function SaleRow({
  sale,
  busy,
  onCancel,
  onOpen,
}: {
  sale: AppRecord<TicketSale>;
  busy: boolean;
  onCancel: (cancelled: boolean) => void;
  onOpen: () => void;
}) {
  const { t } = useAppT();
  const money = useMoney();
  const format = useFormat();
  const { customerName, lines, cancelled } = sale.data;
  const at = new Date(sale.createdAt);
  const when = t('recent.when', {
    date: format.date(at, { day: 'numeric', month: 'long' }),
    time: format.time(at),
  });
  const total = money(totalOf(lines));
  return (
    <Card component="li" shadow="none" bg="sand.0" padding="md">
      <Stack gap="xs">
        <Group justify="space-between" gap="xs">
          <Text fw={700} style={{ overflowWrap: 'anywhere' }}>
            <bdi>{customerName}</bdi>
          </Text>
          <Group gap="xs">
            {cancelled && <Badge variant="outline">{t('recent.cancelled')}</Badge>}
            <Text fw={700} td={cancelled ? 'line-through' : undefined}>
              {total}
            </Text>
          </Group>
        </Group>
        {lines.map((line) => (
          <Group key={`${line.typeId}@${line.priceAgorot}`} justify="space-between" gap="xs">
            <Text style={{ overflowWrap: 'anywhere' }}>
              <bdi>{line.name}</bdi>
            </Text>
            <Text>
              {t('recent.line', { quantity: line.quantity, price: money(line.priceAgorot) })}
            </Text>
          </Group>
        ))}
        <Text c="dimmed" fz="sm">
          {t('recent.soldBy', {
            when,
            name: isolate(sale.ownerName ?? t('recent.formerMember')),
          })}
        </Text>
        {!cancelled && (
          <Text c="dimmed" fz="sm">
            {t('checkIn.usedOf', { used: usedTickets(sale.data), total: ticketsOf(lines) })}
          </Text>
        )}
        <Group gap="sm">
          {!cancelled && (
            <Button
              variant="default"
              aria-label={t('recent.openOf', { name: customerName })}
              onClick={onOpen}
            >
              {t('recent.open')}
            </Button>
          )}
          <Button
            variant="subtle"
            ms={cancelled ? FLUSH : undefined}
            color={cancelled ? undefined : 'red'}
            disabled={busy}
            aria-label={t(cancelled ? 'recent.restoreOf' : 'recent.cancelOf', {
              name: customerName,
              total,
            })}
            onClick={() => onCancel(!cancelled)}
          >
            {t(cancelled ? 'recent.restore' : 'recent.cancel')}
          </Button>
        </Group>
      </Stack>
    </Card>
  );
}
