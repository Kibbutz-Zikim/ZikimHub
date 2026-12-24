import { useAppT, useCollection, type AppRecord } from '@zikim/sdk';
import { Badge, Box, Button, Group, Section, Stack, Text } from '@zikim/ui';
import { FillCalendar } from './AddToCalendar';
import { SIGNUPS, type BoardEvent, type Signup } from './data';
import { useBoardFormat, useSaving, type BoardData } from './hooks';
import { Problem } from './parts';
import type { Moment } from './time';
import type { News } from './whatsNew';

const COLORS = {
  removed: 'red.9',
  cancelled: 'red.9',
  changed: 'sunset.7',
  soon: 'zikim.7',
  new: 'teal.9',
} as const;

/** Changes, reminders and new events for this person. Only there when there is something to say. */
export function ForYou({
  news,
  data,
  onOpen,
}: {
  news: News[];
  data: BoardData;
  onOpen: (record: AppRecord<BoardEvent>, day: string) => void;
}) {
  const { t } = useAppT();
  const signups = useCollection<Signup>(SIGNUPS);
  const { busy, failed, run } = useSaving();
  const { now, follows, loaded, missing, inFile, choose } = data;
  if (news.length === 0 && missing.length === 0 && inFile === 0) return null;

  const latest = news.map((item) => item.at).reduce((a, b) => (a > b ? a : b), '');
  /** What isn't on the board any more, by event and day: hidden for good by letting go of it. */
  const gone = news.filter((item) => item.kind === 'removed' && !item.at).map((item) => item.id);
  const goneSignups = data.signups.records.filter(({ data }) =>
    gone.includes(`${data.eventId} ${data.day}`),
  );
  const hide = () =>
    run(async () => {
      await Promise.all(goneSignups.map(({ id }) => signups.remove(id)));
      // What they didn't want in their calendar isn't offered again.
      await choose(
        ({ seenAt, events }) => ({
          seenAt: latest > seenAt ? latest : seenAt,
          events: events.filter((id) => !gone.includes(`${id} `)),
        }),
        missing,
      );
      data.forgetFile();
      if (goneSignups.length > 0) data.signups.reload();
    });

  return (
    <Section title={t('forYou.title')} icon="🔔">
      {news.length > 0 && (
        <Stack gap="sm">
          {news.map((item) => (
            <NewsRow
              key={item.id}
              item={item}
              now={now}
              inCalendar={[item.record?.id, item.id.replace(' ', '-')].some(
                (key) => key && follows.added[key],
              )}
              onOpen={onOpen}
            />
          ))}
        </Stack>
      )}
      <FillCalendar data={data} />
      {(latest || missing.length > 0 || gone.length > 0 || inFile > 0) && (
        <Button
          variant={missing.length > 0 ? 'default' : 'light'}
          loading={busy}
          disabled={!loaded}
          onClick={() => void hide()}
        >
          {t('forYou.seen')}
        </Button>
      )}
      {failed && <Problem>{t('saveFailed')}</Problem>}
    </Section>
  );
}

function NewsRow({
  item: { kind, title, day, record, changes },
  now,
  inCalendar,
  onOpen,
}: {
  item: News;
  now: Moment;
  inCalendar: boolean;
  onOpen: (record: AppRecord<BoardEvent>, day: string) => void;
}) {
  const { t } = useAppT();
  const format = useBoardFormat();
  const content = (
    <Stack gap={4} align="flex-start">
      <Group gap="xs">
        <Badge size="lg" color={COLORS[kind]}>
          {t(`forYou.${kind}`)}
        </Badge>
        {day && <Text fw={600}>{format.dayName(day, now.day)}</Text>}
        {record && kind !== 'cancelled' && (
          <Text fw={600}>
            <bdi dir="ltr">{format.time(record.data.from)}</bdi>
          </Text>
        )}
      </Group>
      <Text fw={600} dir="auto">
        {title}
      </Text>
      {kind === 'cancelled' && record?.data.reasons[day] && (
        <Text dir="auto">{record.data.reasons[day]}</Text>
      )}
      {changes.map((change) => (
        <Text key={change}>
          {t(`forYou.changes.${change}`, { place: record?.data.place || '–' })}
        </Text>
      ))}
      {inCalendar &&
        (kind === 'cancelled' ||
          changes.some((change) => change === 'time' || change === 'dates')) && (
          <Text fz="sm">{t('forYou.inCalendar')}</Text>
        )}
    </Stack>
  );
  const look = {
    w: '100%',
    p: 'sm',
    bg: 'sand.0',
    style: { borderRadius: 'var(--mantine-radius-md)', overflowWrap: 'anywhere' },
  } as const;
  if (!record) return <Box {...look}>{content}</Box>;
  return (
    <Box
      {...look}
      component="button"
      type="button"
      c="inherit"
      ta="start"
      onClick={() => onOpen(record, day)}
      style={{
        ...look.style,
        cursor: 'pointer',
        font: 'inherit',
        border: '1px solid var(--mantine-color-sand-5)',
      }}
    >
      {content}
    </Box>
  );
}
