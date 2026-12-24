import { useMemo, useState } from 'react';
import { useAppT, useChargeNumbers, useRecords, useSettings } from '@zikim/sdk';
import { Alert, Button, Card, Group, Section, Stack, StateMessage, Text } from '@zikim/ui';
import { MAX_RECORDS, SALES, validSales, type TicketSale } from '../data';
import { priceText, summarize, type EventSummary } from '../logic';
import {
  EventDetails,
  EventSelect,
  eventsByRelevance,
  ListIsFull,
  LoadFailed,
  LoadingRows,
  PLAIN_LIST,
  useMoney,
  type EventList,
  type EventRecord,
} from '../parts';
import { copyRows, downloadCsv } from '../shared-candidate/exportTable';

export function Summary({ events }: { events: EventList }) {
  const { t } = useAppT();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const ordered = eventsByRelevance(events.list);
  const event = ordered.find(({ id }) => id === (chosenId ?? ordered[0]?.id));

  if (events.status === 'error') return <LoadFailed onRetry={events.reload} />;
  if (events.status === 'loading' && ordered.length === 0) return <LoadingRows />;
  if (!event) {
    return (
      <StateMessage icon="📋" title={t('summary.noEvents')} message={t('summary.noEventsHint')} />
    );
  }

  return (
    <Stack gap="lg">
      <EventSelect events={ordered} value={event.id} onChange={setChosenId} />
      <EventSummaryView key={event.id} event={event} />
    </Stack>
  );
}

function EventSummaryView({ event }: { event: EventRecord }) {
  const { t } = useAppT();
  const { locale } = useSettings();
  const money = useMoney();
  const loaded = useRecords<TicketSale>(SALES, {
    where: { eventId: event.id },
    limit: MAX_RECORDS,
  });
  const summary = useMemo(
    () =>
      summarize(
        event.data,
        validSales(loaded.records).map((sale) => sale.data),
        locale,
      ),
    [event.data, loaded.records, locale],
  );
  const charges = useChargeNumbers(summary.people.map((person) => person.customerId));
  const [copied, setCopied] = useState<'done' | 'refused' | null>(null);

  /** The same table for the file and for pasting. Without permission, it has no numbers column. */
  function exportRows(): string[][] {
    const withNumbers = charges.status === 'ready';
    const numberOf = (customerId: string) => charges.numbers[customerId] ?? t('summary.noNumber');
    return [
      [
        t('export.name'),
        ...summary.types.map((type) =>
          t('export.type', { name: type.name, price: priceText(type.priceAgorot) }),
        ),
        t('export.tickets'),
        t('export.amount'),
        ...(withNumbers ? [t('export.number')] : []),
      ],
      ...summary.people.map((person) => [
        person.customerName,
        ...summary.types.map((type) => String(person.quantityByType[type.key] ?? 0)),
        String(person.tickets),
        priceText(person.totalAgorot),
        ...(withNumbers ? [numberOf(person.customerId)] : []),
      ]),
      [
        t('export.total'),
        ...summary.types.map((type) => String(type.quantity)),
        String(summary.tickets),
        priceText(summary.totalAgorot),
        ...(withNumbers ? [''] : []),
      ],
    ];
  }

  async function copy() {
    try {
      await copyRows(exportRows());
      setCopied('done');
    } catch {
      setCopied('refused');
    }
  }

  if (loaded.status === 'error') return <LoadFailed onRetry={loaded.reload} />;
  if (loaded.status === 'loading' && loaded.records.length === 0) return <LoadingRows />;

  const numbersPending = charges.status === 'loading' || charges.status === 'error';
  return (
    <>
      <Card>
        <EventDetails event={event.data} />
      </Card>
      {event.data.cancelled && (
        <Alert color="yellow" variant="light">
          <Text>{t('summary.cancelledNote')}</Text>
        </Alert>
      )}
      {summary.people.length === 0 ? (
        <StateMessage icon="🎟️" title={t('summary.empty')} message={t('summary.emptyHint')} />
      ) : (
        <>
          <Section title={t('summary.totals')} icon="🧮">
            {loaded.records.length >= MAX_RECORDS && <ListIsFull />}
            <Totals summary={summary} />
          </Section>

          <Section title={t('summary.export')} description={t('summary.exportHint')} icon="📤">
            {charges.status === 'notAllowed' && (
              <Alert color="blue" variant="light" title={t('summary.numbersClosed')}>
                <Text>{t('summary.numbersClosedHint')}</Text>
              </Alert>
            )}
            {charges.status === 'error' && (
              <Alert color="red" variant="light" role="alert">
                <Stack gap="sm" align="flex-start">
                  <Text>{t('summary.numbersFailed')}</Text>
                  <Button variant="default" onClick={charges.reload}>
                    {t('common.retry')}
                  </Button>
                </Stack>
              </Alert>
            )}
            <Group gap="sm">
              <Button
                disabled={numbersPending}
                onClick={() =>
                  downloadCsv(
                    `${event.data.name} ${event.data.date}`.replace(/[\\/:*?"<>|]/g, ' '),
                    exportRows(),
                  )
                }
              >
                {t('summary.download')}
              </Button>
              <Button variant="default" disabled={numbersPending} onClick={() => void copy()}>
                {t('summary.copy')}
              </Button>
            </Group>
            <div aria-live="polite">
              {copied && (
                <Alert color={copied === 'done' ? 'green' : 'red'} variant="light">
                  <Text>{t(copied === 'done' ? 'summary.copied' : 'summary.copyRefused')}</Text>
                </Alert>
              )}
            </div>
          </Section>

          <Section title={t('summary.people')} icon="👥">
            <Stack gap="sm" component="ul" m={0} p={0} style={PLAIN_LIST}>
              {summary.people.map((person) => (
                <Card key={person.customerId} component="li" shadow="none" bg="sand.0" padding="md">
                  <Stack gap="xs">
                    <Group justify="space-between" gap="xs">
                      <Text fw={700} style={{ overflowWrap: 'anywhere' }}>
                        <bdi>{person.customerName}</bdi>
                      </Text>
                      <Text fw={700}>{money(person.totalAgorot)}</Text>
                    </Group>
                    {summary.types
                      .filter((type) => person.quantityByType[type.key])
                      .map((type) => (
                        <Group key={type.key} justify="space-between" gap="xs">
                          <Text style={{ overflowWrap: 'anywhere' }}>
                            <bdi>{type.name}</bdi>
                          </Text>
                          <Text>
                            {t('recent.line', {
                              quantity: person.quantityByType[type.key],
                              price: money(type.priceAgorot),
                            })}
                          </Text>
                        </Group>
                      ))}
                    {charges.status === 'loading' && (
                      <Text c="dimmed">{t('summary.numbersLoading')}</Text>
                    )}
                    {charges.status === 'ready' && (
                      <Text c="dimmed">
                        {charges.numbers[person.customerId] ? (
                          <>
                            {t('summary.number')}{' '}
                            <bdi dir="ltr">{charges.numbers[person.customerId]}</bdi>
                          </>
                        ) : (
                          t('summary.noNumber')
                        )}
                      </Text>
                    )}
                  </Stack>
                </Card>
              ))}
            </Stack>
          </Section>
        </>
      )}
    </>
  );
}

function Totals({ summary }: { summary: EventSummary }) {
  const { t } = useAppT();
  const money = useMoney();
  return (
    <Stack gap="xs">
      <Group justify="space-between">
        <Text fw={600} fz="lg">
          {t('tickets', { count: summary.tickets })}
        </Text>
        <Text fw={700} fz="xl">
          {money(summary.totalAgorot)}
        </Text>
      </Group>
      {summary.types.map((type) => (
        <Group key={type.key} justify="space-between" gap="xs">
          <Text style={{ overflowWrap: 'anywhere' }}>
            <bdi>{type.name}</bdi>
          </Text>
          <Text>
            {t('recent.line', { quantity: type.quantity, price: money(type.priceAgorot) })}
          </Text>
        </Group>
      ))}
    </Stack>
  );
}
