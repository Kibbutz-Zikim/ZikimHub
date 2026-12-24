import { useState } from 'react';
import { useAppT, useRecords, type AppRecord } from '@zikim/sdk';
import {
  Box,
  Button,
  Divider,
  Group,
  Page,
  PageHeader,
  Section,
  SimpleGrid,
  Stack,
  StateMessage,
  Text,
} from '@zikim/ui';
import { EVENT_TYPES, KINDS, SIGNUPS, completeSignups, type BoardEvent, type Signup } from './data';
import { useRepeatText } from './EventRow';
import { MOST, useBoardFormat, useOnce, usePlaceName, useTrial, type BoardData } from './hooks';
import type { Go } from './index';
import { NoticeText } from './Notices';
import { ExampleBadge, Loaded, Message } from './parts';
import { Checked, PlaceTools } from './Places';
import { currentNotices, groupEvents, lastDay, nextOccurrence, repeats } from './schedule';
import { Summary } from './Summary';
import { Trial } from './Trial';
import { signupsFor } from './whatsNew';

/** How many events the lists show at first. */
const FIRST = 5;

/** Everything managers do, in one place: add, change, and keep the hours right. */
export function Manage({
  data,
  message,
  backLabel,
  onBack,
  go,
  open,
}: {
  data: BoardData;
  message: string | null;
  backLabel?: string;
  onBack: () => void;
  go: Go;
  open: (record: AppRecord<BoardEvent>, day: string) => void;
}) {
  const { t } = useAppT();
  const trial = useTrial();
  const nameOf = usePlaceName();
  const { now, places, events, notices, signups, reload } = data;
  const { today, week, later } = groupEvents(events.records, now);
  /** Each event once, on its next date. */
  const coming = [...today, ...week, ...later].filter(
    ({ record }, index, all) => all.findIndex((other) => other.record.id === record.id) === index,
  );
  const over = events.records
    .filter((record) => !nextOccurrence(record.data, now))
    .map((record) => ({ record, day: lastDay(record.data) }))
    .sort((a, b) => b.day.localeCompare(a.day));
  const current = currentNotices(notices.records, now.day);
  const old = notices.records
    .filter((record) => record.data.until < now.day)
    .sort((a, b) => b.data.until.localeCompare(a.data.until));
  const allReady = useOnce(
    [places, events, notices, signups].every((list) => list.status === 'ready'),
  );
  const everyone = useRecords<Signup>(SIGNUPS, { limit: MOST });
  // Without all of them, the numbers would be wrong.
  const all = everyone.records.length < MOST ? completeSignups(everyone.records) : [];

  const row = (record: AppRecord<BoardEvent>, day: string, over: boolean) => (
    <ManagedEvent
      key={record.id}
      record={record}
      day={day}
      over={over}
      people={signupsFor(all, record, day).reduce((sum, { data }) => sum + data.people, 0)}
      go={go}
      open={open}
    />
  );
  const noticeRow = (record: (typeof current)[number]) => (
    <NoticeText
      key={record.id}
      record={record}
      important={record.data.important}
      onEdit={() => go({ name: 'notice', record })}
    />
  );
  return (
    <Page>
      <PageHeader
        title={t('manage.title')}
        description={t('manage.onlyManagers')}
        onBack={onBack}
        backLabel={backLabel}
      />
      <Message>{message}</Message>
      <Section title={t('manage.add')} icon="➕">
        <Stack gap={4}>
          <Button onClick={() => go({ name: 'eventForm' })}>{t('manage.newEvent')}</Button>
          <Text c="dimmed" fz="sm">
            {t('manage.newEventHelp')}
          </Text>
        </Stack>
        <SimpleGrid cols={{ base: 1, xs: 2 }}>
          <Button variant="light" onClick={() => go({ name: 'notice' })}>
            {`📣 ${t('manage.newNotice')}`}
          </Button>
          <Button variant="light" onClick={() => go({ name: 'place' })}>
            {`🕒 ${t('manage.newPlace')}`}
          </Button>
        </SimpleGrid>
      </Section>
      <Section title={t('manage.events')} icon="📅">
        <Loaded state={events}>
          {coming.length === 0 && (
            <StateMessage icon="🌊" title={t('events.emptyTitle')} message={t('manage.noEvents')} />
          )}
          <Rows items={coming.map(({ record, when }) => row(record, when.day, false))} />
          <Past name="Over" items={over.map(({ record, day }) => row(record, day, true))} />
        </Loaded>
      </Section>
      <Section title={t('manage.places')} icon="🕒">
        <Loaded state={places}>
          {places.records.length === 0 && <Text>{t('manage.noPlaces')}</Text>}
          <Rows
            items={places.records.map((record) => (
              <Group key={record.id} gap="xs" justify="space-between">
                <Stack gap={0}>
                  <Group gap="xs">
                    <Text component="h3" m={0} fw={600}>
                      {`${KINDS[record.data.kind] ?? KINDS.other} `}
                      <bdi>{nameOf(record.data)}</bdi>
                    </Text>
                    {record.data.example && <ExampleBadge />}
                  </Group>
                  <Checked place={record.data} now={now} forManagers />
                </Stack>
                <PlaceTools
                  record={record}
                  now={now}
                  onEdit={() => go({ name: 'place', record })}
                  onChanged={places.reload}
                />
              </Group>
            ))}
          />
        </Loaded>
      </Section>
      <Section title={t('notices.title')} icon="📣">
        <Loaded state={notices}>
          {current.length === 0 && <Text>{t('notices.emptyTitle')}</Text>}
          <Rows items={current.map(noticeRow)} />
          <Past name="Old" items={old.map(noticeRow)} />
        </Loaded>
      </Section>
      {allReady && (
        <Section title={t('summary.title')} description={t('summary.why')} icon="💬">
          <Summary places={places.records} events={events.records} notices={current} now={now} />
        </Section>
      )}
      {trial && allReady && (
        <Trial
          places={places.records}
          events={events.records}
          notices={notices.records}
          signups={signups.records}
          now={now}
          onChanged={reload}
        />
      )}
    </Page>
  );
}

/** A list with lines between the items. A long one starts short. */
function Rows({ items }: { items: React.ReactElement[] }) {
  const { t } = useAppT();
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, FIRST);
  return (
    <>
      {shown.map((item, index) => (
        <Stack key={item.key} gap="md">
          {index > 0 && <Divider />}
          {item}
        </Stack>
      ))}
      {items.length > shown.length && (
        <Button variant="default" onClick={() => setAll(true)}>
          {t('manage.showAll', { number: items.length })}
        </Button>
      )}
    </>
  );
}

/** What is over, behind a button: only needed to use it again. */
function Past({ name, items }: { name: 'Over' | 'Old'; items: React.ReactElement[] }) {
  const { t } = useAppT();
  const [shown, setShown] = useState(false);
  if (items.length === 0) return null;
  return (
    <>
      <Button variant="default" aria-expanded={shown} onClick={() => setShown(!shown)}>
        {t(`manage.${shown ? 'hide' : 'show'}${name}`, { number: items.length })}
      </Button>
      {shown && <Rows items={items} />}
    </>
  );
}

/** One event: its name opens its page, where everything else is. */
function ManagedEvent({
  record,
  day,
  over,
  people,
  go,
  open,
}: {
  record: AppRecord<BoardEvent>;
  day: string;
  over: boolean;
  /** How many are coming on this day. */
  people: number;
  go: Go;
  open: (record: AppRecord<BoardEvent>, day: string) => void;
}) {
  const { t } = useAppT();
  const format = useBoardFormat();
  const repeatText = useRepeatText();
  const event = record.data;
  const action = t(over ? 'manage.copy' : 'edit');
  return (
    <Group gap="xs" justify="space-between" style={{ overflowWrap: 'anywhere' }}>
      <Box
        component="button"
        type="button"
        onClick={() => open(record, day)}
        flex="1 1 10rem"
        mih={48}
        p={0}
        bg="transparent"
        c="inherit"
        ta="start"
        style={{ cursor: 'pointer', font: 'inherit', border: 0 }}
      >
        <Text fw={600}>
          {`${EVENT_TYPES[event.type].emoji} `}
          <Text span inherit c="zikim.8" td="underline">
            <bdi>{event.title}</bdi>
          </Text>
        </Text>
        <Text fz="sm">
          {`${format.longDate(day)} · `}
          <bdi dir="ltr" style={{ whiteSpace: 'nowrap' }}>
            {format.times(event)}
          </bdi>
        </Text>
        {repeats(event) && <Text fz="sm">{repeatText(event)}</Text>}
        {event.cancelled.includes(day) && (
          <Text fz="sm" fw={600} c="red.9">
            {t('events.cancelled')}
          </Text>
        )}
        {event.signup && people > 0 && (
          <Text fz="sm" fw={600}>
            {t('signup.total', { people: t('signup.people', { count: people }) })}
          </Text>
        )}
      </Box>
      <Button
        variant="light"
        aria-label={`${action}: ${event.title}`}
        onClick={() => go({ name: 'eventForm', ...(over ? { copyOf: event } : { record }) })}
      >
        {action}
      </Button>
    </Group>
  );
}
