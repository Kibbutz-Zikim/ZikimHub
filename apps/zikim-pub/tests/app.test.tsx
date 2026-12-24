import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
  type DataBackend,
  type HubUser,
} from '@zikim/sdk';
import { ZikimProvider, uiResources } from '@zikim/ui';
import manifest from '../manifest.json';
import App from '../src/index';
import { dayOf } from '../src/report';
import {
  CUSTOMERS,
  PRODUCTS,
  PURCHASES,
  FAMILY_STATEMENTS,
  STATEMENTS,
  type Product,
  type Purchase,
} from '../src/data';

// jsdom lacks it, and the kit's Select calls it.
Element.prototype.scrollIntoView ??= () => {};

const SLUG = manifest.slug;

/** Made-up people. Never use a real name in tests. */
const PERSON: HubUser = {
  id: 'u1',
  displayName: 'Tester One',
  avatarUrl: null,
  avatarEmoji: null,
  kind: 'member',
  isHubAdmin: false,
  appAdminOf: [],
};
const PUB_ADMIN: HubUser = { ...PERSON, appAdminOf: [SLUG] };

async function renderApp({
  user = PUB_ADMIN,
  data = createLocalDataBackend(PERSON.id, PERSON.displayName),
  locale = 'en',
  environments = ['dev'],
}: {
  user?: HubUser | null;
  data?: DataBackend;
  locale?: 'he' | 'en';
  environments?: AppManifest['environments'];
} = {}) {
  updateSettings({ locale });
  const i18n = createI18n({ he: { ui: uiResources.he }, en: { ui: uiResources.en } });
  await loadNamespace(
    i18n,
    `app.${SLUG}`,
    async (l) => (await import(`../locales/${l}.json`)).default,
  );
  await act(async () => {
    render(
      <ZikimProvider env="test">
        <AppContext.Provider
          value={{
            manifest: { ...(manifest as AppManifest), environments },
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
}

const JUICE: Product = {
  name: 'Juice',
  priceAgorot: 850,
  emoji: '🥤',
  adultsOnly: false,
  active: true,
};
const BEER: Product = { ...JUICE, name: 'Beer', priceAgorot: 2000, emoji: '🍺', adultsOnly: true };

/** A pub with two products, two adults and a child. */
async function stockedPub() {
  const data = createLocalDataBackend(PERSON.id, PERSON.displayName);
  const juice = await data.add(SLUG, PRODUCTS, JUICE, 'members');
  const beer = await data.add(SLUG, PRODUCTS, BEER, 'members');
  const person = (name: string, child: boolean) =>
    data.add(SLUG, CUSTOMERS, { name, child }, 'private');
  const lemon = await person('Lemon', false);
  await person('Mango', false);
  await person('Kiwi', true);
  return { data, juice, beer, lemon };
}

const button = (name: string) => screen.getByRole('button', { name });
const tab = (name: RegExp) => screen.getByRole('tab', { name });

const stock = (name: string) => screen.getByRole('switch', { name: `In stock: ${name}` });

async function choose(user: ReturnType<typeof userEvent.setup>, label: string, option: string) {
  await user.click(await screen.findByRole('combobox', { name: label }));
  await user.click(await screen.findByRole('option', { name: option }));
}

async function openCustomer(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(tab(/Customers/));
  await user.click(await screen.findByRole('button', { name: `Open ${name}` }));
}

afterEach(() => vi.restoreAllMocks());

beforeEach(() => {
  localStorage.clear();
  resetSettingsCache();
});

describe('who sees the seller side', () => {
  it.each<[string, HubUser | null]>([
    ['a visitor', null],
    ['a member', PERSON],
    ['the admin of another app', { ...PERSON, appAdminOf: ['library'] }],
    ['a hub admin who is not a pub admin', { ...PERSON, isHubAdmin: true }],
  ])('is closed to %s, and loads nothing of the pub', async (_who, user) => {
    const lists: string[] = [];
    const data = createLocalDataBackend(PERSON.id);
    await renderApp({
      user,
      environments: ['dev', 'prod'],
      data: { ...data, list: (app, name, o) => (lists.push(name), data.list(app, name, o)) },
    });
    expect(await screen.findByText(user ? 'No purchases here yet' : /Sign in/)).toBeVisible();
    expect(screen.queryByRole('tab')).toBeNull();
    // Only the person's own two statements, never products, customers or purchases.
    expect(lists.filter((name) => name !== STATEMENTS && name !== FAMILY_STATEMENTS)).toEqual([]);
  });

  it('is open to any signed-in person while the app is dev-only, for testing', async () => {
    await renderApp({ user: PERSON });
    expect(tab(/Sell/)).toBeVisible();
  });

  it('is open to a hub admin who is also a pub admin', async () => {
    await renderApp({
      environments: ['dev', 'prod'],
      user: { ...PUB_ADMIN, isHubAdmin: true },
    });
    expect(tab(/Sell/)).toBeVisible();
  });
});

it('starts in Hebrew with a way to add the first product', async () => {
  await renderApp({ locale: 'he' });
  expect(screen.getByRole('heading', { level: 1, name: 'פאב זיקים' })).toBeVisible();
  expect(await screen.findByText('עדיין אין מוצרים למכירה')).toBeVisible();
});

describe('products', () => {
  it('asks for a name and a real price, then saves', async () => {
    const user = userEvent.setup();
    const data = createLocalDataBackend(PERSON.id);
    await renderApp({ data });
    await user.click(tab(/Products/));
    await user.click(await screen.findByRole('button', { name: 'Add a product' }));
    await user.click(await screen.findByRole('button', { name: 'Save product' }));
    expect(screen.getByText('Enter a name.')).toBeVisible();
    expect(screen.getByText(/Enter a price above zero/)).toBeVisible();
    expect(await data.list(SLUG, PRODUCTS, {})).toHaveLength(0);

    await user.type(screen.getByRole('textbox', { name: 'Product name' }), 'Juice');
    await user.type(screen.getByRole('textbox', { name: 'Price in shekels' }), '8.50');
    await user.click(button('Save product'));
    expect(await screen.findByText('₪8.50')).toBeVisible();
    const [saved] = await data.list(SLUG, PRODUCTS, {});
    expect(saved).toMatchObject({
      visibility: 'members',
      data: { name: 'Juice', priceAgorot: 850 },
    });
  });

  it('takes a product off the sale screen without deleting it', async () => {
    const user = userEvent.setup();
    const { data } = await stockedPub();
    await renderApp({ data });
    await user.click(tab(/Products/));
    await user.click(await screen.findByRole('button', { name: 'Edit Juice' }));
    await user.click(
      await within(screen.getByRole('dialog')).findByRole('switch', { name: /^In stock/ }),
    );
    await user.click(button('Save product'));
    await waitFor(() => expect(stock('Juice')).not.toBeChecked());
    await user.click(tab(/Sell/));
    expect(button('Add Beer')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Add Juice' })).toBeNull();
  });
});

it('takes a product out of stock and back with one press, keeping the product', async () => {
  const user = userEvent.setup();
  const { data, juice } = await stockedPub();
  await renderApp({ data });
  await user.click(tab(/Products/));
  await user.click(await screen.findByRole('switch', { name: 'In stock: Juice' }));
  await waitFor(() => expect(stock('Juice')).not.toBeChecked());
  expect((await data.get(SLUG, PRODUCTS, juice.id))?.data).toEqual({ ...JUICE, active: false });
  await user.click(tab(/Sell/));
  expect(screen.queryByRole('button', { name: 'Add Juice' })).toBeNull();
  await user.click(tab(/Products/));
  await waitFor(() => expect(stock('Juice')).toBeEnabled());
  await user.click(stock('Juice'));
  await waitFor(() => expect(stock('Juice')).toBeChecked());
  await user.click(tab(/Sell/));
  expect(button('Add Juice')).toBeVisible();
});

it('says so when changing the stock fails', async () => {
  const user = userEvent.setup();
  const { data } = await stockedPub();
  await renderApp({ data: { ...data, update: () => Promise.reject(new Error('refused')) } });
  await user.click(tab(/Products/));
  await user.click(await screen.findByRole('switch', { name: 'In stock: Juice' }));
  expect(await screen.findByText(/That didn't save/)).toBeVisible();
  expect(stock('Juice')).toBeEnabled();
  expect(stock('Juice')).toBeChecked();
});

it('adds a customer privately and refuses a second one with the same name', async () => {
  const user = userEvent.setup();
  const data = createLocalDataBackend(PERSON.id);
  await renderApp({ data });
  await user.click(tab(/Customers/));
  for (let i = 0; i < 2; i++) {
    await user.click(await screen.findByRole('button', { name: 'Add a customer' }));
    await user.type(await screen.findByRole('textbox', { name: 'Name or nickname' }), 'Lemon');
    await user.click(button('Save customer'));
    if (i === 0) await screen.findByRole('button', { name: 'Open Lemon' });
  }
  expect(await screen.findByText(/already a customer with this name/)).toBeVisible();
  const saved = await data.list(SLUG, CUSTOMERS, {});
  expect(saved.map((r) => r.visibility)).toEqual(['private']);
});

describe('selling', () => {
  it('saves a purchase to the right customer only, at the price of that moment', async () => {
    const user = userEvent.setup();
    const { data, juice, lemon } = await stockedPub();
    await renderApp({ data });
    await choose(user, 'Customer', 'Lemon');
    await user.click(button('Add Juice'));
    await user.click(button('Add Juice'));
    await user.click(button('Add Beer'));
    expect(button('Remove Beer')).toHaveTextContent('−');
    await user.click(button('Remove Beer'));
    expect(button('Remove Beer')).toBeDisabled();
    await user.click(button('Save the purchase'));
    expect(await screen.findByText('Saved for \u2068Lemon\u2069: ₪17.00')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Save the purchase' })).toBeNull();
    await user.click(button('Next sale'));
    expect(button('Save the purchase')).toBeDisabled();

    const [saved] = await data.list(SLUG, PURCHASES, {});
    expect(saved).toMatchObject({ visibility: 'private', data: { customerId: lemon.id } });

    await data.update(SLUG, PRODUCTS, juice.id, { ...JUICE, priceAgorot: 9900 });
    await openCustomer(user, 'Lemon');
    expect(await screen.findByText('2 × ₪8.50')).toBeVisible();
    await user.click(button('Back to all customers'));
    await user.click(button('Open Mango'));
    expect(await screen.findByText('No purchases yet.')).toBeVisible();
  });

  it('drops 18+ products when the customer changes to a child', async () => {
    const user = userEvent.setup();
    const { data } = await stockedPub();
    await renderApp({ data });
    await choose(user, 'Customer', 'Lemon');
    await user.click(button('Add Juice'));
    await user.click(button('Add Beer'));
    await choose(user, 'Customer', 'Kiwi (child)');
    expect(screen.getByText('Not sold to children')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Add Beer' })).toBeNull();
    await user.click(button('Save the purchase'));
    expect(await screen.findByText('Saved for \u2068Kiwi\u2069: ₪8.50')).toBeVisible();
    const [saved] = await data.list(SLUG, PURCHASES, {});
    expect((saved!.data as Purchase).lines.map((l) => l.name)).toEqual(['Juice']);
  });

  it('keeps everything chosen when saving fails', async () => {
    const user = userEvent.setup();
    const { data } = await stockedPub();
    let offline = true;
    await renderApp({
      data: {
        ...data,
        add: (...args) => (offline ? Promise.reject(new Error('offline')) : data.add(...args)),
      },
    });
    await choose(user, 'Customer', 'Lemon');
    await user.click(button('Add Juice'));
    await user.click(button('Save the purchase'));
    expect(await screen.findByText(/That didn't save/)).toBeVisible();
    offline = false;
    await user.click(button('Save the purchase'));
    expect(await screen.findByText('Saved for \u2068Lemon\u2069: ₪8.50')).toBeVisible();
    expect(await data.list(SLUG, PURCHASES, {})).toHaveLength(1);
  });
});

it('leaves a cancelled purchase in the history but not in the total, and can restore it', async () => {
  const user = userEvent.setup();
  const { data, juice, lemon } = await stockedPub();
  const line = { productId: juice.id, name: 'Juice', priceAgorot: 850, qty: 1 };
  await data.add(
    SLUG,
    PURCHASES,
    { customerId: lemon.id, lines: [line], voided: false },
    'private',
  );
  await renderApp({ data });
  await openCustomer(user, 'Lemon');
  const total = async () => (await screen.findByText('Total on these dates')).parentElement!;
  expect(within(await total()).getByText('₪8.50')).toBeVisible();
  await user.click(screen.getByRole('button', { name: /^Cancel purchase/ }));
  expect(await screen.findByText('Cancelled')).toBeVisible();
  expect(within(await total()).getByText('₪0.00')).toBeVisible();
  expect(screen.getByText('1 × ₪8.50')).toBeVisible();
  await user.click(screen.getByRole('button', { name: /^Restore purchase/ }));
  await waitFor(async () => expect(within(await total()).getByText('₪8.50')).toBeVisible());
});

it('links a family, keeps histories apart, shows a family total and unlinks', async () => {
  const user = userEvent.setup();
  const { data, juice, lemon } = await stockedPub();
  const kiwi = (await data.list(SLUG, CUSTOMERS, { where: { name: 'Kiwi' } }))[0]!;
  const buy = (customerId: string, qty: number) =>
    data.add(
      SLUG,
      PURCHASES,
      {
        customerId,
        lines: [{ productId: juice.id, name: 'Juice', priceAgorot: 1000, qty }],
        voided: false,
      },
      'private',
    );
  await buy(lemon.id, 1);
  await buy(kiwi.id, 3);
  await renderApp({ data });
  await openCustomer(user, 'Lemon');
  await choose(user, 'Who to link?', 'Kiwi');
  await user.click(button('Link to the family'));
  const familyTotal = (await screen.findByText('Family total')).parentElement!.parentElement!;
  expect(within(familyTotal).getByText('₪40.00')).toBeVisible();
  expect(screen.getByText('1 × ₪10.00')).toBeVisible();
  expect(screen.queryByText('3 × ₪10.00')).toBeNull();

  await user.click(button('Unlink Kiwi'));
  expect(await screen.findByText('No family members linked yet.')).toBeVisible();
});

describe('hub users with charge approval', () => {
  const SELLER: HubUser = { ...PUB_ADMIN, seesChargeNumbers: true };
  const RESIDENT = { id: 'r1', displayName: 'Papaya', avatarEmoji: '🐢', chargeNumber: 'no-7654' };

  it('are customers on their own, and their number is never shown or saved', async () => {
    const user = userEvent.setup();
    const { data } = await stockedPub();
    await renderApp({ user: SELLER, data: { ...data, chargeablePeople: async () => [RESIDENT] } });
    await choose(user, 'Customer', 'Papaya');
    expect(screen.queryByText(/No charge approval/)).toBeNull();
    await user.click(button('Add Juice'));
    await user.click(button('Save the purchase'));
    expect(await screen.findByText(/^Saved for/)).toBeVisible();
    const [saved] = await data.list(SLUG, PURCHASES, {});
    expect(saved).toMatchObject({
      visibility: 'private',
      data: { customerId: 'r1', customerName: 'Papaya' },
    });
    expect(JSON.stringify(saved)).not.toContain('no-7654');

    await openCustomer(user, 'Papaya');
    expect(await screen.findByText('1 × ₪8.50')).toBeVisible();
    // Their details belong to the hub.
    expect(screen.queryByRole('button', { name: 'Edit details' })).toBeNull();
    expect(document.body.textContent).not.toContain('no-7654');
  });

  it('are shown together with people added by hand, who are marked as cash', async () => {
    const user = userEvent.setup();
    const { data } = await stockedPub();
    await renderApp({ user: SELLER, data: { ...data, chargeablePeople: async () => [RESIDENT] } });
    await choose(user, 'Customer', 'Lemon');
    expect(screen.getByText('No charge approval. They can pay in cash.')).toBeVisible();
    await user.click(tab(/Customers/));
    expect(await screen.findByRole('button', { name: 'Open Papaya' })).toBeVisible();
    expect(button('Open Lemon')).toBeVisible();
  });

  it('are not requested without the permission, and the admin is told what to ask for', async () => {
    let asked = false;
    const { data } = await stockedPub();
    await renderApp({
      data: { ...data, chargeablePeople: async () => ((asked = true), [RESIDENT]) },
    });
    expect(await screen.findByText(/ask a hub admin/)).toBeVisible();
    expect(asked).toBe(false);
  });

  it('can be loaded again after a failure', async () => {
    const user = userEvent.setup();
    const { data } = await stockedPub();
    let offline = true;
    await renderApp({
      user: SELLER,
      data: {
        ...data,
        chargeablePeople: () =>
          offline ? Promise.reject(new Error('offline')) : Promise.resolve([RESIDENT]),
      },
    });
    const retry = await screen.findByRole('button', { name: 'Try again' });
    offline = false;
    await user.click(retry);
    expect(await screen.findByRole('combobox', { name: 'Customer' })).toBeVisible();
  });
});

describe('the Excel report', () => {
  const readBlob = (blob: Blob) =>
    new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsText(blob);
    });

  /** Catches the file instead of downloading it. The zip isn't compressed, so its text is readable. */
  function catchFile() {
    const files: { name: string; blob: Blob }[] = [];
    let last: Blob;
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      files.push({ name: this.download, blob: last });
    });
    URL.createObjectURL = (blob) => ((last = blob as Blob), 'blob:test');
    return files;
  }

  it('downloads every customer with their total, without cancelled purchases', async () => {
    const user = userEvent.setup();
    const files = catchFile();
    const { data, juice, lemon } = await stockedPub();
    const mango = (await data.list(SLUG, CUSTOMERS, { where: { name: 'Mango' } }))[0]!;
    const buy = (customerId: string, qty: number, voided = false) =>
      data.add(
        SLUG,
        PURCHASES,
        {
          customerId,
          customerName: 'Old name',
          lines: [{ productId: juice.id, name: 'Juice', priceAgorot: 850, qty }],
          voided,
        },
        'private',
      );
    await buy(lemon.id, 2);
    await buy(lemon.id, 1);
    await buy(mango.id, 1);
    await buy(mango.id, 90, true);
    await renderApp({ data });
    await user.click(tab(/Report/));
    await user.click(await screen.findByRole('button', { name: 'Download Excel file' }));
    expect(await screen.findByText(/Your file is ready: 2 customers, ₪34.00/)).toBeVisible();
    expect(files).toHaveLength(1);
    expect(files[0]!.name).toMatch(/^zikim-pub-\d{4}-\d\d-\d\d-\d{4}-\d\d-\d\d\.xlsx$/);
    const text = await readBlob(files[0]!.blob);
    for (const heading of ['Customer code', 'Charge approval today', 'Recorded by']) {
      expect(text).toContain(heading);
    }
    expect(text).toContain('Tester One');
    // Without the hub's list, the report must not claim that nobody can be charged.
    expect(text).toContain('Not known');
  });

  it('explains wrong dates and an empty range, and makes no file', async () => {
    const user = userEvent.setup();
    const files = catchFile();
    await renderApp();
    await user.click(tab(/Report/));
    await user.click(await screen.findByRole('button', { name: 'Other dates' }));
    const from = await screen.findByLabelText('From');
    fireEvent.change(from, { target: { value: '2999-01-01' } });
    await user.click(button('Download Excel file'));
    expect(await screen.findByText(/first date must be before/)).toBeVisible();
    fireEvent.change(from, { target: { value: dayOf(new Date()) } });
    await user.click(button('Download Excel file'));
    expect(await screen.findByText(/No purchases on these dates/)).toBeVisible();
    expect(files).toEqual([]);
  });
});

it('offers to try again when loading fails', async () => {
  const data = createLocalDataBackend(PERSON.id);
  await renderApp({ data: { ...data, list: () => Promise.reject(new Error('offline')) } });
  expect(await screen.findByRole('button', { name: 'Try again' })).toBeVisible();
});

describe('after a sale', () => {
  it('can be cancelled from the message, and stays in the history', async () => {
    const user = userEvent.setup();
    const { data } = await stockedPub();
    let offline = false;
    await renderApp({
      data: {
        ...data,
        update: (...args) =>
          offline ? Promise.reject(new Error('offline')) : data.update(...args),
      },
    });
    await choose(user, 'Customer', 'Lemon');
    await user.click(button('Add Juice'));
    await user.click(button('Save the purchase'));
    offline = true;
    await user.click(await screen.findByRole('button', { name: 'Cancel the purchase of Lemon' }));
    expect(await screen.findByText(/still recorded/)).toBeVisible();
    offline = false;
    await user.click(button('Cancel the purchase of Lemon'));
    expect(await screen.findByText('Cancelled for \u2068Lemon\u2069: ₪8.50')).toBeVisible();
    expect(screen.queryByRole('button', { name: /Cancel the purchase/ })).toBeNull();
    const saved = await data.list(SLUG, PURCHASES, {});
    expect(saved.map((r) => r.data.voided)).toEqual([true]);
  });

  it('keeps a sale in progress while looking at my own purchases', async () => {
    const user = userEvent.setup();
    const { data } = await stockedPub();
    await renderApp({ data });
    await choose(user, 'Customer', 'Lemon');
    await user.click(button('Add Juice'));
    await user.click(screen.getByRole('radio', { name: 'My purchases' }));
    expect(screen.queryByRole('button', { name: 'Save the purchase' })).toBeNull();
    await user.click(screen.getByRole('radio', { name: 'Run the pub' }));
    expect(button('Save the purchase')).toBeEnabled();
  });
});

it('skips badly formed records instead of crashing', async () => {
  const user = userEvent.setup();
  const { data, lemon } = await stockedPub();
  const bad = (name: string, value: Record<string, unknown>) =>
    data.add(SLUG, name, value, 'members');
  await bad(PRODUCTS, { ...JUICE, name: 'Bad picture', emoji: { a: 1 } });
  await bad(PRODUCTS, { ...JUICE, name: 'Bad stock', active: 'yes' });
  await bad(CUSTOMERS, { name: { a: 1 }, child: false });
  const line = { productId: 'p', name: 'Juice', priceAgorot: 100, qty: 1 };
  const sale = { customerId: lemon.id, customerName: 'Lemon', lines: [line], voided: false };
  await bad(PURCHASES, { ...sale, customerName: 5 });
  await bad(PURCHASES, { ...sale, customerId: 'x', customerName: { a: 1 } });
  await bad(PURCHASES, { ...sale, lines: [null] });
  await bad(PURCHASES, { ...sale, voided: 'no' });
  await renderApp({ data });
  expect(await screen.findByRole('button', { name: 'Add Juice' })).toBeVisible();
  expect(screen.queryByText(/^Bad/)).toBeNull();
  await openCustomer(user, 'Lemon');
  expect(await screen.findByText('No purchases yet.')).toBeVisible();
  await user.click(tab(/Report/));
  await user.click(await screen.findByRole('button', { name: 'Download Excel file' }));
  expect(await screen.findByText(/No purchases on these dates/)).toBeVisible();
});

it('gives two people with the same name a code, but nobody else', async () => {
  const user = userEvent.setup();
  const { data } = await stockedPub();
  const people = ['aaaaaa-111111', 'aaaaaa-222222'].map((id) => ({
    id,
    displayName: 'Papaya',
    avatarEmoji: null,
    chargeNumber: 'no-7654',
  }));
  await renderApp({
    user: { ...PUB_ADMIN, seesChargeNumbers: true },
    data: { ...data, chargeablePeople: async () => people },
  });
  await user.click(tab(/Customers/));
  expect(await screen.findByRole('button', { name: 'Open Papaya (code 111111)' })).toBeVisible();
  expect(button('Open Papaya (code 222222)')).toBeVisible();
  expect(button('Open Lemon')).toBeVisible();
});

it("shows a customer's total for the chosen dates", async () => {
  const user = userEvent.setup();
  const { data, lemon } = await stockedPub();
  const old = new Date();
  old.setDate(old.getDate() - 60);
  const line = { productId: 'p', name: 'Juice', priceAgorot: 100, qty: 1 };
  await data.add(
    SLUG,
    PURCHASES,
    { customerId: lemon.id, lines: [line], voided: false },
    'private',
  );
  await renderApp({
    data: {
      ...data,
      list: async (app, name, o) =>
        (await data.list(app, name, o)).map((r) =>
          name === PURCHASES ? { ...r, createdAt: old.toISOString() } : r,
        ),
    },
  });
  await openCustomer(user, 'Lemon');
  expect(await screen.findByText('No purchases on these dates.')).toBeVisible();
  await user.click(button('3 months'));
  expect(screen.getByText('1 × ₪1.00')).toBeVisible();
});
