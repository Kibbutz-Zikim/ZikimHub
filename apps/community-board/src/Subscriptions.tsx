import { useAppT, type AppRecord } from '@zikim/sdk';
import { Button, OptionCard, Page, PageHeader, Section, SimpleGrid, Stack, Text } from '@zikim/ui';
import { FillCalendar } from './AddToCalendar';
import { CalendarChoice } from './CalendarChoice';
import { toggled, useCategoryName, type Category } from './Categories';
import {
  AUDIENCES,
  EVENT_TYPES,
  type Audience,
  type BoardEvent,
  type EventType,
  type Follows,
} from './data';
import { useCardColumns } from './forms';
import { useBoardFormat, useSaving, type BoardData } from './hooks';
import { entriesOf, myItems } from './myCalendar';
import { Loaded, Problem } from './parts';
import { nextExcept } from './schedule';
import { openCalendarFile } from './shared-candidate/calendarFile';
import { dayOf } from './whatsNew';

/** Everything someone gets news about: single events, categories, and their calendar. Saved as they press. */
export function Subscriptions({
  data,
  backLabel,
  onBack,
  onOpen,
}: {
  data: BoardData;
  backLabel?: string;
  onBack: () => void;
  onOpen: (record: AppRecord<BoardEvent>, day: string) => void;
}) {
  const { t } = useAppT();
  const name = useCategoryName();
  const format = useBoardFormat();
  const cardColumns = useCardColumns();
  const { follows, choose, events, signups, now } = data;
  const { failed, run } = useSaving();
  const change = (changes: (current: Follows) => Partial<Follows>) =>
    void run(() => choose(changes));

  const card = (category: Category, selected: boolean, onClick: () => void) => (
    <OptionCard key={name(category)} selected={selected} onClick={onClick}>
      {name(category)}
    </OptionCard>
  );
  const single = events.records
    .flatMap((record) => {
      const mine = signups.records.filter((signup) => signup.data.eventId === record.id);
      if (mine.length === 0 && !follows.events.includes(record.id)) return [];
      const days = mine.filter(({ data }) => data.day).map(({ data }) => dayOf(data, record.data));
      const except = mine.find(({ data }) => !data.day)?.data.except ?? [];
      const [day = nextExcept(record.data, now, except)?.day] = days
        .filter((day): day is string => day !== null && day >= now.day)
        .sort();
      return day ? [{ record, day }] : [];
    })
    .sort((a, b) => a.day.localeCompare(b.day));

  /** Everything they are subscribed to now, for a file that never arrived or a new phone. */
  const all = myItems(events.records, signups.records, follows, now).flatMap((item) =>
    entriesOf(item, follows.remind, now),
  );

  return (
    <Page>
      <PageHeader
        title={t('subscriptions.title')}
        description={t('subscriptions.help')}
        onBack={onBack}
        backLabel={backLabel}
      />
      <Loaded state={data.personal}>
        {single.length > 0 && (
          <Section title={t('subscriptions.events')} icon="🙋">
            <Stack gap="xs">
              {single.map(({ record, day }) => (
                <Button key={record.id} variant="default" onClick={() => onOpen(record, day)}>
                  {`${EVENT_TYPES[record.data.type].emoji} ${record.data.title} · ${format.dayName(day, now.day)}`}
                </Button>
              ))}
            </Stack>
          </Section>
        )}
        <Section title={t('subscriptions.types')} icon="🎈">
          <SimpleGrid cols={cardColumns}>
            {(Object.keys(EVENT_TYPES) as EventType[]).map((type) =>
              card({ type }, follows.types.includes(type), () =>
                change(({ types }) => ({ types: toggled(types, type) })),
              ),
            )}
          </SimpleGrid>
        </Section>
        <Section title={t('subscriptions.audiences')} icon="🏡">
          <SimpleGrid cols={cardColumns}>
            {(Object.keys(AUDIENCES) as Audience[]).map((audience) =>
              card({ audience }, follows.audiences.includes(audience), () =>
                change(({ audiences }) => ({ audiences: toggled(audiences, audience) })),
              ),
            )}
          </SimpleGrid>
          <Text c="dimmed" fz="sm">
            {t('subscriptions.privacy')}
          </Text>
        </Section>
        {failed && <Problem>{t('saveFailed')}</Problem>}
        <Section title={t('subscriptions.calendar')} icon="📲">
          <CalendarChoice value={follows} onChange={(choice) => change(() => choice)} />
          <FillCalendar data={data} />
          {all.length > 0 && data.missing.length === 0 && (
            <Stack gap={4}>
              <Button variant="default" onClick={() => openCalendarFile(all)}>
                {t('subscriptions.again')}
              </Button>
              <Text c="dimmed" fz="sm">
                {t('subscriptions.againHelp')}
              </Text>
            </Stack>
          )}
        </Section>
        <Button onClick={onBack}>{t('subscriptions.done')}</Button>
      </Loaded>
    </Page>
  );
}
