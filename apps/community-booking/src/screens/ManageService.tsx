import { useCallback, useState } from 'react';
import { useAppT, useFormat } from '@zikim/sdk';
import {
  Alert,
  Box,
  Button,
  Card,
  Group,
  PageHeader,
  Section,
  Stack,
  StateMessage,
  Tabs,
  Text,
  Title,
} from '@zikim/ui';
import { checkApprovals } from '../approvals';
import { isBooking, type BookingRecord, type ServiceRecord } from '../data';
import { useLoad, useServiceTimes, useWhen } from '../hooks';
import type { ScreenProps } from '../index';
import { CALENDAR_MARGIN, Loaded, StatusBadge, When, isolate } from '../parts';
import { isExpired, isUpcoming, overlaps } from '../rules';
import { MonthCalendar, type DayInfo } from '../shared-candidate/MonthCalendar';
import { listAll } from '../store';
import type { ManageTab } from '../view';
import { SettingsHome } from '../settings-screens/SettingsHome';
import { addDays, dateOf, monthOf, nowInIsrael } from '../time';

type Props = ScreenProps & { service: ServiceRecord };

/** For the service's manager only; `Screen` checks before opening it. */
export function ManageService({
  tab = 'list',
  date,
  onChanged,
  ...props
}: Props & { tab?: ManageTab; date?: string; onChanged: () => void }) {
  const { service, onBack } = props;
  const { t } = useAppT();
  return (
    <Stack gap="xl">
      <PageHeader
        title={`${service.data.icon} ${isolate(service.data.name)}`}
        description={t('manage.service')}
        onBack={onBack}
      />
      <Tabs defaultValue={tab} keepMounted={false}>
        <Tabs.List grow mb="lg">
          <Tabs.Tab value="list" mih={48}>
            <Text span>{t('manage.list')}</Text>
          </Tabs.Tab>
          <Tabs.Tab value="calendar" mih={48}>
            <Text span>{t('manage.calendar')}</Text>
          </Tabs.Tab>
          <Tabs.Tab value="settings" mih={48}>
            <Text span>{t('settings.title')}</Text>
          </Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="list">
          <Requests {...props} />
        </Tabs.Panel>
        <Tabs.Panel value="calendar">
          <BookingCalendar {...props} firstDate={date} />
        </Tabs.Panel>
        <Tabs.Panel value="settings">
          <SettingsHome {...props} onChanged={onChanged} />
        </Tabs.Panel>
      </Tabs>
    </Stack>
  );
}

function BookingRow({ booking, onOpen }: { booking: BookingRecord; onOpen: () => void }) {
  const { t } = useAppT();
  return (
    <Card padding="md">
      <Stack gap="sm">
        <Group justify="space-between" gap="xs">
          <Text fw={600} fz="lg">
            <bdi>{booking.ownerName ?? t('field.formerMember')}</bdi>
          </Text>
          <StatusBadge booking={booking.data} />
        </Group>
        <When {...booking.data} />
        <div>
          <Button variant="light" onClick={onOpen}>
            {t('manage.open')}
          </Button>
        </div>
      </Stack>
    </Card>
  );
}

function Requests({ context, service, go }: Props) {
  const { t } = useAppT();
  const { store } = context;
  const load = useLoad(
    useCallback(async () => {
      const lists = await Promise.all(
        (['pending', 'approved'] as const).map((status) =>
          listAll(store.bookings, isBooking, { where: { serviceId: service.id, status } }),
        ),
      );
      const checked = await checkApprovals(
        store,
        [service],
        lists.flatMap((list) => list.records),
      );
      return {
        records: checked.records,
        complete: checked.complete && lists.every((list) => list.complete),
      };
    }, [store, service]),
  );

  return (
    <Loaded load={load}>
      {({ records, complete }) => {
        const now = nowInIsrael();
        const sorted = [...records].sort((a, b) => a.data.start.localeCompare(b.data.start));
        const upcoming = sorted.filter((b) => isUpcoming(b.data, now));
        const groups = [
          ['pending', upcoming.filter((b) => b.data.status === 'pending')],
          ['approved', upcoming.filter((b) => b.data.status === 'approved')],
          ['expired', sorted.filter((b) => isExpired(b.data, now)).reverse()],
        ] as const;
        if (groups.every(([, list]) => list.length === 0)) {
          return (
            <StateMessage
              icon="🌤️"
              title={t('manage.noBookingsTitle')}
              message={t('manage.noBookingsMessage')}
            />
          );
        }
        return (
          <Stack gap="xl">
            {!complete && (
              <Alert color="red" variant="light">
                <Text>{t('refusal.tooMany')}</Text>
              </Alert>
            )}
            {groups.map(([key, list]) =>
              key === 'expired' && list.length === 0 ? null : (
                <Stack key={key} gap="md">
                  <Title order={2}>{t(`manage.group.${key}`)}</Title>
                  {list.length === 0 && <Text c="dimmed">{t(`manage.none.${key}`)}</Text>}
                  {list.map((booking) => (
                    <BookingRow
                      key={booking.id}
                      booking={booking}
                      onOpen={() =>
                        go({
                          name: 'manageBooking',
                          serviceId: service.id,
                          bookingId: booking.id,
                        })
                      }
                    />
                  ))}
                </Stack>
              ),
            )}
          </Stack>
        );
      }}
    </Loaded>
  );
}

function BookingCalendar({ context, service, go, firstDate }: Props & { firstDate?: string }) {
  const { t } = useAppT();
  const format = useFormat();
  const when = useWhen();
  const today = dateOf(nowInIsrael());
  const [date, setDate] = useState(firstDate ?? today);
  const [month, setMonth] = useState(monthOf(date));
  const times = useServiceTimes(context, service, month);

  const onDay = (day: string) =>
    (times.data?.bookings ?? [])
      .filter((b) => overlaps(b.data, { start: `${day}T00:00`, end: `${addDays(day, 1)}T00:00` }))
      .sort((a, b) => a.data.start.localeCompare(b.data.start));

  function dayInfo(day: string): DayInfo | null {
    if (!times.data) return null;
    const list = onDay(day);
    const pending = list.filter((b) => b.data.status === 'pending').length;
    const approved = list.length - pending;
    if (list.length === 0) return { label: '', description: t('manage.dayEmpty') };
    const parts = [
      ...(pending ? [`⏳ ${format.number(pending)}`] : []),
      ...(approved ? [`✅ ${format.number(approved)}`] : []),
    ];
    return {
      label: parts[0]!,
      mark: parts[1],
      description: t('manage.dayCounts', {
        pending: t('manage.countPending', { count: pending }),
        approved: t('manage.countApproved', { count: approved }),
      }),
      tone: pending ? 'busy' : 'good',
    };
  }

  const list = onDay(date);
  return (
    <Stack gap="xl">
      <Section title={t('manage.calendar')} icon="📅">
        {times.status === 'error' ? (
          <Loaded load={times}>{() => null}</Loaded>
        ) : (
          <>
            <Box mx={CALENDAR_MARGIN}>
              <MonthCalendar
                month={month}
                onMonthChange={(next) => {
                  setMonth(next);
                  setDate(next === monthOf(today) ? today : `${next}-01`);
                }}
                selected={date}
                onSelect={setDate}
                dayInfo={dayInfo}
                today={today}
                labels={{
                  previous: t('calendar.previous'),
                  next: t('calendar.next'),
                  today: t('calendar.today'),
                }}
              />
            </Box>
            <Text c="dimmed" fz="sm">
              {t('manage.legend')}
            </Text>
            {times.data && !times.data.complete && (
              <Alert color="red" variant="light">
                <Text>{t('refusal.tooMany')}</Text>
              </Alert>
            )}
          </>
        )}
      </Section>
      {times.data && times.status !== 'error' && (
        <Stack gap="md">
          <Title order={2}>{when.day(date)}</Title>
          {list.length === 0 && <Text c="dimmed">{t('manage.dayEmpty')}</Text>}
          {list.map((booking) => (
            <BookingRow
              key={booking.id}
              booking={booking}
              onOpen={() =>
                go({ name: 'manageBooking', serviceId: service.id, bookingId: booking.id })
              }
            />
          ))}
        </Stack>
      )}
    </Stack>
  );
}
