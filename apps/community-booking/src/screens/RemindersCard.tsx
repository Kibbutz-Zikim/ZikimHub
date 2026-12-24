import { useCallback } from 'react';
import { useAppT } from '@zikim/sdk';
import { Button, Group, Section, Stack, Text } from '@zikim/ui';
import type { ServiceRecord } from '../data';
import { useLoad, useWhen } from '../hooks';
import type { ScreenProps } from '../index';
import { isolate } from '../parts';
import { loadReminders } from '../reminders';

/** Requests waiting for an answer, and bookings today and tomorrow. Nothing to say, nothing shown. */
export function RemindersCard({ context, services, go }: Omit<ScreenProps, 'onBack'>) {
  const { t } = useAppT();
  const when = useWhen();
  const load = useLoad(useCallback(() => loadReminders(context, services), [context, services]));
  const nameOf = (service?: ServiceRecord) =>
    service ? `${service.data.icon} ${isolate(service.data.name)}` : t('mine.gone');

  if (load.status === 'error') {
    return (
      <Section title={t('reminders.title')} icon="🔔">
        <Text>{t('reminders.failed')}</Text>
        <div>
          <Button variant="light" onClick={load.reload}>
            {t('error.retry')}
          </Button>
        </div>
      </Section>
    );
  }
  // The rest of the screen works without it, so it simply appears when ready.
  if (!load.data) return null;
  const { waiting, managed, mine } = load.data;
  if (waiting.length + managed.length + mine.length === 0) return null;

  const row = (
    key: string,
    title: string,
    text: string,
    button?: { text: string; open: () => void },
  ) => (
    <Group key={key} component="li" justify="space-between" gap="sm">
      <div>
        <Text fw={600}>{title}</Text>
        <Text>{text}</Text>
      </div>
      {button && (
        <Button
          variant="light"
          aria-label={`${button.text}: ${title}, ${text}`}
          onClick={button.open}
        >
          {button.text}
        </Button>
      )}
    </Group>
  );

  return (
    <Section title={t('reminders.title')} icon="🔔">
      <Stack gap="lg" component="ul" p={0} m={0} style={{ listStyle: 'none' }}>
        {/* "My bookings" is right above, so these need no button. */}
        {mine.map(({ booking, day }) =>
          row(
            booking.id,
            nameOf(services.find((s) => s.id === booking.data.serviceId)),
            t(`reminders.mine.${day}`, { hours: when.hours(booking.data) }),
          ),
        )}
        {waiting.map(({ service, count }) =>
          row(`waiting-${service.id}`, nameOf(service), t('reminders.waiting', { count }), {
            text: t('reminders.answer'),
            open: () => go({ name: 'manage', serviceId: service.id }),
          }),
        )}
        {managed.map(({ service, day, date, count }) =>
          row(`${day}-${service.id}`, nameOf(service), t(`reminders.managed.${day}`, { count }), {
            text: t('reminders.calendar'),
            open: () => go({ name: 'manage', serviceId: service.id, tab: 'calendar', date }),
          }),
        )}
      </Stack>
    </Section>
  );
}
