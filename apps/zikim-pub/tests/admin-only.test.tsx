/** The pub once it is no longer open for testing: records that only pub admins can write. */
import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import {
  AppContext,
  DataContext,
  UserContext,
  createLocalDataBackend,
  useCollection,
  type AppManifest,
  type AppRecord,
  type HubUser,
} from '@zikim/sdk';
import manifest from '../manifest.json';
import { useIsPubAdmin } from '../src/access';
import {
  CUSTOMERS,
  FAMILIES,
  FAMILY_STATEMENTS,
  PRODUCTS,
  PURCHASES,
  STATEMENTS,
  type Family,
  type FamilyStatement,
  type Purchase,
} from '../src/data';
import { newFamilyStatement, syncAllFamilies } from '../src/statements';

vi.mock('../manifest.json', async (original) => {
  const real = await original<{ default: AppManifest }>();
  return { default: { ...real.default, environments: ['dev', 'prod'] } };
});

const SLUG = manifest.slug;
const person = (over: Partial<HubUser>): HubUser => ({
  id: 'u1',
  displayName: 'Tester One',
  avatarUrl: null,
  avatarEmoji: null,
  kind: 'member',
  isHubAdmin: false,
  appAdminOf: [],
  ...over,
});

function as(user: HubUser) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AppContext.Provider value={{ manifest: manifest as AppManifest, basePath: '/' }}>
      <UserContext.Provider value={user}>
        <DataContext.Provider value={createLocalDataBackend(user.id)}>
          {children}
        </DataContext.Provider>
      </UserContext.Provider>
    </AppContext.Provider>
  );
  return {
    isPubAdmin: renderHook(useIsPubAdmin, { wrapper }).result.current,
    open: (name: string) => renderHook(() => useCollection(name), { wrapper }).result.current,
  };
}

beforeEach(() => localStorage.clear());

it('refuses products, customers, families and purchases from anyone but a pub admin', async () => {
  const member = as(person({}));
  const admin = as(person({ id: 'a', appAdminOf: [SLUG] }));
  expect(member.isPubAdmin).toBe(false);
  expect(admin.isPubAdmin).toBe(true);
  for (const name of [PRODUCTS, CUSTOMERS, FAMILIES, PURCHASES]) {
    await expect(member.open(name).add({ a: 1 })).rejects.toThrow(/admins/);
    await admin.open(name).add({ a: 1 });
  }
  // A customer has to be able to make their own copies.
  for (const name of [STATEMENTS, FAMILY_STATEMENTS]) await member.open(name).add({ a: 1 });
});

it('lets every pub admin keep a family up to date, not only the one who linked it', async () => {
  const store = (id: string) => {
    const b = createLocalDataBackend(id);
    const open = <T extends Record<string, unknown>>(name: string) => ({
      list: (o = {}) => b.list(SLUG, name, o) as Promise<AppRecord<T>[]>,
      add: (data: T) => b.add(SLUG, name, data, 'private') as Promise<AppRecord<T>>,
      update: (rid: string, data: T) => b.update(SLUG, name, rid, data) as Promise<AppRecord<T>>,
    });
    return {
      families: open<Family>(FAMILIES),
      familyStatements: open<FamilyStatement>(FAMILY_STATEMENTS),
      purchases: open<Purchase>(PURCHASES),
    };
  };
  await store('a').familyStatements.add(newFamilyStatement('a'));
  await store('admin-1').families.add({ customerIds: ['a', 'b'] });
  await store('admin-1').purchases.add({
    customerId: 'b',
    customerName: 'B',
    day: '2026-12-01',
    lines: [{ productId: 'p', name: 'Juice', priceAgorot: 100, qty: 1 }],
    voided: false,
  });
  const people = ['a', 'b'].map((id) => ({
    id,
    name: id,
    child: false,
    emoji: null,
    canBeCharged: true,
  }));
  await syncAllFamilies(store('admin-2'), people);
  const [copy] = await store('a').familyStatements.list();
  expect(copy!.data.entries).toHaveLength(1);
});
