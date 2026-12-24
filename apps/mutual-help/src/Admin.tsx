import { useState, type FormEvent } from 'react';
import {
  LOCALE_NATIVE_NAMES,
  SUPPORTED_LOCALES,
  useAppT,
  useFormat,
  useRecords,
  type Locale,
} from '@zikim/sdk';
import {
  Badge,
  Button,
  Card,
  Group,
  Modal,
  Page,
  PageHeader,
  Section,
  Skeleton,
  Stack,
  StateMessage,
  Tabs,
  Text,
  TextInput,
} from '@zikim/ui';
import type { Notice } from './index';
import { PARTS, VOLUNTEERS, isVolunteer, type Volunteer } from './data';
import { bySoonest, isPast, needsAttention, type Entry } from './logic';
import { NewDay, NoticeBar, SaveFailed, ScrollHere, useDelay, useTopicLook } from './parts';
import { RequestCard } from './RequestCard';
import type { Help } from './useHelp';
import { useLoaded } from './useLoaded';

type Tab = 'requests' | 'volunteers' | 'topics';
const TABS: Tab[] = ['requests', 'volunteers', 'topics'];

type Shared = {
  help: Help;
  /** Runs an action, then says how it went. */
  act: (work: Promise<unknown>, done: Notice | null) => Promise<boolean>;
};
type Question = { title: string; message: string; confirm: string; run: () => Promise<unknown> };

/** For the app's admins, who are chosen in the hub's People app. */
export function Admin({
  help,
  notice,
  onNotice,
  onAsk,
  onBack,
}: {
  help: Help;
  notice: Notice | null;
  onNotice: (notice: Notice | null) => void;
  onAsk: () => void;
  onBack: () => void;
}) {
  const { t } = useAppT();
  const [tab, setTab] = useState<Tab>('requests');
  const [question, setQuestion] = useState<Question | null>(null);
  const [newDay, setNewDay] = useState<Entry | null>(null);

  const act: Shared['act'] = async (work, done) => {
    onNotice(null);
    const ok = Boolean(await work);
    if (ok) onNotice(done);
    return ok;
  };

  return (
    <Page>
      <ScrollHere />
      <PageHeader
        title={t('admin.title')}
        description={t('admin.subtitle')}
        onBack={onBack}
        backLabel={t('back')}
      />
      <NoticeBar notice={notice} />
      <SaveFailed show={help.failed && !question && !newDay} />

      <Tabs value={tab} onChange={(v) => v && setTab(v as Tab)} keepMounted={false}>
        <Tabs.List>
          {TABS.map((id) => (
            <Tabs.Tab key={id} value={id}>
              {t(`admin.tab.${id}`)}
            </Tabs.Tab>
          ))}
        </Tabs.List>
        <Tabs.Panel value="requests" pt="lg">
          <Requests
            help={help}
            act={act}
            onAsk={onAsk}
            onQuestion={setQuestion}
            onNewDay={setNewDay}
          />
        </Tabs.Panel>
        <Tabs.Panel value="volunteers" pt="lg">
          <Volunteers help={help} act={act} onQuestion={setQuestion} />
        </Tabs.Panel>
        <Tabs.Panel value="topics" pt="lg">
          <Topics help={help} act={act} />
        </Tabs.Panel>
      </Tabs>

      <NewDay
        opened={newDay !== null}
        help={help}
        onPick={(date) =>
          newDay &&
          void act(help.reopen(newDay, date), 'reopened').then((ok) => ok && setNewDay(null))
        }
        onClose={() => setNewDay(null)}
      />

      <Modal
        opened={question !== null}
        onClose={() => setQuestion(null)}
        title={question?.title ?? ''}
      >
        <Stack gap="md">
          <Text>{question?.message}</Text>
          <SaveFailed show={help.failed} />
          <Button
            color="red"
            loading={help.busy}
            onClick={() => void question?.run().then((ok) => ok && setQuestion(null))}
          >
            {question?.confirm}
          </Button>
          <Button variant="default" onClick={() => setQuestion(null)}>
            {t('admin.keep')}
          </Button>
        </Stack>
      </Modal>
    </Page>
  );
}

type Asks = { onQuestion: (question: Question) => void };

function Requests({
  help,
  act,
  onAsk,
  onQuestion,
  onNewDay,
}: Shared & Asks & { onAsk: () => void; onNewDay: (entry: Entry) => void }) {
  const { t } = useAppT();
  const urgentFirst = (a: Entry, b: Entry) =>
    Number(needsAttention(b, help.now)) - Number(needsAttention(a, help.now)) || bySoonest(a, b);
  const entries = [...help.entries].sort(urgentFirst);
  const waiting = entries.filter((e) => needsAttention(e, help.now)).length;

  return (
    <Stack gap="lg">
      <Button fullWidth onClick={onAsk}>
        {t('admin.addRequest')}
      </Button>
      {waiting > 0 && <Text fw={600}>{t('admin.waiting', { count: waiting })}</Text>}
      {help.status === 'error' && (
        <StateMessage
          icon="⚠️"
          title={t('loadError.title')}
          message={t('loadError.message')}
          action={{ label: t('loadError.retry'), onClick: help.reload }}
        />
      )}
      {help.status === 'ready' && entries.length === 0 && (
        <StateMessage icon="🌿" title={t('admin.noRequests')} />
      )}
      {entries.map((entry) => (
        <RequestCard key={entry.request.id} entry={entry} help={help}>
          <Text fw={600}>
            {entry.offer
              ? t(
                  `admin.state.${entry.awaiting ? 'awaiting' : entry.state === 'done' ? 'done' : 'taken'}`,
                  {
                    name: entry.offer.ownerName ?? t('card.formerMember'),
                  },
                )
              : entry.cancelled
                ? t('admin.state.cancelled', {
                    name: entry.cancelled.ownerName ?? t('card.formerMember'),
                  })
                : t(needsAttention(entry, help.now) ? 'admin.state.late' : 'admin.state.open')}
          </Text>
          {entry.state === 'taken' && (
            <Text c="dimmed">
              {entry.backup
                ? t('admin.backup', { name: entry.backup.ownerName ?? t('card.formerMember') })
                : t('admin.noBackup')}
            </Text>
          )}
          {(entry.offer || isPast(entry.request.data, help.today)) && (
            <Button
              variant="light"
              disabled={help.busy}
              onClick={() =>
                isPast(entry.request.data, help.today)
                  ? onNewDay(entry)
                  : void act(help.reopen(entry), 'reopened')
              }
            >
              {t('admin.reopen')}
            </Button>
          )}
          <Button
            variant="subtle"
            color="red"
            disabled={help.busy}
            onClick={() =>
              onQuestion({
                title: t('admin.deleteTitle'),
                message: t('admin.deleteMessage', { text: entry.request.data.text }),
                confirm: t('admin.delete'),
                run: () => act(help.adminDelete(entry), 'closed'),
              })
            }
          >
            {t('admin.delete')}
          </Button>
        </RequestCard>
      ))}
    </Stack>
  );
}

function Volunteers({ help, act, onQuestion }: Shared & Asks) {
  const { t } = useAppT();
  const format = useFormat();
  const look = useTopicLook(help.topics);
  // Volunteers' records are private: only they and the app's admins can load them.
  const list = useRecords<Volunteer>(VOLUNTEERS, { limit: 500 });
  const { status, reload } = list;
  const records = useLoaded(list, isVolunteer) ?? [];
  const showSkeleton = useDelay(status === 'loading' && records.length === 0);

  if (status === 'error') {
    return (
      <StateMessage
        icon="⚠️"
        title={t('admin.volunteersError')}
        message={t('loadError.message')}
        action={{ label: t('loadError.retry'), onClick: reload }}
      />
    );
  }
  if (status === 'ready' && records.length === 0) {
    return <StateMessage icon="🤝" title={t('admin.noVolunteers')} message={t('admin.invite')} />;
  }
  return (
    <Stack gap="md">
      {showSkeleton && <Skeleton h={120} />}
      {records.map((record) => {
        const name = record.ownerName ?? t('card.formerMember');
        const { kinds, days, parts } = record.data;
        return (
          <Card key={record.id} component="article" padding="md">
            <Stack gap="xs">
              <Text fw={700}>
                <bdi>{name}</bdi>
              </Text>
              <Group gap="xs">
                {kinds.map((k) => (
                  <Badge key={k} variant="light">
                    {look(k).icon} {look(k).label}
                  </Badge>
                ))}
              </Group>
              <Text>
                {days.length === 7
                  ? t('admin.everyDay')
                  : [...days]
                      .sort()
                      // 1 February 2026 was a Sunday.
                      .map((d) => format.date(new Date(2026, 1, 1 + d), { weekday: 'short' }))
                      .join(', ')}
              </Text>
              <Text>
                {parts.length === PARTS.length
                  ? t('part.any')
                  : PARTS.filter((p) => parts.includes(p))
                      .map((p) => t(`part.${p}`))
                      .join(', ')}
              </Text>
              <Button
                variant="subtle"
                color="red"
                disabled={help.busy}
                onClick={() =>
                  onQuestion({
                    title: t('admin.removeVolunteerTitle'),
                    message: t('admin.removeVolunteerMessage', { name }),
                    confirm: t('admin.removeVolunteer'),
                    run: async () => {
                      const ok = await act(help.removeVolunteer(record.id), 'volunteerRemoved');
                      reload();
                      return ok;
                    },
                  })
                }
              >
                {t('admin.removeVolunteer')}
              </Button>
            </Stack>
          </Card>
        );
      })}
    </Stack>
  );
}

function Topics({ help, act }: Shared) {
  const { t } = useAppT();
  const look = useTopicLook(help.topics);
  const [icon, setIcon] = useState('');
  const [names, setNames] = useState<Partial<Record<Locale, string>>>({});
  const [missing, setMissing] = useState(false);
  const shown = help.topics.filter((x) => !x.hidden).length;

  async function add(event: FormEvent) {
    event.preventDefault();
    const clean = Object.fromEntries(
      Object.entries(names)
        .map(([locale, name]) => [locale, name.trim()])
        .filter(([, name]) => name),
    ) as Partial<Record<Locale, string>>;
    setMissing(!clean.he);
    if (!clean.he) return;
    if (await act(help.addTopic(icon.trim() || '💛', clean), 'topicAdded')) {
      setIcon('');
      setNames({});
    }
  }

  return (
    <Stack gap="lg">
      <Section title={t('admin.topics.title')} description={t('admin.topics.hint')}>
        <Stack gap="sm">
          {help.topics.map((topic) => (
            <Group key={topic.key} justify="space-between" gap="sm">
              <Text fw={600} c={topic.hidden ? 'dimmed' : undefined}>
                {topic.icon} <bdi>{look(topic.key).label}</bdi>
                {topic.hidden && ` (${t('admin.topics.hidden')})`}
              </Text>
              <Button
                variant="subtle"
                color={topic.hidden ? undefined : 'red'}
                disabled={help.busy || (!topic.hidden && shown === 1)}
                aria-label={t(topic.hidden ? 'admin.topics.showName' : 'admin.topics.hideName', {
                  name: look(topic.key).label,
                })}
                onClick={() => void act(help.setTopicHidden(topic, !topic.hidden), null)}
              >
                {t(topic.hidden ? 'admin.topics.show' : 'admin.topics.hide')}
              </Button>
            </Group>
          ))}
        </Stack>
      </Section>
      <Section title={t('admin.topics.addTitle')}>
        <form onSubmit={(e) => void add(e)} noValidate>
          <Stack gap="md">
            <TextInput
              label={t('admin.topics.icon')}
              description={t('admin.topics.iconHint')}
              value={icon}
              maxLength={8}
              onChange={(e) => setIcon(e.currentTarget.value)}
            />
            {SUPPORTED_LOCALES.map((locale) => (
              <TextInput
                key={locale}
                label={t(locale === 'he' ? 'admin.topics.name' : 'admin.topics.nameOptional', {
                  language: LOCALE_NATIVE_NAMES[locale],
                })}
                value={names[locale] ?? ''}
                maxLength={30}
                dir="auto"
                error={missing && locale === 'he' ? t('admin.topics.nameError') : undefined}
                onChange={(e) => {
                  const { value } = e.currentTarget;
                  setNames((old) => ({ ...old, [locale]: value }));
                }}
              />
            ))}
            <Button type="submit" loading={help.busy}>
              {t('admin.topics.add')}
            </Button>
          </Stack>
        </form>
      </Section>
    </Stack>
  );
}
