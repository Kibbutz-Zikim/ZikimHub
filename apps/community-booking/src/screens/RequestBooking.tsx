import { useState, type FormEvent } from 'react';
import { useAppT, useFormat, useSettings } from '@zikim/sdk';
import {
  Alert,
  Button,
  Checkbox,
  Group,
  NumberInput,
  PageHeader,
  Section,
  Stack,
  StateMessage,
  Text,
  TextInput,
  UserText,
} from '@zikim/ui';
import { requestBooking, type Refusal } from '../actions';
import type { BookingRecord, ServiceRecord } from '../data';
import { useServiceTimes } from '../hooks';
import type { ScreenProps } from '../index';
import {
  Fact,
  Loaded,
  Phone,
  RefusalAlert,
  ServiceInfo,
  StatusBadge,
  When,
  isolate,
  REVEAL,
  writing,
} from '../parts';
import { fieldProblems, phoneMode, type FieldProblem } from '../rules';
import { PendingWarning, TimePicker, type Picked } from '../TimePicker';
import { dateOf, isDate, monthOf, nowInIsrael } from '../time';

type Step = 'form' | 'summary';
type Problem = FieldProblem | 'time' | 'agreed';

export function RequestBooking({
  context,
  service,
  first,
  go,
  onBack,
}: ScreenProps & {
  service: ServiceRecord;
  first: { date: string; start?: string; end?: string };
}) {
  const { t } = useAppT();
  const format = useFormat();
  const { locale } = useSettings();
  const { data } = service;
  const [picked, setPicked] = useState<Picked>({
    date: first.date,
    start: first.start ?? '',
    end: first.end ?? '',
  });
  const [eventType, setEventType] = useState('');
  const [participants, setParticipants] = useState<number | string>('');
  const [phone, setPhone] = useState('');
  const hasPhone = context.me?.hasPhone === true;
  const asksPhone = phoneMode(data);
  const [agreed, setAgreed] = useState(false);
  const [step, setStep] = useState<Step>('form');
  const [problems, setProblems] = useState<Problem[]>([]);
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const [done, setDone] = useState<BookingRecord | null>(null);
  const day = isDate(picked.date) ? picked.date : dateOf(nowInIsrael());
  const times = useServiceTimes(context, service, monthOf(day));

  const form = {
    start: picked.start,
    end: picked.end,
    eventType,
    participants: participants === '' ? null : Number(participants),
    phone,
  };
  const hasTime = picked.start !== '' && picked.end !== '';

  function findProblems(): Problem[] {
    return [
      ...(hasTime ? [] : (['time'] as const)),
      ...fieldProblems(data, form, hasPhone),
      ...(agreed ? [] : (['agreed'] as const)),
    ];
  }

  function toSummary(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = event.currentTarget;
    const found = findProblems();
    setProblems(found);
    setRefusal(null);
    if (found.length === 0) setStep('summary');
    // Once the messages are on screen, go to the first one.
    else setTimeout(() => fields.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
  }

  async function send() {
    setBusy(true);
    setRefusal(null);
    const result = await requestBooking(context, service.id, form, locale);
    setBusy(false);
    if (result.ok) {
      setDone(result.booking);
      return;
    }
    setRefusal(result);
    // Show what is free now; everything typed stays.
    if (result.reason === 'taken' || result.reason === 'time') {
      setPicked({ date: picked.date, start: '', end: '' });
      setStep('form');
    }
    times.reload();
  }

  if (done) {
    return (
      <Stack gap="xl" {...REVEAL}>
        <StateMessage
          icon={done.data.status === 'approved' ? '🎉' : '📨'}
          title={t(`request.done.${done.data.status}.title`)}
          message={t(`request.done.${done.data.status}.message`)}
        />
        <Section title={isolate(data.name)} icon={data.icon}>
          <When {...done.data} />
          <div>
            <StatusBadge booking={done.data} />
          </div>
        </Section>
        <Group gap="sm">
          <Button onClick={() => go({ name: 'mine' })}>{t('mine.title')}</Button>
          <Button variant="default" onClick={() => go({ name: 'home' })}>
            {t('request.toHome')}
          </Button>
        </Group>
      </Stack>
    );
  }

  const label = (field: FieldProblem) =>
    t(
      (field === 'phone' ? asksPhone : data[`${field}Field`]) === 'optional'
        ? `field.${field}Optional`
        : `field.${field}`,
    );
  // A message goes away as soon as its field is filled in.
  const missing = findProblems();
  const error = (field: Problem) =>
    problems.includes(field) && missing.includes(field) ? t(`fieldError.${field}`) : undefined;

  return (
    <Stack gap="xl">
      <PageHeader
        title={t(`request.title.${data.approval}`)}
        description={`${data.icon} ${isolate(data.name)}`}
        onBack={step === 'summary' ? () => setStep('form') : onBack}
      />
      <RefusalAlert refusal={refusal} />
      {step === 'form' ? (
        <form noValidate onSubmit={toSummary}>
          <Stack gap="xl">
            <Section title={t('request.when')} icon="🕐">
              {times.status === 'error' ? (
                <Loaded load={times}>{() => null}</Loaded>
              ) : (
                <TimePicker
                  service={data}
                  times={times.data}
                  picked={picked}
                  onPick={setPicked}
                  error={error('time')}
                />
              )}
              {hasTime && times.data && (
                <PendingWarning
                  times={times.data}
                  range={form}
                  text={t('request.pendingWarning')}
                />
              )}
            </Section>
            {(data.eventTypeField !== 'off' ||
              data.participantsField !== 'off' ||
              asksPhone !== 'off') && (
              <Section title={t('request.details')} icon="✏️">
                {data.eventTypeField !== 'off' && (
                  <TextInput
                    label={label('eventType')}
                    description={t('field.eventTypeHint')}
                    value={eventType}
                    maxLength={100}
                    {...writing(eventType)}
                    error={error('eventType')}
                    onChange={(e) => setEventType(e.currentTarget.value)}
                  />
                )}
                {data.participantsField !== 'off' && (
                  <NumberInput
                    label={label('participants')}
                    value={participants}
                    min={1}
                    max={9999}
                    allowDecimal={false}
                    allowNegative={false}
                    hideControls
                    error={error('participants')}
                    onChange={setParticipants}
                  />
                )}
                {asksPhone !== 'off' &&
                  (hasPhone ? (
                    <Fact label={t('field.phone')}>{t('field.phoneFromProfile')}</Fact>
                  ) : (
                    <TextInput
                      type="tel"
                      autoComplete="tel"
                      dir="ltr"
                      label={label('phone')}
                      description={t('field.phoneHint')}
                      value={phone}
                      maxLength={25}
                      error={error('phone')}
                      onChange={(e) => setPhone(e.currentTarget.value)}
                    />
                  ))}
              </Section>
            )}
            <Section title={t('info.title')} icon="📋">
              <ServiceInfo service={data} />
              <Checkbox
                label={t('request.agree')}
                checked={agreed}
                error={error('agreed')}
                onChange={(e) => setAgreed(e.currentTarget.checked)}
              />
            </Section>
            <Button type="submit">{t('request.toSummary')}</Button>
          </Stack>
        </form>
      ) : (
        <div {...REVEAL}>
          <Section title={t('request.summary')} icon="👀">
            <Fact label={t('request.when')}>
              <When {...form} />
            </Fact>
            {eventType.trim() && (
              <Fact label={t('field.eventType')}>
                <UserText lang={locale}>{eventType.trim()}</UserText>
              </Fact>
            )}
            {form.participants !== null && (
              <Fact label={t('field.participants')}>{format.number(form.participants)}</Fact>
            )}
            {!hasPhone && phone.trim() && (
              <Fact label={t('field.phone')}>
                <Phone number={phone.trim()} />
              </Fact>
            )}
            {data.approval === 'manual' && (
              <Alert variant="light" icon={<span aria-hidden>🙋</span>}>
                <Text>{t('request.needsApproval')}</Text>
              </Alert>
            )}
            {times.data && (
              <PendingWarning times={times.data} range={form} text={t('request.pendingWarning')} />
            )}
            <Fact label={t('request.privacy.title')}>
              <Text>{t('request.privacy.name')}</Text>
              {(hasPhone || asksPhone === 'off' || !phone.trim()) && (
                <Text>{t(`request.privacy.${hasPhone ? 'phone' : 'noPhone'}`)}</Text>
              )}
            </Fact>
            <Group gap="sm">
              <Button loading={busy} onClick={() => void send()}>
                {t(`request.send.${data.approval}`)}
              </Button>
              <Button variant="default" disabled={busy} onClick={() => setStep('form')}>
                {t('request.edit')}
              </Button>
            </Group>
          </Section>
        </div>
      )}
    </Stack>
  );
}
