import { useMemo } from 'react';
import { useAppT, useRecords, useSettings } from '@zikim/sdk';
import {
  Badge,
  Button,
  Card,
  Group,
  Section,
  Stack,
  StateMessage,
  Text,
  TextInput,
} from '@zikim/ui';
import { MAX_RECORDS, SALES, validSales, type TicketSale } from '../data';
import { ticketsOf, usedTickets } from '../logic';
import {
  EventSelect,
  eventsByRelevance,
  ListIsFull,
  LoadFailed,
  LoadingRows,
  PLAIN_LIST,
  type EventList,
} from '../parts';
import { useOpenTicket } from '../tickets';

/** What the team was looking at, kept while a purchase is open so "back" returns to it. */
export type EntrySearch = { eventId: string | null; name: string };

/** The door without a code: find someone's purchase for an event by their name. */
export function Entry({
  events,
  search,
  onSearch,
}: {
  events: EventList;
  search: EntrySearch;
  onSearch: (search: EntrySearch) => void;
}) {
  const { t } = useAppT();
  const ordered = eventsByRelevance(events.list);
  const event = ordered.find(({ id }) => id === (search.eventId ?? ordered[0]?.id));

  if (events.status === 'error') return <LoadFailed onRetry={events.reload} />;
  if (events.status === 'loading' && ordered.length === 0) return <LoadingRows />;
  if (!event) {
    return <StateMessage icon="🚪" title={t('entry.noEvents')} message={t('entry.noEventsHint')} />;
  }
  return (
    <Stack gap="lg">
      <EventSelect
        events={ordered}
        value={event.id}
        onChange={(eventId) => onSearch({ eventId, name: '' })}
      />
      <Purchases
        key={event.id}
        eventId={event.id}
        name={search.name}
        onName={(name) => onSearch({ eventId: event.id, name })}
      />
    </Stack>
  );
}

function Purchases({
  eventId,
  name,
  onName,
}: {
  eventId: string;
  name: string;
  onName: (name: string) => void;
}) {
  const { t } = useAppT();
  const { locale } = useSettings();
  const [, openTicket] = useOpenTicket();
  const loaded = useRecords<TicketSale>(SALES, { where: { eventId }, limit: MAX_RECORDS });
  const sales = useMemo(
    () =>
      validSales(loaded.records).sort((a, b) =>
        a.data.customerName.localeCompare(b.data.customerName, locale),
      ),
    [loaded.records, locale],
  );
  const wanted = name.trim().toLocaleLowerCase(locale);
  const found = sales.filter(({ data }) =>
    data.customerName.toLocaleLowerCase(locale).includes(wanted),
  );

  if (loaded.status === 'error') return <LoadFailed onRetry={loaded.reload} />;
  if (loaded.status === 'loading' && sales.length === 0) return <LoadingRows />;
  if (sales.length === 0) {
    return <StateMessage icon="🎟️" title={t('entry.empty')} message={t('entry.emptyHint')} />;
  }
  return (
    <Section title={t('entry.title')} icon="🔍">
      <TextInput
        label={t('entry.name')}
        description={t('entry.nameHint')}
        type="search"
        dir="auto"
        value={name}
        onChange={(change) => onName(change.currentTarget.value)}
      />
      {loaded.records.length >= MAX_RECORDS && <ListIsFull />}
      <Text c="dimmed" aria-live="polite">
        {found.length === 0 ? t('entry.noMatch') : t('entry.found', { count: found.length })}
      </Text>
      <Stack gap="sm" component="ul" m={0} p={0} style={PLAIN_LIST}>
        {found.map(({ id, data }) => (
          <Card key={id} component="li" shadow="none" bg="sand.0" padding="md">
            <Group justify="space-between" gap="md" wrap="nowrap">
              <Stack gap={4} miw={0} align="flex-start">
                <Text fw={700} style={{ overflowWrap: 'anywhere' }}>
                  <bdi>{data.customerName}</bdi>
                </Text>
                {data.cancelled ? (
                  <Badge color="red" variant="light">
                    {t('recent.cancelled')}
                  </Badge>
                ) : usedTickets(data) === ticketsOf(data.lines) ? (
                  <Badge color="green" variant="light">
                    {t('entry.allIn')}
                  </Badge>
                ) : (
                  <Text c="dimmed">
                    {t('checkIn.usedOf', {
                      used: usedTickets(data),
                      total: ticketsOf(data.lines),
                    })}
                  </Text>
                )}
              </Stack>
              <Button
                variant={data.cancelled ? 'default' : 'light'}
                style={{ flexShrink: 0 }}
                aria-label={t('recent.openOf', { name: data.customerName })}
                onClick={() => openTicket(id)}
              >
                {t('recent.open')}
              </Button>
            </Group>
          </Card>
        ))}
      </Stack>
    </Section>
  );
}
