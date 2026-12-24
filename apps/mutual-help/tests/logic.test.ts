import { expect, it } from 'vitest';
import type { HelpRequest, TopicChange } from '../src/data';
import {
  addDays,
  isPast,
  needsAttention,
  suits,
  toTopics,
  winningOffer,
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
  expect(winningOffer(request(), offers)?.id).toBe('a');
  expect(winningOffer(request(['a']), offers)?.id).toBe('b');
  expect(winningOffer(request(['a', 'b']), offers)).toBeNull();
});

it('knows which days have passed', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(isPast(data, '2026-12-27')).toBe(false);
  expect(isPast(data, '2026-12-28')).toBe(true);
  expect(isPast({ ...data, date: null }, '2026-12-28')).toBe(false);
});

it('flags requests nobody took within a day', () => {
  const at = (createdAt: string) => ({
    request: { ...request(), createdAt },
    offer: null,
    cancelled: null,
    state: 'open' as const,
  });
  const now = new Date(2026, 11, 27, 12);
  expect(needsAttention(at(new Date(2026, 11, 27, 9).toISOString()), now)).toBe(false);
  expect(needsAttention(at(new Date(2026, 11, 26, 9).toISOString()), now)).toBe(true);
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
