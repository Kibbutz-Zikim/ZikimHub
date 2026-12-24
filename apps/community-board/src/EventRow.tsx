import { useAppT, useSettings } from '@zikim/sdk';
import { Badge, Box, Group, Stack, Text } from '@zikim/ui';
import { AUDIENCES, EVENT_TYPES, type BoardEvent, type EventType } from './data';
import { useBoardFormat } from './hooks';
import { ExampleBadge } from './parts';
import { daysOf, repeats, type Upcoming } from './schedule';
import type { Moment } from './time';

/** The strong colour that goes with a type's light fill. */
export const edgeOf = (type: EventType) =>
  `var(--mantine-color-${EVENT_TYPES[type].edge.replace('.', '-')})`;

/** What kind of event it is: colour, emoji and name together. */
export function TypeLabel({ type }: { type: EventType }) {
  const { t } = useAppT();
  return (
    <Box
      component="span"
      bg={EVENT_TYPES[type].fill}
      px="sm"
      py={2}
      fz="sm"
      fw={600}
      style={{ borderRadius: 'var(--mantine-radius-xl)', border: `1px solid ${edgeOf(type)}` }}
    >
      {`${EVENT_TYPES[type].emoji} ${t(`types.${type}`)}`}
    </Box>
  );
}

export function useAudienceText() {
  const { t } = useAppT();
  return ({ audiences }: BoardEvent) =>
    audiences.length === 0
      ? `👋 ${t('audiences.everyone')}`
      : audiences
          .map((audience) => `${AUDIENCES[audience]} ${t(`audiences.${audience}`)}`)
          .join(' · ');
}

/** "Every Sunday" or "3 dates", for an event that repeats. */
export function useRepeatText() {
  const { t } = useAppT();
  const format = useBoardFormat();
  return (event: BoardEvent) =>
    event.weekly
      ? t('events.weekly', { day: format.weekday(event.day) })
      : t('events.dates', { number: daysOf(event).length });
}

/** What someone asked for: to come, or only to hear about it. */
export type Mine = 'signedUp' | 'following' | null;

/** One event in a list. The whole card opens it. */
export function EventRow({
  item: { record, when },
  now,
  mine,
  showDay,
  onOpen,
}: {
  item: Upcoming;
  now: Moment;
  mine: Mine;
  /** Not needed under a heading that already says which day it is. */
  showDay: boolean;
  onOpen: () => void;
}) {
  const { t } = useAppT();
  const { contrast } = useSettings();
  const format = useBoardFormat();
  const audienceText = useAudienceText();
  const repeatText = useRepeatText();
  const event = record.data;
  return (
    <Box
      component="button"
      type="button"
      onClick={onOpen}
      w="100%"
      p="md"
      bg={EVENT_TYPES[event.type].fill}
      c="inherit"
      ta="start"
      fz="md"
      style={{
        cursor: 'pointer',
        font: 'inherit',
        border: contrast === 'high' ? `1px solid ${edgeOf(event.type)}` : 0,
        borderInlineStart: `6px solid ${edgeOf(event.type)}`,
        borderRadius: 'var(--mantine-radius-md)',
        overflowWrap: 'anywhere',
      }}
    >
      <Stack gap={4} align="flex-start">
        <Group gap="xs">
          {showDay && <Text fw={600}>{format.dayName(when.day, now.day)}</Text>}
          <Text fw={600}>
            <bdi dir="ltr">{format.times(event)}</bdi>
          </Text>
          {when.cancelled && (
            <Badge size="lg" color="red.9">
              {t('events.cancelled')}
            </Badge>
          )}
          {mine && (
            <Badge size="lg" color="green.9" variant="outline">
              {t(`events.${mine}`)}
            </Badge>
          )}
          {event.example && <ExampleBadge />}
        </Group>
        <Text fw={600} fz="lg" dir="auto" td={when.cancelled ? 'line-through' : undefined}>
          {event.title}
        </Text>
        {when.cancelled && event.reasons[when.day] && (
          <Text dir="auto">{event.reasons[when.day]}</Text>
        )}
        <Group gap="xs" style={{ rowGap: 4 }}>
          <Text fz="sm">{`${EVENT_TYPES[event.type].emoji} ${t(`types.${event.type}`)}`}</Text>
          <Text fz="sm">{audienceText(event)}</Text>
          {event.place && <Text fz="sm">{`📍 ${event.place}`}</Text>}
          {repeats(event) && <Text fz="sm">{repeatText(event)}</Text>}
        </Group>
        <Text fw={600} c="zikim.8" td="underline">
          {t('events.open')}
        </Text>
      </Stack>
    </Box>
  );
}
