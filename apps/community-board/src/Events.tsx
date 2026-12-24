import { useAppT, type AppRecord } from '@zikim/sdk';
import {
  Button,
  Section,
  SegmentedControl,
  Select,
  SimpleGrid,
  Stack,
  StateMessage,
  Title,
} from '@zikim/ui';
import { AUDIENCES, EVENT_TYPES, type Audience, type BoardEvent, type EventType } from './data';
import { CategoryButtons, type Category } from './Categories';
import { EventRow, type Mine } from './EventRow';
import type { BoardData } from './hooks';
import { Loaded } from './parts';
import { groupEvents, matches, type Upcoming } from './schedule';
import { Week } from './Week';
import { isSignedUp } from './whatsNew';

/** How the events are being looked at; kept while an event is open. */
export type Browse = {
  mode: 'list' | 'calendar';
  type: EventType | null;
  audience: Audience | null;
  /** The choices of category and audience are open. */
  filter: boolean;
  /** Any day of the week being shown; empty for this week. */
  day: string;
  /** The list shows everything, not only the first few. */
  all: boolean;
};
/** How many events the list shows at first. */
const FIRST = 6;
/** Stands for no category or audience in the drop-down lists, which can't hold an empty value. */
const ALL = 'all';

export function Events({
  data,
  browse,
  onBrowse,
  onOpen,
  onSubscriptions,
}: {
  data: BoardData;
  browse: Browse;
  onBrowse: (changes: Partial<Browse>) => void;
  onOpen: (record: AppRecord<BoardEvent>, day: string) => void;
  onSubscriptions: () => void;
}) {
  const { t } = useAppT();
  const { events: state, now, follows } = data;
  const records: AppRecord<BoardEvent>[] = state.records.filter((record) =>
    matches(record.data, browse),
  );
  const { type, audience } = browse;
  /** The categories being looked at: a good moment to subscribe to them. */
  const categories: Category[] = [...(type ? [{ type }] : []), ...(audience ? [{ audience }] : [])];
  const filtered = categories.length > 0;
  const filtering = browse.filter || filtered;
  const mineOf = ({ record, when }: Upcoming): Mine => {
    if (isSignedUp(data.signups.records, record, when.day)) return 'signedUp';
    return follows.events.includes(record.id) ? 'following' : null;
  };
  const hasSubscriptions = [
    follows.types,
    follows.audiences,
    follows.events,
    data.signups.records,
  ].some((list) => list.length > 0);

  const row = (item: Upcoming, showDay: boolean) => (
    <EventRow
      key={`${item.record.id} ${item.when.day}`}
      item={item}
      now={now}
      mine={mineOf(item)}
      showDay={showDay}
      onOpen={() => onOpen(item.record, item.when.day)}
    />
  );

  const updates = (
    <Button variant="light" onClick={onSubscriptions}>
      {`🔔 ${t(hasSubscriptions ? 'subscriptions.title' : 'subscriptions.button')}`}
    </Button>
  );

  return (
    <Section title={t('events.title')} icon="📅">
      <Loaded state={state}>
        {state.records.length === 0 ? (
          <>
            <StateMessage icon="🌊" title={t('events.emptyTitle')} message={t('events.empty')} />
            {updates}
          </>
        ) : (
          <>
            <SegmentedControl
              fullWidth
              aria-label={t('events.view')}
              value={browse.mode}
              onChange={(mode) => onBrowse({ mode: mode as Browse['mode'] })}
              data={[
                { value: 'list', label: t('events.list') },
                { value: 'calendar', label: t('events.calendar') },
              ]}
            />
            <SimpleGrid cols={2} spacing="xs">
              <Button
                variant="light"
                aria-expanded={filtering}
                onClick={() => onBrowse({ filter: !filtering, type: null, audience: null })}
              >
                {t(
                  filtered
                    ? 'events.stopFilter'
                    : filtering
                      ? 'events.hideFilter'
                      : 'events.filter',
                )}
              </Button>
              {updates}
            </SimpleGrid>
            {filtering && (
              <SimpleGrid cols={{ base: 1, xs: 2 }}>
                <Select
                  label={t('events.filterType')}
                  allowDeselect={false}
                  value={browse.type ?? ALL}
                  onChange={(type) => onBrowse({ type: type === ALL ? null : (type as EventType) })}
                  data={[
                    { value: ALL, label: t('events.allTypes') },
                    ...(Object.keys(EVENT_TYPES) as EventType[]).map((type) => ({
                      value: type,
                      label: `${EVENT_TYPES[type].emoji} ${t(`types.${type}`)}`,
                    })),
                  ]}
                />
                <Select
                  label={t('events.filterAudience')}
                  allowDeselect={false}
                  value={browse.audience ?? ALL}
                  onChange={(audience) =>
                    onBrowse({ audience: audience === ALL ? null : (audience as Audience) })
                  }
                  data={[
                    { value: ALL, label: t('events.allAudiences') },
                    ...(Object.keys(AUDIENCES) as Audience[]).map((audience) => ({
                      value: audience,
                      label: `${AUDIENCES[audience]} ${t(`audiences.${audience}`)}`,
                    })),
                  ]}
                />
              </SimpleGrid>
            )}
            {filtered && <CategoryButtons categories={categories} data={data} />}
            {browse.mode === 'calendar' ? (
              <Week
                events={records}
                now={now}
                day={browse.day || now.day}
                onDay={(day) => onBrowse({ day })}
                mineOf={mineOf}
                onOpen={(item) => onOpen(item.record, item.when.day)}
              />
            ) : (
              <EventList
                items={groupEvents(records, now)}
                filtered={filtered}
                browse={browse}
                onBrowse={onBrowse}
                row={row}
              />
            )}
          </>
        )}
      </Loaded>
    </Section>
  );
}

function EventList({
  items,
  filtered,
  browse,
  onBrowse,
  row,
}: {
  items: ReturnType<typeof groupEvents>;
  filtered: boolean;
  browse: Browse;
  onBrowse: (changes: Partial<Browse>) => void;
  row: (item: Upcoming, showDay: boolean) => React.ReactNode;
}) {
  const { t } = useAppT();
  const all = [...items.today, ...items.week, ...items.later];
  const shown = new Set(browse.all ? all : all.slice(0, FIRST));
  if (all.length === 0) {
    return (
      <StateMessage
        icon="🌊"
        title={t(filtered ? 'events.noMatchTitle' : 'events.emptyTitle')}
        message={t(filtered ? 'events.noMatch' : 'events.empty')}
      />
    );
  }
  return (
    <>
      {(['today', 'week', 'later'] as const).map((name) => {
        const group = items[name].filter((item) => shown.has(item));
        return (
          group.length > 0 && (
            <Stack key={name} gap="sm">
              <Title order={3}>{t(`events.${name}`)}</Title>
              {group.map((item) => row(item, name !== 'today'))}
            </Stack>
          )
        );
      })}
      {all.length > shown.size && (
        <Button variant="default" onClick={() => onBrowse({ all: true })}>
          {t('events.showAll', { number: all.length })}
        </Button>
      )}
    </>
  );
}
