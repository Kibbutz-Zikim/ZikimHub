import { act, render, screen, within } from '@testing-library/react';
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
  type DataBackend,
  type HubUser,
} from '@zikim/sdk';
import { ZikimProvider, uiResources } from '@zikim/ui';
import manifest from '../manifest.json';
import App from '../src/index';
import {
  EVENTS,
  PASSES,
  SALES,
  type CultureEvent,
  type TicketPass,
  type TicketSale,
} from '../src/data';

// jsdom lacks it, and the kit's Select calls it.
Element.prototype.scrollIntoView ??= () => {};

const SLUG = manifest.slug;

/** Made-up people and numbers. Never use real ones in tests. */
const PERSON: HubUser = {
  id: 'u1',
  displayName: 'Tester One',
  avatarUrl: null,
  avatarEmoji: null,
  kind: 'member',
  isHubAdmin: false,
  appAdminOf: [],
};
const TEAM: HubUser = { ...PERSON, appAdminOf: [SLUG], seesChargeNumbers: true };
const LEMON = { id: 'r1', displayName: 'Lemon', avatarEmoji: '🍋', chargeNumber: '0123' };
const MANGO = { id: 'r2', displayName: 'Mango', avatarEmoji: null, chargeNumber: '7654' };

const CONCERT: CultureEvent = {
  name: 'Concert',
  date: '2999-01-14',
  time: '20:30',
  place: 'The clubhouse',
  description: 'Bring a chair',
  lang: 'en',
  emoji: '🎵',
  ticketTypes: [
    { id: 'adult', name: 'Adult', priceAgorot: 4000 },
    { id: 'child', name: 'Child', priceAgorot: 1500 },
  ],
  cancelled: false,
};

function backend(overrides: Partial<DataBackend> = {}): DataBackend {
  return {
    ...createLocalDataBackend(PERSON.id, PERSON.displayName),
    chargeablePeople: async () => [LEMON, MANGO],
    chargeNumbers: async (ids) =>
      Object.fromEntries(
        [LEMON, MANGO].filter(({ id }) => ids.includes(id)).map((p) => [p.id, p.chargeNumber]),
      ),
    ...overrides,
  };
}

async function renderApp({
  user = TEAM,
  data = backend(),
  locale = 'en',
  environments = ['dev', 'prod'],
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

/** A backend with one coming event, and optionally one sale to Lemon. */
async function withConcert(sold?: TicketSale['lines'], event: CultureEvent = CONCERT) {
  const data = backend();
  const saved = await data.add(SLUG, EVENTS, event, 'members');
  if (sold) {
    const sale: TicketSale = {
      eventId: saved.id,
      customerId: LEMON.id,
      customerName: LEMON.displayName,
      lines: sold,
      cancelled: false,
    };
    const savedSale = await data.add(SLUG, SALES, sale, 'private');
    const pass: TicketPass = {
      saleId: savedSale.id,
      eventId: saved.id,
      customerId: LEMON.id,
      lines: sold.map(({ name, quantity }) => ({ name, quantity })),
      cancelled: false,
    };
    await data.add(SLUG, PASSES, pass, 'members');
    lastSaleId = savedSale.id;
  }
  return data;
}

/** The sale `withConcert` saved last, for opening it the way a scanned code does. */
let lastSaleId = '';

const TWO_ADULTS = [{ typeId: 'adult', name: 'Adult', priceAgorot: 4000, quantity: 2 }];
const button = (name: string) => screen.getByRole('button', { name });
const tab = (name: RegExp) => screen.getByRole('tab', { name });

async function choose(user: ReturnType<typeof userEvent.setup>, label: string, option: string) {
  await user.click(await screen.findByRole('combobox', { name: label }));
  await user.click(await screen.findByRole('option', { name: option }));
}

beforeEach(() => {
  window.location.hash = '';
  localStorage.clear();
  resetSettingsCache();
});

describe('the culture team', () => {
  it('creates an event with two ticket types', async () => {
    const user = userEvent.setup();
    const data = backend();
    await renderApp({ data });
    await user.click(tab(/Events/));
    await user.click(await screen.findByRole('button', { name: 'Add an event' }));
    await user.type(screen.getByLabelText('Event name'), 'Movie night');
    await user.type(screen.getByLabelText('Date'), '2999-03-01');
    await user.type(screen.getByLabelText('Time'), '19:00');
    await user.clear(screen.getByLabelText('Name of ticket type 1'));
    await user.type(screen.getByLabelText('Name of ticket type 1'), 'Adult');
    await user.type(screen.getByLabelText('Price in shekels for type 1'), '30');
    await user.click(button('Add a ticket type'));
    await user.type(screen.getByLabelText('Name of ticket type 2'), 'Child');
    await user.type(screen.getByLabelText('Price in shekels for type 2'), '0');
    await user.click(button('Save event'));

    expect(await screen.findByRole('button', { name: 'Edit Movie night' })).toBeVisible();
    const [saved] = await data.list(SLUG, EVENTS, {});
    expect(saved?.visibility).toBe('members');
    expect(saved?.data).toMatchObject({
      name: 'Movie night',
      date: '2999-03-01',
      time: '19:00',
      cancelled: false,
      ticketTypes: [
        { name: 'Adult', priceAgorot: 3000 },
        { name: 'Child', priceAgorot: 0 },
      ],
    });
  });

  it('says what is missing instead of saving half an event', async () => {
    const user = userEvent.setup();
    const data = backend();
    await renderApp({ data });
    await user.click(tab(/Events/));
    await user.click(await screen.findByRole('button', { name: 'Add an event' }));
    await user.click(button('Save event'));
    expect(screen.getByText('Enter a name.')).toBeVisible();
    expect(screen.getByText('Choose a date.')).toBeVisible();
    expect(screen.getByText('Enter a price, like 40 or 40.50.')).toBeVisible();
    expect(await data.list(SLUG, EVENTS, {})).toHaveLength(0);
  });

  it('sells tickets to a person from the hub list and shows the sale', async () => {
    const user = userEvent.setup();
    const data = await withConcert();
    await renderApp({ data });
    // The only coming event is chosen already.
    await choose(user, 'Customer', 'Lemon');
    await user.click(button('Add Adult'));
    await user.click(button('Add Adult'));
    await user.click(button('Add Child'));
    expect(screen.queryByText('0123')).toBeNull();
    await user.click(button('Save the tickets'));

    expect(await screen.findByText(/Tickets saved for .Lemon.: ₪95.00/)).toBeVisible();
    expect(await screen.findByRole('button', { name: 'Cancel sale: Lemon, ₪95.00' })).toBeVisible();
    expect(screen.getByText('2 × ₪40.00')).toBeVisible();

    const [sale] = await data.list(SLUG, SALES, {});
    expect(sale?.visibility).toBe('private');
    expect(sale?.data).toMatchObject({ customerId: 'r1', customerName: 'Lemon', cancelled: false });
    expect(JSON.stringify(sale?.data)).not.toContain('0123');

    // The buyer's pass: readable by members, so it has no name, price or number.
    const [pass] = await data.list(SLUG, PASSES, {});
    expect(pass?.visibility).toBe('members');
    expect(pass?.data).toEqual({
      saleId: sale?.id,
      eventId: sale?.data.eventId,
      customerId: 'r1',
      lines: [
        { name: 'Adult', quantity: 2 },
        { name: 'Child', quantity: 1 },
      ],
      cancelled: false,
    });
  });

  it('says when the person already has tickets for the event', async () => {
    const user = userEvent.setup();
    await renderApp({ data: await withConcert(TWO_ADULTS) });
    await choose(user, 'Customer', 'Lemon');
    expect(
      await screen.findByText(/Lemon.* already has 2 tickets for this event, ₪80.00 in all./),
    ).toBeVisible();
  });

  it('cancels a sale out of the summary and restores it', async () => {
    const user = userEvent.setup();
    await renderApp({ data: await withConcert(TWO_ADULTS) });
    await user.click(await screen.findByRole('button', { name: 'Cancel sale: Lemon, ₪80.00' }));
    expect(await screen.findByText('Cancelled')).toBeVisible();

    await user.click(tab(/Summary/));
    expect(await screen.findByText('No tickets sold yet')).toBeVisible();

    await user.click(tab(/Sell/));
    await user.click(await screen.findByRole('button', { name: 'Restore sale: Lemon, ₪80.00' }));
    await user.click(tab(/Summary/));
    expect(await screen.findByText('2 tickets')).toBeVisible();
  });

  it('shows the summary with charge numbers and copies it as a table', async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    await renderApp({ data: await withConcert(TWO_ADULTS) });
    await user.click(tab(/Summary/));
    expect(await screen.findByText('0123')).toBeVisible();
    expect(screen.getByText('2 tickets')).toBeVisible();

    await user.click(button('Copy'));
    expect(await screen.findByText(/Copied/)).toBeVisible();
    expect(writeText).toHaveBeenCalledWith(
      [
        'Name\tAdult (₪40)\tTickets\tAmount in shekels\tCharge number',
        'Lemon\t2\t2\t80\t"=""0123"""',
        'Total\t2\t2\t80\t',
      ].join('\r\n'),
    );
  });

  it('keeps the export closed until the charge numbers arrive', async () => {
    const user = userEvent.setup();
    const data = await withConcert(TWO_ADULTS);
    await renderApp({
      data: { ...data, chargeNumbers: () => Promise.reject(new Error('offline')) },
    });
    await user.click(tab(/Summary/));
    expect(await screen.findByText(/couldn't load the charge numbers/)).toBeVisible();
    expect(button('Download file')).toBeDisabled();
    expect(button('Copy')).toBeDisabled();
  });

  it('says that someone whose approval ended has no number', async () => {
    const user = userEvent.setup();
    const data = await withConcert(TWO_ADULTS);
    await renderApp({ data: { ...data, chargeNumbers: async () => ({}) } });
    await user.click(tab(/Summary/));
    expect(await screen.findByText('No charge number')).toBeVisible();
  });

  it('takes a cancelled event off the sale screen and keeps its summary', async () => {
    const user = userEvent.setup();
    await renderApp({ data: await withConcert(TWO_ADULTS) });
    await user.click(tab(/Events/));
    await user.click(await screen.findByRole('button', { name: 'Cancel Concert' }));
    await user.click(await screen.findByRole('button', { name: 'Cancel event' }));
    expect(await screen.findByRole('button', { name: 'Restore Concert' })).toBeVisible();

    await user.click(tab(/Sell/));
    expect(await screen.findByText('No events coming up')).toBeVisible();
    await user.click(tab(/Summary/));
    expect(await screen.findByText(/This event was cancelled/)).toBeVisible();
    expect(screen.getByText('2 tickets')).toBeVisible();
  });

  it('explains what to ask for when the hub list is closed to them', async () => {
    await renderApp({
      user: { ...TEAM, seesChargeNumbers: false },
      data: await withConcert(),
    });
    expect(await screen.findByText("You can't see the residents' list yet")).toBeVisible();
  });

  it('offers a retry when loading fails', async () => {
    const user = userEvent.setup();
    const data = await withConcert();
    let broken = true;
    await renderApp({
      data: {
        ...data,
        list: (...args) => (broken ? Promise.reject(new Error('offline')) : data.list(...args)),
      },
    });
    expect((await screen.findAllByText("We couldn't load this"))[0]).toBeVisible();
    broken = false;
    await user.click(button('Try again'));
    expect(await screen.findByRole('combobox', { name: 'Customer' })).toBeVisible();
  });

  it('works in Hebrew', async () => {
    const user = userEvent.setup();
    await renderApp({ data: await withConcert(), locale: 'he' });
    expect(screen.getByRole('heading', { level: 1, name: manifest.name.he })).toBeVisible();
    await choose(user, 'לקוח', 'Lemon');
    await user.click(button('להוסיף Adult'));
    await user.click(button('לשמור כרטיסים'));
    expect(await screen.findByText(/הכרטיסים של .Lemon. נשמרו/)).toBeVisible();
  });
});

describe('at the door', () => {
  it('opens a scanned code on its purchase and marks tickets as used', async () => {
    const user = userEvent.setup();
    const data = await withConcert(TWO_ADULTS);
    window.location.hash = `#ticket=${lastSaleId}`;
    await renderApp({ data });

    expect(await screen.findByText(/Tickets of .Lemon./)).toBeVisible();
    expect(screen.getByText('0 of 2 came in')).toBeVisible();
    await user.click(screen.getByRole('switch', { name: 'Adult, ticket 1 of 2' }));
    expect(await screen.findByText('1 of 2 came in')).toBeVisible();
    await user.click(button('Mark all as in'));
    expect(await screen.findByText('2 of 2 came in')).toBeVisible();
    await user.click(screen.getByRole('switch', { name: 'Adult, ticket 1 of 2' }));
    expect(await screen.findByText('1 of 2 came in')).toBeVisible();

    const sale = await data.get(SLUG, SALES, lastSaleId);
    // Each ticket is marked on its own: taking back the first leaves the second.
    expect(sale?.data.used).toEqual(['adult@4000#1']);

    await user.click(button('Back'));
    expect(await screen.findByText('1 of 2 came in')).toBeVisible();
    expect(tab(/Sell/)).toBeVisible();
  });

  it('opens a purchase from the latest sales too', async () => {
    const user = userEvent.setup();
    await renderApp({ data: await withConcert(TWO_ADULTS) });
    await user.click(await screen.findByRole('button', { name: 'Check in: Lemon' }));
    expect(await screen.findByText('Who already came in?')).toBeVisible();
  });

  it('refuses the tickets of a cancelled sale', async () => {
    const user = userEvent.setup();
    const data = await withConcert(TWO_ADULTS);
    await renderApp({ data });
    await user.click(await screen.findByRole('button', { name: 'Cancel sale: Lemon, ₪80.00' }));
    await screen.findByText('Cancelled');
    act(() => {
      window.location.hash = `#ticket=${lastSaleId}`;
    });
    expect(await screen.findByText('These tickets are not valid')).toBeVisible();
    expect(screen.queryByRole('switch')).toBeNull();
    // The buyer's pass is cancelled with the sale.
    const [pass] = await data.list(SLUG, PASSES, {});
    expect(pass?.data.cancelled).toBe(true);
  });

  it('finds a purchase by name for someone who came without the code', async () => {
    const user = userEvent.setup();
    await renderApp({ data: await withConcert(TWO_ADULTS) });
    await user.click(tab(/Entry/));

    const name = await screen.findByRole('searchbox', { name: 'Name' });
    expect(screen.getByText('1 purchase')).toBeVisible();
    await user.type(name, 'zzz');
    expect(screen.getByText('We found no purchase under this name for this event.')).toBeVisible();
    await user.clear(name);
    await user.type(name, 'lem');
    await user.click(screen.getByRole('button', { name: 'Check in: Lemon' }));
    await user.click(await screen.findByRole('switch', { name: 'Adult, ticket 1 of 2' }));
    await screen.findByText('1 of 2 came in');

    // Back returns to the search as it was, with who came in up to date.
    await user.click(button('Back'));
    const search = await screen.findByRole('searchbox', { name: 'Name' });
    expect(search).toHaveValue('lem');
    const panel = within(search.closest('[role="tabpanel"]') as HTMLElement);
    expect(await panel.findByText('1 of 2 came in')).toBeVisible();
  });

  it('says so when a code leads nowhere', async () => {
    window.location.hash = '#ticket=no-such-sale';
    await renderApp({ data: await withConcert() });
    expect(await screen.findByText('We found no tickets for this code')).toBeVisible();
  });
});

describe('testing mode, while the app is dev-only', () => {
  it('switches between the team and the resident, and can sell to yourself', async () => {
    const user = userEvent.setup();
    const data = await withConcert();
    await renderApp({ user: PERSON, data, environments: ['dev'] });

    // No access to the hub's list, so the only customer is the tester.
    expect(await screen.findByText(/you can sell only to yourself/)).toBeVisible();
    await choose(user, 'Customer', 'Tester One');
    await user.click(button('Add Adult'));
    await user.click(button('Save the tickets'));
    await screen.findByText(/Tickets saved for/);

    await user.click(screen.getByRole('radio', { name: 'Resident' }));
    expect(await screen.findByRole('img', { name: 'Code to scan at the entrance' })).toBeVisible();
    expect(screen.queryByRole('tab')).toBeNull();

    await user.click(button('Open as a scan would (testing)'));
    expect(await screen.findByText('0 of 1 came in')).toBeVisible();
  });

  it('has no switch once the app is in prod', async () => {
    await renderApp({ data: await withConcert() });
    await screen.findByRole('combobox', { name: 'Customer' });
    expect(screen.queryByRole('radio', { name: 'Resident' })).toBeNull();
  });
});

describe('members who are not on the team', () => {
  it("see their own tickets with a code, and nobody else's", async () => {
    const data = await withConcert(TWO_ADULTS);
    await renderApp({ user: { ...PERSON, id: LEMON.id }, data });
    expect(await screen.findByText('My tickets')).toBeVisible();
    expect(screen.getByRole('img', { name: 'Code to scan at the entrance' })).toBeVisible();
    expect(screen.getByText('2 tickets')).toBeVisible();
    expect(screen.queryByRole('button', { name: /testing/ })).toBeNull();
  });

  it('see no ticket for a sale that was cancelled, or that belongs to someone else', async () => {
    const data = await withConcert(TWO_ADULTS);
    await renderApp({ user: PERSON, data });
    await screen.findByText('Concert');
    expect(screen.queryByText('My tickets')).toBeNull();
  });

  it('get nothing from a scanned code', async () => {
    const data = await withConcert(TWO_ADULTS);
    window.location.hash = `#ticket=${lastSaleId}`;
    await renderApp({ user: PERSON, data });
    expect(await screen.findByText('Concert')).toBeVisible();
    expect(screen.queryByText(/Tickets of/)).toBeNull();
  });

  it('see coming events with prices, and no sales', async () => {
    const data = await withConcert(TWO_ADULTS);
    await data.add(SLUG, EVENTS, { ...CONCERT, name: 'Old play', date: '2001-01-01' }, 'members');
    await data.add(SLUG, EVENTS, { ...CONCERT, name: 'Dropped', cancelled: true }, 'members');
    await renderApp({ user: PERSON, data });

    expect(await screen.findByText('Concert')).toBeVisible();
    expect(screen.getByText('The clubhouse')).toBeVisible();
    expect(screen.getByText('₪40.00')).toBeVisible();
    expect(screen.getByText(/bought from the culture team/)).toBeVisible();
    expect(screen.queryByText('Old play')).toBeNull();
    expect(screen.queryByText('Dropped')).toBeNull();
    expect(screen.queryByRole('tab')).toBeNull();
    expect(screen.queryByText('Lemon')).toBeNull();
  });
});
