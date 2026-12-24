import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AppContext,
  DataContext,
  UserContext,
  createI18n,
  createLocalDataBackend,
  loadNamespace,
  resetSettingsCache,
  updateSettings,
  type AppManifest,
  type AppRecord,
  type DataBackend,
  type HubUser,
} from '@zikim/sdk';
import { ZikimProvider, uiResources } from '@zikim/ui';
import manifest from '../manifest.json';
import App from '../src/index';
import {
  FAMILIES,
  FAMILY_STATEMENTS,
  PRODUCTS,
  PURCHASES,
  STATEMENTS,
  type Family,
  type FamilyStatement,
  type Purchase,
  type Statement,
} from '../src/data';
import type { Customer } from '../src/logic';
import { dayOf, monthBefore } from '../src/report';
import {
  buildFamilyStatement,
  buildStatement,
  newFamilyStatement,
  newStatement,
  syncAll,
  syncAllFamilies,
  syncCustomer,
  syncFamilies,
} from '../src/statements';

Element.prototype.scrollIntoView ??= () => {};

const SLUG = manifest.slug;
const person = (id: string, over: Partial<HubUser> = {}): HubUser => ({
  id,
  displayName: `Tester ${id}`,
  avatarUrl: null,
  avatarEmoji: null,
  kind: 'member',
  isHubAdmin: false,
  appAdminOf: [],
  ...over,
});
const BUYER = person('buyer', { canBeCharged: true });
const SELLER = person('seller', { appAdminOf: [SLUG], seesChargeNumbers: true });

/** Both people share the browser's storage, like two people using the same hub. */
const backendOf = (user: HubUser) => createLocalDataBackend(user.id, user.displayName);

async function renderAs(user: HubUser, data: DataBackend = backendOf(user)) {
  updateSettings({ locale: 'en' });
  const i18n = createI18n({ en: { ui: uiResources.en } });
  await loadNamespace(
    i18n,
    `app.${SLUG}`,
    async (l) => (await import(`../locales/${l}.json`)).default,
  );
  let view: ReturnType<typeof render>;
  await act(async () => {
    view = render(
      <ZikimProvider env="test">
        <AppContext.Provider
          value={{
            // As residents will get it: only pub admins see the seller's side.
            manifest: { ...(manifest as AppManifest), environments: ['dev', 'prod'] },
            basePath: `/apps/${SLUG}`,
          }}
        >
          <UserContext.Provider value={user}>
            <DataContext.Provider value={data}>
              <App />
            </DataContext.Provider>
          </UserContext.Provider>
        </AppContext.Provider>
      </ZikimProvider>,
    );
  });
  return view!;
}

const daysAgo = (n: number) => {
  const date = new Date();
  date.setDate(date.getDate() - n);
  return date;
};
const entry = (name: string, priceAgorot: number, at: Date, voided = false) => ({
  at: at.toISOString(),
  lines: [{ name, priceAgorot, qty: 1 }],
  voided,
});

beforeEach(() => {
  localStorage.clear();
  resetSettingsCache();
});

it('shows a sale to the customer who bought, and to nobody else', async () => {
  const user = userEvent.setup();
  // The customer opens the app once, which makes their private statement.
  (await renderAs(BUYER)).unmount();
  const statements = () => backendOf(BUYER).list(SLUG, STATEMENTS, {});
  expect(await statements()).toMatchObject([
    { visibility: 'private', ownerId: 'buyer', data: { customerId: 'buyer', upTo: null } },
  ]);

  // The seller sells to them.
  const seller: DataBackend = {
    ...backendOf(SELLER),
    chargeablePeople: async () => [
      { id: 'buyer', displayName: 'Papaya', avatarEmoji: null, chargeNumber: 'no-7654' },
    ],
  };
  await seller.add(
    SLUG,
    PRODUCTS,
    { name: 'Juice', priceAgorot: 850, emoji: '🥤', adultsOnly: false, active: true },
    'members',
  );
  const sellerView = await renderAs(SELLER, seller);
  await user.click(await screen.findByRole('combobox', { name: 'Customer' }));
  await user.click(await screen.findByRole('option', { name: 'Papaya' }));
  await user.click(screen.getByRole('button', { name: 'Add Juice' }));
  await user.click(screen.getByRole('button', { name: 'Save the purchase' }));
  await waitFor(async () =>
    expect(((await statements())[0]!.data as Statement).entries).toHaveLength(1),
  );
  expect(JSON.stringify(await statements())).not.toContain('no-7654');
  sellerView.unmount();

  const buyerView = await renderAs(BUYER);
  expect(await screen.findByText('1 × ₪8.50')).toBeVisible();
  expect(screen.getByText('1 purchase')).toBeVisible();
  expect(screen.queryByRole('button', { name: /Cancel purchase/ })).toBeNull();
  buyerView.unmount();

  await renderAs(person('other', { canBeCharged: true }));
  expect(await screen.findByText("Your list isn't ready yet")).toBeVisible();
});

describe('dates', () => {
  async function withPurchases() {
    const data = backendOf(BUYER);
    const statement: Statement = {
      ...newStatement('buyer'),
      upTo: 'x',
      entries: [
        entry('Today', 1000, new Date()),
        entry('Cancelled', 5000, daysAgo(2), true),
        entry('Recent', 2000, daysAgo(10)),
        entry('Old', 4000, daysAgo(60)),
      ],
    };
    await data.add(SLUG, STATEMENTS, statement, 'private');
    await renderAs(BUYER, data);
    await screen.findByText('Today');
  }

  it('starts with the last month, without cancelled purchases in the total', async () => {
    await withPurchases();
    expect(screen.getByText(/^Last updated: /)).toBeVisible();
    expect(screen.getByText('Recent')).toBeVisible();
    expect(screen.queryByText('Old')).toBeNull();
    expect(screen.getByText('2 purchases')).toBeVisible();
    expect(screen.getByText('₪30.00')).toBeVisible();
  });

  it('filters by the chosen dates, and goes back to the last month', async () => {
    const user = userEvent.setup();
    await withPurchases();
    await user.click(screen.getByRole('button', { name: '3 months' }));
    expect(screen.getByText('Old')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Past month' }));
    await user.click(screen.getByRole('button', { name: 'Other dates' }));
    expect(screen.getByLabelText('From')).toHaveValue(monthBefore(dayOf(new Date())));
    fireEvent.change(screen.getByLabelText('From'), { target: { value: dayOf(daysAgo(90)) } });
    expect(screen.getByText('Old')).toBeVisible();
    fireEvent.change(screen.getByLabelText('To'), { target: { value: dayOf(daysAgo(30)) } });
    expect(screen.queryByText('Today')).toBeNull();
    expect(screen.getByText('1 purchase')).toBeVisible();
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '' } });
    expect(screen.getByText('Choose both dates.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Past month' }));
    expect(screen.getByText('Today')).toBeVisible();
    expect(screen.queryByText('Old')).toBeNull();
  });

  it('finds the day a month earlier', () => {
    expect(monthBefore('2026-12-24')).toBe('2026-11-24');
    expect(monthBefore('2027-01-10')).toBe('2026-12-10');
    expect(monthBefore('2027-03-31')).toBe('2027-02-28');
  });
});

it('says there are no purchases only once the list was filled', async () => {
  const data = backendOf(BUYER);
  await data.add(SLUG, STATEMENTS, { ...newStatement('buyer'), upTo: '' }, 'private');
  await renderAs(BUYER, data);
  expect(await screen.findByText('No purchases here yet')).toBeVisible();
});

it('says why nothing will appear without charge approval', async () => {
  await renderAs(person('plain'));
  expect(await screen.findByText(/only for people with charge approval/)).toBeVisible();
});

it('lets a pub admin see their own purchases too', async () => {
  const user = userEvent.setup();
  await renderAs(SELLER);
  await user.click(screen.getByRole('radio', { name: 'My purchases' }));
  expect(await screen.findByText('No purchases here yet')).toBeVisible();
});

describe('copying purchases to statements', () => {
  let time = 0;
  const record = <T extends Record<string, unknown>>(id: string, ownerId: string, data: T) => {
    const at = new Date(Date.UTC(2026, 11, 1) + ++time * 60_000).toISOString();
    return {
      id,
      data,
      ownerId,
      ownerName: ownerId,
      isMine: false,
      visibility: 'private',
      createdAt: at,
      updatedAt: at,
    } as AppRecord<T>;
  };
  const purchase = (id: string, customerId: string, name = 'Juice') =>
    record<Purchase>(id, 'seller', {
      customerId,
      customerName: customerId,
      day: '2026-12-01',
      lines: [{ productId: 'p', name, priceAgorot: 100, qty: 1 }],
      voided: false,
    });
  function hub(statements: AppRecord<Statement>[], purchases: AppRecord<Purchase>[]) {
    const pick = <T extends { customerId: string }>(all: AppRecord<T>[]) =>
      vi.fn(async (o: { where?: Record<string, unknown> } = {}) =>
        all.filter((r) => !o.where || r.data.customerId === o.where.customerId),
      );
    const update = vi.fn(async (id: string, data: Statement) => {
      const found = statements.find((s) => s.id === id)!;
      found.data = data;
      return found;
    });
    return { statements: { list: pick(statements), update }, purchases: { list: pick(purchases) } };
  }

  it('never gives purchases to someone who only claims to be the customer', async () => {
    const fake = record('fake', 'thief', newStatement('buyer'));
    const { statements, purchases } = hub([fake], [purchase('1', 'buyer')]);
    await syncCustomer(statements, purchases, 'buyer');
    await syncAll(statements, purchases);
    expect(statements.update).not.toHaveBeenCalled();
  });

  it('catches up after a missed purchase or change, and then has nothing to do', async () => {
    const own = record('own', 'buyer', newStatement('buyer'));
    const all = [purchase('1', 'buyer'), purchase('2', 'someone-else')];
    const { statements, purchases } = hub([own], all);
    await syncAll(statements, purchases);
    expect(own.data.entries).toHaveLength(1);
    await syncAll(statements, purchases);
    expect(statements.update).toHaveBeenCalledTimes(1);

    all[0]!.data = { ...all[0]!.data, voided: true };
    all[0]!.updatedAt = new Date(Date.UTC(2027, 0, 1)).toISOString();
    await syncAll(statements, purchases);
    expect(own.data.entries[0]!.voided).toBe(true);
  });

  it('keeps the newest purchases that fit, and says when older ones are missing', () => {
    const many = Array.from({ length: 300 }, (_, i) => purchase(String(i), 'buyer', 'מיץ תפוזים'));
    const statement = buildStatement('buyer', many);
    expect(statement.complete).toBe(false);
    expect(statement.entries[0]!.at).toBe(many.at(-1)!.createdAt);
    expect(statement.entries.length).toBeGreaterThan(50);
    expect(new TextEncoder().encode(JSON.stringify(statement)).length).toBeLessThan(12_000);

    // Many small lines take much more room in the database than as text.
    const big = many.map((p) => ({
      ...p,
      data: { ...p.data, lines: Array.from({ length: 12 }, () => p.data.lines[0]!) },
    }));
    const lines = buildStatement('buyer', big).entries.flatMap((e) => e.lines);
    expect(lines.length).toBeLessThan(150);
  });
});

describe('family', () => {
  const customer = (id: string, name: string, child = false): Customer => ({
    id,
    name,
    child,
    emoji: null,
    canBeCharged: !child,
  });
  const PEOPLE = [
    customer('buyer', 'Papaya'),
    customer('spouse', 'Mango'),
    customer('kid', 'Kiwi', true),
    customer('stranger', 'Plum'),
  ];
  const sale = (customerId: string, name: string, priceAgorot: number): Purchase => ({
    customerId,
    customerName: customerId,
    day: '2026-12-01',
    lines: [{ productId: 'p', name, priceAgorot, qty: 1 }],
    voided: false,
  });
  /** One person's view of a collection in the shared storage. */
  function open<T extends Record<string, unknown>>(userId: string, name: string) {
    const b = createLocalDataBackend(userId, userId);
    return {
      list: (o = {}) => b.list(SLUG, name, o) as Promise<AppRecord<T>[]>,
      add: (data: T) => b.add(SLUG, name, data, 'private') as Promise<AppRecord<T>>,
      update: (id: string, data: T) => b.update(SLUG, name, id, data) as Promise<AppRecord<T>>,
      remove: (id: string) => b.remove(SLUG, name, id),
    };
  }
  const store = (userId = 'seller') => ({
    families: open<Family>(userId, FAMILIES),
    familyStatements: open<FamilyStatement>(userId, FAMILY_STATEMENTS),
    purchases: open<Purchase>(userId, PURCHASES),
  });
  const copyOf = async (id: string) =>
    (await open<FamilyStatement>(id, FAMILY_STATEMENTS).list({ mine: true }))[0]!.data;
  const names = (s: FamilyStatement) => s.entries.map((e) => e.lines[0]!.name).sort();

  beforeEach(async () => {
    for (const id of ['buyer', 'spouse', 'stranger']) {
      await open(id, FAMILY_STATEMENTS).add(newFamilyStatement(id));
    }
    const { purchases } = store();
    await purchases.add(sale('buyer', 'Beer', 2400));
    await purchases.add(sale('spouse', 'Wine', 2800));
    await purchases.add(sale('kid', 'Juice', 850));
    await purchases.add(sale('stranger', 'Secret', 100));
  });

  it('gives each linked person the others, and strangers nothing', async () => {
    await store().families.add({ customerIds: ['buyer', 'spouse', 'kid'] });
    await syncAllFamilies(store(), PEOPLE);
    expect(names(await copyOf('buyer'))).toEqual(['Juice', 'Wine']);
    expect(names(await copyOf('spouse'))).toEqual(['Beer', 'Juice']);
    expect(await copyOf('stranger')).toEqual(newFamilyStatement('stranger'));
  });

  it('ignores a family that someone other than this admin added', async () => {
    await open<Family>('stranger', FAMILIES).add({ customerIds: ['stranger', 'buyer'] });
    await syncAllFamilies(store(), PEOPLE);
    await syncFamilies(store(), ['stranger', 'buyer'], PEOPLE);
    expect(await copyOf('stranger')).toEqual(newFamilyStatement('stranger'));
    expect(await copyOf('buyer')).toEqual(newFamilyStatement('buyer'));
  });

  it('never fills a copy that only claims to belong to a relative', async () => {
    await open('stranger', FAMILY_STATEMENTS).add(newFamilyStatement('buyer'));
    await store().families.add({ customerIds: ['buyer', 'spouse'] });
    await syncAllFamilies(store(), PEOPLE);
    const mine = await open<FamilyStatement>('stranger', FAMILY_STATEMENTS).list({ mine: true });
    expect(mine.flatMap((r) => r.data.entries)).toEqual([]);
  });

  it('takes the purchases away after unlinking, also when another admin did it', async () => {
    const family = await store().families.add({ customerIds: ['buyer', 'spouse', 'kid'] });
    await syncAllFamilies(store(), PEOPLE);
    await store().families.update(family.id, { customerIds: ['spouse', 'kid'] });
    await syncFamilies(store('second-admin'), ['buyer', 'spouse', 'kid'], PEOPLE);
    expect(await copyOf('buyer')).toEqual(newFamilyStatement('buyer'));
    expect((await copyOf('spouse')).members).toEqual([]);

    await syncAllFamilies(store(), PEOPLE);
    expect(names(await copyOf('spouse'))).toEqual(['Juice']);
    await store().families.remove(family.id);
    await syncAllFamilies(store(), PEOPLE);
    expect(await copyOf('spouse')).toEqual(newFamilyStatement('spouse'));
  });

  it('leaves a family of another admin alone, and has nothing to do once caught up', async () => {
    await store().families.add({ customerIds: ['buyer', 'spouse'] });
    await syncAllFamilies(store(), PEOPLE);
    for (const admin of ['seller', 'second-admin']) {
      const s = store(admin);
      const update = vi.spyOn(s.familyStatements, 'update');
      await syncAllFamilies(s, PEOPLE);
      expect(update).not.toHaveBeenCalled();
    }
    expect(names(await copyOf('buyer'))).toEqual(['Wine']);
  });

  it('keeps the newest purchases of everyone that fit', async () => {
    const [one] = await store().purchases.list({ where: { customerId: 'kid' } });
    const many = Array.from({ length: 300 }, () => one!);
    const members = PEOPLE.slice(1, 3).map(({ id, name, child, emoji }) => ({
      id,
      name,
      child,
      emoji,
    }));
    const copy = buildFamilyStatement(
      'buyer',
      'f',
      members,
      new Map([
        ['spouse', many],
        ['kid', many],
      ]),
    );
    expect(copy.complete).toBe(false);
    expect(new TextEncoder().encode(JSON.stringify(copy)).length).toBeLessThan(12_000);
  });

  it('shows totals and each relative, and follows a link made on the seller side', async () => {
    const user = userEvent.setup();
    const seller: DataBackend = {
      ...backendOf(SELLER),
      chargeablePeople: async () =>
        ['buyer', 'spouse'].map((id) => ({
          id,
          displayName: id === 'buyer' ? 'Papaya' : 'Mango',
          avatarEmoji: null,
          chargeNumber: 'no-7654',
        })),
    };
    const sellerView = await renderAs(SELLER, seller);
    await user.click(screen.getByRole('tab', { name: /Customers/ }));
    await user.click(await screen.findByRole('button', { name: /Open Papaya/ }));
    await user.click(await screen.findByRole('combobox'));
    await user.click(await screen.findByRole('option', { name: 'Mango' }));
    await user.click(screen.getByRole('button', { name: /^Link/ }));
    await waitFor(async () => expect(names(await copyOf('buyer'))).toEqual(['Wine']));
    expect(JSON.stringify(await copyOf('buyer'))).not.toContain('no-7654');
    sellerView.unmount();

    await open('buyer', STATEMENTS).add({
      ...newStatement('buyer'),
      upTo: 'x',
      entries: [entry('Beer', 2400, new Date())],
    });
    await renderAs(BUYER);
    await user.click(await screen.findByRole('tab', { name: /Family/ }));
    expect(screen.getByText('₪52.00')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Show purchases of Mango' }));
    expect(screen.getByText('Wine')).toBeVisible();
    await user.click(screen.getAllByRole('button', { name: 'Other dates' }).at(-1)!);
    fireEvent.change(screen.getAllByLabelText('To').at(-1)!, {
      target: { value: dayOf(daysAgo(3)) },
    });
    expect(screen.queryByText('Wine')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Back to family' }));
    expect(screen.getByRole('button', { name: 'Show purchases of Mango' })).toBeVisible();
  });
});
