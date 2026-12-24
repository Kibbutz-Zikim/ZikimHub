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
import { PRODUCTS, STATEMENTS, type Purchase, type Statement } from '../src/data';
import { dayOf, monthBefore } from '../src/report';
import { buildStatement, newStatement, syncAll, syncCustomer } from '../src/statements';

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
      { id: 'buyer', displayName: 'Papaya', avatarEmoji: null, chargeNumber: '7654' },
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
  expect(JSON.stringify(await statements())).not.toContain('7654');
  sellerView.unmount();

  const buyerView = await renderAs(BUYER);
  expect(await screen.findByText('1 × ₪8.50')).toBeVisible();
  expect(screen.getByText('1 purchase')).toBeVisible();
  expect(screen.queryByRole('button', { name: /Cancel purchase/ })).toBeNull();
  buyerView.unmount();

  await renderAs(person('other', { canBeCharged: true }));
  expect(await screen.findByText('No purchases here yet')).toBeVisible();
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
    expect(screen.getByLabelText('From')).toHaveValue(monthBefore(dayOf(new Date())));
    expect(screen.getByText('Recent')).toBeVisible();
    expect(screen.queryByText('Old')).toBeNull();
    expect(screen.getByText('2 purchases')).toBeVisible();
    expect(screen.getByText('₪30.00')).toBeVisible();
  });

  it('filters by the chosen dates, and goes back to the last month', async () => {
    const user = userEvent.setup();
    await withPurchases();
    fireEvent.change(screen.getByLabelText('From'), { target: { value: dayOf(daysAgo(90)) } });
    expect(screen.getByText('Old')).toBeVisible();
    fireEvent.change(screen.getByLabelText('To'), { target: { value: dayOf(daysAgo(30)) } });
    expect(screen.queryByText('Today')).toBeNull();
    expect(screen.getByText('1 purchase')).toBeVisible();
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '' } });
    expect(screen.getByText('Choose both dates.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Show the last month' }));
    expect(screen.getByText('Today')).toBeVisible();
    expect(screen.queryByText('Old')).toBeNull();
  });

  it('finds the day a month earlier', () => {
    expect(monthBefore('2026-12-24')).toBe('2026-11-24');
    expect(monthBefore('2027-01-10')).toBe('2026-12-10');
    expect(monthBefore('2027-03-31')).toBe('2027-02-28');
  });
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
