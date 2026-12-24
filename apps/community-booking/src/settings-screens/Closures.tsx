import { useCallback, useState, type FormEvent } from 'react';
import { useAppT, useSettings } from '@zikim/sdk';
import {
  Button,
  Card,
  OptionCard,
  Section,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Title,
  UserText,
} from '@zikim/ui';
import type { Refusal } from '../actions';
import type { Block, Service } from '../data';
import { useLoad, useWhen } from '../hooks';
import { ConfirmButton, Loaded, RefusalAlert, When, writing } from '../parts';
import { closedDays, wholeDaysOf } from '../rules';
import { addBlock, loadClosures, removeBlock } from '../settings';
import { DAY_MINUTES, dateOf, isDate, minutesBetween, nowInIsrael, rangeFrom } from '../time';
import { ClockSelect, DateField, closingTimes, dayTimes } from './fields';
import type { SettingsProps } from './SettingsScreen';
import { useSave } from './useSave';

/** Closing the place for whole days or for some hours. Adding and removing take effect at once. */
export function Closures({ context, service }: SettingsProps) {
  const { t } = useAppT();
  const { locale, textSize } = useSettings();
  const list = useLoad(useCallback(() => loadClosures(context, service.id), [context, service.id]));
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const [kind, setKind] = useState<'days' | 'hours'>('days');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [open, setOpen] = useState('08:00');
  const [close, setClose] = useState('12:00');
  const [reason, setReason] = useState('');
  const [tried, setTried] = useState(false);
  const { busy, save, clear, messages } = useSave(() => {
    setFrom('');
    setTo('');
    setReason('');
    setTried(false);
    list.reload();
  });
  const today = dateOf(nowInIsrael());
  // One day is the usual case, so the last day may stay empty.
  const last = to || from;
  const wrongDates = kind === 'days' && last < from;

  function submit(event: FormEvent) {
    event.preventDefault();
    setTried(true);
    if (!isDate(from) || !isDate(last) || wrongDates) return;
    const range =
      kind === 'days' ? closedDays(service.data, from, last) : rangeFrom(from, open, close);
    void save((accepted) =>
      addBlock(context, { serviceId: service.id, ...range, reason, lang: locale }, accepted),
    );
  }

  async function remove(id: string) {
    const result = await removeBlock(context, id);
    setRefusal(result.ok ? null : result);
    clear();
    list.reload();
  }

  return (
    <Stack gap="xl">
      <form noValidate onSubmit={submit}>
        <Section title={t('closures.add')} icon="🔒">
          <SimpleGrid cols={{ base: textSize === 'normal' ? 2 : 1, sm: 2 }} spacing="sm">
            {(['days', 'hours'] as const).map((option) => (
              <OptionCard
                key={option}
                selected={option === kind}
                onClick={() => {
                  setKind(option);
                  clear();
                }}
              >
                {t(`closures.${option}`)}
              </OptionCard>
            ))}
          </SimpleGrid>
          <DateField
            label={t(kind === 'days' ? 'closures.from' : 'pick.date')}
            value={from}
            min={today}
            error={tried && !from ? t('closures.dateMissing') : undefined}
            onChange={(value) => {
              setFrom(value);
              clear();
            }}
          />
          {kind === 'days' ? (
            <DateField
              label={t('closures.to')}
              value={to}
              min={from || today}
              error={wrongDates ? t('settings.wrongDates') : undefined}
              onChange={setTo}
            />
          ) : (
            <SimpleGrid cols={{ base: textSize === 'normal' ? 2 : 1, sm: 2 }} spacing="sm">
              <ClockSelect
                label={t('closures.fromTime')}
                times={dayTimes}
                value={open}
                onChange={setOpen}
              />
              <ClockSelect
                label={t('closures.toTime')}
                times={closingTimes(open)}
                value={close}
                onChange={setClose}
              />
            </SimpleGrid>
          )}
          <TextInput
            label={t('closures.reason')}
            description={t('closures.reasonHint')}
            value={reason}
            maxLength={200}
            {...writing(reason)}
            onChange={(e) => setReason(e.currentTarget.value)}
          />
          {messages}
          <Button type="submit" loading={busy}>
            {t('closures.save')}
          </Button>
        </Section>
      </form>
      <Stack gap="md">
        <Title order={2}>{t('closures.list')}</Title>
        <RefusalAlert refusal={refusal} />
        <Loaded load={list}>
          {(blocks) =>
            blocks.length === 0 ? (
              <Text c="dimmed">{t('closures.none')}</Text>
            ) : (
              blocks.map(({ id, data }) => (
                <Card key={id} padding="md">
                  <Stack gap="sm">
                    <ClosureWhen block={data} service={service.data} />
                    {data.reason && <UserText lang={data.lang}>{data.reason}</UserText>}
                    <div>
                      <ConfirmButton
                        label={t('closures.remove')}
                        title={t('closures.removeTitle')}
                        keep={t('manage.back')}
                        message={
                          <>
                            <ClosureWhen block={data} service={service.data} />
                            <Text>{t('closures.removeMessage')}</Text>
                          </>
                        }
                        onConfirm={() => remove(id)}
                      />
                    </div>
                  </Stack>
                </Card>
              ))
            )
          }
        </Loaded>
      </Stack>
    </Stack>
  );
}

function ClosureWhen({ block, service }: { block: Block; service: Service }) {
  const { t } = useAppT();
  const when = useWhen();
  const days = wholeDaysOf(service, block);
  if (days) {
    return (
      <div>
        <Text fw={600}>
          {days.from === days.to
            ? when.day(days.from)
            : t('closures.range', { from: when.day(days.from), to: when.day(days.to) })}
        </Text>
        <Text>{t('closures.allDay')}</Text>
      </div>
    );
  }
  // Longer than a day: its hours changed since, so both ends need their own date.
  if (minutesBetween(block.start, block.end) > DAY_MINUTES) {
    return (
      <Text fw={600}>
        {t('closures.range', {
          from: `${when.day(block.start)}, ${when.clock(block.start)}`,
          to: `${when.day(block.end)}, ${when.clock(block.end)}`,
        })}
      </Text>
    );
  }
  return <When {...block} />;
}
