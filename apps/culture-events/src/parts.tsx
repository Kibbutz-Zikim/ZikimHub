/** Small pieces shared by the screens. */
import { useCallback, useEffect, useState } from 'react';
import { useAppT, useFormat, type AppRecord } from '@zikim/sdk';
import {
  Alert,
  Badge,
  Group,
  IconBubble,
  Select,
  Skeleton,
  Stack,
  StateMessage,
  Text,
  UserText,
} from '@zikim/ui';
import type { CultureEvent } from './data';
import { byWhen, dateKey, groupOf, type EventGroup } from './logic';

export type EventRecord = AppRecord<CultureEvent>;

export type EventList = {
  status: 'loading' | 'ready' | 'error';
  reload: () => void;
  full: boolean;
  list: EventRecord[];
};

/** Lines a borderless button's text up with the text around it, like the kit's back button. */
export const FLUSH = 'calc(var(--mantine-spacing-md) * -1)';

export const PLAIN_LIST = { listStyle: 'none' } as const;

export function useMoney() {
  const format = useFormat();
  return (agorot: number) => format.number(agorot / 100, { style: 'currency', currency: 'ILS' });
}

/** What one ticket costs: like `useMoney`, but a ticket that costs nothing says "Free". */
export function usePrice() {
  const money = useMoney();
  const { t } = useAppT();
  return (agorot: number) => (agorot === 0 ? t('common.free') : money(agorot));
}

/** "Thursday, 14 January at 20:30", in the reader's language. */
export function useEventWhen() {
  const format = useFormat();
  const { t } = useAppT();
  return ({ date, time }: CultureEvent) => {
    const at = new Date(`${date}T${time}`);
    return t('event.when', {
      date: format.date(at, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
      time: format.time(at),
    });
  };
}

/** Runs one save at a time and remembers whether it failed. */
export function useSaving() {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const run = useCallback(async (work: () => Promise<unknown>) => {
    setBusy(true);
    setFailed(false);
    try {
      await work();
      return true;
    } catch {
      setFailed(true);
      return false;
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, failed, run };
}

/** Keeps a name in its own direction inside a sentence, e.g. a Latin name in a Hebrew one. */
export const isolate = (name: string) => `\u2068${name}\u2069`;

export function SaveFailed() {
  const { t } = useAppT();
  return (
    <Alert color="red" variant="light" role="alert">
      <Text>{t('common.saveFailed')}</Text>
    </Alert>
  );
}

export function LoadFailed({ onRetry }: { onRetry: () => void }) {
  const { t } = useAppT();
  return (
    <StateMessage
      icon="⚠️"
      title={t('common.loadFailed')}
      message={t('common.loadFailedHint')}
      action={{ label: t('common.retry'), onClick: onRetry }}
    />
  );
}

/** Grey rows, only after 300 ms so quick loads don't flicker. */
export function LoadingRows() {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), 300);
    return () => clearTimeout(timer);
  }, []);
  if (!late) return null;
  return (
    <Stack gap="sm">
      <Skeleton h={72} />
      <Skeleton h={72} />
      <Skeleton h={72} />
    </Stack>
  );
}

/** Said when a list reached the most the SDK returns, so nothing goes missing silently. */
export function ListIsFull() {
  const { t } = useAppT();
  return (
    <Alert color="yellow" variant="light">
      <Text>{t('common.listFull')}</Text>
    </Alert>
  );
}

/** Said to a team member who may not see the hub's list of people. */
export function PeopleListClosed() {
  const { t } = useAppT();
  return (
    <Alert color="blue" variant="light" title={t('sell.listClosed')}>
      <Text>{t('sell.listClosedHint')}</Text>
    </Alert>
  );
}

/** Everything a person needs to know about one event: what, when, where, and what a ticket costs. */
export function EventDetails({
  event,
  withPrices = true,
}: {
  event: CultureEvent;
  withPrices?: boolean;
}) {
  const { t } = useAppT();
  const price = usePrice();
  const when = useEventWhen();
  return (
    <Stack gap="xs" style={{ overflowWrap: 'anywhere' }}>
      <Group gap="md" wrap="nowrap" miw={0}>
        <IconBubble size="md" color="sea">
          {event.emoji}
        </IconBubble>
        <Group gap="xs" miw={0}>
          <Text fw={700} fz="lg" lang={event.lang}>
            <bdi>{event.name}</bdi>
          </Text>
          {event.cancelled && <Badge variant="outline">{t('event.cancelled')}</Badge>}
        </Group>
      </Group>
      <Text fw={600}>{when(event)}</Text>
      {event.place && (
        <Text lang={event.lang}>
          <span aria-hidden>📍 </span>
          <bdi>{event.place}</bdi>
        </Text>
      )}
      {event.description && <UserText lang={event.lang}>{event.description}</UserText>}
      {withPrices && (
        <Stack gap={2} component="ul" m={0} p={0} style={PLAIN_LIST}>
          {event.ticketTypes.map((type) => (
            <Group key={type.id} component="li" justify="space-between" gap="xs">
              <Text c="dimmed" lang={event.lang}>
                <bdi>{type.name}</bdi>
              </Text>
              <Text c="dimmed">{price(type.priceAgorot)}</Text>
            </Group>
          ))}
        </Stack>
      )}
    </Stack>
  );
}

/** Every event, the next one first, then the latest ones that already happened or were cancelled. */
export function eventsByRelevance(list: EventRecord[]) {
  const today = dateKey(new Date());
  const ofGroup = (group: EventGroup) =>
    list.filter((event) => groupOf(event.data, today) === group).sort(byWhen);
  return [...ofGroup('upcoming'), ...ofGroup('past').reverse(), ...ofGroup('cancelled').reverse()];
}

/** Picks one event out of all of them, also past and cancelled ones. */
export function EventSelect({
  events,
  value,
  onChange,
}: {
  events: EventRecord[];
  value: string;
  onChange: (eventId: string | null) => void;
}) {
  const { t } = useAppT();
  return (
    <Select
      label={t('summary.event')}
      searchable
      allowDeselect={false}
      nothingFoundMessage={t('summary.noMatch')}
      data={events.map(({ id, data }) => ({
        value: id,
        label: t(data.cancelled ? 'summary.cancelledOption' : 'summary.option', {
          name: isolate(data.name),
          date: data.date.split('-').reverse().join('.'),
        }),
      }))}
      value={value}
      onChange={onChange}
    />
  );
}
