import { useState } from 'react';
import { useAppT, useCollection, type AppRecord } from '@zikim/sdk';
import {
  Alert,
  Badge,
  Button,
  Group,
  List,
  Modal,
  OptionCard,
  Page,
  PageHeader,
  Section,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  UserText,
} from '@zikim/ui';
import { AddToCalendar } from './AddToCalendar';
import { CategoryButtons } from './Categories';
import {
  EVENTS,
  LIMITS,
  SIGNUPS,
  completeEvent,
  hasContactDetails,
  without,
  type BoardEvent,
  type Signup,
} from './data';
import { TypeLabel, useAudienceText, useRepeatText } from './EventRow';
import { textField } from './forms';
import { useBoardFormat, useIsManager, useSaving, useSignups, type BoardData } from './hooks';
import type { Go } from './index';
import { entriesOf, itemOf } from './myCalendar';
import { ExampleBadge, Loaded, Message, Problem, RemoveButton, useOwnerName } from './parts';
import { People } from './People';
import { daysOf, occurrenceOn, repeats } from './schedule';
import { ShareEvent } from './Share';
import { absolute } from './time';
import { dayOf, signupsFor, stampChanges, subscribed } from './whatsNew';

/** One event on one day: what, when and where, signing up for it, and subscribing to its category. */
export function EventPage({
  record,
  day,
  data,
  message,
  backLabel,
  onBack,
  go,
  onChanged,
}: {
  record: AppRecord<BoardEvent>;
  day: string;
  data: BoardData;
  message: string | null;
  backLabel?: string;
  onBack: () => void;
  go: Go;
  onChanged: (message: string, record: AppRecord<BoardEvent>, day: string) => void;
}) {
  const { t } = useAppT();
  const isManager = useIsManager();
  const format = useBoardFormat();
  const ownerName = useOwnerName();
  const audienceText = useAudienceText();
  const repeatText = useRepeatText();
  const { now } = data;
  const event = record.data;
  const when = occurrenceOn(event, day);
  const over = when.end <= absolute(now.day, now.minute);
  const open = !over && !when.cancelled;

  return (
    <Page>
      <PageHeader title={event.title} onBack={onBack} backLabel={backLabel} />
      <Message>{message}</Message>
      <Section title={format.dayName(day, now.day)} icon="📅">
        <Group gap="xs">
          <TypeLabel type={event.type} />
          {when.cancelled && (
            <Badge size="lg" color="red.9">
              {t('events.cancelled')}
            </Badge>
          )}
          {event.example && <ExampleBadge />}
        </Group>
        {when.cancelled && event.reasons[day] && (
          <Text fw={600} dir="auto">
            {event.reasons[day]}
          </Text>
        )}
        <Stack gap={4} style={{ overflowWrap: 'anywhere' }}>
          <Text fw={600} fz="lg">
            {'🕒 '}
            <bdi dir="ltr">{format.times(event)}</bdi>
          </Text>
          {repeats(event) && <Text>{repeatText(event)}</Text>}
          {event.place && <Text dir="auto">{`📍 ${event.place}`}</Text>}
          {event.host && <Text>{`🤝 ${t('eventPage.host', { name: event.host })}`}</Text>}
          <Text>
            {event.audiences.length > 0
              ? t('eventPage.for', { who: audienceText(event) })
              : audienceText(event)}
          </Text>
        </Stack>
        {event.dates.length > 0 && (
          <Text>
            {t('eventPage.dates', {
              dates: daysOf(event)
                .filter((date) => date >= now.day)
                .map(format.shortDate)
                .join(' · '),
            })}
          </Text>
        )}
        {event.details && <UserText lang={event.lang}>{event.details}</UserText>}
        <Text c="dimmed" fz="sm">
          {record.isMine ? t('eventPage.mine') : t('eventPage.by', { name: ownerName(record) })}
        </Text>
        <ShareEvent record={record} day={day} />
      </Section>
      {isManager && (
        <ManagerTools record={record} day={day} upcoming={!over} go={go} onChanged={onChanged} />
      )}
      {over && !when.cancelled && <Text>{t('eventPage.over')}</Text>}
      <Join record={record} day={day} data={data} open={open} />
      <Section title={t('categories.title')} description={t('categories.help')} icon="🔔">
        <CategoryButtons
          data={data}
          categories={[{ type: event.type }, ...event.audiences.map((audience) => ({ audience }))]}
        />
      </Section>
    </Page>
  );
}

/** For managers: change it, cancel this date, or publish it again. */
function ManagerTools({
  record,
  day,
  upcoming,
  go,
  onChanged,
}: {
  record: AppRecord<BoardEvent>;
  day: string;
  /** Whether this date is still to come. */
  upcoming: boolean;
  go: Go;
  onChanged: (message: string, record: AppRecord<BoardEvent>, day: string) => void;
}) {
  const { t } = useAppT();
  const format = useBoardFormat();
  const events = useCollection<BoardEvent>(EVENTS);
  const { busy, failed, run } = useSaving();
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState('');
  const event = record.data;
  const cancelled = event.cancelled.includes(day);
  const contact = hasContactDetails(reason);

  const close = () => {
    setAsking(false);
    setReason('');
  };
  /** Marks this date as cancelled, or as on after all. */
  const mark = (cancel: boolean) =>
    run(async () => {
      if (cancelled === cancel) return;
      // Another manager may have changed the event in the meantime.
      const latest = completeEvent((await events.get(record.id))?.data ?? event);
      const reasons = without(latest.reasons, day);
      const others = latest.cancelled.filter((other) => other !== day);
      const next = {
        ...latest,
        cancelled: cancel ? [...others, day] : others,
        reasons: cancel && reason.trim() ? { ...reasons, [day]: reason.trim() } : reasons,
      };
      const saved = await events.update(
        record.id,
        stampChanges(latest, next, new Date().toISOString()),
      );
      close();
      onChanged(t(cancel ? 'saved.cancelled' : 'saved.restored'), saved, day);
    });

  return (
    <Section title={t('eventPage.manage')} description={t('manage.onlyManagers')} icon="🛠️">
      <SimpleGrid cols={{ base: 1, xs: 2 }}>
        <Button variant="light" onClick={() => go({ name: 'eventForm', record })}>
          {`✏️ ${t('eventPage.edit')}`}
        </Button>
        <Button variant="light" onClick={() => go({ name: 'eventForm', copyOf: event })}>
          {`📄 ${t('eventPage.copy')}`}
        </Button>
      </SimpleGrid>
      {upcoming && (
        <Stack gap={4}>
          {cancelled ? (
            <Button variant="default" loading={busy} onClick={() => void mark(false)}>
              {t('eventPage.restore', { day: format.shortDate(day) })}
            </Button>
          ) : (
            <RemoveButton loading={busy} onClick={() => setAsking(true)}>
              {t('eventPage.cancel', { day: format.shortDate(day) })}
            </RemoveButton>
          )}
          <Text c="dimmed" fz="sm">
            {t(cancelled ? 'eventPage.restoreHelp' : 'eventPage.cancelHelp')}
          </Text>
        </Stack>
      )}
      <Modal
        opened={asking}
        onClose={close}
        title={t('eventPage.cancel', { day: format.shortDate(day) })}
      >
        <Stack gap="lg">
          <Text>{t(repeats(event) ? 'eventPage.cancelOne' : 'eventPage.cancelHelp')}</Text>
          <TextInput
            label={t('eventPage.reason')}
            maxLength={LIMITS.note}
            error={contact && t('form.noContact')}
            {...textField(reason)}
            onChange={(e) => setReason(e.currentTarget.value)}
          />
          {failed && <Problem>{t('saveFailed')}</Problem>}
          <Group>
            <Button color="red.9" loading={busy} disabled={contact} onClick={() => void mark(true)}>
              {t('eventPage.confirmCancel')}
            </Button>
            <Button variant="default" onClick={close}>
              {t('eventPage.keep')}
            </Button>
          </Group>
        </Stack>
      </Modal>
      {failed && !asking && <Problem>{t('saveFailed')}</Problem>}
    </Section>
  );
}

/** Signing up, or only getting updates: for this day, or for every time it is on. */
function Join({
  record,
  day,
  data,
  open,
}: {
  record: AppRecord<BoardEvent>;
  day: string;
  data: BoardData;
  /** Whether signing up still makes sense. */
  open: boolean;
}) {
  const { t } = useAppT();
  const format = useBoardFormat();
  const ownerName = useOwnerName();
  const collection = useCollection<Signup>(SIGNUPS);
  const everyone = useSignups(record.id);
  const { busy, failed, run } = useSaving();
  const { follows, loaded, choose, now } = data;
  const [every, setEvery] = useState(false);
  /** Null until it is changed here. */
  const [people, setPeople] = useState<number | null>(null);
  const [message, setMessage] = useState('');

  const event = record.data;
  const coming = signupsFor(everyone.records, record, day);
  const own = everyone.records.filter((signup) => signup.isMine);
  const mine = coming.find((signup) => signup.isMine);
  /** They come every time, whether or not they come on this day. */
  const always = own.find((signup) => !signup.data.day);
  const following = follows.events.includes(record.id);
  /** Nothing left to ask for. Someone who only gets updates can still sign up. */
  const joined = mine || always || (following && !event.signup);
  const count = (list: AppRecord<Signup>[]) =>
    t('signup.people', { count: list.reduce((sum, signup) => sum + signup.data.people, 0) });
  const whole = always || following;
  const item = itemOf(record, whole ? null : day, always?.data.except);

  const save = async (work: () => Promise<unknown>, done = '') => {
    setMessage('');
    if (await run(work)) {
      setMessage(done);
      setPeople(null);
    }
    everyone.reload();
    data.signups.reload();
  };
  const remove = (signups: AppRecord<Signup>[]) =>
    Promise.all(
      signups.map(async ({ id }) => {
        await collection.remove(id);
        everyone.removed(id);
      }),
    );
  const update = async ({ id, data }: AppRecord<Signup>, changes: Partial<Signup>) =>
    everyone.saved(await collection.update(id, { ...data, ...changes }));

  const signUp = (every: boolean) =>
    save(async () => {
      const added = await collection.add({
        eventId: record.id,
        day: every ? '' : day,
        except: [],
        people: people ?? mine?.data.people ?? 1,
        title: event.title,
        example: event.example,
      });
      everyone.saved(added);
      // Every time includes the dates they had signed up for before.
      if (every) await remove(own);
      // The sign-up is saved by now, so a problem here isn't worth an error.
      await choose(() => ({}), [itemOf(record, every ? null : day)]).catch(() => {});
    });
  const follow = () =>
    save(() =>
      choose(
        ({ events, titles }) => ({
          events: [...events.filter((id) => id !== record.id), record.id],
          titles: { ...titles, [record.id]: event.title },
        }),
        [itemOf(record, null)],
      ),
    );
  const changePeople = () =>
    save(async () => {
      if (mine && people) await update(mine, { people });
    }, t('signup.changed'));
  const skip = (away: boolean) =>
    save(
      async () => {
        if (!always) return;
        const others = always.data.except.filter((other) => other !== day);
        await update(always, { except: away ? [...others, day] : others });
      },
      away ? t('signup.skipped', { day: format.shortDate(day) }) : '',
    );
  /** Gives up the sign-up. Someone who also asked for updates keeps those, and can stop them next. */
  const leave = () =>
    save(async () => {
      const signedUp = Boolean(always ?? mine);
      await remove(always ? own : own.filter(({ data }) => dayOf(data, event) === day));
      await choose((current) => {
        const events = signedUp ? current.events : current.events.filter((id) => id !== record.id);
        // If it still reaches them in another way, it is still in their calendar for a reason.
        const stays = events.includes(record.id) || subscribed(event, current);
        return { events, added: stays ? current.added : without(current.added, item.key) };
      });
    }, t('signup.left'));

  if (!open && !event.signup) return null;
  return (
    <Section title={t(event.signup ? 'signup.title' : 'signup.updatesTitle')} icon="🙋">
      <Loaded state={everyone}>
        {(joined || following) && open && (
          <>
            <Alert color={always && !mine ? 'sand' : 'green'} variant="light" role="status">
              <Text fw={600}>
                {mine
                  ? t(always ? 'signup.doneEvery' : 'signup.done', { people: count([mine]) })
                  : always
                    ? t('signup.away', { day: format.shortDate(day) })
                    : t('signup.following')}
              </Text>
              <Text>{t('signup.doneHelp')}</Text>
            </Alert>
            <AddToCalendar entries={entriesOf(item, follows.remind, now)} />
          </>
        )}
        {!joined && open && (
          <Stack gap="md">
            {event.signup && repeats(event) && (
              <SimpleGrid cols={2} role="group" aria-label={t('signup.which')}>
                <OptionCard selected={!every} onClick={() => setEvery(false)}>
                  {t('signup.one', { day: format.shortDate(day) })}
                </OptionCard>
                <OptionCard selected={every} onClick={() => setEvery(true)}>
                  {t('signup.every')}
                </OptionCard>
              </SimpleGrid>
            )}
            {event.signup && (
              <Stack gap={4}>
                <Text fw={600}>{t('signup.howMany')}</Text>
                <People value={people ?? 1} disabled={busy} onChange={setPeople} />
              </Stack>
            )}
            {event.signup && (
              <Stack gap={4}>
                <Button loading={busy} disabled={!loaded} onClick={() => void signUp(every)}>
                  {t('signup.button')}
                </Button>
                <Text c="dimmed" fz="sm">
                  {t('signup.privacy')}
                </Text>
              </Stack>
            )}
            {!following && (
              <Stack gap={4}>
                <Button
                  variant={event.signup ? 'default' : 'filled'}
                  loading={busy}
                  disabled={!loaded}
                  onClick={() => void follow()}
                >
                  {t(event.signup ? 'signup.onlyUpdates' : 'signup.updates')}
                </Button>
                <Text c="dimmed" fz="sm">
                  {t('signup.private')}
                </Text>
              </Stack>
            )}
          </Stack>
        )}
        {mine && open && (
          <Stack gap="xs">
            <Text fw={600}>{t('signup.howMany')}</Text>
            <People
              value={people ?? mine.data.people}
              disabled={busy}
              onChange={(value) => setPeople(value === mine.data.people ? null : value)}
            />
            {people !== null && (
              <Button loading={busy} onClick={() => void changePeople()}>
                {t('signup.change')}
              </Button>
            )}
            {!always && repeats(event) && (
              <Button
                variant="light"
                loading={busy}
                disabled={!loaded}
                onClick={() => void signUp(true)}
              >
                {t('signup.everyInstead')}
              </Button>
            )}
          </Stack>
        )}
        <Stack gap={message ? 'md' : 0}>
          <Text role="status">{message}</Text>
          {event.signup && (
            <Text fw={600}>
              {coming.length === 0
                ? t('signup.nobody')
                : t('signup.total', { people: count(coming) })}
            </Text>
          )}
        </Stack>
        {event.signup && coming.length > 0 && (
          <List>
            {coming.map((signup) => (
              <List.Item key={signup.id}>
                <bdi>{ownerName(signup)}</bdi>
                {signup.data.people > 1 && ` (${count([signup])})`}
              </List.Item>
            ))}
          </List>
        )}
        {(joined || following) && open && (
          <SimpleGrid cols={{ base: 1, xs: always ? 2 : 1 }}>
            {always && (
              <Button variant="default" loading={busy} onClick={() => void skip(Boolean(mine))}>
                {t(mine ? 'signup.skip' : 'signup.comeAfterAll', { day: format.shortDate(day) })}
              </Button>
            )}
            <Button
              variant="default"
              loading={busy}
              disabled={!loaded}
              onClick={() => void leave()}
            >
              {t(always ? 'signup.cancelEvery' : mine ? 'signup.cancel' : 'signup.stop')}
            </Button>
          </SimpleGrid>
        )}
        {failed && <Problem>{t('saveFailed')}</Problem>}
      </Loaded>
    </Section>
  );
}
