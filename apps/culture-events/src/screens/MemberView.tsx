import { useMemo } from 'react';
import { useAppT, useCurrentUser, useRecords } from '@zikim/sdk';
import { Alert, Button, Card, Group, Section, Stack, StateMessage, Text, Title } from '@zikim/ui';
import { MAX_RECORDS, PASSES, validPasses, type TicketPass } from '../data';
import { byWhen, dateKey, groupOf } from '../logic';
import {
  EventDetails,
  LoadFailed,
  LoadingRows,
  PLAIN_LIST,
  useEventWhen,
  type EventList,
  type EventRecord,
} from '../parts';
import { QrCode } from '../shared-candidate/QrCode';
import { useTicketLink } from '../tickets';

/**
 * What members who are not on the culture team see: their own tickets with the code for the door,
 * and what is coming. `onTryScan` exists only while testing, to open a ticket the way a scan would.
 */
export function MemberView({
  events,
  onTryScan,
}: {
  events: EventList;
  onTryScan?: (saleId: string) => void;
}) {
  const { t } = useAppT();
  const me = useCurrentUser();
  const today = dateKey(new Date());
  const upcoming = events.list
    .filter((event) => groupOf(event.data, today) === 'upcoming')
    .sort(byWhen);

  if (events.status === 'error') return <LoadFailed onRetry={events.reload} />;
  if (events.status === 'loading' && upcoming.length === 0) return <LoadingRows />;
  return (
    <Stack gap="lg">
      {me && <MyTickets customerId={me.id} upcoming={upcoming} onTryScan={onTryScan} />}
      {upcoming.length === 0 ? (
        <StateMessage icon="🎭" title={t('member.empty')} message={t('member.emptyHint')} />
      ) : (
        <Section title={t('member.title')} icon="🎭">
          <Alert color="blue" variant="light">
            <Text>{t('member.howToBuy')}</Text>
          </Alert>
          <Stack gap="sm" component="ul" m={0} p={0} style={PLAIN_LIST}>
            {upcoming.map((event) => (
              <Card key={event.id} component="li" shadow="none" bg="sand.0" padding="md">
                <EventDetails event={event.data} />
              </Card>
            ))}
          </Stack>
        </Section>
      )}
    </Stack>
  );
}

/** The signed-in person's tickets for events that are still ahead. Nothing shows when there are none. */
function MyTickets({
  customerId,
  upcoming,
  onTryScan,
}: {
  customerId: string;
  upcoming: EventRecord[];
  onTryScan?: (saleId: string) => void;
}) {
  const { t } = useAppT();
  const ticketLink = useTicketLink();
  const when = useEventWhen();
  const loaded = useRecords<TicketPass>(PASSES, { where: { customerId }, limit: MAX_RECORDS });
  const mine = useMemo(
    () =>
      validPasses(loaded.records)
        .filter(({ data }) => !data.cancelled)
        .flatMap((pass) => {
          const event = upcoming.find(({ id }) => id === pass.data.eventId);
          return event ? [{ pass, event }] : [];
        })
        .sort((a, b) => byWhen(a.event, b.event)),
    [loaded.records, upcoming],
  );

  if (loaded.status === 'error') return <LoadFailed onRetry={loaded.reload} />;
  if (mine.length === 0) return null;
  return (
    <Stack gap="md">
      <Title order={2} fz="xl">
        <span aria-hidden>🎟 </span>
        {t('myTickets.title')}
      </Title>
      <Stack gap="lg" component="ul" m={0} p={0} style={PLAIN_LIST}>
        {mine.map(({ pass, event }) => (
          <Card key={pass.id} component="li" padding={0} style={{ overflow: 'hidden' }}>
            <Stack gap={4} p="md" bg="zikim.7" c="white" style={{ overflowWrap: 'anywhere' }}>
              <Text fw={700} fz="xl" lang={event.data.lang}>
                <span aria-hidden>{event.data.emoji} </span>
                <bdi>{event.data.name}</bdi>
              </Text>
              <Text fw={600}>{when(event.data)}</Text>
              {event.data.place && (
                <Text lang={event.data.lang}>
                  <span aria-hidden>📍 </span>
                  <bdi>{event.data.place}</bdi>
                </Text>
              )}
            </Stack>
            <Stack gap="md" p="md" align="center">
              <Stack gap={2} w="100%">
                {pass.data.lines.map((line) => (
                  <Group key={line.name} justify="space-between" gap="xs">
                    <Text fw={600} lang={event.data.lang} style={{ overflowWrap: 'anywhere' }}>
                      <bdi>{line.name}</bdi>
                    </Text>
                    <Text fw={600}>{t('tickets', { count: line.quantity })}</Text>
                  </Group>
                ))}
              </Stack>
              <QrCode
                value={ticketLink(pass.data.saleId)}
                label={t('myTickets.code')}
                size="16rem"
              />
              <Text c="dimmed" ta="center">
                {t('myTickets.show')}
              </Text>
              {onTryScan && (
                <Button variant="subtle" onClick={() => onTryScan(pass.data.saleId)}>
                  {t('testing.tryScan')}
                </Button>
              )}
            </Stack>
          </Card>
        ))}
      </Stack>
    </Stack>
  );
}
