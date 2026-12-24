import { useCallback, useState } from 'react';
import { useAppT, useFormat, usePhoneNumbers, useSettings } from '@zikim/sdk';
import {
  Alert,
  Button,
  Group,
  PageHeader,
  Section,
  Stack,
  StateMessage,
  Text,
  Textarea,
  UserText,
} from '@zikim/ui';
import {
  approveBooking,
  cancelAsManager,
  readBooking,
  rejectBooking,
  rescheduleBooking,
  type ManagerOutcome,
  type Refusal,
} from '../actions';
import { isBookingDetails, type BookingRecord, type ServiceRecord } from '../data';
import { useLoad, useServiceTimes } from '../hooks';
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
  REVEAL,
  writing,
} from '../parts';
import { isExpired, isUpcoming } from '../rules';
import { PendingWarning, TimePicker, type Picked } from '../TimePicker';
import { dateOf, isDate, monthOf, nowInIsrael } from '../time';

type Action = 'approve' | 'reject' | 'cancel' | 'move';

export function ManageBooking({
  context,
  service,
  bookingId,
  onBack,
}: ScreenProps & { service: ServiceRecord; bookingId: string }) {
  const { t } = useAppT();
  const { store } = context;
  const load = useLoad(
    useCallback(async () => {
      const booking = await readBooking(store, service, bookingId);
      if (!booking) return { booking: null, details: null };
      const details = await store.details.get(booking.data.detailsId);
      return {
        booking,
        details: details && isBookingDetails(details.data) ? details.data : null,
      };
    }, [store, service, bookingId]),
  );
  const { locale } = useSettings();
  const format = useFormat();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [moving, setMoving] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const [done, setDone] = useState<{ action: Action; noteFailed: boolean } | null>(null);

  async function run(action: Action, work: () => Promise<ManagerOutcome>) {
    setBusy(true);
    setRefusal(null);
    setDone(null);
    const result = await work();
    setBusy(false);
    if (result.ok) {
      setDone({ action, noteFailed: result.noteFailed });
      setMoving(false);
      if (!result.noteFailed) setNote('');
    } else {
      setRefusal(result);
    }
    load.reload();
  }

  const message = { text: note, lang: locale };

  return (
    <Stack gap="xl">
      <PageHeader title={t('manage.booking')} onBack={onBack} />
      <RefusalAlert refusal={refusal} />
      {done && (
        <Alert
          {...REVEAL}
          key={done.action}
          variant="light"
          role="status"
          icon={<span aria-hidden>✅</span>}
        >
          <Text>{t(`manage.done.${done.action}`)}</Text>
          {done.noteFailed && <Text>{t('manage.noteFailed')}</Text>}
        </Alert>
      )}
      <Loaded load={load}>
        {({ booking, details }) => {
          if (!booking) return <StateMessage icon="🔎" title={t('refusal.notFound')} />;
          const { data } = booking;
          const now = nowInIsrael();
          const open = isUpcoming(data, now);
          return (
            <>
              <Section title={booking.ownerName ?? t('field.formerMember')} icon="👤">
                <div>
                  <StatusBadge booking={data} />
                </div>
                <When {...data} />
                <MovedNotice booking={data} />
                <PhoneOf personId={booking.ownerId} written={details?.phone} />
                {details?.eventType && (
                  <Fact label={t('field.eventType')}>
                    <UserText lang={details.lang}>{details.eventType}</UserText>
                  </Fact>
                )}
                {details?.participants != null && (
                  <Fact label={t('field.participants')}>{format.number(details.participants)}</Fact>
                )}
                {details?.managerNote && (
                  <Fact label={t('field.note')}>
                    <UserText lang={details.noteLang}>{details.managerNote}</UserText>
                  </Fact>
                )}
              </Section>
              {(open || isExpired(data, now)) && (
                <Section title={t('manage.actions')} icon="✍️">
                  <Textarea
                    label={t('field.noteOptional')}
                    description={t('field.noteHint')}
                    value={note}
                    maxLength={1000}
                    autosize
                    minRows={2}
                    {...writing(note)}
                    onChange={(e) => setNote(e.currentTarget.value)}
                  />
                  {moving ? (
                    <Move
                      {...{ context, service, booking, busy }}
                      onStop={() => setMoving(false)}
                      onMove={(range) =>
                        run('move', () => rescheduleBooking(context, bookingId, range, message))
                      }
                    />
                  ) : (
                    <Group gap="sm">
                      {data.status === 'pending' && open && (
                        <Button
                          loading={busy}
                          onClick={() =>
                            void run('approve', () => approveBooking(context, bookingId, message))
                          }
                        >
                          {t('manage.approve')}
                        </Button>
                      )}
                      {open && (
                        <Button
                          variant="light"
                          disabled={busy}
                          onClick={() => {
                            setDone(null);
                            setMoving(true);
                          }}
                        >
                          {t('manage.move')}
                        </Button>
                      )}
                      {data.status === 'pending' ? (
                        <ConfirmButton
                          label={t('manage.reject')}
                          title={t('manage.rejectTitle')}
                          keep={t('manage.back')}
                          disabled={busy}
                          message={<When {...data} />}
                          onConfirm={() =>
                            run('reject', () => rejectBooking(context, bookingId, message))
                          }
                        />
                      ) : (
                        <ConfirmButton
                          label={t('cancel.button')}
                          title={t('cancel.title')}
                          keep={t('cancel.keep')}
                          disabled={busy}
                          message={
                            <>
                              <When {...data} />
                              <Text>{t('manage.cancelMessage')}</Text>
                            </>
                          }
                          onConfirm={() =>
                            run('cancel', () => cancelAsManager(context, bookingId, message))
                          }
                        />
                      )}
                    </Group>
                  )}
                </Section>
              )}
            </>
          );
        }}
      </Loaded>
    </Stack>
  );
}

/** The number they wrote for this booking, or else the one in their hub profile, if any. */
function PhoneOf({ personId, written }: { personId: string | null; written?: string }) {
  const { t } = useAppT();
  const { status, phones } = usePhoneNumbers(personId && !written ? [personId] : []);
  if (written) {
    return (
      <Fact label={t('field.phone')}>
        <Phone number={written} />
      </Fact>
    );
  }
  if (!personId || status === 'loading' || status === 'notAllowed') return null;
  const number = phones[personId];
  return (
    <Fact label={t('field.phone')}>
      {number ? (
        <Phone number={number} />
      ) : (
        t(status === 'error' ? 'field.phoneFailed' : 'field.phoneNone')
      )}
    </Fact>
  );
}

function Move({
  context,
  service,
  booking,
  busy,
  onMove,
  onStop,
}: {
  context: ScreenProps['context'];
  service: ServiceRecord;
  booking: BookingRecord;
  busy: boolean;
  onMove: (range: { start: string; end: string }) => Promise<void>;
  onStop: () => void;
}) {
  const { t } = useAppT();
  const [picked, setPicked] = useState<Picked>({
    date: dateOf(booking.data.start),
    start: '',
    end: '',
  });
  const day = isDate(picked.date) ? picked.date : dateOf(nowInIsrael());
  const times = useServiceTimes(context, service, monthOf(day));
  const range = { start: picked.start, end: picked.end };
  const ready = picked.start !== '' && picked.end !== '';
  return (
    <Stack gap="md">
      {times.status === 'error' ? (
        <Loaded load={times}>{() => null}</Loaded>
      ) : (
        <TimePicker
          service={service.data}
          times={times.data}
          picked={picked}
          onPick={setPicked}
          ignoreId={booking.id}
        />
      )}
      {ready && times.data && (
        <PendingWarning
          times={times.data}
          range={range}
          ignoreId={booking.id}
          text={t('manage.alsoPending')}
        />
      )}
      <Group gap="sm">
        <Button loading={busy} disabled={!ready} onClick={() => void onMove(range)}>
          {t('manage.saveMove')}
        </Button>
        <Button variant="default" disabled={busy} onClick={onStop}>
          {t('manage.back')}
        </Button>
      </Group>
    </Stack>
  );
}
