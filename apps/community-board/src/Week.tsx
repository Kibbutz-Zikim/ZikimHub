import { useAppT, useSettings, type AppRecord } from '@zikim/sdk';
import { Box, Button, Group, SimpleGrid, Stack, Text, Title } from '@zikim/ui';
import { EVENT_TYPES, type BoardEvent, type EventType } from './data';
import { TypeLabel, edgeOf, type Mine } from './EventRow';
import { useBoardFormat } from './hooks';
import { startOfWeek, weekOf, type Upcoming, type WeekDay } from './schedule';
import { addDays, type Moment } from './time';

/**
 * One week of events, short enough to take in at a glance. On a phone each day is a row; on a wide
 * screen the days stand side by side.
 */
export function Week({
  events,
  now,
  day,
  onDay,
  mineOf,
  onOpen,
}: {
  events: AppRecord<BoardEvent>[];
  now: Moment;
  /** Any day of the week to show. */
  day: string;
  onDay: (day: string) => void;
  mineOf: (item: Upcoming) => Mine;
  onOpen: (item: Upcoming) => void;
}) {
  const { t } = useAppT();
  const { textSize } = useSettings();
  const format = useBoardFormat();
  const days = weekOf(events, day);
  const sunday = startOfWeek(day);
  const thisWeek = sunday === startOfWeek(now.day);
  const types = (Object.keys(EVENT_TYPES) as EventType[]).filter((type) =>
    days.some((d) => d.events.some(({ record }) => record.data.type === type)),
  );
  const wide = textSize !== 'xlarge';

  return (
    <Stack gap="md">
      <Title order={3} ta="center" aria-live="polite">
        {t('calendar.week', {
          from: format.shortDate(sunday),
          until: format.shortDate(addDays(sunday, 6)),
        })}
      </Title>
      <SimpleGrid cols={2} spacing="xs">
        <Button variant="light" onClick={() => onDay(addDays(sunday, -7))}>
          {t('calendar.previous')}
        </Button>
        <Button variant="light" onClick={() => onDay(addDays(sunday, 7))}>
          {t('calendar.next')}
        </Button>
      </SimpleGrid>
      {!thisWeek && (
        <Button variant="subtle" onClick={() => onDay(now.day)}>
          {t('calendar.thisWeek')}
        </Button>
      )}
      <SimpleGrid cols={wide ? { base: 1, md: 7 } : 1} spacing={4} verticalSpacing={4}>
        {days.map((d) => (
          <Day key={d.day} day={d} now={now} wide={wide} mineOf={mineOf} onOpen={onOpen} />
        ))}
      </SimpleGrid>
      {types.length > 0 && (
        <Group gap="xs" role="group" aria-label={t('calendar.legend')}>
          {types.map((type) => (
            <TypeLabel key={type} type={type} />
          ))}
        </Group>
      )}
    </Stack>
  );
}

function Day({
  day: { day, events },
  now,
  wide,
  mineOf,
  onOpen,
}: {
  day: WeekDay;
  now: Moment;
  wide: boolean;
  mineOf: (item: Upcoming) => Mine;
  onOpen: (item: Upcoming) => void;
}) {
  const { t } = useAppT();
  const { contrast } = useSettings();
  const format = useBoardFormat();
  const today = day === now.day;
  /** On a phone, the days of this week that already were would only push today down. */
  const past = day < now.day && startOfWeek(day) === startOfWeek(now.day);
  return (
    <Box
      role="group"
      aria-label={[format.longDate(day), ...(today ? [t('day.today')] : [])].join(', ')}
      display={wide ? { base: past ? 'none' : 'flex', md: 'block' } : past ? 'none' : 'flex'}
      p={4}
      bg={today ? 'zikim.0' : undefined}
      style={{
        gap: 'var(--mantine-spacing-xs)',
        borderRadius: 'var(--mantine-radius-md)',
        border: today
          ? '2px solid var(--mantine-color-zikim-7)'
          : `1px solid var(--mantine-color-sand-${contrast === 'high' ? 8 : 2})`,
      }}
    >
      <Group
        w={wide ? { base: '4rem', md: '100%' } : '4rem'}
        mih={28}
        gap={4}
        justify="center"
        wrap="nowrap"
        flex="none"
        style={{ alignSelf: events.length > 0 ? 'flex-start' : 'center' }}
        aria-hidden
      >
        <Text fz="sm" fw={600} c={today ? 'zikim.8' : 'dimmed'}>
          {today ? t('day.today') : format.shortWeekday(day)}
        </Text>
        <Text fw={today ? 700 : 500}>{format.dayNumber(day)}</Text>
      </Group>
      <Stack gap={4} flex={1} miw={0} justify="center">
        {events.length === 0 && (
          <Text c="dimmed" fz="sm" ta={wide ? { base: 'start', md: 'center' } : 'start'}>
            {t('calendar.none')}
          </Text>
        )}
        {events.map((item) => (
          <WeekEvent
            key={item.record.id}
            item={item}
            mine={mineOf(item)}
            onOpen={() => onOpen(item)}
          />
        ))}
      </Stack>
    </Box>
  );
}

function WeekEvent({
  item: { record, when },
  mine,
  onOpen,
}: {
  item: Upcoming;
  mine: Mine;
  onOpen: () => void;
}) {
  const { t } = useAppT();
  const { contrast } = useSettings();
  const format = useBoardFormat();
  const { title, type, from, place } = record.data;
  const status = [
    ...(when.cancelled ? [t('events.cancelled')] : []),
    ...(mine ? [t(`events.${mine}`)] : []),
  ].join(' · ');
  return (
    <Box
      component="button"
      type="button"
      onClick={onOpen}
      w="100%"
      mih={48}
      px="xs"
      py={4}
      bg={EVENT_TYPES[type].fill}
      c="inherit"
      ta="start"
      style={{
        cursor: 'pointer',
        font: 'inherit',
        border: contrast === 'high' ? `1px solid ${edgeOf(type)}` : 0,
        borderInlineStart: `4px solid ${edgeOf(type)}`,
        borderRadius: 'var(--mantine-radius-sm)',
        overflowWrap: 'anywhere',
      }}
    >
      <Text fz="sm" lh={1.35}>
        <Text span inherit fw={700}>
          <bdi dir="ltr">{format.time(from)}</bdi>
        </Text>
        {` ${EVENT_TYPES[type].emoji} `}
        <Text span inherit fw={600} td={when.cancelled ? 'line-through' : undefined}>
          <bdi>{title}</bdi>
        </Text>
      </Text>
      {place && !when.cancelled && (
        <Text fz="xs" lh={1.35}>
          {`📍 ${place}`}
        </Text>
      )}
      {status && (
        <Text fz="xs" lh={1.35} fw={700} c={when.cancelled ? 'red.9' : 'green.9'}>
          {status}
        </Text>
      )}
    </Box>
  );
}
