import { useState } from 'react';
import { useAppT, useCurrentUser, useSettings } from '@zikim/sdk';
import {
  AppTile,
  Button,
  Hero,
  Modal,
  Page,
  Section,
  SimpleGrid,
  Skeleton,
  Stack,
  StateMessage,
  Text,
  TextInput,
  UserText,
} from '@zikim/ui';
import type { Notice } from './index';
import { THANKS_KINDS, type Thanks } from './data';
import { bySoonest, isPast, isSoon, needsAttention, suits, type Entry } from './logic';
import { NewDay, NoticeBar, SaveFailed, useDelay } from './parts';
import { RequestCard } from './RequestCard';
import type { Help } from './useHelp';

type Props = {
  help: Help;
  notice: Notice | null;
  onNotice: (notice: Notice | null) => void;
  onOpen: (view: 'ask' | 'volunteer' | 'admin') => void;
};

export function Home({ help, notice, onNotice, onOpen }: Props) {
  const { t } = useAppT();
  const { locale, textSize } = useSettings();
  const me = useCurrentUser();
  const [taking, setTaking] = useState<Entry | null>(null);
  const [note, setNote] = useState('');
  const [thanking, setThanking] = useState<Entry | null>(null);
  const [deleting, setDeleting] = useState<Entry | null>(null);
  const [newDay, setNewDay] = useState<Entry | null>(null);
  const [showBoard, setShowBoard] = useState(false);
  const { entries, today, volunteer, busy } = help;
  const firstLoad = help.status === 'loading' && entries.length === 0;
  const showSkeleton = useDelay(firstLoad);

  const mine = entries.filter((e) => e.request.isMine);
  const myTasks = entries.filter((e) => e.state === 'taken' && e.offer?.isMine).sort(bySoonest);
  const myBackups = entries.filter((e) => e.state === 'taken' && e.backup?.isMine).sort(bySoonest);
  // Taken by someone else, with nobody to step in yet.
  const needBackup = entries
    .filter(
      (e) =>
        e.state === 'taken' &&
        !e.backup &&
        !e.offer?.isMine &&
        !e.leftByMe &&
        !e.request.isMine &&
        !isPast(e.request.data, today) &&
        volunteer !== null &&
        suits(e.request.data, volunteer),
    )
    .sort(bySoonest);
  const attention = entries.filter((e) => needsAttention(e, help.now)).length;
  const open = entries
    .filter((e) => e.state === 'open' && !e.request.isMine && !isPast(e.request.data, today))
    .sort(bySoonest);
  const forMe = volunteer ? open.filter((e) => suits(e.request.data, volunteer)) : [];
  const others = open.filter((e) => !forMe.includes(e));

  /** Runs an action, then says how it went. */
  const act = async (work: Promise<unknown>, done: Notice | null) => {
    onNotice(null);
    if (await work) onNotice(done);
  };

  /** For actions that say themselves how it went. */
  const tell = async (work: Promise<Notice | null>) => {
    onNotice(null);
    onNotice(await work);
  };

  async function take() {
    if (!taking) return;
    onNotice(null);
    const result = await help.take(taking, note.trim(), locale);
    if (!result) return; // The message stays open with what they typed.
    setTaking(null);
    onNotice(result);
  }

  async function confirmDelete() {
    if (!deleting) return;
    onNotice(null);
    const result = await help.withdraw(deleting);
    if (!result) return;
    setDeleting(null);
    onNotice(result);
  }

  async function pickDay(date: string | null) {
    if (!newDay) return;
    onNotice(null);
    if (!(await help.reopen(newDay, date))) return;
    setNewDay(null);
    onNotice('sent');
  }

  async function confirmDone(kind: Thanks['kind']) {
    if (!thanking) return;
    onNotice(null);
    const result = await help.close(thanking, kind);
    if (!result) return;
    setThanking(null);
    onNotice(result);
  }

  const openCard = (entry: Entry) => (
    <RequestCard key={entry.request.id} entry={entry} help={help}>
      <Button
        variant="light"
        disabled={busy}
        onClick={() => {
          setNote('');
          setTaking(entry);
        }}
      >
        {t('board.take')}
      </Button>
    </RequestCard>
  );

  return (
    <Page>
      <Hero title={t('home.title')} subtitle={t('home.subtitle')} />

      <NoticeBar notice={notice} />
      <SaveFailed show={help.failed && !taking && !thanking && !deleting && !newDay} />

      <SimpleGrid cols={textSize === 'xlarge' ? 1 : 2} spacing="md">
        <AppTile
          icon="🙋"
          label={t('home.ask')}
          description={t('home.askHint')}
          onClick={() => onOpen('ask')}
        />
        <AppTile
          icon="🤝"
          label={volunteer ? t('home.volunteerEdit') : t('home.volunteer')}
          description={volunteer ? t('home.volunteerEditHint') : t('home.volunteerHint')}
          onClick={() => onOpen('volunteer')}
        />
      </SimpleGrid>

      {me?.isAppAdmin && (
        <Button variant="default" fullWidth onClick={() => onOpen('admin')}>
          {attention > 0 ? t('home.adminCount', { count: attention }) : t('home.admin')}
        </Button>
      )}

      {showSkeleton && (
        <Stack gap="sm">
          <Skeleton h={120} />
          <Skeleton h={120} />
        </Stack>
      )}
      {help.status === 'error' && (
        <StateMessage
          icon="⚠️"
          title={t('loadError.title')}
          message={t('loadError.message')}
          action={{ label: t('loadError.retry'), onClick: help.reload }}
        />
      )}

      {mine.length > 0 && (
        <Section title={t('mine.title')} icon="🙋">
          <Stack gap="sm">
            {mine.map((entry) => (
              <RequestCard key={entry.request.id} entry={entry} help={help} showName={false}>
                <Text fw={600}>
                  {entry.offer
                    ? t(
                        entry.state === 'done'
                          ? 'mine.done'
                          : entry.awaiting
                            ? entry.cancelled
                              ? 'mine.awaitingInstead'
                              : 'mine.awaiting'
                            : entry.cancelled
                              ? 'mine.replaced'
                              : 'mine.taken',
                        {
                          name: entry.offer.ownerName ?? t('card.formerMember'),
                          previous: entry.cancelled?.ownerName ?? t('card.formerMember'),
                        },
                      )
                    : isPast(entry.request.data, today)
                      ? t('mine.past')
                      : entry.cancelled
                        ? t('mine.cancelled', {
                            name: entry.cancelled.ownerName ?? t('card.formerMember'),
                          })
                        : t('mine.waiting')}
                </Text>
                {needsAttention(entry, help.now) && !isPast(entry.request.data, today) && (
                  <Text>{t('mine.advice')}</Text>
                )}
                {entry.offer?.data.note && (
                  <UserText lang={entry.offer.data.lang}>{entry.offer.data.note}</UserText>
                )}
                {!entry.offer && isPast(entry.request.data, today) && (
                  <Button disabled={busy} onClick={() => setNewDay(entry)}>
                    {t('mine.newDay')}
                  </Button>
                )}
                <Button
                  variant={entry.state === 'done' ? 'filled' : 'light'}
                  disabled={busy}
                  onClick={() => (entry.offer ? setThanking(entry) : setDeleting(entry))}
                >
                  {t(entry.state === 'open' ? 'mine.cancel' : 'mine.confirm')}
                </Button>
                {entry.offer && (
                  <Button
                    variant="subtle"
                    disabled={busy}
                    onClick={() =>
                      isPast(entry.request.data, today)
                        ? setNewDay(entry)
                        : void act(help.reopen(entry), 'sent')
                    }
                  >
                    {t('mine.reopen')}
                  </Button>
                )}
              </RequestCard>
            ))}
          </Stack>
        </Section>
      )}

      {myTasks.length > 0 && (
        <Section title={t('tasks.title')} icon="✅">
          <Stack gap="sm">
            {myTasks.map((entry) => (
              <RequestCard key={entry.request.id} entry={entry} help={help}>
                {entry.awaiting ? (
                  <Text fw={600}>
                    {entry.cancelled
                      ? t('tasks.promoted', {
                          name: entry.cancelled.ownerName ?? t('card.formerMember'),
                        })
                      : t('tasks.yourTurn')}
                  </Text>
                ) : (
                  isSoon(entry.request.data, today) && <Text>{t('tasks.soon')}</Text>
                )}
                {entry.awaiting ? (
                  <Button disabled={busy} onClick={() => void tell(help.confirm(entry))}>
                    {t('tasks.confirm')}
                  </Button>
                ) : (
                  <Button disabled={busy} onClick={() => void act(help.finish(entry), 'finished')}>
                    {t('tasks.done')}
                  </Button>
                )}
                <Button
                  variant="subtle"
                  disabled={busy}
                  onClick={() => void tell(help.giveBack(entry))}
                >
                  {t(entry.awaiting ? 'tasks.cannot' : 'tasks.giveBack')}
                </Button>
              </RequestCard>
            ))}
          </Stack>
        </Section>
      )}

      {myBackups.length > 0 && (
        <Section title={t('backup.mine')} icon="🛟">
          <Stack gap="sm">
            {myBackups.map((entry) => (
              <RequestCard key={entry.request.id} entry={entry} help={help}>
                <Text>
                  {t('backup.explain', {
                    name: entry.offer?.ownerName ?? t('card.formerMember'),
                  })}
                </Text>
                <Button
                  variant="subtle"
                  disabled={busy}
                  onClick={() => void act(help.stopBackup(entry), null)}
                >
                  {t('backup.stop')}
                </Button>
              </RequestCard>
            ))}
          </Stack>
        </Section>
      )}

      {forMe.length > 0 && (
        <Section title={t('forMe.title', { count: forMe.length })} icon="🔔">
          <Stack gap="sm">{forMe.map(openCard)}</Stack>
        </Section>
      )}

      {!volunteer && !showBoard && open.length > 0 && (
        <Button variant="default" fullWidth onClick={() => setShowBoard(true)}>
          {t('board.show', { count: open.length })}
        </Button>
      )}

      {(volunteer || showBoard) &&
        (others.length > 0 || (help.status === 'ready' && open.length === 0)) && (
          <Section title={t(forMe.length > 0 ? 'board.others' : 'board.title')} icon="📋">
            {others.length > 0 ? (
              <Stack gap="sm">{others.map(openCard)}</Stack>
            ) : (
              <StateMessage icon="🌿" title={t('board.emptyTitle')} message={t('board.empty')} />
            )}
          </Section>
        )}

      {needBackup.length > 0 && (
        <Section title={t('backup.title')} description={t('backup.hint')} icon="🛟">
          <Stack gap="sm">
            {needBackup.map((entry) => (
              <RequestCard key={entry.request.id} entry={entry} help={help}>
                <Text>
                  {t('backup.takenBy', { name: entry.offer?.ownerName ?? t('card.formerMember') })}
                </Text>
                <Button
                  variant="light"
                  disabled={busy}
                  onClick={() => void tell(help.beBackup(entry, locale))}
                >
                  {t('backup.be')}
                </Button>
              </RequestCard>
            ))}
          </Stack>
        </Section>
      )}

      {help.thanks.length > 0 && (
        <Section title={t('thanks.title')} icon="💛">
          <Stack gap="sm">
            {help.thanks.map((record) => (
              <Text key={record.id}>
                {t(`thanks.from.${record.data.kind}`, {
                  name: record.ownerName ?? t('card.formerMember'),
                })}
              </Text>
            ))}
          </Stack>
        </Section>
      )}

      {help.helpedCount > 0 && (
        <Text ta="center" c="dimmed">
          {t('home.helped', { count: help.helpedCount })}
        </Text>
      )}

      <Modal opened={taking !== null} onClose={() => setTaking(null)} title={t('take.title')}>
        <Stack gap="md">
          <Text>
            {t('take.message', { name: taking?.request.ownerName ?? t('card.formerMember') })}
          </Text>
          <TextInput
            label={t('take.note')}
            description={t('take.noteHint')}
            value={note}
            maxLength={150}
            dir="auto"
            onChange={(e) => setNote(e.currentTarget.value)}
          />
          <SaveFailed show={help.failed} />
          <Button loading={busy} onClick={() => void take()}>
            {t('take.confirm')}
          </Button>
        </Stack>
      </Modal>

      <Modal
        opened={deleting !== null}
        onClose={() => setDeleting(null)}
        title={t('admin.deleteTitle')}
      >
        <Stack gap="md">
          <Text>{t('admin.deleteMessage', { text: deleting?.request.data.text })}</Text>
          <SaveFailed show={help.failed} />
          <Button color="red" loading={busy} onClick={() => void confirmDelete()}>
            {t('mine.deleteYes')}
          </Button>
          <Button variant="default" onClick={() => setDeleting(null)}>
            {t('admin.keep')}
          </Button>
        </Stack>
      </Modal>

      <NewDay
        opened={newDay !== null}
        help={help}
        onPick={(date) => void pickDay(date)}
        onClose={() => setNewDay(null)}
      />

      <Modal
        opened={thanking !== null}
        onClose={() => setThanking(null)}
        title={t('thanks.ask', { name: thanking?.offer?.ownerName ?? t('card.formerMember') })}
      >
        <Stack gap="sm">
          <Text>{t('thanks.hint')}</Text>
          <SaveFailed show={help.failed} />
          {THANKS_KINDS.map((kind) => (
            <Button
              key={kind}
              variant="light"
              disabled={busy}
              onClick={() => void confirmDone(kind)}
            >
              {t(`thanks.${kind}`)}
            </Button>
          ))}
          <Button variant="subtle" disabled={busy} onClick={() => void confirmDone('quiet')}>
            {t('thanks.skip')}
          </Button>
        </Stack>
      </Modal>
    </Page>
  );
}
