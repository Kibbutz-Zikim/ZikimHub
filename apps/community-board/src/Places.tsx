import { useState } from 'react';
import { useAppT, useCollection, type AppRecord } from '@zikim/sdk';
import {
  Badge,
  Box,
  Button,
  Divider,
  Group,
  IconBubble,
  Section,
  Stack,
  StateMessage,
  Text,
} from '@zikim/ui';
import { KINDS, PLACES, STALE_DAYS, type Place } from './data';
import { ExampleBadge, Loaded, Problem, RowButton } from './parts';
import { rangesOn, specialOn, statusOf, type Status } from './hours';
import { useBoardFormat, useIsManager, usePlaceName, useSaving } from './hooks';
import { addDays, daysBetween, type Moment } from './time';

type Records = {
  status: 'loading' | 'ready' | 'error';
  records: AppRecord<Place>[];
  reload: () => void;
};
type Edit = (record: AppRecord<Place>) => void;

export function Places({ state, now, onEdit }: { state: Records; now: Moment; onEdit: Edit }) {
  const { t } = useAppT();
  return (
    <Section title={t('places.title')} icon="🕒">
      <Loaded state={state}>
        {state.records.length === 0 ? (
          <StateMessage icon="🚪" title={t('places.emptyTitle')} message={t('places.empty')} />
        ) : (
          <Stack gap="lg">
            {state.records.map((record, index) => (
              <Stack key={record.id} gap="lg">
                {index > 0 && <Divider />}
                <PlaceRow record={record} now={now} onEdit={onEdit} onChanged={state.reload} />
              </Stack>
            ))}
          </Stack>
        )}
      </Loaded>
    </Section>
  );
}

function PlaceRow({
  record,
  now,
  onEdit,
  onChanged,
}: {
  record: AppRecord<Place>;
  now: Moment;
  onEdit: Edit;
  onChanged: () => void;
}) {
  const { t } = useAppT();
  const isManager = useIsManager();
  const nameOf = usePlaceName();
  const [showWeek, setShowWeek] = useState(false);

  const place = record.data;
  const status = statusOf(place, now);
  const today = specialOn(place, now.day);

  return (
    <Stack gap="sm">
      <Group gap="md" wrap="nowrap" align="flex-start">
        <IconBubble size="md">{KINDS[place.kind] ?? KINDS.other}</IconBubble>
        <Stack flex={1} gap={4} miw={0} style={{ overflowWrap: 'anywhere' }}>
          <Group gap="xs">
            <Text component="h3" m={0} fw={600} fz="lg">
              <bdi>{nameOf(place)}</bdi>
            </Text>
            <Badge
              size="lg"
              variant={status.open ? 'filled' : 'outline'}
              color={status.open ? 'zikim' : 'sand.8'}
            >
              {t(status.open ? 'places.open' : 'places.closed')}
            </Badge>
            {place.example && <ExampleBadge />}
          </Group>
          {today?.note && <Text dir="auto">{today.note}</Text>}
          <Group gap="xs" justify="space-between">
            <StatusText status={status} now={now} />
            <RowButton
              ms={0}
              px={0}
              style={{ textDecoration: 'underline' }}
              aria-expanded={showWeek}
              aria-label={`${t(showWeek ? 'places.hideWeek' : 'places.showWeek')}: ${nameOf(place)}`}
              onClick={() => setShowWeek((shown) => !shown)}
            >
              {t(showWeek ? 'places.hideWeek' : 'places.showWeek')}
            </RowButton>
          </Group>
          {isStale(place, now) && <Checked place={place} now={now} />}
        </Stack>
      </Group>
      {showWeek && place.note && <Text dir="auto">{place.note}</Text>}
      {showWeek && <NextDays place={place} now={now} />}
      {showWeek && !isStale(place, now) && <Checked place={place} now={now} />}
      {showWeek && isManager && (
        <PlaceTools record={record} now={now} onEdit={onEdit} onChanged={onChanged} />
      )}
    </Stack>
  );
}

const isStale = (place: Place, now: Moment) => daysBetween(place.confirmedOn, now.day) > STALE_DAYS;

/** When someone last checked the hours, with a warning when that is long ago. */
export function Checked({
  place,
  now,
  forManagers = false,
}: {
  place: Place;
  now: Moment;
  forManagers?: boolean;
}) {
  const { t } = useAppT();
  const format = useBoardFormat();
  const stale = isStale(place, now);
  const warning = forManagers ? 'places.staleManager' : 'places.stale';
  const when = format.daysAgo(place.confirmedOn, now.day);
  return (
    <Text c={stale ? undefined : 'dimmed'} fz="sm">
      {t(stale ? warning : 'places.confirmed', { when })}
    </Text>
  );
}

/** For managers: change the hours, or say that they are still right. */
export function PlaceTools({
  record,
  now,
  onEdit,
  onChanged,
}: {
  record: AppRecord<Place>;
  now: Moment;
  onEdit: Edit;
  onChanged: () => void;
}) {
  const { t } = useAppT();
  const nameOf = usePlaceName();
  const places = useCollection<Place>(PLACES);
  const { busy, failed, run } = useSaving();
  const place = record.data;

  async function confirm() {
    const next = { ...place, confirmedOn: now.day };
    if (await run(() => places.update(record.id, next))) onChanged();
  }

  return (
    <>
      <Group gap="xs">
        <Button
          variant="light"
          aria-label={`${t('places.edit')}: ${nameOf(place)}`}
          onClick={() => onEdit(record)}
        >
          {t('places.edit')}
        </Button>
        {place.confirmedOn !== now.day && (
          <Button
            variant="light"
            loading={busy}
            aria-label={`${t('places.confirm')}: ${nameOf(place)}`}
            onClick={() => void confirm()}
          >
            {t('places.confirm')}
          </Button>
        )}
      </Group>
      {failed && <Problem>{t('saveFailed')}</Problem>}
    </>
  );
}

function StatusText({ status, now }: { status: Status; now: Moment }) {
  const { t } = useAppT();
  const format = useBoardFormat();
  if (status.open) {
    if (!status.until) return null;
    return <Text>{t('places.until', { time: format.time(status.until.minute) })}</Text>;
  }
  if (!status.next) return <Text>{t('places.noHours')}</Text>;
  const time = format.time(status.next.minute);
  const days = daysBetween(now.day, status.next.day);
  if (days === 0) return <Text>{t('places.opensToday', { time })}</Text>;
  if (days === 1) return <Text>{t('places.opensTomorrow', { time })}</Text>;
  const day = days < 7 ? format.weekday(status.next.day) : format.longDate(status.next.day);
  return <Text>{t('places.opensOn', { day, time })}</Text>;
}

/** The coming seven days as they will really be, with special dates already applied. */
function NextDays({ place, now }: { place: Place; now: Moment }) {
  const { t } = useAppT();
  const format = useBoardFormat();
  return (
    <Box bg="sand.0" p="md" style={{ borderRadius: 'var(--mantine-radius-md)' }}>
      <Stack component="ul" gap="sm" m={0} p={0} style={{ listStyle: 'none' }}>
        {Array.from({ length: 7 }, (_, i) => addDays(now.day, i)).map((day) => {
          const ranges = rangesOn(place, day);
          const special = specialOn(place, day);
          return (
            <Group component="li" key={day} justify="space-between" align="flex-start" gap={4}>
              <Text fw={day === now.day ? 600 : 400}>{format.dayName(day, now.day)}</Text>
              <Stack gap={0} align="flex-end">
                {ranges.length === 0 && <Text>{t('places.closed')}</Text>}
                {ranges.map((r) => (
                  <Text key={r.from} fw={day === now.day ? 600 : 400}>
                    <bdi dir="ltr">{`${format.time(r.from)} – ${format.time(r.to)}`}</bdi>
                  </Text>
                ))}
                {special && (
                  <Text c="dimmed" fz="sm" dir="auto">
                    {special.note || t('places.special')}
                  </Text>
                )}
              </Stack>
            </Group>
          );
        })}
      </Stack>
    </Box>
  );
}
