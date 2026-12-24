import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAppT, useCollection, useCurrentUser, useFormat } from '@zikim/sdk';
import { loadBlocks, loadBookings, type Context } from './actions';
import {
  APPROVALS,
  BLOCKS,
  BOOKINGS,
  BOOKING_DETAILS,
  SERVICES,
  type Approval,
  type Block,
  type Booking,
  type BookingDetails,
  type Service,
  type ServiceRecord,
} from './data';
import { addMonths, dateOf, endsNextDay, nowInIsrael, toUtcDate, type TimeRange } from './time';

/** Who is asking, their store and the clock: what every action needs. */
export function useBooking(): Context {
  const me = useCurrentUser();
  const services = useCollection<Service>(SERVICES);
  const blocks = useCollection<Block>(BLOCKS);
  const bookings = useCollection<Booking>(BOOKINGS);
  const approvals = useCollection<Approval>(APPROVALS);
  const details = useCollection<BookingDetails>(BOOKING_DETAILS);
  return useMemo(
    () => ({
      me,
      store: { services, blocks, bookings, approvals, details },
      now: () => nowInIsrael(),
    }),
    [me, services, blocks, bookings, approvals, details],
  );
}

export type Load<T> = {
  status: 'loading' | 'ready' | 'error';
  /** Kept while the same thing reloads; `null` as soon as something else is asked for. */
  data: T | null;
  reload: () => void;
};

/** Runs `load` when it changes (wrap it in `useCallback`) and on `reload()`. */
export function useLoad<T>(load: () => Promise<T>): Load<T> {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    load: () => Promise<T>;
    attempt: number;
    failed: boolean;
    data: T | null;
  } | null>(null);

  useEffect(() => {
    let alive = true;
    load().then(
      (data) => alive && setResult({ load, attempt, failed: false, data }),
      () =>
        alive &&
        setResult((old) => ({
          load,
          attempt,
          failed: true,
          data: old?.load === load ? old.data : null,
        })),
    );
    return () => {
      alive = false;
    };
  }, [load, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const same = result?.load === load ? result : null;
  const settled = same?.attempt === attempt;
  return {
    status: !settled ? 'loading' : same.failed ? 'error' : 'ready',
    data: same?.data ?? null,
    reload,
  };
}

export type ServiceTimes = {
  bookings: Awaited<ReturnType<typeof loadBookings>>['records'];
  blocks: Block[];
  complete: boolean;
};

/** Blocks and live bookings for a month, with its neighbours: an evening can run on into either. */
export function useServiceTimes(context: Context, service: ServiceRecord, month: string) {
  const { store } = context;
  const load = useCallback(async (): Promise<ServiceTimes> => {
    const [bookings, blocks] = await Promise.all([
      loadBookings(store, service, [month, addMonths(month, 1)]),
      loadBlocks(store, service.id),
    ]);
    return {
      bookings: bookings.records,
      blocks: blocks.records.map((b) => b.data),
      complete: bookings.complete && blocks.complete,
    };
  }, [store, service, month]);
  return useLoad(load);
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

/** Israel wall-clock times in the reader's language, whatever the device's own time zone. */
export function useWhen() {
  const { t } = useAppT();
  const format = useFormat();
  const day = (time: string) =>
    format.date(toUtcDate(dateOf(time)), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: time.slice(0, 4) === nowInIsrael().slice(0, 4) ? undefined : 'numeric',
      timeZone: 'UTC',
    });
  const clock = (time: string) =>
    format.time(toUtcDate(time), { timeStyle: 'short', timeZone: 'UTC' });
  /** "from 20:00 to 02:00 the next day" */
  const hours = (range: TimeRange) =>
    t(endsNextDay(range) ? 'when.hoursNextDay' : 'when.hours', {
      from: clock(range.start),
      to: clock(range.end),
    });
  /** A time to choose from a day's list; past midnight it says so. */
  const option = (time: string, date: string) =>
    dateOf(time) > date ? t('when.nextDay', { time: clock(time) }) : clock(time);
  /** "2 hours", or "90 minutes" */
  const length = (minutes: number) =>
    minutes % 60 === 0
      ? t('when.lengthHours', { count: minutes / 60 })
      : t('when.lengthMinutes', { count: minutes });
  return { day, clock, hours, option, length };
}
