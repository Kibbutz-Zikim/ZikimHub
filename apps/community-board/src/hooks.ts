import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  useApp,
  useAppT,
  useCollection,
  useCurrentUser,
  useFormat,
  useRecords,
  type AppRecord,
} from '@zikim/sdk';
import {
  EVENTS,
  FOLLOWS,
  NOTICES,
  PLACES,
  SIGNUPS,
  completeEvent,
  completeSignups,
  type BoardEvent,
  type Follows,
  type Notice,
  type Place,
  type Signup,
} from './data';
import { entriesOf, markAdded, myItems, notAdded, type Item } from './myCalendar';
import { openCalendarFile } from './shared-candidate/calendarFile';
import { addDays, dateFor, daysBetween, minuteOf, momentOf, type Moment } from './time';
import { NO_FOLLOWS, stampSince } from './whatsNew';

/** The kibbutz's date and time, kept current while the screen is open. */
export function useNow(): Moment {
  const [instant, setInstant] = useState(() => Date.now());
  useEffect(() => {
    const update = () => setInstant(Date.now());
    const timer = setInterval(update, 30_000);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  return useMemo(() => momentOf(instant), [instant]);
}

/** Calls `refresh` when someone comes back to the app after a while, so the board isn't yesterday's. */
export function useOnReturn(refresh: () => void) {
  const last = useRef(0);
  useEffect(() => {
    last.current ||= Date.now();
    const check = () => {
      // Someone who only looked at a message for a moment doesn't need everything again.
      if (document.visibilityState !== 'visible' || Date.now() - last.current < 60_000) return;
      last.current = Date.now();
      refresh();
    };
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, [refresh]);
}

/** True only after `active` has lasted 300 ms, so quick loads don't flash a skeleton. */
export function useDelay(active: boolean): boolean {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => setLate(true), 300);
    return () => {
      clearTimeout(timer);
      setLate(false);
    };
  }, [active]);
  return active && late;
}

/** Stays true once it was true, so that nothing on the screen jumps while refreshing. */
export function useOnce(condition: boolean): boolean {
  const [once, setOnce] = useState(false);
  if (condition && !once) setOnce(true);
  return once || condition;
}

/** Runs something that saves: `busy` while it runs, `failed` if it didn't work. */
export function useSaving() {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const run = useCallback(async (work: () => Promise<unknown>) => {
    setBusy(true);
    setFailed(false);
    try {
      await work();
      return true;
    } catch {
      setFailed(true);
      return false;
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, failed, run };
}

/** The most records one request returns. */
export const MOST = 500;

type Status = 'loading' | 'ready' | 'error';
/** Several lists as one: ready once all of them are. */
const together = (...statuses: Status[]): Status =>
  statuses.find((status) => status === 'error') ??
  statuses.find((status) => status === 'loading') ??
  'ready';

/**
 * All events. Weekly ones are loaded on their own, so that one added long ago isn't cut off once there
 * are more events than one request returns.
 */
function useEvents() {
  const weekly = useRecords<BoardEvent>(EVENTS, { where: { weekly: true }, limit: MOST });
  const single = useRecords<BoardEvent>(EVENTS, { where: { weekly: false }, limit: MOST });
  const { reload: reloadWeekly } = weekly;
  const { reload: reloadSingle } = single;
  const reload = useCallback(() => {
    reloadWeekly();
    reloadSingle();
  }, [reloadWeekly, reloadSingle]);
  const records = useMemo(
    () =>
      [...weekly.records, ...single.records].map((record) => ({
        ...record,
        data: completeEvent(record.data),
      })),
    [weekly.records, single.records],
  );
  const status = together(weekly.status, single.status);
  /** Every event is here, so one that is missing was deleted. */
  const complete =
    status === 'ready' && weekly.records.length < MOST && single.records.length < MOST;
  return { status, records, complete, reload };
}

/** What this person asked to hear about: one private record, made the first time they choose. */
function useFollows() {
  const { status, records, reload } = useRecords<Follows>(FOLLOWS, { mine: true, order: 'oldest' });
  const collection = useCollection<Follows>(FOLLOWS);
  /** What to show: what was loaded, or what they chose since. */
  const [shown, setShown] = useState<{ from: AppRecord<Follows>[] | null; follows: Follows }>({
    from: null,
    follows: NO_FOLLOWS,
  });
  const loaded = { ...NO_FOLLOWS, ...records[0]?.data };
  if (status === 'ready' && shown.from !== records) setShown({ from: records, follows: loaded });

  const saved = useRef<{ id?: string; follows: Follows }>({ follows: NO_FOLLOWS });
  const waiting = useRef<Promise<unknown>>(Promise.resolve());
  useEffect(() => {
    if (status !== 'ready') return;
    saved.current = { id: records[0]?.id, follows: { ...NO_FOLLOWS, ...records[0]?.data } };
  }, [status, records]);

  /** One at a time, each on top of the one before, so that two quick choices are both kept. */
  const save = (change: (current: Follows) => Partial<Follows>): Promise<void> => {
    const show = (follows: Follows) => setShown((old) => ({ ...old, follows }));
    const work = waiting.current.then(async () => {
      const { id, follows } = saved.current;
      const changed = { ...follows, ...change(follows) };
      const next = stampSince(follows, changed, new Date().toISOString());
      show(next);
      try {
        const record = id
          ? await collection.update(id, next)
          : await collection.add(next, { visibility: 'private' });
        saved.current = { id: record.id, follows: next };
        reload(); // Also drops a list that was asked for before this was saved.
      } catch (error) {
        show(follows);
        throw error;
      }
    });
    waiting.current = work.catch(() => {});
    return work;
  };
  return { status, ready: useOnce(status === 'ready'), follows: shown.follows, save, reload };
}

/**
 * Everyone who signed up for one event. Those who come every time are loaded on their own, so that they
 * aren't cut off when many others sign up. What someone saves here shows even if loading again fails.
 */
export function useSignups(eventId: string) {
  const newest = useRecords<Signup>(SIGNUPS, { where: { eventId }, limit: MOST });
  const always = useRecords<Signup>(SIGNUPS, { where: { eventId, day: '' }, limit: MOST });
  const [saved, setSaved] = useState<AppRecord<Signup>[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const records = useMemo(() => {
    const byId = new Map<string, AppRecord<Signup>>();
    for (const record of [...newest.records, ...always.records, ...saved]) {
      const other = byId.get(record.id);
      if (!other || other.updatedAt <= record.updatedAt) byId.set(record.id, record);
    }
    return completeSignups([...byId.values()])
      .filter(({ id }) => !removed.includes(id))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }, [newest.records, always.records, saved, removed]);
  return {
    status: together(newest.status, always.status),
    records,
    reload: () => {
      newest.reload();
      always.reload();
    },
    saved: (record: AppRecord<Signup>) => setSaved((list) => [...list, record]),
    removed: (id: string) => setRemoved((list) => [...list, id]),
  };
}

/** What the screens share: everything on the board, and what this person asked for. */
export function useBoardData() {
  const now = useNow();
  const places = useRecords<Place>(PLACES, { order: 'oldest' });
  const notices = useRecords<Notice>(NOTICES);
  const events = useEvents();
  const signups = useRecords<Signup>(SIGNUPS, { mine: true, limit: MOST });
  /** Their own. */
  const mine = useMemo(() => completeSignups(signups.records), [signups.records]);
  const chosen = useFollows();
  const { ready: followsReady, follows, save, reload: reloadFollows } = chosen;
  const { reload: reloadPlaces } = places;
  const { reload: reloadNotices } = notices;
  const { reload: reloadEvents } = events;
  const { reload: reloadSignups } = signups;
  const reload = useCallback(() => {
    reloadPlaces();
    reloadNotices();
    reloadEvents();
    reloadSignups();
    reloadFollows();
  }, [reloadPlaces, reloadNotices, reloadEvents, reloadSignups, reloadFollows]);

  const loaded = useOnce(events.status === 'ready' && signups.status === 'ready') && followsReady;
  /** What they still miss in their own calendar. */
  const missing =
    loaded && follows.calendar
      ? notAdded(myItems(events.records, mine, follows, now), follows, now)
      : [];
  /** How many events the last calendar file had. */
  const [inFile, setInFile] = useState(0);

  /** Saves someone's choices, and remembers that `offered` don't have to be offered again. */
  const choose = (change: (current: Follows) => Partial<Follows>, offered: Item[] = []) =>
    save((current) => {
      const next = { ...current, ...change(current) };
      return { ...next, added: markAdded(next, offered, events.records, now) };
    });
  /** Opens a file with everything they still miss in their calendar. */
  const fillCalendar = () => {
    // Right away: a phone may refuse a file that opens long after the press.
    openCalendarFile(missing.flatMap((item) => entriesOf(item, follows.remind, now)));
    setInFile(missing.length);
    return choose(() => ({}), missing);
  };

  return {
    now,
    places,
    notices,
    events,
    signups: { ...signups, records: mine },
    /** Whether their own sign-ups and choices are loaded. */
    personal: {
      status: together(signups.status, chosen.status),
      records: signups.records,
      reload: () => {
        reloadSignups();
        reloadFollows();
      },
    },
    follows,
    /** All events and choices are here: before that, a missing event would look like a deleted one. */
    loaded,
    missing,
    inFile,
    choose,
    fillCalendar,
    /** They have seen what was in the last calendar file. */
    forgetFile: () => setInFile(0),
    reload,
  };
}
export type BoardData = ReturnType<typeof useBoardData>;

/**
 * Managers add and change everything on the board except sign-ups; the database enforces it too. They
 * are this app's admins, chosen in the hub's People app.
 */
export const useIsManager = () => useCurrentUser()?.isAppAdmin === true;

/** Before residents have the app, managers can fill the board with examples. */
export const useTrial = () => !useApp().manifest.environments.includes('prod');

/** Dates and times in the reader's language, from the board's wall-clock values. */
export function useBoardFormat() {
  const { t } = useAppT();
  const format = useFormat();
  const date = (day: string, options: Intl.DateTimeFormatOptions) =>
    format.date(dateFor({ day, minute: 0 }), { ...options, timeZone: 'UTC' });
  const time = (value: string | number) =>
    format.time(
      dateFor({ day: '2000-01-01', minute: typeof value === 'string' ? minuteOf(value) : value }),
      { timeStyle: 'short', timeZone: 'UTC' },
    );
  const weekday = (day: string) => date(day, { weekday: 'long' });
  const longDate = (day: string) => date(day, { weekday: 'long', day: 'numeric', month: 'long' });
  return {
    time,
    weekday,
    longDate,
    /** "Sun"; in Hebrew only the letter, without the word for "day". */
    shortWeekday: (day: string) => date(day, { weekday: 'short' }).replace('יום ', ''),
    dayNumber: (day: string) => date(day, { day: 'numeric' }),
    times: ({ from, to }: { from: string; to: string }) =>
      to ? `${time(from)} – ${time(to)}` : time(from),
    shortDate: (day: string) => date(day, { day: 'numeric', month: 'long' }),
    /** "Today", "Tomorrow", or the weekday with its date. */
    dayName: (day: string, today: string) => {
      if (day === today) return t('day.today');
      if (day === addDays(today, 1)) return t('day.tomorrow');
      return longDate(day);
    },
    daysAgo: (day: string, today: string) =>
      format.relative(Math.min(0, daysBetween(today, day)), 'day'),
  };
}

/** A place's name: the one the team typed, or the translated name of its kind. */
export function usePlaceName() {
  const { t } = useAppT();
  return (place: Place) => place.name || t(`kinds.${place.kind}`);
}
