import { useEffect, useMemo, useState } from 'react';
import { useCollection, useRecords, type ListOptions } from '@zikim/sdk';
import { isReport, LIST_LIMIT, REPORTS, SEEN, type Report, type Seen } from './data';
import { latest } from './logic';

export type ReportsLoad = ReturnType<typeof useReports>;

/** Reports that match, newest first. They load again when the person comes back to the app. */
export function useReports(options: ListOptions, everyMinutes?: number) {
  const { status, records, reload } = useRecords<Report>(REPORTS, {
    ...options,
    limit: LIST_LIMIT,
  });
  // Stays true while loading again, so an empty list doesn't blink.
  const [loaded, setLoaded] = useState(false);
  if (status === 'ready' && !loaded) setLoaded(true);
  useRefresh(reload, everyMinutes);
  const valid = useMemo(() => records.filter((r) => isReport(r.data)), [records]);
  return {
    records: valid,
    ready: loaded && status !== 'error',
    failed: status === 'error',
    /** There may be more than the store returns at once. */
    cutOff: records.length >= LIST_LIMIT,
    reload,
  };
}

/** Up to when this person has seen the updates on their reports; null while unknown. */
export function useSeen() {
  const seen = useCollection<Seen>(SEEN);
  const { status, records } = useRecords<Seen>(SEEN, { mine: true });
  const [saved, setSaved] = useState('');
  const until =
    status === 'ready'
      ? latest([saved, ...records.map((r) => r.data.until)].filter((time) => time !== ''))
      : null;

  async function markSeen(time: string) {
    setSaved(time);
    const mine = records[0];
    try {
      if (mine) await seen.update(mine.id, { until: time });
      else await seen.add({ until: time }, { visibility: 'private' });
    } catch {
      // Not worth an error message: the update is simply shown once more next time.
    }
  }
  return { until, markSeen };
}

/** Loads again when the app comes back into view and, if asked, every few minutes while in view. */
function useRefresh(reload: () => void, everyMinutes?: number) {
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') reload();
    };
    document.addEventListener('visibilitychange', refresh);
    const timer = everyMinutes ? setInterval(refresh, everyMinutes * 60_000) : undefined;
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      clearInterval(timer);
    };
  }, [reload, everyMinutes]);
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
