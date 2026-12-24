import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppContext, type AppManifest } from './app';
import {
  DataContext,
  createLocalDataBackend,
  useCollection,
  useRecords,
  type DataBackend,
} from './data';
import { UserContext, type HubUser } from './user';

const manifest = { slug: 'probe', roles: ['member'] } as unknown as AppManifest;

function wrapper(backend: DataBackend) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <AppContext.Provider value={{ manifest, basePath: '/apps/probe' }}>
        <DataContext.Provider value={backend}>{children}</DataContext.Provider>
      </AppContext.Provider>
    );
  };
}

describe('record store (local stand-in)', () => {
  beforeEach(() => localStorage.clear());

  it('adds, lists, filters, updates and removes records', async () => {
    const backend = createLocalDataBackend('me');
    const { result } = renderHook(() => useCollection<{ fruit: string }>('fruit'), {
      wrapper: wrapper(backend),
    });
    const fruit = result.current;
    const apple = await fruit.add({ fruit: 'apple' });
    await fruit.add({ fruit: 'pear' }, { visibility: 'private' });

    expect(apple.isMine).toBe(true);
    expect((await fruit.list()).map((r) => r.data.fruit)).toEqual(['pear', 'apple']);
    expect((await fruit.list({ order: 'oldest' }))[0]?.data.fruit).toBe('apple');
    expect(await fruit.list({ where: { fruit: 'pear' } })).toHaveLength(1);

    await fruit.update(apple.id, { fruit: 'green apple' });
    expect((await fruit.get(apple.id))?.data.fruit).toBe('green apple');
    await fruit.remove(apple.id);
    expect(await fruit.list()).toHaveLength(1);
  });

  it('keeps collections and apps apart', async () => {
    const backend = createLocalDataBackend('me');
    await backend.add('probe', 'a', { n: 1 }, 'members');
    await backend.add('other', 'a', { n: 2 }, 'members');
    expect(await backend.list('probe', 'b', {})).toHaveLength(0);
    expect(await backend.list('probe', 'a', {})).toHaveLength(1);
  });

  it('rejects bad names and data before saving', async () => {
    const backend = createLocalDataBackend('me');
    expect(() =>
      renderHook(() => useCollection('Bad Name'), { wrapper: wrapper(backend) }),
    ).toThrow(/lower-case/);
    const { result } = renderHook(() => useCollection('ok'), { wrapper: wrapper(backend) });
    expect(() => result.current.add([] as unknown as Record<string, unknown>)).toThrow(
      /plain object/,
    );
    expect(() => result.current.add({ big: 'x'.repeat(20_000) })).toThrow(/too big/);
  });
});

describe('admin-only collections', () => {
  beforeEach(() => localStorage.clear());

  const person = (over: Partial<HubUser>): HubUser => ({
    id: 'me',
    displayName: 'Tester One',
    avatarUrl: null,
    avatarEmoji: null,
    kind: 'member',
    isHubAdmin: false,
    appAdminOf: [],
    ...over,
  });
  function open(name: string, user: HubUser | null) {
    const Data = wrapper(createLocalDataBackend('me'));
    return renderHook(() => useCollection<{ price: number }>(name), {
      wrapper: ({ children }) => (
        <UserContext.Provider value={user}>
          <Data>{children}</Data>
        </UserContext.Provider>
      ),
    }).result.current;
  }

  it.each([
    ['an admin of this app', person({ appAdminOf: ['probe'] })],
    ['a hub admin', person({ isHubAdmin: true })],
  ])('lets %s add, change and remove', async (_, user) => {
    const prices = open('admin-prices', user);
    const { id } = await prices.add({ price: 10 });
    await prices.update(id, { price: 12 });
    expect((await prices.get(id))?.data.price).toBe(12);
    await prices.remove(id);
    expect(await prices.list()).toHaveLength(0);
  });

  it.each([
    ['a member', person({})],
    ["another app's admin", person({ appAdminOf: ['other'] })],
    ['nobody signed in', null],
  ])('lets %s read but not write, even their own record', async (_, user) => {
    const { id } = await createLocalDataBackend('me').add(
      'probe',
      'admin-prices',
      { price: 10 },
      'members',
    );
    const prices = open('admin-prices', user);
    await expect(prices.add({ price: 1 })).rejects.toThrow(/admins/);
    await expect(prices.update(id, { price: 1 })).rejects.toThrow(/admins/);
    await expect(prices.remove(id)).rejects.toThrow(/admins/);
    expect((await prices.list()).map((r) => r.data.price)).toEqual([10]);
  });

  it('leaves other names alone, even similar ones', async () => {
    for (const name of ['prices', 'admins', 'my-admin-notes']) {
      expect((await open(name, person({})).add({ price: 1 })).isMine).toBe(true);
    }
  });
});

describe('useRecords', () => {
  beforeEach(() => localStorage.clear());

  function List({ onReload }: { onReload?: (reload: () => void) => void }) {
    const state = useRecords<{ fruit: string }>('fruit');
    onReload?.(state.reload);
    if (state.status === 'loading') return <p>loading</p>;
    if (state.status === 'error') return <p>error</p>;
    return <p>{state.records.map((r) => r.data.fruit).join(',') || 'empty'}</p>;
  }

  it('goes from loading to the records, and reloads on demand', async () => {
    const backend = createLocalDataBackend('me');
    let reload = () => {};
    render(<List onReload={(r) => (reload = r)} />, { wrapper: wrapper(backend) });
    expect(screen.getByText('loading')).toBeInTheDocument();
    expect(await screen.findByText('empty')).toBeInTheDocument();

    await backend.add('probe', 'fruit', { fruit: 'apple' }, 'members');
    await act(async () => reload());
    expect(await screen.findByText('apple')).toBeInTheDocument();
  });

  it('reports errors', async () => {
    const failing = {
      ...createLocalDataBackend('me'),
      list: () => Promise.reject(new Error('offline')),
    };
    render(<List />, { wrapper: wrapper(failing) });
    await waitFor(() => expect(screen.getByText('error')).toBeInTheDocument());
  });
});

describe('record store details', () => {
  beforeEach(() => localStorage.clear());

  it('matches "where" like the database does (arrays and nested values)', async () => {
    const backend = createLocalDataBackend('me');
    await backend.add('probe', 'c', { tags: ['a', 'b'], size: { w: 2 } }, 'members');
    expect(await backend.list('probe', 'c', { where: { tags: ['a'] } })).toHaveLength(1);
    expect(await backend.list('probe', 'c', { where: { size: { w: 2 } } })).toHaveLength(1);
    expect(await backend.list('probe', 'c', { where: { tags: ['z'] } })).toHaveLength(0);
  });

  it('fills in your name on your records, and refuses to remove what is not there', async () => {
    const backend = createLocalDataBackend('me', 'Tester');
    const record = await backend.add('probe', 'c', { n: 1 }, 'members');
    expect(record.ownerName).toBe('Tester');
    await expect(backend.remove('probe', 'c', 'missing')).rejects.toThrow(/not found/);
  });
});
