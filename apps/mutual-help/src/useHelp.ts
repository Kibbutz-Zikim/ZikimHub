import { useCallback, useEffect, useRef, useState } from 'react';
import { useCollection, useCurrentUser, useRecords } from '@zikim/sdk';
import {
  HELPED,
  OFFERS,
  REQUESTS,
  THANKS,
  TOPICS,
  VOLUNTEERS,
  isHelped,
  isOffer,
  isRequest,
  isThanks,
  isTopicChange,
  isVolunteer,
  type HelpRequest,
  type Helped,
  type Offer,
  type Thanks,
  type TopicChange,
  type Volunteer,
} from './data';
import {
  dayKey,
  isPast,
  standingOffers,
  toEntries,
  toTopics,
  type Entry,
  type OfferRecord,
  type Topic,
} from './logic';
import { useLoaded } from './useLoaded';

const REFRESH_MS = 60_000;

/** Everything the screens need: the lists, kept fresh, and the actions. */
export function useHelp() {
  const requests = useCollection<HelpRequest>(REQUESTS);
  const offers = useCollection<Offer>(OFFERS);
  const volunteers = useCollection<Volunteer>(VOLUNTEERS);
  const topics = useCollection<TopicChange>(TOPICS);
  const thanks = useCollection<Thanks>(THANKS);
  const helped = useCollection<Helped>(HELPED);
  const me = useCurrentUser();

  const requestList = useRecords<HelpRequest>(REQUESTS, { limit: 500 });
  const offerList = useRecords<Offer>(OFFERS, { limit: 500 });
  const profileList = useRecords<Volunteer>(VOLUNTEERS, { mine: true });
  const topicList = useRecords<TopicChange>(TOPICS, { order: 'oldest', limit: 500 });
  const thanksList = useRecords<Thanks>(THANKS, { where: { to: me?.id ?? '' }, limit: 500 });
  const helpedList = useRecords<Helped>(HELPED, { mine: true, limit: 500 });

  const loadedRequests = useLoaded(requestList, isRequest);
  const loadedOffers = useLoaded(offerList, isOffer);
  const loadedProfile = useLoaded(profileList, isVolunteer);
  const loadedTopics = useLoaded(topicList, isTopicChange);
  const loadedThanks = useLoaded(thanksList, isThanks);
  const loadedHelped = useLoaded(helpedList, isHelped);

  const [now, setNow] = useState(() => new Date());
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const { reload: reloadRequests } = requestList;
  const { reload: reloadOffers } = offerList;
  const { reload: reloadProfile } = profileList;
  const { reload: reloadTopics } = topicList;
  const { reload: reloadThanks } = thanksList;
  const { reload: reloadHelped } = helpedList;
  const reload = useCallback(() => {
    setNow(new Date());
    reloadRequests();
    reloadOffers();
    reloadProfile();
    reloadTopics();
    reloadThanks();
    reloadHelped();
  }, [reloadRequests, reloadOffers, reloadProfile, reloadTopics, reloadThanks, reloadHelped]);

  // There are no notifications yet, so look for news once a minute and on returning to the app.
  useEffect(() => {
    const look = () => {
      if (document.visibilityState === 'visible') reload();
    };
    const timer = setInterval(look, REFRESH_MS);
    document.addEventListener('visibilitychange', look);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', look);
    };
  }, [reload]);

  // Only the volunteer or an admin may remove an offer, so each volunteer's app tidies its own once
  // the request is gone. Otherwise they pile up past the 500 that load.
  const tidied = useRef(new Set<string>());
  useEffect(() => {
    if (!loadedRequests || !loadedOffers) return;
    const known = new Set(loadedRequests.map((r) => r.id));
    for (const { id, isMine, data } of loadedOffers) {
      if (!isMine || known.has(data.requestId) || tidied.current.has(id)) continue;
      tidied.current.add(id);
      // The list may be older than the offer, so ask before removing.
      requests
        .get(data.requestId)
        .then((request) => (request ? undefined : offers.remove(id)))
        .catch(() => undefined); // It gets another chance when the app next opens.
    }
  }, [loadedRequests, loadedOffers, requests, offers]);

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

  /** The offers that count for a request right now, or none if it is gone. */
  async function standingNow(requestId: string): Promise<OfferRecord[]> {
    const [request, all] = await Promise.all([
      requests.get(requestId),
      offers.list({ where: { requestId }, limit: 500 }),
    ]);
    if (!request || !isRequest(request.data)) return [];
    return standingOffers(
      request,
      all.filter((o) => isOffer(o.data)),
    );
  }

  /**
   * Saves my offer and says where it stands: 0 has the request, 1 is the backup. Any other place is
   * too late, and the offer is removed again.
   */
  async function offer(entry: Entry, data: Pick<Offer, 'note' | 'lang' | 'backup'>, last: 0 | 1) {
    const requestId = entry.request.id;
    // An earlier try may have been saved even though it looked as if it failed.
    const earlier = (await standingNow(requestId)).find((o) => o.isMine);
    const mine = earlier
      ? await offers.update(earlier.id, { ...earlier.data, ...data })
      : await offers.add({ requestId, done: false, ...data });
    try {
      const place = (await standingNow(requestId)).findIndex((o) => o.id === mine.id);
      if (place < 0 || place > last) {
        await offers.remove(mine.id);
        return -1;
      }
      // The volunteer they were backing up cancelled a moment ago. This person is here and willing.
      if (place === 0 && data.backup) {
        await offers.update(mine.id, { ...mine.data, confirmed: true });
      }
      return place;
    } catch (error) {
      // Don't leave the requester waiting for someone who was told it didn't save.
      await offers.remove(mine.id).catch(() => undefined);
      throw error;
    }
  }

  const lists = [requestList, offerList, profileList, topicList];
  const profile = loadedProfile?.[0] ?? null;
  // Without the offers, a request that is taken would look open.
  const ready = loadedRequests !== null && loadedOffers !== null;
  const thanked = [...new Map((loadedThanks ?? []).map((r) => [r.data.requestId, r])).values()];

  return {
    status: lists.some((l) => l.status === 'error')
      ? ('error' as const)
      : lists.some((l) => l.status === 'loading')
        ? ('loading' as const)
        : ('ready' as const),
    entries: ready ? toEntries(loadedRequests, loadedOffers, dayKey(now)) : [],
    /** Counted once per request, whether the volunteer, the requester or both said it was done. */
    helpedCount: new Set(
      [...(loadedHelped ?? []), ...(loadedThanks ?? [])].map((r) => r.data.requestId),
    ).size,
    /** The latest thanks this person got. */
    thanks: thanked.filter((r) => r.data.kind !== 'quiet').slice(0, 3),
    volunteer: profile?.data ?? null,
    /** False while we don't know yet whether this person volunteers. */
    profileLoaded: loadedProfile !== null,
    now,
    today: dayKey(now),
    topics: toTopics(loadedTopics ?? []),
    busy,
    failed,
    reload,

    ask: (data: HelpRequest) => change(() => requests.add(data)),

    /** Deletes a request nobody took, unless someone offered since the screen last refreshed. */
    withdraw: (entry: Entry) =>
      change(async () => {
        if ((await standingNow(entry.request.id)).length > 0) return 'justTaken' as const;
        await requests.remove(entry.request.id);
        return 'closed' as const;
      }),

    /** Sorted: removes the request for everyone and lets the volunteer know. */
    close: (entry: Entry, kind: Thanks['kind']) =>
      change(async () => {
        await requests.remove(entry.request.id);
        const to = entry.offer?.ownerId;
        if (!to) return 'closed' as const;
        // The request is gone by now, so a failure here must not look like a failed delete.
        return thanks.add({ to, kind, requestId: entry.request.id }).then(
          () => (kind === 'quiet' ? ('closed' as const) : ('thanked' as const)),
          () => 'closed' as const,
        );
      }),

    /** Puts the request back on the board, on another day if its own has passed. */
    reopen: (entry: Entry, date: string | null = entry.request.data.date) =>
      change(() =>
        requests.update(entry.request.id, {
          ...entry.request.data,
          date,
          declined: [...entry.request.data.declined, ...(entry.offer ? [entry.offer.id] : [])],
        }),
      ),

    /** Takes a request, unless someone else was a moment faster or it was removed. */
    take: (entry: Entry, note: string, lang: string) =>
      change(async () => {
        const place = await offer(entry, { note, lang, backup: false }, 0);
        return place === 0 ? ('taken' as const) : ('tooLate' as const);
      }),

    /** Offers to step in if the person who took it can't make it. One backup per request. */
    beBackup: (entry: Entry, lang: string) =>
      change(async () => {
        const place = await offer(entry, { note: '', lang, backup: true }, 1);
        return place === 0
          ? ('taken' as const)
          : place === 1
            ? ('backup' as const)
            : ('tooLate' as const);
      }),

    /** The backup says they're coming after all. */
    confirm: (entry: Entry) =>
      change(async () => {
        const mine = (await standingNow(entry.request.id))[0];
        if (!mine?.isMine) return 'tooLate' as const;
        await offers.update(mine.id, { ...mine.data, confirmed: true });
        return 'confirmed' as const;
      }),

    stopBackup: (entry: Entry) =>
      change(async () => {
        if (entry.backup) await offers.remove(entry.backup.id);
        return true;
      }),

    // For app admins. The database refuses these for anyone else (ADR 0015).

    /** Removes a request and everyone's offers for it. */
    adminDelete: (entry: Entry) =>
      change(async () => {
        const requestId = entry.request.id;
        await requests.remove(requestId);
        // The request is gone by now, so a failure here must not look like a failed delete.
        await offers
          .list({ where: { requestId }, limit: 500 })
          .then((all) => Promise.allSettled(all.map((o) => offers.remove(o.id))))
          .catch(() => undefined);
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
        const record = [...(loadedTopics ?? [])].reverse().find((r) => r.data.key === key);
        return record ? topics.update(record.id, data) : topics.add(data);
      }),

    finish: (entry: Entry) =>
      change(async () => {
        if (!entry.offer) return true;
        const requestId = entry.request.id;
        // Counted apart from the offer, which is tidied away once the request is gone.
        if (!loadedHelped?.some((r) => r.data.requestId === requestId)) {
          await helped.add({ requestId }, { visibility: 'private' });
        }
        await offers.update(entry.offer.id, { ...entry.offer.data, done: true });
        return true;
      }),

    giveBack: (entry: Entry) =>
      change(async () => {
        if (entry.offer)
          await offers.update(entry.offer.id, { ...entry.offer.data, cancelled: true });
        if (entry.backup) return 'gaveToBackup' as const;
        return isPast(entry.request.data, dayKey(now))
          ? ('gaveBackLate' as const)
          : ('gaveBack' as const);
      }),

    saveVolunteer: (data: Volunteer) =>
      change(async () => {
        // Look again: a second record would show this person twice to the admins.
        const [current, ...extra] = await volunteers.list({ mine: true });
        await (current
          ? volunteers.update(current.id, data)
          : volunteers.add(data, { visibility: 'private' }));
        await Promise.allSettled(extra.map((r) => volunteers.remove(r.id)));
        return true;
      }),

    stopVolunteering: () =>
      change(async () => {
        const all = await volunteers.list({ mine: true });
        await Promise.all(all.map((r) => volunteers.remove(r.id)));
        return true;
      }),
  };
}

export type Help = ReturnType<typeof useHelp>;
