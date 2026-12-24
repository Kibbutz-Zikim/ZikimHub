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
import { approveBooking, requestBooking } from '../src/actions';
import App from '../src/index';
import { COURT, HALL, person } from './fixtures';

Element.prototype.scrollIntoView ??= () => {};

/** Made-up people. Never use a real name in tests. */
const someone = (id: string, displayName: string, isManager = false): HubUser => ({
  id,
  displayName,
  avatarUrl: null,
  avatarEmoji: null,
  kind: 'member',
  isHubAdmin: false,
  appAdminOf: isManager ? [manifest.slug] : [],
});
const RESIDENT = someone('u1', 'Tester u1');
const NEIGHBOUR = someone('u2', 'Tester u2');
const MANAGER = someone('manager-1', 'Manager One', true);
const OTHER_MANAGER = someone('manager-2', 'Manager Two', true);

/** Renders the app the way the hub does. Everyone shares this test's local storage. */
async function renderApp(
  user: HubUser | null,
  { locale = 'en', data }: { locale?: 'he' | 'en'; data?: DataBackend } = {},
) {
  updateSettings({ locale });
  const i18n = createI18n({ he: { ui: uiResources.he }, en: { ui: uiResources.en } });
  await loadNamespace(
    i18n,
    `app.${manifest.slug}`,
    async (l) => (await import(`../locales/${l}.json`)).default,
  );
  let view!: ReturnType<typeof render>;
  await act(async () => {
    view = render(
      <ZikimProvider env="test">
        <AppContext.Provider
          value={{ manifest: manifest as AppManifest, basePath: `/apps/${manifest.slug}` }}
        >
          <UserContext.Provider value={user}>
            <DataContext.Provider
              value={data ?? createLocalDataBackend(user?.id ?? 'guest', user?.displayName)}
            >
              <App />
            </DataContext.Provider>
          </UserContext.Provider>
        </AppContext.Provider>
      </ZikimProvider>,
    );
  });
  return view;
}

const press = async (name: string | RegExp) =>
  userEvent.click(await screen.findByRole('button', { name }));
async function choose(label: string, option: string) {
  await userEvent.click(await screen.findByRole('combobox', { name: label }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
}

const PARTY = {
  start: '2026-12-31T20:00',
  end: '2027-01-01T02:00',
  eventType: 'Birthday',
  participants: 30,
  phone: '',
};

/** A hall with one waiting request from Tester u1. */
async function hallWithRequest() {
  const hall = await person('manager-1', true).store.services.add(HALL);
  const result = await requestBooking(person('u1'), hall.id, PARTY, 'en');
  if (!result.ok) throw new Error(result.reason);
  return { hallId: hall.id, bookingId: result.booking.id };
}

beforeEach(() => {
  localStorage.clear();
  resetSettingsCache();
  // Noon in Israel on 24 December 2026. Only the clock is fake, so waiting still works.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-24T10:00:00Z') });
});
afterEach(() => vi.useRealTimers());

describe('home', () => {
  it('shows its name and an empty state in Hebrew', async () => {
    await renderApp(RESIDENT, { locale: 'he' });
    expect(screen.getByRole('heading', { level: 1, name: manifest.name.he })).toBeVisible();
    expect(await screen.findByText('עוד אין מה להזמין')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'ניהול' })).toBeNull();
  });

  it('works when nobody is signed in, without offering to book', async () => {
    await person('manager-1', true).store.services.add(HALL);
    await renderApp(null);
    await press(/Test hall/);
    expect(await screen.findByText('Sign in to book.')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Ask to book' })).toBeNull();
  });

  it('offers to try again when loading fails', async () => {
    const offline = {
      ...createLocalDataBackend('u1'),
      list: () => Promise.reject(new Error('offline')),
    };
    await renderApp(RESIDENT, { data: offline });
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeVisible();
  });
});

describe('a resident', () => {
  it('is reminded of a booking tomorrow', async () => {
    const hall = await person('manager-1', true).store.services.add({ ...HALL, approval: 'auto' });
    const start = '2026-12-25T20:00';
    await requestBooking(person('u1'), hall.id, { ...PARTY, start, end: '2026-12-26T01:00' }, 'en');
    const { unmount } = await renderApp(RESIDENT);
    expect(
      await screen.findByText('Your booking is tomorrow, 8:00 PM to 1:00 AM the next day'),
    ).toBeVisible();
    unmount();
    await renderApp(NEIGHBOUR);
    expect(await screen.findByRole('button', { name: /Test hall/ })).toBeVisible();
    expect(screen.queryByText('Reminders')).toBeNull();
  });

  it('asks for the hall past midnight and sees it waiting', async () => {
    await person('manager-1', true).store.services.add(HALL);
    await renderApp(RESIDENT);
    await press(/Test hall/);
    await press(/December 31.*Free/);
    await press('Ask to book');

    await press('Continue to summary');
    expect(await screen.findByText('Choose a time.')).toBeVisible();
    expect(screen.getByText('Write what the event is.')).toBeVisible();

    await choose('Start time', '8:00 PM');
    await choose('End time', '2:00 AM the next day');
    await userEvent.type(screen.getByLabelText('Type of event'), 'Birthday');
    await userEvent.type(screen.getByLabelText('Number of people'), '30');
    await userEvent.click(screen.getByLabelText('I have read the rules'));
    await press('Continue to summary');
    expect(await screen.findByText(/depends on the manager/)).toBeVisible();
    await press('Send request');

    expect(await screen.findByText('Your request was sent')).toBeVisible();
    await press('My bookings');
    expect(await screen.findByText('Waiting for approval')).toBeVisible();
    expect(screen.getByText('8:00 PM to 2:00 AM the next day')).toBeVisible();
    expect(screen.getByText('Birthday')).toBeVisible();
  }, 20_000);

  it('keeps what was typed when saving fails', async () => {
    await person('manager-2', true).store.services.add(COURT);
    const broken = {
      ...createLocalDataBackend('u1', 'Tester u1'),
      add: () => Promise.reject(new Error('offline')),
    };
    await renderApp(RESIDENT, { data: broken });
    await press(/Test court/);
    await press(/December 25.*Free/);
    await press('Book on this day');
    await press('9:00 AM to 10:00 AM');
    await userEvent.type(screen.getByLabelText('Number of people (optional)'), '4');
    await userEvent.click(screen.getByLabelText('I have read the rules'));
    await press('Continue to summary');
    await press('Book');
    expect(await screen.findByText(/We couldn’t save/)).toBeVisible();
    await press('Change details');
    expect(await screen.findByLabelText('Number of people (optional)')).toHaveValue('4');
    expect(screen.getByRole('button', { name: '9:00 AM to 10:00 AM' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  }, 20_000);

  it('sees that a time is taken, but never by whom', async () => {
    const { bookingId } = await hallWithRequest();
    await approveBooking(person('manager-1', true), bookingId);
    const { container } = await renderApp(NEIGHBOUR);
    await press(/Test hall/);
    await press(/December 31/);
    expect(await screen.findByText('Taken')).toBeVisible();
    expect(container).not.toHaveTextContent('Tester u1');
    expect(container).not.toHaveTextContent('Birthday');
  });

  it('cancels a booking after confirming', async () => {
    await hallWithRequest();
    await renderApp(RESIDENT);
    await press('My bookings');
    await press('Cancel booking');
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel booking' }));
    expect(await screen.findByText('Cancelled')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Cancel booking' })).toBeNull();
  });
});

describe('a manager', () => {
  it('creates a service from a template, marked as temporary, and manages it', async () => {
    await renderApp(MANAGER);
    await press('New service');
    await press(/Tennis court/);
    await press('Create service');
    await press(/Tennis court/);
    expect(await screen.findByText('No bookings yet')).toBeVisible();
    const [service] = await person('manager-1').store.services.list();
    expect(service?.data).toMatchObject({ managerId: 'manager-1', timeMode: 'slots' });
    expect(service?.data.costText).toMatch(/^Temporary text, needs updating/);
  });

  it('approves a request with a message, and the resident sees both', async () => {
    await hallWithRequest();
    const { unmount } = await renderApp(MANAGER);
    await press('Manage');
    await press(/Test hall/);
    expect(await screen.findByText('Tester u1')).toBeVisible();
    await press('See details');
    await userEvent.type(await screen.findByLabelText(/Message to the person/), 'Have fun');
    await press('Approve');
    expect(await screen.findByText('The booking is approved.')).toBeVisible();
    unmount();

    await renderApp(RESIDENT);
    await press('My bookings');
    expect(await screen.findByText('Approved')).toBeVisible();
    expect(screen.getByText('Have fun')).toBeVisible();
  }, 20_000);

  it('sees no bookings of a service that someone else manages, until taking it over', async () => {
    await hallWithRequest();
    await renderApp(OTHER_MANAGER);
    await press('Manage');
    expect(await screen.findByText('You don’t manage any services yet')).toBeVisible();
    expect(screen.queryByText(/waiting for an answer/)).toBeNull();
    await press(/^Take over/);
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Take over' }));
    await waitFor(() => expect(screen.queryByText('Services others manage')).toBeNull());
    await press(/Test hall/);
    expect(await screen.findByText('Tester u1')).toBeVisible();
  });

  it('can call someone who added a phone number, and sees when there is none', async () => {
    await hallWithRequest();
    const data = createLocalDataBackend('manager-1', 'Manager One');
    let numbers: Record<string, string> = { u1: '0500000000' };
    data.phoneNumbers = () => Promise.resolve(numbers);
    const open = async () => {
      const view = await renderApp(MANAGER, { data });
      await press(/^Answer/);
      await press('See details');
      return view;
    };
    const { unmount } = await open();
    expect(await screen.findByRole('link', { name: '0500000000' })).toBeVisible();
    unmount();
    numbers = {};
    await open();
    expect(await screen.findByText('No phone number')).toBeVisible();
  }, 20_000);

  it('changes the settings, and sees the bookings that a closure touches', async () => {
    await hallWithRequest();
    await renderApp(MANAGER);
    await press('Manage');
    await press(/Test hall/);
    await userEvent.click(await screen.findByRole('tab', { name: 'Settings' }));

    await press('Open: Name and information');
    const name = await screen.findByLabelText('The name everyone will see');
    await userEvent.clear(name);
    await press('Save changes');
    expect(await screen.findByText('Write a name.')).toBeVisible();
    await userEvent.type(name, 'Big hall');
    await press('Save changes');
    expect(await screen.findByText('Your changes were saved.')).toBeVisible();
    await press('Back');

    // Back on the settings, not on the list.
    await press('Open: Closures');
    fireEvent.change(await screen.findByLabelText('First day'), {
      target: { value: '2026-12-31' },
    });
    await press('Close at this time');
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Tester u1')).toBeVisible();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save anyway' }));
    expect(await screen.findByText('All day')).toBeVisible();
    const [service] = await person('manager-1').store.services.list();
    expect(service?.data.name).toBe('Big hall');
  }, 20_000);

  it('is reminded on the home screen, until every request is answered', async () => {
    const { bookingId } = await hallWithRequest();
    const { unmount } = await renderApp(MANAGER);
    expect(await screen.findByText('1 request is waiting for an answer')).toBeVisible();
    await press(/^Answer/);
    expect(await screen.findByText('Tester u1')).toBeVisible();
    unmount();

    await approveBooking(person('manager-1', true), bookingId);
    await renderApp(MANAGER);
    expect(await screen.findByRole('button', { name: /Test hall/ })).toBeVisible();
    expect(screen.queryByText('Reminders')).toBeNull();
  });

  it('stops a service, and residents no longer see it', async () => {
    await person('manager-1', true).store.services.add(HALL);
    const { unmount } = await renderApp(MANAGER);
    await press('Manage');
    await press(/Test hall/);
    await userEvent.click(await screen.findByRole('tab', { name: 'Settings' }));
    await press('Stop the service');
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Stop the service' }));
    expect(await screen.findByRole('button', { name: 'Start the service' })).toBeVisible();
    unmount();

    await renderApp(RESIDENT);
    expect(await screen.findByText('Nothing to book yet')).toBeVisible();
  }, 20_000);
});
