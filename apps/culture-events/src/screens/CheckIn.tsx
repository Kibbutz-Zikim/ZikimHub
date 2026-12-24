import { useCallback, useEffect, useState } from 'react';
import { useAppT, type AppRecord } from '@zikim/sdk';
import {
  Alert,
  Badge,
  Button,
  Card,
  Group,
  Section,
  Stack,
  StateMessage,
  Switch,
  Text,
  Title,
} from '@zikim/ui';
import { validSales, type TicketSale } from '../data';
import { lineKey, ticketKeys, ticketsOf, usedTickets } from '../logic';
import {
  FLUSH,
  isolate,
  LoadFailed,
  LoadingRows,
  PLAIN_LIST,
  SaveFailed,
  useEventWhen,
  useSaving,
  type EventList,
} from '../parts';
import { useTicketDesk } from '../tickets';

/** The name fills the row and the switch sits at its end, so the whole row is easy to hit. */
const WIDE_SWITCH = {
  body: { justifyContent: 'space-between', alignItems: 'center' },
  labelWrapper: { flex: 1 },
};

type Loaded =
  { status: 'loading' | 'error' | 'missing' } | { status: 'ready'; sale: AppRecord<TicketSale> };

/** One purchase at the door: whose tickets these are, and which of them already came in. */
export function CheckIn({
  saleId,
  events,
  onBack,
}: {
  saleId: string;
  events: EventList;
  onBack: () => void;
}) {
  const { t } = useAppT();
  const when = useEventWhen();
  const desk = useTicketDesk();
  const { busy, failed, run } = useSaving();
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' });

  const load = useCallback(() => {
    let alive = true;
    desk.find(saleId).then(
      (sale) =>
        alive &&
        setLoaded(
          sale && validSales([sale]).length ? { status: 'ready', sale } : { status: 'missing' },
        ),
      () => alive && setLoaded({ status: 'error' }),
    );
    return () => {
      alive = false;
    };
  }, [desk, saleId]);
  useEffect(load, [load]);

  const back = (
    <Group>
      <Button variant="subtle" ms={FLUSH} onClick={onBack}>
        {t('checkIn.back')}
      </Button>
    </Group>
  );

  if (loaded.status === 'loading') return <LoadingRows />;
  if (loaded.status === 'error') {
    return (
      <Stack gap="lg">
        {back}
        <LoadFailed
          onRetry={() => {
            setLoaded({ status: 'loading' });
            load();
          }}
        />
      </Stack>
    );
  }
  if (loaded.status !== 'ready') {
    return (
      <Stack gap="lg">
        {back}
        <StateMessage icon="🔍" title={t('checkIn.missing')} message={t('checkIn.missingHint')} />
      </Stack>
    );
  }

  const { sale } = loaded;
  const event = events.list.find(({ id }) => id === sale.data.eventId);
  const stopped = sale.data.cancelled || event?.data.cancelled === true;
  const [usedCount, total] = [usedTickets(sale.data), ticketsOf(sale.data.lines)];

  const used = sale.data.used ?? [];
  async function setUsed(next: string[]) {
    if (await run(() => desk.setUsed(sale, next))) {
      setLoaded({ status: 'ready', sale: { ...sale, data: { ...sale.data, used: next } } });
    }
  }

  return (
    <Stack gap="lg">
      {back}
      <Stack gap={4} style={{ overflowWrap: 'anywhere' }}>
        <Title order={2} fz="xl">
          {t('checkIn.title', { name: isolate(sale.data.customerName) })}
        </Title>
        {event ? (
          <>
            <Text fw={600} lang={event.data.lang}>
              <span aria-hidden>{event.data.emoji} </span>
              <bdi>{event.data.name}</bdi>
            </Text>
            <Text c="dimmed">{when(event.data)}</Text>
          </>
        ) : (
          <Text>{t('checkIn.noEvent')}</Text>
        )}
      </Stack>

      {stopped ? (
        <Alert color="red" variant="light" role="alert" title={t('checkIn.notValid')}>
          <Text>{t(sale.data.cancelled ? 'checkIn.saleCancelled' : 'checkIn.eventCancelled')}</Text>
        </Alert>
      ) : (
        <Section title={t('checkIn.tickets')} icon="✅">
          <Group gap="sm" aria-live="polite">
            <Text fw={700} fz="lg">
              {t('checkIn.usedOf', { used: usedCount, total })}
            </Text>
            {usedCount === total && (
              <Badge color="green" variant="light">
                {t('entry.allIn')}
              </Badge>
            )}
          </Group>
          {failed && <SaveFailed />}
          <Stack gap="sm" component="ul" m={0} p={0} style={PLAIN_LIST}>
            {sale.data.lines.flatMap((line) =>
              Array.from({ length: line.quantity }, (_, at) => {
                const key = `${lineKey(line)}#${at}`;
                const isUsed = used.includes(key);
                return (
                  <Card
                    key={key}
                    component="li"
                    shadow="none"
                    bg={isUsed ? 'zikim.0' : 'sand.0'}
                    padding="md"
                  >
                    <Switch
                      size="xl"
                      w="100%"
                      labelPosition="left"
                      styles={WIDE_SWITCH}
                      onLabel="✓"
                      offLabel="✕"
                      checked={isUsed}
                      disabled={busy}
                      label={
                        line.quantity === 1
                          ? line.name
                          : t('checkIn.ticket', {
                              name: line.name,
                              number: at + 1,
                              total: line.quantity,
                            })
                      }
                      onChange={() =>
                        void setUsed(
                          isUsed ? used.filter((other) => other !== key) : [...used, key],
                        )
                      }
                    />
                  </Card>
                );
              }),
            )}
          </Stack>
          {total > 1 && (
            <Group gap="sm">
              <Button
                variant="light"
                disabled={busy || usedCount === total}
                onClick={() => void setUsed(ticketKeys(sale.data))}
              >
                {t('checkIn.markAll')}
              </Button>
              <Button
                variant="subtle"
                disabled={busy || usedCount === 0}
                onClick={() => void setUsed([])}
              >
                {t('checkIn.unmarkAll')}
              </Button>
            </Group>
          )}
        </Section>
      )}
    </Stack>
  );
}
