import { useAppT } from '@zikim/sdk';
import { Alert, OptionCard, Select, SimpleGrid, Stack, Text, TextInput } from '@zikim/ui';
import type { Service } from './data';
import { useWhen, type ServiceTimes } from './hooks';
import { REVEAL } from './parts';
import {
  endOptions,
  freeSlots,
  longestBooking,
  overlapping,
  slotEnds,
  startOptions,
  type DayContext,
} from './rules';
import { dateOf, isDate, minutesBetween, nowInIsrael, type TimeRange } from './time';

/** What was picked so far. Empty text means not yet. */
export type Picked = { date: string; start: string; end: string };

/** Date, then hours or a slot, depending on the service. Only times that can be booked are offered. */
export function TimePicker({
  service,
  times,
  picked,
  onPick,
  ignoreId,
  error,
}: {
  service: Service;
  /** `null` while the day's bookings are loading. */
  times: ServiceTimes | null;
  picked: Picked;
  onPick: (picked: Picked) => void;
  ignoreId?: string;
  /** Shown at the first part that is still missing. */
  error?: string;
}) {
  const { t } = useAppT();
  const when = useWhen();
  const today = dateOf(nowInIsrael());
  return (
    <Stack gap="md">
      <TextInput
        type="date"
        label={t('pick.date')}
        description={isDate(picked.date) ? when.day(picked.date) : undefined}
        inputWrapperOrder={['label', 'input', 'description', 'error']}
        error={picked.date ? undefined : error}
        value={picked.date}
        min={service.bookableFrom && service.bookableFrom > today ? service.bookableFrom : today}
        max={service.bookableUntil ?? undefined}
        onChange={(e) => onPick({ date: e.currentTarget.value, start: '', end: '' })}
      />
      {picked.date && times && !times.complete && (
        <Alert color="red" variant="light" role="alert">
          <Text>{t('refusal.tooMany')}</Text>
        </Alert>
      )}
      {picked.date && times?.complete && (
        <Hours
          {...{ service, picked, onPick, error }}
          day={{ ...times, now: nowInIsrael(), ignoreId }}
        />
      )}
    </Stack>
  );
}

function Hours({
  service,
  picked,
  onPick,
  day,
  error,
}: {
  service: Service;
  picked: Picked;
  onPick: (picked: Picked) => void;
  day: DayContext;
  error?: string;
}) {
  const { t } = useAppT();
  const when = useWhen();
  const { date, start, end } = picked;
  const nothing = (
    <Alert variant="light" color="sunset" icon={<span aria-hidden>📆</span>}>
      <Text>{t('pick.nothing')}</Text>
    </Alert>
  );

  if (service.timeMode === 'slots') {
    const slots = freeSlots(service, date, day);
    if (slots.length === 0) return nothing;
    const several = longestBooking(service) >= 2 * service.slotMinutes;
    const ends = several && start ? slotEnds(service, date, start, day) : [];
    const title = t(several ? 'pick.start' : 'pick.slot');
    return (
      <>
        <div role="group" aria-label={title}>
          <Text fw={600} mb="xs">
            {title}
          </Text>
          <SimpleGrid cols={{ base: several ? 3 : 2, sm: several ? 6 : 4 }} spacing="sm">
            {slots.map((slot) => (
              <OptionCard
                key={slot.start}
                selected={slot.start === start}
                onClick={() => onPick({ date, ...slot })}
              >
                {several ? when.option(slot.start, date) : when.hours(slot)}
              </OptionCard>
            ))}
          </SimpleGrid>
          {error && !start && (
            <Text c="red.8" mt="xs" role="alert">
              {error}
            </Text>
          )}
        </div>
        {ends.length > 0 && (
          <div role="group" aria-label={t('pick.length')} key={start} {...REVEAL}>
            <Text fw={600} mb="xs">
              {t('pick.length')}
            </Text>
            <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="sm">
              {ends.map((time) => (
                <OptionCard
                  key={time}
                  selected={time === end}
                  onClick={() => onPick({ date, start, end: time })}
                >
                  <span>{when.length(minutesBetween(start, time))}</span>
                  <Text c="dimmed" fz="sm" span>
                    {when.hours({ start, end: time })}
                  </Text>
                </OptionCard>
              ))}
            </SimpleGrid>
          </div>
        )}
      </>
    );
  }

  const starts = startOptions(service, date, day);
  if (starts.length === 0) return nothing;
  const ends = start ? endOptions(service, date, start, day) : [];
  const options = (list: string[]) =>
    list.map((time) => ({ value: time, label: when.option(time, date) }));
  return (
    <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
      <Select
        label={t('pick.start')}
        placeholder={t('pick.choose')}
        data={options(starts)}
        value={starts.includes(start) ? start : null}
        error={start ? undefined : error}
        allowDeselect={false}
        onChange={(value) => onPick({ date, start: value ?? '', end: '' })}
      />
      <Select
        label={t('pick.end')}
        placeholder={t(start ? 'pick.choose' : 'pick.startFirst')}
        disabled={!start}
        data={options(ends)}
        value={ends.includes(end) ? end : null}
        error={start && !end ? error : undefined}
        allowDeselect={false}
        onChange={(value) => onPick({ date, start, end: value ?? '' })}
      />
    </SimpleGrid>
  );
}

/** Someone else is waiting for the same time. It doesn't stop anyone; it's good to know. */
export function PendingWarning({
  times,
  range,
  ignoreId,
  text,
}: {
  times: ServiceTimes;
  range: TimeRange;
  ignoreId?: string;
  text: string;
}) {
  if (overlapping(times.bookings, range, 'pending', ignoreId).length === 0) return null;
  return (
    <Alert variant="light" color="sunset" icon={<span aria-hidden>⏳</span>}>
      <Text>{text}</Text>
    </Alert>
  );
}
