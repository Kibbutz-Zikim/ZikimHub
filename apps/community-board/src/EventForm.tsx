import { useState } from 'react';
import { useAppT, useCollection, useRecords, useSettings, type AppRecord } from '@zikim/sdk';
import {
  Button,
  OptionCard,
  Section,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  TextInput,
} from '@zikim/ui';
import { toggled } from './Categories';
import {
  AUDIENCES,
  EVENTS,
  EVENT_TYPES,
  LIMITS,
  MAX_DATES,
  NEW_EVENT,
  SIGNUPS,
  completeEvent,
  completeSignups,
  hasContactDetails,
  type Audience,
  type BoardEvent,
  type EventType,
  type Signup,
} from './data';
import {
  FIELD,
  FormScreen,
  RemoveSection,
  textField,
  TickBox,
  useCardColumns,
  useDraft,
  useErrors,
  type Errors,
  type FormFrame,
} from './forms';
import { MOST, useBoardFormat, useNow, useSaving } from './hooks';
import { RowButton } from './parts';
import { daysOf, lastDay, nextOccurrence, occurrenceOn } from './schedule';
import { absolute, addDays, isDay, isTime } from './time';
import { stampChanges } from './whatsNew';

type Repeat = 'once' | 'weekly' | 'dates';

/** Everything about an event except when it is, to publish it again. */
const copied = (event: BoardEvent): BoardEvent => ({
  ...event,
  day: '',
  dates: event.dates.length > 0 ? [''] : [],
  until: '',
  cancelled: [],
  reasons: {},
  statusAt: {},
  changed: NEW_EVENT.changed,
  example: false,
});

/** Adds an event, changes one, or starts a new one from a copy. Only managers get here. */
export function EventForm({
  frame,
  record,
  copyOf,
  onSaved,
  onRemoved,
}: {
  frame: FormFrame;
  record?: AppRecord<BoardEvent>;
  copyOf?: BoardEvent;
  /** Gets the event as it is now, and the day to show. */
  onSaved: (message: string, record: AppRecord<BoardEvent>, day: string) => void;
  onRemoved: () => void;
}) {
  const { t } = useAppT();
  const { locale } = useSettings();
  const format = useBoardFormat();
  const cardColumns = useCardColumns();
  const now = useNow();
  const events = useCollection<BoardEvent>(EVENTS);
  const { busy, failed, run } = useSaving();
  /** A new event starts without a category, so that nobody forgets to choose one. */
  const { draft, change, edited } = useDraft(() => ({
    ...(record?.data ?? (copyOf ? copied(copyOf) : { ...NEW_EVENT, lang: locale })),
    typeChosen: Boolean(record ?? copyOf),
  }));
  const [repeat, setRepeat] = useState<Repeat>(
    draft.weekly ? 'weekly' : draft.dates.length > 0 ? 'dates' : 'once',
  );
  const setDate = (index: number, day: string) =>
    change({ dates: draft.dates.map((other, i) => (i === index ? day : other)) });

  const { typeChosen, ...fields } = draft;
  const event: BoardEvent = {
    ...fields,
    title: draft.title.trim(),
    place: draft.place.trim(),
    host: draft.host.trim(),
    details: draft.details.trim(),
    weekly: repeat === 'weekly',
    until: repeat === 'weekly' ? draft.until : '',
    dates: repeat === 'dates' ? draft.dates : [],
  };

  function check(): Errors {
    const found: Errors = {};
    if (!event.title) found['event-title'] = t('eventForm.titleMissing');
    else if (hasContactDetails(event.title)) found['event-title'] = t('form.noContact');
    if (hasContactDetails(event.place)) found['event-place'] = t('form.noContact');
    const timed = isTime(event.from);
    // Days that already were are fine in an event that is on the board, but not when choosing new ones.
    const isOver = (day: string) =>
      timed &&
      !record &&
      !event.weekly &&
      occurrenceOn(event, day).end <= absolute(now.day, now.minute);
    [event.day, ...event.dates].forEach((day, i) => {
      const id = i === 0 ? 'event-day' : `event-date-${i - 1}`;
      if (!isDay(day)) found[id] = t('form.dayMissing');
      else if (isOver(day)) found[id] = t('form.dayPassed');
    });
    if (!timed) found['event-from'] = t('form.timeMissing');
    else if (event.to === event.from) found['event-to'] = t('eventForm.sameTime');
    if (event.weekly && event.until && !(isDay(event.until) && event.until >= event.day)) {
      found['event-until'] = t('form.untilBefore');
    }
    // Ending a weekly event by giving it a last day that has passed is fine.
    const ending = record && event.weekly;
    if (Object.keys(found).length === 0 && !ending && !nextOccurrence(event, now)) {
      found['event-day'] = t('form.dayPassed');
    }
    if (!typeChosen) found['event-types'] = t('form.typeMissing');
    if (hasContactDetails(event.host)) found['event-host'] = t('form.noContact');
    if (hasContactDetails(event.details)) found['event-details'] = t('form.noContact');
    return found;
  }
  const { errors, passes } = useErrors(check());

  async function save() {
    if (!passes()) return;
    const [day = '', ...dates] = daysOf(event);
    const next: BoardEvent = event.dates.length > 0 ? { ...event, day, dates } : event;
    let saved: AppRecord<BoardEvent> | undefined;
    await run(async () => {
      if (!record) return (saved = await events.add(next));
      // Another manager may have cancelled a date while this form was open.
      const current = completeEvent((await events.get(record.id))?.data ?? record.data);
      const { cancelled, reasons } = current;
      saved = await events.update(
        record.id,
        stampChanges(current, { ...next, cancelled, reasons }, new Date().toISOString()),
      );
    });
    const shownDay = nextOccurrence(next, now)?.day ?? lastDay(next);
    if (saved) onSaved(t(record ? 'saved.changed' : 'saved.event'), saved, shownDay);
  }

  const nextMorning = isTime(draft.from) && isTime(draft.to) && draft.to < draft.from;
  return (
    <FormScreen
      title={t(record ? 'eventForm.edit' : 'eventForm.new')}
      description={copyOf && t('eventForm.copyHelp')}
      frame={frame}
      saveLabel={t(record ? 'form.save' : 'eventForm.publish')}
      edited={edited}
      busy={busy}
      failed={failed}
      onSave={() => void save()}
      after={
        record && (
          <RemoveSection
            title={t('eventForm.removeTitle')}
            name={record.data.title}
            busy={busy}
            onRemove={() =>
              void run(() => events.remove(record.id)).then((ok) => ok && onRemoved())
            }
            warning={<SignedUp eventId={record.id} />}
          >
            <Text>{t('eventForm.removeHelp')}</Text>
          </RemoveSection>
        )
      }
    >
      <Section title={t('eventForm.what')} icon="🎉">
        <TextInput
          id="event-title"
          label={t('eventForm.title')}
          error={errors['event-title']}
          maxLength={LIMITS.title}
          {...textField(draft.title)}
          onChange={(e) => change({ title: e.currentTarget.value })}
        />
        <TextInput
          id="event-place"
          label={t('eventForm.place')}
          error={errors['event-place']}
          maxLength={LIMITS.place}
          {...textField(draft.place)}
          onChange={(e) => change({ place: e.currentTarget.value })}
        />
      </Section>
      <Section title={t('eventForm.when')} icon="🕒" titleId="event-when">
        <SimpleGrid cols={{ base: 1, xs: 3 }} role="group" aria-labelledby="event-when">
          {(['once', 'weekly', 'dates'] as const).map((value) => (
            <OptionCard
              key={value}
              selected={repeat === value}
              onClick={() => {
                setRepeat(value);
                change(value === 'dates' && draft.dates.length === 0 ? { dates: [''] } : {});
              }}
            >
              {t(`eventForm.repeats.${value}`)}
            </OptionCard>
          ))}
        </SimpleGrid>
        <TextInput
          id="event-day"
          type="date"
          label={t(repeat === 'once' ? 'eventForm.day' : 'eventForm.firstDay')}
          value={draft.day}
          error={errors['event-day']}
          {...FIELD}
          onChange={(e) => change({ day: e.currentTarget.value })}
        />
        {repeat === 'weekly' && isDay(draft.day) && (
          <Text fw={600}>{t('events.weekly', { day: format.weekday(draft.day) })}</Text>
        )}
        {repeat === 'dates' && (
          <>
            {draft.dates.map((day, i) => (
              <Stack key={i} gap={4} align="flex-start">
                <TextInput
                  id={`event-date-${i}`}
                  type="date"
                  w="100%"
                  label={t('eventForm.nextDay', { number: i + 2 })}
                  value={day}
                  error={errors[`event-date-${i}`]}
                  {...FIELD}
                  onChange={(e) => setDate(i, e.currentTarget.value)}
                />
                <RowButton
                  aria-label={t('eventForm.removeDayNumber', { number: i + 2 })}
                  onClick={() => change({ dates: draft.dates.filter((_, other) => other !== i) })}
                >
                  {t('eventForm.removeDay')}
                </RowButton>
              </Stack>
            ))}
            {draft.dates.length < MAX_DATES && (
              <Button variant="light" onClick={() => change({ dates: [...draft.dates, ''] })}>
                {t('eventForm.addDay')}
              </Button>
            )}
          </>
        )}
        <SimpleGrid cols={{ base: 1, xs: 2 }}>
          <TextInput
            id="event-from"
            type="time"
            label={t('eventForm.from')}
            value={draft.from}
            error={errors['event-from']}
            {...FIELD}
            onChange={(e) => change({ from: e.currentTarget.value })}
          />
          <TextInput
            id="event-to"
            type="time"
            label={t('eventForm.to')}
            value={draft.to}
            error={errors['event-to']}
            {...FIELD}
            onChange={(e) => change({ to: e.currentTarget.value })}
          />
        </SimpleGrid>
        <Text role="status" mt={nextMorning ? undefined : 'calc(var(--mantine-spacing-lg) * -1)'}>
          {nextMorning &&
            t('eventForm.nextMorning', {
              day:
                isDay(draft.day) && repeat === 'once' ? format.weekday(addDays(draft.day, 1)) : '',
              time: format.time(draft.to),
              context: isDay(draft.day) && repeat === 'once' ? 'day' : undefined,
            })}
        </Text>
        {repeat === 'weekly' && (
          <TextInput
            id="event-until"
            type="date"
            label={t('eventForm.until')}
            value={draft.until}
            error={errors['event-until']}
            {...FIELD}
            onChange={(e) => change({ until: e.currentTarget.value })}
          />
        )}
      </Section>
      <Section
        title={t('eventForm.type')}
        description={t('eventForm.typeHelp')}
        icon="🏷️"
        titleId="event-type"
      >
        <SimpleGrid
          id="event-types"
          tabIndex={-1}
          cols={cardColumns}
          role="group"
          aria-labelledby="event-type"
          aria-describedby={errors['event-types'] && 'event-types-error'}
        >
          {(Object.keys(EVENT_TYPES) as EventType[]).map((type) => (
            <OptionCard
              key={type}
              selected={typeChosen && draft.type === type}
              onClick={() => change({ type, typeChosen: true })}
            >
              {`${EVENT_TYPES[type].emoji} ${t(`types.${type}`)}`}
            </OptionCard>
          ))}
        </SimpleGrid>
        {errors['event-types'] && (
          <Text id="event-types-error" c="red.9">
            {errors['event-types']}
          </Text>
        )}
      </Section>
      <Section
        title={t('eventForm.who')}
        description={t('eventForm.whoHelp')}
        icon="👋"
        titleId="event-who"
      >
        <SimpleGrid cols={cardColumns} role="group" aria-labelledby="event-who">
          {(Object.keys(AUDIENCES) as Audience[]).map((audience) => (
            <OptionCard
              key={audience}
              selected={draft.audiences.includes(audience)}
              onClick={() => change({ audiences: toggled(draft.audiences, audience) })}
            >
              {`${AUDIENCES[audience]} ${t(`audiences.${audience}`)}`}
            </OptionCard>
          ))}
        </SimpleGrid>
      </Section>
      <Section title={t('eventForm.more')} icon="📝">
        <TextInput
          id="event-host"
          label={t('eventForm.host')}
          description={t('eventForm.hostHelp')}
          error={errors['event-host']}
          maxLength={LIMITS.place}
          {...textField(draft.host)}
          onChange={(e) => change({ host: e.currentTarget.value })}
        />
        <Textarea
          id="event-details"
          label={t('eventForm.details')}
          description={t('form.noContactHelp')}
          error={errors['event-details']}
          maxLength={LIMITS.details}
          rows={4}
          {...textField(draft.details)}
          onChange={(e) => change({ details: e.currentTarget.value })}
        />
        <TickBox
          label={t('eventForm.signup')}
          description={t('eventForm.signupHelp')}
          checked={draft.signup}
          onChange={(e) => change({ signup: e.currentTarget.checked })}
        />
      </Section>
    </FormScreen>
  );
}

/** How many people would lose their sign-up. */
function SignedUp({ eventId }: { eventId: string }) {
  const { t } = useAppT();
  const { records } = useRecords<Signup>(SIGNUPS, { where: { eventId }, limit: MOST });
  const people = completeSignups(records).reduce((sum, { data }) => sum + data.people, 0);
  if (people === 0) return null;
  return (
    <Text fw={600}>
      {`⚠️ ${t('eventForm.signedUp', { people: t('signup.people', { count: people }) })}`}
    </Text>
  );
}
