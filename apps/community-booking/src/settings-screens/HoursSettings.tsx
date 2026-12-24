import { useState, type FormEvent } from 'react';
import { useAppT, useFormat, useSettings } from '@zikim/sdk';
import { Alert, Button, Divider, Section, SimpleGrid, Stack, Switch, Text } from '@zikim/ui';
import type { DayHours } from '../data';
import { overlappingDay } from '../rules';
import { updateService } from '../settings';
import { addDays, toUtcDate } from '../time';
import { ClockSelect, DateField, closingTimes, dayTimes } from './fields';
import type { SettingsProps } from './SettingsScreen';
import { useSave } from './useSave';

/** Any Sunday: only used to name the days of the week. */
const SUNDAY = '2026-01-04';
const USUAL = { open: '08:00', close: '22:00' };

export function HoursSettings({ context, service, onChanged }: SettingsProps) {
  const { t } = useAppT();
  const format = useFormat();
  const { textSize } = useSettings();
  const [weekly, setWeekly] = useState(service.data.weekly);
  const [from, setFrom] = useState(service.data.bookableFrom ?? '');
  const [until, setUntil] = useState(service.data.bookableUntil ?? '');
  const { busy, save, clear, messages } = useSave(onChanged);
  const dayName = (day: number) =>
    format.date(toUtcDate(addDays(SUNDAY, day)), { weekday: 'long', timeZone: 'UTC' });

  const setDay = (day: number, hours: DayHours) => {
    setWeekly((old) => old.map((now, i) => (i === day ? hours : now)));
    clear();
  };
  const clash = overlappingDay(weekly);
  const wrongDates = from !== '' && until !== '' && until < from;
  const first = weekly.find((hours) => hours !== null);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (clash >= 0 || wrongDates) return;
    void save((accepted) =>
      updateService(
        context,
        service.id,
        { weekly, bookableFrom: from || null, bookableUntil: until || null },
        accepted,
      ),
    );
  }

  return (
    <form noValidate onSubmit={submit}>
      <Stack gap="xl">
        <Section title={t('settings.hours.week')} icon="🕐">
          {weekly.map((hours, day) => (
            <Stack key={day} gap="sm" role="group" aria-label={dayName(day)}>
              {day > 0 && <Divider />}
              <Switch
                size="md"
                label={dayName(day)}
                description={hours ? undefined : t('day.closed')}
                checked={hours !== null}
                onChange={(e) => setDay(day, e.currentTarget.checked ? (first ?? USUAL) : null)}
              />
              {hours && (
                <SimpleGrid cols={{ base: textSize === 'normal' ? 2 : 1, sm: 2 }} spacing="sm">
                  <ClockSelect
                    label={t('settings.hours.open')}
                    times={dayTimes}
                    value={hours.open}
                    onChange={(open) => setDay(day, { ...hours, open })}
                  />
                  <ClockSelect
                    label={t('settings.hours.close')}
                    times={closingTimes(hours.open)}
                    value={hours.close}
                    onChange={(close) => setDay(day, { ...hours, close })}
                  />
                </SimpleGrid>
              )}
              {day === clash && (
                <Alert color="red" variant="light" role="alert">
                  <Text>{t('settings.hours.clash')}</Text>
                </Alert>
              )}
              {day === 0 && hours && (
                <div>
                  <Button
                    variant="light"
                    onClick={() => {
                      setWeekly((old) => old.map(() => hours));
                      clear();
                    }}
                  >
                    {t('settings.hours.copy')}
                  </Button>
                </div>
              )}
            </Stack>
          ))}
        </Section>
        <Section title={t('settings.hours.dates')} icon="📆">
          <Text c="dimmed">{t('settings.hours.datesHint')}</Text>
          <DateField
            label={t('settings.hours.from')}
            value={from}
            clearable
            onChange={(value) => {
              setFrom(value);
              clear();
            }}
          />
          <DateField
            label={t('settings.hours.until')}
            value={until}
            min={from || undefined}
            clearable
            error={wrongDates ? t('settings.wrongDates') : undefined}
            onChange={(value) => {
              setUntil(value);
              clear();
            }}
          />
        </Section>
        {messages}
        <Button type="submit" loading={busy}>
          {t('settings.save')}
        </Button>
      </Stack>
    </form>
  );
}
