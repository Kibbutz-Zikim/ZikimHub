import { useCallback, useEffect, useState } from 'react';
import { useCollection, useCurrentUser, useRecords } from '@zikim/sdk';
import {
  OFFERS,
  REQUESTS,
  THANKS,
  TOPICS,
  VOLUNTEERS,
  type HelpRequest,
  type Offer,
  type Thanks,
  type TopicChange,
  type Volunteer,
} from './data';
import { dayKey, toEntries, toTopics, standingOffers, type Entry, type Topic } from './logic';

const REFRESH_MS = 60_000;

/** Everything the screens need: the lists, kept fresh, and the actions. */
export function useHelp() {
  const requests = useCollection<HelpRequest>(REQUESTS);
  const offers = useCollection<Offer>(OFFERS);
  const volunteers = useCollection<Volunteer>(VOLUNTEERS);
  const topics = useCollection<TopicChange>(TOPICS);
  const thanks = useCollection<Thanks>(THANKS);
  const me = useCurrentUser();

  const requestList = useRecords<HelpRequest>(REQUESTS, { limit: 500 });
  const offerList = useRecords<Offer>(OFFERS, { limit: 500 });
  const profileList = useRecords<Volunteer>(VOLUNTEERS, { mine: true, limit: 1 });

  const topicList = useRecords<TopicChange>(TOPICS, { order: 'oldest', limit: 500 });

  const thanksList = useRecords<Thanks>(THANKS, { where: { to: me?.id ?? '' }, limit: 3 });

  const [now, setNow] = useState(() => new Date());
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const { reload: reloadRequests } = requestList;
  const { reload: reloadOffers } = offerList;
  const { reload: reloadProfile } = profileList;
  const { reload: reloadTopics } = topicList;
  const { reload: reloadThanks } = thanksList;
  const refresh = useCallback(() => {
    setNow(new Date());
    reloadRequests();
    reloadOffers();
    reloadTopics();
    reloadThanks();
  }, [reloadRequests, reloadOffers, reloadTopics, reloadThanks]);
  const reload = useCallback(() => {
    refresh();
    reloadProfile();
  }, [refresh, reloadProfile]);

  // There are no notifications yet, so look for news once a minute and on returning to the app.
  useEffect(() => {
    const look = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    const timer = setInterval(look, REFRESH_MS);
    document.addEventListener('visibilitychange', look);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', look);
    };
  }, [refresh]);

  /** Runs a change and reloads. Returns its result, or null if it failed. */
  async function change<T>(work: () => Promise<T>): Promise<T | null> {
    setBusy(true);
    setFailed(false);
    try {
      return await work();
    } catch {
      setFailed(true);
      return null;
    } finally {
      reload();
      setBusy(false);
    }
  }

  /** Adds my offer and says where it stands: 0 has the request, 1 is the backup, -1 is too late. */
  async function offer(entry: Entry, note: string, lang: string) {
    const { id } = await offers.add({ requestId: entry.request.id, note, lang, done: false });
    const [current, all] = await Promise.all([
      requests.get(entry.request.id),
      offers.list({ where: { requestId: entry.request.id }, limit: 500 }),
    ]);
    const place = current ? standingOffers(current, all).findIndex((o) => o.id === id) : -1;
    return { id, place };
  }

  const lists = [requestList, offerList, profileList, topicList];
  const profile = profileList.records[0] ?? null;

  return {
    status: lists.some((l) => l.status === 'error')
      ? ('error' as const)
      : lists.some((l) => l.status === 'loading')
        ? ('loading' as const)
        : ('ready' as const),
    entries: toEntries(requestList.records, offerList.records, dayKey(now)),
    helpedCount: offerList.records.filter((o) => o.isMine && o.data.done).length,
    /** The latest thanks this person got. */
    thanks: thanksList.records,
    volunteer: profile?.data ?? null,
    now,
    today: dayKey(now),
    topics: toTopics(topicList.records),
    busy,
    failed,
    reload,

    ask: (data: HelpRequest) => change(() => requests.add(data)),

    /** Removes the request for everyone, with thanks to the volunteer if chosen. */
    close: (entry: Entry, kind: Thanks['kind'] | null = null) =>
      change(async () => {
        await requests.remove(entry.request.id);
        const to = entry.offer?.ownerId;
        if (!kind || !to) return 'closed' as const;
        // The request is gone by now, so a failure here must not look like a failed delete.
        return thanks.add({ to, kind }).then(
          () => 'thanked' as const,
          () => 'closed' as const,
        );
      }),

    /** The requester puts the request back on the board. */
    reopen: (entry: Entry) =>
      change(() =>
        requests.update(entry.request.id, {
          ...entry.request.data,
          declined: [...entry.request.data.declined, ...(entry.offer ? [entry.offer.id] : [])],
        }),
      ),

    /** Takes a request, unless someone else was a moment faster or it was removed. */
    take: (entry: Entry, note: string, lang: string) =>
      change(async () => {
        const { place, id } = await offer(entry, note, lang);
        if (place === 0) return 'taken' as const;
        await offers.remove(id);
        return 'tooLate' as const;
      }),

    /** Steps in if the person who took it can't make it. One backup per request. */
    beBackup: (entry: Entry, lang: string) =>
      change(async () => {
        const { place, id } = await offer(entry, '', lang);
        if (place === 0) return 'taken' as const; // They cancelled just now.
        if (place === 1) return 'backup' as const;
        await offers.remove(id);
        return 'tooLate' as const;
      }),

    stopBackup: (entry: Entry) =>
      change(async () => {
        if (entry.backup) await offers.remove(entry.backup.id);
        return true;
      }),

    // For app admins. The database refuses these for anyone else (ADR 0015).

    /** Removes a request with the offer of whoever took it. Finished help still counts. */
    adminDelete: (entry: Entry) =>
      change(async () => {
        await requests.remove(entry.request.id);
        for (const o of [entry.offer, entry.backup]) {
          if (o && !o.data.done) await offers.remove(o.id);
        }
        return true;
      }),

    removeVolunteer: (id: string) =>
      change(async () => {
        await volunteers.remove(id);
        return true;
      }),

    addTopic: (icon: string, names: NonNullable<TopicChange['names']>) =>
      change(() => topics.add({ key: `t-${crypto.randomUUID()}`, hidden: false, icon, names })),

    setTopicHidden: ({ key, icon, names }: Topic, hidden: boolean) =>
      change(() => {
        const data: TopicChange = names ? { key, hidden, icon, names } : { key, hidden };
        const record = [...topicList.records].reverse().find((r) => r.data.key === key);
        return record ? topics.update(record.id, data) : topics.add(data);
      }),

    finish: (entry: Entry) =>
      change(async () => {
        if (entry.offer) await offers.update(entry.offer.id, { ...entry.offer.data, done: true });
        return true;
      }),

    giveBack: (entry: Entry) =>
      change(async () => {
        if (entry.offer)
          await offers.update(entry.offer.id, { ...entry.offer.data, cancelled: true });
        return entry.backup ? ('gaveToBackup' as const) : ('gaveBack' as const);
      }),

    saveVolunteer: (data: Volunteer) =>
      change(() =>
        profile
          ? volunteers.update(profile.id, data)
          : volunteers.add(data, { visibility: 'private' }),
      ),

    stopVolunteering: () =>
      change(async () => {
        if (profile) await volunteers.remove(profile.id);
        return true;
      }),
  };
}

export type Help = ReturnType<typeof useHelp>;
