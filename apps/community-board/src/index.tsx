import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp, useAppT, useSettings, type AppRecord } from '@zikim/sdk';
import {
  Box,
  Button,
  Group,
  Hero,
  Modal,
  Page,
  PageHeader,
  Section,
  Stack,
  StateMessage,
  Text,
} from '@zikim/ui';
import type { BoardEvent, Notice, Place } from './data';
import { EventForm } from './EventForm';
import { EventPage } from './EventPage';
import { Events, type Browse } from './Events';
import { ForYou } from './ForYou';
import {
  useBoardData,
  useBoardFormat,
  useIsManager,
  useOnReturn,
  useOnce,
  type BoardData,
} from './hooks';
import { Manage } from './Manage';
import { NoticeForm } from './NoticeForm';
import { ImportantNotices, Notices } from './Notices';
import { Message } from './parts';
import { PlaceForm } from './PlaceForm';
import { Places } from './Places';
import { currentDay, currentNotices } from './schedule';
import { useBackButton } from './shared-candidate/useBackButton';
import { Subscriptions } from './Subscriptions';
import { whatsNew } from './whatsNew';

/** A screen on top of the board. */
type Screen =
  | { name: 'manage' }
  | { name: 'subscriptions' }
  | { name: 'event'; record: AppRecord<BoardEvent>; day: string }
  /** `copyOf`: a new event that starts from another one. */
  | { name: 'eventForm'; record?: AppRecord<BoardEvent>; copyOf?: BoardEvent }
  | { name: 'notice'; record?: AppRecord<Notice> }
  | { name: 'place'; record?: AppRecord<Place> };
export type Go = (screen: Screen) => void;

/** Where someone was on a screen, to bring them back there. */
type Spot = { scroll: number; focus: Element | null };

/** What's open, what's on and what's new at the kibbutz. See DESIGN.md. */
export default function CommunityBoard() {
  // The last one is showing; without any, the board is. Back goes to the one before.
  const [screens, setScreens] = useState<Screen[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  /** How many screens to keep, while asking whether to leave a form with unsaved changes. */
  const [leaving, setLeaving] = useState<number | null>(null);
  const { t } = useAppT();
  const data = useBoardData();
  const top = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  /** By how many screens are open. The board and the management screen stay where they were. */
  const spots = useRef<(Spot | undefined)[]>([]);
  const edited = useRef(false);
  const shown = useRef<Screen | undefined>(undefined);
  const screen = screens.at(-1);
  const { reload, forgetFile } = data;
  useOnReturn(reload);

  /** Closes all but the first `keep` screens, unless someone still has to say yes to that. */
  const close = (keep: number, sure = false): boolean => {
    if (edited.current && !sure) {
      setLeaving(keep);
      return false;
    }
    setLeaving(null);
    setMessage(null);
    forgetFile();
    setScreens((open) => open.slice(0, keep));
    return true;
  };
  useBackButton(screens.length, close);
  const onEdited = useCallback((now: boolean) => {
    edited.current = now;
  }, []);

  // A new screen starts at its top, for the eyes and for screen readers.
  useEffect(() => {
    shown.current = screen;
    if (first.current) {
      first.current = false;
      return;
    }
    const spot = spots.current[screens.length];
    spots.current.length = screens.length;
    if (spot && (!screen || screen.name === 'manage')) {
      window.scrollTo(0, spot.scroll);
      if (spot.focus instanceof HTMLElement) spot.focus.focus({ preventScroll: true });
      return;
    }
    top.current?.focus({ preventScroll: true });
    top.current?.scrollIntoView?.();
  }, [screen, screens.length]);

  const go: Go = (next) => {
    spots.current[screens.length] = { scroll: window.scrollY, focus: document.activeElement };
    setMessage(null);
    forgetFile();
    setScreens([...screens, next]);
  };
  const open = (record: AppRecord<BoardEvent>, day: string) => go({ name: 'event', record, day });
  /** Something was saved: shows `next`, with the good news at the top. */
  const finish = (text: string, next: Screen[], stay = false) => {
    reload();
    // While it was being saved, someone may have gone elsewhere.
    if (shown.current !== screen) return;
    if (!stay) spots.current.length = 0;
    setMessage(text);
    setScreens(next);
  };
  const done = (text: string) => finish(text, screens.slice(0, -1));
  /** After the event form, or a change on the event's page, the event as everyone will see it. */
  const showEvent = (text: string, record: AppRecord<BoardEvent>, day: string) =>
    finish(text, [...withoutEvent(screens), { name: 'event', record, day }], true);
  const removedEvent = () => finish(t('saved.removed'), withoutEvent(screens));

  const frame = {
    onBack: () => close(screens.length - 1),
    backLabel: screens.length === 1 ? t('form.back') : undefined,
  };
  const formFrame = { ...frame, onEdited };
  return (
    <Box ref={top} tabIndex={-1} style={{ outline: 'none', scrollMarginTop: '6rem' }}>
      {/* These two stay in place while another screen is open, so coming back is instant. */}
      <Box display={screen ? 'none' : undefined}>
        <Board data={data} message={screen ? null : message} go={go} open={open} />
      </Box>
      {screens[0]?.name === 'manage' && (
        <Box display={screens.length > 1 ? 'none' : undefined}>
          <Manage
            {...frame}
            backLabel={t('form.back')}
            data={data}
            message={screens.length > 1 ? null : message}
            go={go}
            open={open}
          />
        </Box>
      )}
      {screen?.name === 'subscriptions' && <Subscriptions {...frame} data={data} onOpen={open} />}
      {screen?.name === 'event' && (
        <OpenEvent
          {...frame}
          screen={screen}
          data={data}
          message={message}
          go={go}
          onChanged={showEvent}
        />
      )}
      {screen?.name === 'eventForm' && (
        <EventForm
          frame={formFrame}
          record={screen.record}
          copyOf={screen.copyOf}
          onSaved={showEvent}
          onRemoved={removedEvent}
        />
      )}
      {screen?.name === 'notice' && (
        <NoticeForm frame={formFrame} record={screen.record} onDone={done} />
      )}
      {screen?.name === 'place' && (
        <PlaceForm frame={formFrame} record={screen.record} onDone={done} />
      )}
      <Modal opened={leaving !== null} onClose={() => setLeaving(null)} title={t('leave.title')}>
        <Stack gap="lg">
          <Text>{t('leave.message')}</Text>
          <Group>
            <Button onClick={() => setLeaving(null)}>{t('leave.stay')}</Button>
            <Button variant="default" onClick={() => close(leaving ?? 0, true)}>
              {t('leave.leave')}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Box>
  );
}

/** The screens below an event's page and its form. */
const withoutEvent = (screens: Screen[]) =>
  screens.filter(({ name }) => name !== 'event' && name !== 'eventForm');

/** An event's page, with the event as it is now: it may be changed or deleted while the page is open. */
function OpenEvent({
  screen: { record, day },
  data,
  ...page
}: {
  screen: { record: AppRecord<BoardEvent>; day: string };
  data: BoardData;
  message: string | null;
  onBack: () => void;
  backLabel?: string;
  go: Go;
  onChanged: (message: string, record: AppRecord<BoardEvent>, day: string) => void;
}) {
  const { t } = useAppT();
  const loaded = data.events.records.find(({ id }) => id === record.id);
  if (!loaded && data.events.complete) {
    return (
      <Page>
        <PageHeader title={record.data.title} onBack={page.onBack} backLabel={page.backLabel} />
        <StateMessage icon="🍃" title={t('eventPage.gone')} message={t('eventPage.goneHelp')} />
      </Page>
    );
  }
  // Right after saving, the list is still the one from before.
  const newest = loaded && loaded.updatedAt >= record.updatedAt ? loaded : record;
  const today = currentDay(newest.data, day, data.now);
  return (
    <EventPage {...page} key={`${newest.id} ${today}`} record={newest} day={today} data={data} />
  );
}

function Board({
  data,
  message,
  go,
  open,
}: {
  data: BoardData;
  message: string | null;
  go: Go;
  /** Opens an event on one of its days. */
  open: (record: AppRecord<BoardEvent>, day: string) => void;
}) {
  const { t } = useAppT();
  const { manifest } = useApp();
  const { locale } = useSettings();
  const format = useBoardFormat();
  const isManager = useIsManager();
  const { now, places, notices, events, signups, follows } = data;
  const [browse, setBrowse] = useState<Browse>({
    mode: 'list',
    type: null,
    audience: null,
    filter: false,
    day: '',
    all: false,
  });
  const onBrowse = useCallback(
    (changes: Partial<Browse>) => setBrowse((b) => ({ ...b, ...changes })),
    [],
  );

  const current = currentNotices(notices.records, now.day);
  // Without all of them, one that is missing isn't necessarily gone.
  const allEvents = useOnce(events.complete);
  const important = current.filter((n) => n.data.important);
  const editNotice = (record: AppRecord<Notice>) => go({ name: 'notice', record });
  const news = (data.loaded ? whatsNew(events.records, signups.records, follows, now) : []).filter(
    ({ kind }) => kind !== 'removed' || allEvents,
  );

  return (
    <Page>
      <Hero title={manifest.name[locale]} subtitle={format.longDate(now.day)} />
      <Message>{message}</Message>
      {isManager && (
        <Section title={t('manage.title')} description={t('manage.onlyManagers')} icon="🛠️">
          <Button onClick={() => go({ name: 'eventForm' })}>{t('manage.addEvent')}</Button>
          <Button variant="light" onClick={() => go({ name: 'manage' })}>
            {t('manage.open')}
          </Button>
        </Section>
      )}
      <ImportantNotices notices={important} onEdit={editNotice} />
      <ForYou news={news} data={data} onOpen={open} />
      <Places state={places} now={now} onEdit={(record) => go({ name: 'place', record })} />
      <Events
        data={data}
        browse={browse}
        onBrowse={onBrowse}
        onOpen={open}
        onSubscriptions={() => go({ name: 'subscriptions' })}
      />
      <Notices
        state={notices}
        notices={current.filter((n) => !n.data.important)}
        hasImportant={important.length > 0}
        onEdit={editNotice}
      />
      {!isManager && (
        <Text c="dimmed" ta="center">
          {t('manage.ask')}
        </Text>
      )}
    </Page>
  );
}
