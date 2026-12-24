import { useCallback, useState } from 'react';
import { useAppT, useFormat } from '@zikim/sdk';
import { Card, Group, PageHeader, Stack, StateMessage, Text, Title, UserText } from '@zikim/ui';
import { cancelMyBooking, type Refusal } from '../actions';
import { checkApprovals } from '../approvals';
import { isBooking, isBookingDetails, type BookingDetails, type BookingRecord } from '../data';
import { useLoad } from '../hooks';
import type { ScreenProps } from '../index';
import {
  ConfirmButton,
  Fact,
  Loaded,
  MovedNotice,
  Phone,
  RefusalAlert,
  StatusBadge,
  When,
  isolate,
} from '../parts';
import { canResidentCancel } from '../rules';
import { LIST_LIMIT } from '../store';
import { nowInIsrael } from '../time';

export function MyBookings({ context, services, go, onBack }: ScreenProps) {
  const { t } = useAppT();
  const { store } = context;
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const mine = useLoad(
    useCallback(async () => {
      const options = { mine: true, limit: LIST_LIMIT };
      const [bookings, details] = await Promise.all([
        store.bookings.list(options),
        store.details.list(options),
      ]);
      const checked = await checkApprovals(
        store,
        services,
        bookings.filter((b) => isBooking(b.data)),
      );
      return {
        bookings: checked.records,
        details: new Map(
          details.filter((d) => isBookingDetails(d.data)).map((d) => [d.id, d.data]),
        ),
      };
    }, [store, services]),
  );

  async function cancel(id: string) {
    const result = await cancelMyBooking(context, id);
    setRefusal(result.ok ? null : result);
    mine.reload();
  }

  return (
    <Stack gap="xl">
      <PageHeader title={t('mine.title')} onBack={onBack} />
      <RefusalAlert refusal={refusal} />
      <Loaded load={mine}>
        {({ bookings, details }) => {
          const now = nowInIsrael();
          const byStart = [...bookings].sort((a, b) => a.data.start.localeCompare(b.data.start));
          // What still stands comes first; declined and cancelled ones follow, so the answer is seen.
          const ahead = byStart.filter((b) => b.data.end > now);
          const stands = ({ data }: BookingRecord) =>
            data.status === 'pending' || data.status === 'approved';
          const upcoming = [...ahead.filter(stands), ...ahead.filter((b) => !stands(b))];
          const past = byStart.filter((b) => b.data.end <= now).reverse();
          if (bookings.length === 0) {
            return (
              <StateMessage
                icon="🗓️"
                title={t('mine.emptyTitle')}
                message={t('mine.emptyMessage')}
                action={{ label: t('home.choose'), onClick: () => go({ name: 'home' }) }}
              />
            );
          }
          return (
            <>
              {(
                [
                  ['upcoming', upcoming],
                  ['past', past],
                ] as const
              ).map(([key, list]) => (
                <Stack key={key} gap="md">
                  <Title order={2}>{t(`mine.${key}`)}</Title>
                  {list.length === 0 && <Text c="dimmed">{t(`mine.no_${key}`)}</Text>}
                  {list.map((booking) => {
                    const service = services.find((s) => s.id === booking.data.serviceId)?.data;
                    return (
                      <MyBooking
                        key={booking.id}
                        booking={booking}
                        name={service ? `${service.icon} ${isolate(service.name)}` : t('mine.gone')}
                        details={details.get(booking.data.detailsId)}
                        onCancel={() => cancel(booking.id)}
                      />
                    );
                  })}
                </Stack>
              ))}
            </>
          );
        }}
      </Loaded>
    </Stack>
  );
}

function MyBooking({
  booking,
  name,
  details,
  onCancel,
}: {
  booking: BookingRecord;
  name: string;
  details?: BookingDetails;
  onCancel: () => Promise<void>;
}) {
  const { t } = useAppT();
  const format = useFormat();
  const canCancel = canResidentCancel(booking, nowInIsrael());
  return (
    <Card>
      <Stack gap="md">
        <Group justify="space-between" gap="xs">
          <Title order={3}>{name}</Title>
          <StatusBadge booking={booking.data} />
        </Group>
        <When {...booking.data} />
        <MovedNotice booking={booking.data} />
        {details?.managerNote && (
          <Fact label={t('field.note')}>
            <UserText lang={details.noteLang}>{details.managerNote}</UserText>
          </Fact>
        )}
        {details?.eventType && (
          <Fact label={t('field.eventType')}>
            <UserText lang={details.lang}>{details.eventType}</UserText>
          </Fact>
        )}
        {details?.participants != null && (
          <Fact label={t('field.participants')}>{format.number(details.participants)}</Fact>
        )}
        {details?.phone && (
          <Fact label={t('field.phone')}>
            <Phone number={details.phone} />
          </Fact>
        )}
        {canCancel && (
          <div>
            <ConfirmButton
              label={t('cancel.button')}
              title={t('cancel.title')}
              keep={t('cancel.keep')}
              message={
                <>
                  <Text fw={600}>{name}</Text>
                  <When {...booking.data} />
                  <Text>{t('cancel.message')}</Text>
                </>
              }
              onConfirm={onCancel}
            />
          </div>
        )}
      </Stack>
    </Card>
  );
}
