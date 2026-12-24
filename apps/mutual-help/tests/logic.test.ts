import { expect, it } from 'vitest';
import type { HelpRequest, TopicChange } from '../src/data';
import {
  addDays,
  isPast,
  needsAttention,
  suits,
  toTopics,
  standingOffers,
  toEntries,
  type OfferRecord,
  type RequestRecord,
} from '../src/logic';

const base = { visibility: 'members' as const, isMine: false, updatedAt: '' };
const data: HelpRequest = {
  kind: 'ride',
  text: 'x',
  lang: 'en',
  date: '2026-12-27', // a Sunday
  part: 'morning',
  urgent: false,
  forOther: false,
  declined: [],
};
const request = (declined: string[] = []): RequestRecord => ({
  ...base,
  id: 'r1',
  ownerId: 'asker',
  ownerName: 'Asker',
  createdAt: '1',
  data: { ...data, declined },
});
const offer = (id: string, ownerId: string, createdAt: string): OfferRecord => ({
  ...base,
  id,
  ownerId,
  ownerName: ownerId,
  createdAt,
  data: { requestId: 'r1', note: '', lang: 'en', done: false },
});

it('matches kind, day and time of day', () => {
  const free = { kinds: ['ride' as const], days: [0], parts: ['morning' as const] };
  expect(suits(data, free)).toBe(true);
  expect(suits(data, { ...free, kinds: ['tech'] })).toBe(false);
  expect(suits(data, { ...free, days: [1] })).toBe(false);
  expect(suits(data, { ...free, parts: ['evening'] })).toBe(false);
  expect(suits({ ...data, date: null, part: 'any' }, { ...free, days: [3] })).toBe(true);
});

it('gives the request to the first volunteer who was not turned down', () => {
  const offers = [offer('b', 'two', '3'), offer('a', 'one', '2'), offer('z', 'asker', '1')];
  expect(standingOffers(request(), offers)[0]?.id).toBe('a');
  expect(standingOffers(request(['a']), offers)[0]?.id).toBe('b');
  expect(standingOffers(request(['a', 'b']), offers)).toEqual([]);
});

it('knows which days have passed', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(isPast(data, '2026-12-27')).toBe(false);
  expect(isPast(data, '2026-12-28')).toBe(true);
  expect(isPast({ ...data, date: null }, '2026-12-28')).toBe(false);
});

it('moves the backup up when the first volunteer cancels', () => {
  const first = offer('a', 'one', '2');
  const second = offer('b', 'two', '3');
  const before = toEntries([request()], [first, second], '2026-12-26')[0]!;
  expect([before.offer?.id, before.backup?.id, before.cancelled]).toEqual(['a', 'b', null]);

  const gone = { ...first, updatedAt: '4', data: { ...first.data, cancelled: true } };
  const after = toEntries([request()], [gone, second], '2026-12-26')[0]!;
  expect([after.offer?.id, after.backup, after.cancelled?.id]).toEqual(['b', null, 'a']);

  // Someone who offers only later isn't a replacement.
  const later = toEntries([request()], [gone, offer('c', 'three', '5')], '2026-12-26')[0]!;
  expect([later.offer?.id, later.cancelled]).toEqual(['c', null]);
});

it('makes a cancelled request urgent only when its day is close', () => {
  const first = offer('a', 'one', '2');
  const gone = { ...first, updatedAt: '4', data: { ...first.data, cancelled: true } };
  expect(toEntries([request()], [gone], '2026-12-26')[0]?.urgent).toBe(true);
  expect(toEntries([request()], [gone], '2026-12-20')[0]?.urgent).toBe(false);
  expect(toEntries([request()], [], '2026-12-26')[0]?.urgent).toBe(false);
});

it('flags requests that need an admin', () => {
  // The request is for Sunday 27 December.
  const entry = (created: Date, offers: OfferRecord[] = []) =>
    toEntries([{ ...request(), createdAt: created.toISOString() }], offers, '2026-12-24')[0]!;
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour);
  expect(needsAttention(entry(at(24, 9)), at(24, 18))).toBe(false); // Days to go.
  expect(needsAttention(entry(at(24, 9)), at(25, 10))).toBe(true); // Waited over a day.
  expect(needsAttention(entry(at(26, 9)), at(26, 10))).toBe(false); // For tomorrow, just asked.
  expect(needsAttention(entry(at(26, 9)), at(26, 12))).toBe(true); // For tomorrow, still nobody.
  expect(needsAttention(entry(at(27, 9)), at(28, 8))).toBe(true); // The day has passed.
  const first = offer('a', 'one', '2');
  const gone = { ...first, updatedAt: '4', data: { ...first.data, cancelled: true } };
  expect(needsAttention(entry(at(24, 9), [gone]), at(24, 10))).toBe(true); // Someone cancelled.
  expect(needsAttention(entry(at(24, 9), [first]), at(28, 9))).toBe(false); // Someone is coming.
});

it('applies admin changes to the topics', () => {
  const change = (id: string, data: TopicChange) => ({
    ...base,
    id,
    ownerId: 'admin',
    ownerName: 'Admin',
    createdAt: id,
    data,
  });
  const topics = toTopics([
    change('1', { key: 'ride', hidden: true }),
    change('2', { key: 't-1', hidden: false, icon: '🐕', names: { he: 'כלבים' } }),
  ]);
  expect(topics.map((x) => x.key)).toEqual(['home', 'ride', 'tech', 'other', 't-1']);
  expect(topics.find((x) => x.key === 'ride')?.hidden).toBe(true);
});

it('waits for a backup who moved up to confirm', () => {
  const first = offer('a', 'one', '2');
  const gone = {
    ...first,
    updatedAt: '2026-12-20T08:00',
    data: { ...first.data, cancelled: true },
  };
  const second = offer('b', 'two', '2026-12-19T08:00');
  const backup = (confirmed = false) => ({
    ...second,
    data: { ...second.data, backup: true, confirmed },
  });
  const entry = (offers: OfferRecord[]) => toEntries([request()], offers, '2026-12-20')[0]!;
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour);
  expect(entry([first, backup()]).awaiting).toBe(false); // Not needed yet.
  expect(entry([gone, backup()]).awaiting).toBe(true);
  expect(entry([gone, backup(true)]).awaiting).toBe(false);
  // The request is for Sunday 27 December.
  expect(needsAttention(entry([gone, backup()]), at(20, 10))).toBe(false); // Days to go.
  expect(needsAttention(entry([gone, backup()]), at(21, 10))).toBe(true); // No word for a day.
  expect(needsAttention(entry([gone, backup()]), at(26, 10))).toBe(true); // It's tomorrow.
  expect(needsAttention(entry([gone, backup(true)]), at(26, 10))).toBe(false);
});
