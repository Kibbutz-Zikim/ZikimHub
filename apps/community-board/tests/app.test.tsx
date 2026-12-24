import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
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
import type { BoardEvent, Notice, Place } from '../src/data';

const SLUG = manifest.slug;
/** A made-up person. Never use a real name in tests. */
const TESTER: HubUser = {
  id: 'u1',
  displayName: 'Tester One',
  avatarUrl: null,
  avatarEmoji: null,
  kind: 'member',
  isHubAdmin: false,
  appAdminOf: [],
};
const MANAGER: HubUser = { ...TESTER, appAdminOf: [SLUG] };
/** Someone else's records; new for every test. */
let OTHER: DataBackend;
/** The text of every calendar file that was opened. */
let FILES: string[];

/** Renders the app the way the hub does. `live` is how it will be once residents have it. */
async function renderApp({
  locale = 'en',
  user = TESTER,
  data = createLocalDataBackend(user.id, user.displayName),
  live = false,
}: { locale?: 'he' | 'en'; user?: HubUser; data?: DataBackend; live?: boolean } = {}) {
  updateSettings({ locale });
  const i18n = createI18n({ he: { ui: uiResources.he }, en: { ui: uiResources.en } });
  await loadNamespace(
    i18n,
    `app.${SLUG}`,
    async (l) => (await import(`../locales/${l}.json`)).default,
  );
  const app = {
    ...(manifest as AppManifest),
    environments: live ? ['dev', 'prod'] : ['dev'],
  } as AppManifest;
  await act(async () => {
    render(
      <ZikimProvider env="test">
        <AppContext.Provider value={{ manifest: app, basePath: `/apps/${SLUG}` }}>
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

const place: Place = {
  kind: 'shop',
  name: '',
  note: '',
  week: Array.from({ length: 7 }, () => [{ from: '08:00', to: '14:00' }]),
  specials: [],
  confirmedOn: '2026-12-25',
  lang: 'en',
  example: false,
};
const event: BoardEvent = {
  title: 'Test evening',
  type: 'community',
  audiences: [],
  signup: true,
  changed: { time: '', dates: '', place: '' },
  dates: [],
  place: 'Room 1',
  host: '',
  reasons: {},
  statusAt: {},
  details: '',
  day: '2026-12-25',
  from: '20:00',
  to: '22:00',
  weekly: false,
  until: '',
  cancelled: [],
  lang: 'en',
  example: false,
};
const notice: Notice = {
  title: 'Test notice',
  details: '',
  until: '2026-12-30',
  important: false,
  lang: 'en',
  example: false,
};

beforeEach(() => {
  localStorage.clear();
  history.replaceState(null, '');
  resetSettingsCache();
  OTHER = createLocalDataBackend('u2', 'Tester Two');
  Element.prototype.scrollIntoView ??= () => {};
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  FILES = [];
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    FILES.push(decodeURIComponent(this.href));
  });
  // Friday, 25 December 2026, 11:00 in Israel. Only the date is fake, so waiting still works.
  vi.useFakeTimers({ toFake: ['Date'], now: Date.UTC(2026, 11, 25, 9, 0) });
});
afterEach(() => {
  vi.useRealTimers();
});

it('shows its name and friendly empty states in Hebrew', async () => {
  await renderApp({ locale: 'he' });
  expect(screen.getByRole('heading', { level: 1, name: manifest.name.he })).toBeVisible();
  expect(await screen.findByText('עדיין אין כאן שעות פתיחה')).toBeVisible();
  expect(screen.getByText('עדיין אין אירועים קרובים')).toBeVisible();
  expect(screen.getByText('אין הודעות כרגע')).toBeVisible();
});

it('says what is open, until when, and warns about hours nobody checked lately', async () => {
  await OTHER.add(SLUG, 'admin-places', place, 'members');
  await OTHER.add(
    SLUG,
    'admin-places',
    { ...place, kind: 'pool', week: [], confirmedOn: '2026-11-01' },
    'members',
  );
  await renderApp();
  expect(await screen.findByRole('heading', { name: 'Shop' })).toBeVisible();
  expect(screen.getByText('Open')).toBeVisible();
  expect(screen.getByText(/^Until 2:00/)).toBeVisible();
  expect(screen.getByText('Closed')).toBeVisible();
  expect(screen.getByText(/54 days ago\. Make sure before you go/)).toBeVisible();
});

it('records that the hours were checked today', async () => {
  const user = userEvent.setup();
  const data = createLocalDataBackend(TESTER.id, TESTER.displayName);
  await data.add(SLUG, 'admin-places', { ...place, confirmedOn: '2026-11-01' }, 'members');
  await renderApp({ data, user: MANAGER });
  await user.click(await screen.findByRole('button', { name: 'All hours: Shop' }));
  await user.click(screen.getByRole('button', { name: 'Hours are right: Shop' }));
  expect(await screen.findByText('Hours checked: today')).toBeVisible();
});

it('lets a manager publish an event from the top of the board', async () => {
  const user = userEvent.setup();
  await renderApp({ user: MANAGER });
  await user.click(screen.getByRole('button', { name: /Add an event/ }));
  await user.type(screen.getByLabelText('Name of the event'), 'Test party');
  await user.click(screen.getByRole('button', { name: /Party/ }));
  await user.type(screen.getByLabelText('Date'), '2026-12-31');
  await user.type(screen.getByLabelText('Starts at'), '21:00');
  await user.type(screen.getByLabelText(/^Who organises it/), 'Test group');
  await user.click(screen.getByRole('button', { name: 'Publish event' }));
  // The event as everyone sees it, and from there back to the board.
  expect(await screen.findByText('Your event is on the board.')).toBeVisible();
  expect(screen.getByRole('heading', { level: 1, name: 'Test party' })).toBeVisible();
  expect(screen.getByText(/Organised by Test group/)).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Back to the board' }));
  expect(await screen.findByRole('button', { name: /Test party.*Party/ })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'This week' })).toBeVisible();
});

it('publishes a weekly event from the management screen, and says on which day', async () => {
  const user = userEvent.setup();
  await renderApp({ user: MANAGER });
  await user.click(screen.getByRole('button', { name: 'All management options' }));
  await user.click(screen.getByRole('button', { name: /New event/ }));
  await user.type(screen.getByLabelText('Name of the event'), 'Test class');
  await user.click(screen.getByRole('button', { name: /Sport/ }));
  await user.click(screen.getByRole('button', { name: 'Every week' }));
  await user.type(screen.getByLabelText('First date'), '2026-12-27');
  expect(screen.getByText('🔁 Every Sunday')).toBeVisible();
  await user.type(screen.getByLabelText('Starts at'), '07:30');
  await user.click(screen.getByRole('button', { name: 'Publish event' }));
  expect(await screen.findByText('Your event is on the board.')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Back' }));
  expect(await screen.findByRole('button', { name: 'Edit: Test class' })).toBeVisible();
});

it('copies an event that is over to a new date', async () => {
  const user = userEvent.setup();
  const old = { ...event, day: '2026-11-01', place: 'Room 7', type: 'craft' };
  await OTHER.add(SLUG, 'admin-events', old, 'members');
  await renderApp({ user: MANAGER });
  await user.click(await screen.findByRole('button', { name: 'All management options' }));
  await user.click(await screen.findByRole('button', { name: 'Past events (1)' }));
  await user.click(screen.getByRole('button', { name: 'Copy: Test evening' }));
  expect(screen.getByLabelText(/^Where/)).toHaveValue('Room 7');
  expect(screen.getByRole('button', { name: /Workshop/ })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByLabelText('Date')).toHaveValue('');
  await user.type(screen.getByLabelText('Date'), '2027-01-03');
  await user.click(screen.getByRole('button', { name: 'Publish event' }));
  expect(await screen.findByText('Your event is on the board.')).toBeVisible();
  expect(await OTHER.list(SLUG, 'admin-events', {})).toHaveLength(2);
});

it('explains what is missing, and refuses contact details', async () => {
  const user = userEvent.setup();
  await renderApp({ user: MANAGER });
  await user.click(screen.getByRole('button', { name: /Add an event/ }));
  await user.type(screen.getByLabelText(/^More details/), 'someone@example.test');
  await user.click(screen.getByRole('button', { name: 'Publish event' }));
  expect(screen.getByText('Write the name of the event.')).toBeVisible();
  expect(screen.getByText('Choose a category.')).toBeVisible();
  expect(screen.getByText('Choose a date.')).toBeVisible();
  expect(screen.getByText(/There's a phone number or email here/)).toBeVisible();
  expect(screen.getByLabelText('Name of the event')).toHaveFocus();
  // Each message goes away once it is right.
  await user.type(screen.getByLabelText('Name of the event'), 'Test party');
  expect(screen.queryByText('Write the name of the event.')).toBeNull();
  expect(screen.getByText('Choose a category.')).toBeVisible();
  // An end before the start is on the next day, and says so.
  await user.type(screen.getByLabelText('Starts at'), '21:00');
  await user.type(screen.getByLabelText(/^Ends at/), '02:00');
  expect(screen.getByText(/it ends the next day, at 2:00/)).toBeVisible();
});

it('asks before leaving a form with unsaved changes', async () => {
  const user = userEvent.setup();
  await renderApp({ user: MANAGER });
  const title = () => screen.queryByLabelText<HTMLInputElement>('Name of the event');
  await user.click(screen.getByRole('button', { name: /Add an event/ }));
  // Nothing was filled in yet, so there is nothing to ask.
  await user.click(screen.getByRole('button', { name: 'Back to the board' }));
  await user.click(screen.getByRole('button', { name: /Add an event/ }));
  await user.type(screen.getByLabelText('Name of the event'), 'Test party');
  await user.click(screen.getByRole('button', { name: 'Back to the board' }));
  await user.click(await screen.findByRole('button', { name: 'Keep editing' }));
  expect(title()).toHaveValue('Test party');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  // The same with the back button of the phone.
  act(() => history.back());
  await user.click(await screen.findByRole('button', { name: 'Leave without saving' }));
  await waitFor(() => expect(title()).toBeNull());
  await user.click(screen.getByRole('button', { name: /Add an event/ }));
  expect(title()).toHaveValue('');
});

it('cancels one date with a reason, and puts it back', async () => {
  const user = userEvent.setup();
  await OTHER.add(SLUG, 'admin-events', { ...event, weekly: true }, 'members');
  await renderApp({ user: MANAGER });
  await user.click(await screen.findByRole('button', { name: /Test evening/ }));
  await user.click(screen.getByRole('button', { name: 'Cancel the event on December 25' }));
  const dialog = await screen.findByRole('dialog');
  await user.type(within(dialog).getByLabelText(/^Why/), 'Rain');
  await user.click(within(dialog).getByRole('button', { name: 'Cancel the event' }));
  expect(await screen.findByText('The event is marked as cancelled.')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Back to the board' }));
  await user.click(await screen.findByRole('button', { name: /Cancelled.*Test evening.*Rain/ }));
  await user.click(screen.getByRole('button', { name: "It's on after all: December 25" }));
  expect(await screen.findByText('The event is back on.')).toBeVisible();
  expect(screen.queryByText('Rain')).toBeNull();
});

it('asks before deleting a notice', async () => {
  const user = userEvent.setup();
  const data = createLocalDataBackend(TESTER.id, TESTER.displayName);
  await data.add(SLUG, 'admin-notices', notice, 'members');
  await renderApp({ data, user: MANAGER });
  await user.click(await screen.findByRole('button', { name: 'Edit: Test notice' }));
  await user.click(screen.getByRole('button', { name: 'Delete from the board' }));
  const dialog = await screen.findByRole('dialog');
  expect(await data.list(SLUG, 'admin-notices', {})).toHaveLength(1);
  await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
  expect(await screen.findByText('It was deleted from the board.')).toBeVisible();
  expect(await data.list(SLUG, 'admin-notices', {})).toHaveLength(0);
});

it('lets the team set the hours of a new place', async () => {
  const user = userEvent.setup();
  await renderApp({ live: true, user: MANAGER });
  await user.click(screen.getByRole('button', { name: 'All management options' }));
  await user.click(screen.getByRole('button', { name: /Place and opening hours/ }));
  await user.click(screen.getByRole('checkbox', { name: 'Open on Friday' }));
  await user.click(screen.getByRole('button', { name: 'Save hours' }));
  expect(await screen.findByText('The hours are saved.')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Back to the board' }));
  // Friday 08:00 to 12:00, and it is 11:00.
  expect(await screen.findByText(/^Until 12:00/)).toBeVisible();
});

it('lets a team member update a place that someone else added', async () => {
  await OTHER.add(SLUG, 'admin-places', place, 'members');
  const user = userEvent.setup();
  await renderApp({ live: true, user: MANAGER });
  await user.click(await screen.findByRole('button', { name: 'All hours: Shop' }));
  expect(screen.getByRole('button', { name: 'Update hours: Shop' })).toBeVisible();
});

it.each([true, false])(
  'shows a resident no manager tools (open to residents: %s)',
  async (live) => {
    const data = createLocalDataBackend(TESTER.id, TESTER.displayName);
    await OTHER.add(SLUG, 'admin-places', place, 'members');
    // Even something they posted themselves, when they were still a manager.
    await data.add(SLUG, 'admin-events', event, 'members');
    await OTHER.add(SLUG, 'admin-notices', notice, 'members');
    await renderApp({ live, data });
    const user = userEvent.setup();
    expect(await screen.findByText('Test evening')).toBeVisible();
    expect(screen.getByText(/Ask one of the board managers/)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'All hours: Shop' }));
    expect(screen.queryByRole('heading', { name: 'Manage the board' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Update hours|Add|manage|^Edit/i })).toBeNull();
    await user.click(screen.getByRole('button', { name: /Test evening/ }));
    expect(screen.queryByRole('button', { name: /Edit|Copy|Cancel the event/ })).toBeNull();
  },
);

it('fills the board with marked examples and clears them again', async () => {
  const user = userEvent.setup();
  await renderApp({ user: MANAGER });
  await user.click(screen.getByRole('button', { name: 'All management options' }));
  await user.click(await screen.findByRole('button', { name: 'Fill with examples' }));
  expect(await screen.findByRole('button', { name: 'Remove the examples' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Back to the board' }));
  expect(await screen.findAllByRole('button', { name: /Yoga class/ })).toHaveLength(2);
  await user.click(screen.getByRole('button', { name: 'Show all events (12)' }));
  // 4 places, 12 events and 2 notices.
  expect(screen.getAllByText('Example')).toHaveLength(18);
  await user.click(screen.getByRole('button', { name: 'All management options' }));
  await user.click(await screen.findByRole('button', { name: 'Remove the examples' }));
  expect(await screen.findByRole('button', { name: 'Fill with examples' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Back to the board' }));
  expect(await screen.findByText('No opening hours yet')).toBeVisible();
});

it('still shows events saved before events had a kind', async () => {
  const user = userEvent.setup();
  const old = Object.fromEntries(
    Object.entries(event).filter(
      ([key]) => !['type', 'audiences', 'signup', 'changed', 'dates'].includes(key),
    ),
  );
  await OTHER.add(SLUG, 'admin-events', old, 'members');
  await renderApp();
  await user.click(await screen.findByRole('button', { name: /Test evening.*Get-together/ }));
  expect(await screen.findByRole('button', { name: 'Sign up' })).toBeVisible();
});

it('signs people up and lets them cancel', async () => {
  const user = userEvent.setup();
  const { id } = await OTHER.add(SLUG, 'admin-events', event, 'members');
  const other = { eventId: id, day: event.day, people: 2, title: event.title, example: false };
  await OTHER.add(SLUG, 'signups', other, 'members');
  // Anyone can write anything through the API: that mustn't break the event for the rest.
  const stranger = createLocalDataBackend('u3', 'Tester Three');
  await stranger.add(SLUG, 'signups', { eventId: id, day: 'x', except: 5 }, 'members');
  await renderApp();
  await user.click(await screen.findByRole('button', { name: /Test evening/ }));
  expect(await screen.findByText('Coming: 2 people')).toBeVisible();
  expect(screen.getByText('Tester Two')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Sign up' }));
  expect(await screen.findByText("You're signed up: 1 person")).toBeVisible();
  expect(screen.getByText('Coming: 3 people')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'One person more' }));
  await user.click(screen.getByRole('button', { name: 'Update the number of people' }));
  expect(await screen.findByText('Coming: 4 people')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Back to the board' }));
  expect(await screen.findByText('✓ Signed up')).toBeVisible();
  await user.click(screen.getByRole('button', { name: /✓ Signed up/ }));
  await user.click(await screen.findByRole('button', { name: 'Cancel my sign-up' }));
  expect(await screen.findByText('Coming: 2 people')).toBeVisible();
});

it('tells someone who signed up that the event moved, once', async () => {
  const user = userEvent.setup();
  const later = { ...event, day: '2027-01-10' };
  const { id } = await OTHER.add(SLUG, 'admin-events', later, 'members');
  const data = createLocalDataBackend(TESTER.id, TESTER.displayName);
  const mine = { eventId: id, day: later.day, people: 1, title: later.title, example: false };
  await data.add(SLUG, 'signups', mine, 'members');
  await OTHER.update(SLUG, 'admin-events', id, {
    ...later,
    place: 'Room 2',
    changed: { ...later.changed, place: '2026-12-25T09:30:00.000Z' },
  });
  await renderApp({ data });
  expect(await screen.findByRole('heading', { name: 'New for you' })).toBeVisible();
  expect(screen.getByText('The place has changed: Room 2')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Got it, hide the news' }));
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'New for you' })).toBeNull());
});

it('subscribes to a category: its events go in one calendar file, and later ones are news', async () => {
  const user = userEvent.setup();
  const run = { ...event, type: 'sport' as const, title: 'Test run', day: '2026-12-30' };
  await OTHER.add(SLUG, 'admin-events', run, 'members');
  await OTHER.add(SLUG, 'admin-events', { ...run, title: 'Test swim', weekly: true }, 'members');
  await OTHER.add(SLUG, 'admin-events', { ...run, type: 'craft', title: 'Test clay' }, 'members');
  const data = createLocalDataBackend(TESTER.id, TESTER.displayName);
  await renderApp({ data });
  await user.click(await screen.findByRole('button', { name: /Choose updates/ }));
  await user.click(await screen.findByRole('button', { name: /Sport/ }));
  await user.click(screen.getByRole('combobox', { name: 'When to remind you' }));
  await user.click(await screen.findByRole('option', { name: '1 day before' }));
  // Never without being asked.
  expect(FILES).toHaveLength(0);
  await user.click(await screen.findByRole('button', { name: /Add to my calendar \(2\)/ }));
  await waitFor(() =>
    expect(screen.getAllByText(/Events sent to your calendar: 2/).at(-1)).toBeVisible(),
  );
  expect(FILES).toHaveLength(1);
  expect(FILES[0]).toContain('SUMMARY:Test run');
  expect(FILES[0]).toContain('SUMMARY:Test swim');
  expect(FILES[0]).toContain('RRULE:FREQ=WEEKLY');
  expect(FILES[0]).toContain('TRIGGER:-PT1440M');
  expect(FILES[0]).not.toContain('Test clay');
  const [saved] = await data.list(SLUG, 'follows', { mine: true });
  expect(saved?.visibility).toBe('private');

  // Someone posts another one, and this person comes back to the board.
  vi.setSystemTime(Date.now() + 5 * 60_000);
  await OTHER.add(SLUG, 'admin-events', { ...run, title: 'Test hike' }, 'members');
  await user.click(screen.getByRole('button', { name: 'Done, back to the board' }));
  act(() => void document.dispatchEvent(new Event('visibilitychange')));
  expect(await screen.findByRole('button', { name: /New event.*Test hike/ })).toBeVisible();
  await user.click(screen.getByRole('button', { name: /Add to my calendar \(1\)/ }));
  await waitFor(() => expect(FILES).toHaveLength(2));
  expect(FILES[1]).toContain('SUMMARY:Test hike');
  expect(FILES[1]).not.toContain('Test run');
  await waitFor(() => expect(screen.queryByRole('button', { name: /New event/ })).toBeNull());
});

it('gets the updates of a category from an event, and stops', async () => {
  const user = userEvent.setup();
  await OTHER.add(SLUG, 'admin-events', { ...event, audiences: ['youth'] }, 'members');
  await renderApp();
  await user.click(await screen.findByRole('button', { name: /Test evening/ }));
  await user.click(await screen.findByRole('button', { name: /^Get updates: .*Teens/ }));
  expect(await screen.findByText(/You now get updates about .*Teens/)).toBeVisible();
  expect(screen.getByRole('button', { name: /Add to my calendar \(1\)/ })).toBeVisible();
  await user.click(await screen.findByRole('button', { name: /Getting updates: .*Teens/ }));
  expect(await screen.findByRole('button', { name: /^Get updates: .*Teens/ })).toBeVisible();
  expect(FILES).toHaveLength(0);
});

it('keeps both of two quick choices, in one record', async () => {
  const user = userEvent.setup();
  const local = createLocalDataBackend(TESTER.id, TESTER.displayName);
  const slow = {
    ...local,
    add: (...args: Parameters<DataBackend['add']>) =>
      new Promise((done) => setTimeout(done, 50)).then(() => local.add(...args)),
  } as DataBackend;
  await renderApp({ data: slow });
  await user.click(await screen.findByRole('button', { name: /Choose updates/ }));
  await user.click(await screen.findByRole('button', { name: /Sport/ }));
  await user.click(screen.getByRole('button', { name: /Party/ }));
  await waitFor(async () => {
    const saved = await local.list(SLUG, 'follows', { mine: true });
    expect(saved.map((record) => record.data.types)).toEqual([['sport', 'party']]);
  });
  expect(screen.getByRole('button', { name: /Sport/ })).toHaveAttribute('aria-pressed', 'true');
});

it('shows a sign-up that was saved even if the list cannot be loaded again', async () => {
  const user = userEvent.setup();
  await OTHER.add(SLUG, 'admin-events', event, 'members');
  const local = createLocalDataBackend(TESTER.id, TESTER.displayName);
  let online = true;
  const list: DataBackend['list'] = (...args) =>
    online ? local.list(...args) : Promise.reject(new Error('offline'));
  const add = (async (...args: Parameters<DataBackend['add']>) => {
    online = false;
    return local.add(...args);
  }) as DataBackend['add'];
  await renderApp({ data: { ...local, list, add } });
  await user.click(await screen.findByRole('button', { name: /Test evening/ }));
  await user.click(await screen.findByRole('button', { name: 'Sign up' }));
  expect(await screen.findByText("You're signed up: 1 person")).toBeVisible();
  expect(screen.getByText('Coming: 1 person')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Sign up' })).toBeNull();
});

it('says so when an open event was deleted', async () => {
  const user = userEvent.setup();
  const { id } = await OTHER.add(SLUG, 'admin-events', event, 'members');
  await renderApp();
  await user.click(await screen.findByRole('button', { name: /Test evening/ }));
  await OTHER.remove(SLUG, 'admin-events', id);
  vi.setSystemTime(Date.now() + 5 * 60_000);
  act(() => void document.dispatchEvent(new Event('visibilitychange')));
  expect(await screen.findByText('This event is no longer on the board')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Sign up' })).toBeNull();
});

it('warns a manager who deletes an event that people signed up for', async () => {
  const user = userEvent.setup();
  const { id } = await OTHER.add(SLUG, 'admin-events', event, 'members');
  const other = { eventId: id, day: event.day, people: 3, title: event.title, example: false };
  await OTHER.add(SLUG, 'signups', other, 'members');
  await renderApp({ user: MANAGER });
  await user.click(await screen.findByRole('button', { name: 'All management options' }));
  expect(await screen.findByText('Coming: 3 people')).toBeVisible();
  await user.click(await screen.findByRole('button', { name: 'Edit: Test evening' }));
  await user.click(screen.getByRole('button', { name: 'Delete from the board' }));
  const dialog = await screen.findByRole('dialog');
  expect(await within(dialog).findByText(/Signed up: 3 people/)).toBeVisible();
  await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
  expect(await screen.findByText('It was deleted from the board.')).toBeVisible();
  expect(screen.getByRole('heading', { level: 1, name: 'Manage the board' })).toBeVisible();
});

it('lets a manager end a weekly event after its last time', async () => {
  const user = userEvent.setup();
  await OTHER.add(SLUG, 'admin-events', { ...event, day: '2026-12-01', weekly: true }, 'members');
  await renderApp({ user: MANAGER });
  await user.click(await screen.findByRole('button', { name: 'All management options' }));
  await user.click(await screen.findByRole('button', { name: 'Edit: Test evening' }));
  await user.type(screen.getByLabelText(/^Last day/), '2026-12-22');
  await user.click(screen.getByRole('button', { name: 'Save changes' }));
  expect(await screen.findByText('Your changes are saved.')).toBeVisible();
  expect(screen.getByText('This event is over.')).toBeVisible();
});

it('lets a manager use an old notice again', async () => {
  const user = userEvent.setup();
  await OTHER.add(SLUG, 'admin-notices', { ...notice, until: '2026-12-01' }, 'members');
  await renderApp({ user: MANAGER });
  await user.click(screen.getByRole('button', { name: 'All management options' }));
  await user.click(await screen.findByRole('button', { name: 'Past notices (1)' }));
  expect(screen.getByRole('button', { name: 'Edit: Test notice' })).toBeVisible();
});

it('signs up for one date or for every date of a weekly event', async () => {
  const user = userEvent.setup();
  await OTHER.add(SLUG, 'admin-events', { ...event, weekly: true }, 'members');
  await renderApp();
  await user.click(await screen.findByRole('button', { name: /Test evening/ }));
  expect(await screen.findByRole('button', { name: 'Only December 25' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await user.click(screen.getByRole('button', { name: 'Sign up' }));
  expect(await screen.findByText("You're signed up: 1 person")).toBeVisible();
  const link = () => decodeURIComponent(screen.getByRole<HTMLAnchorElement>('link').href);
  expect(link()).toContain('dates=20261225T200000/20261225T220000');
  expect(link()).toContain('location=Room+1');
  expect(link()).not.toContain('RRULE');
  await user.click(screen.getByRole('button', { name: /iPhone or computer calendar/ }));
  expect(FILES[0]).not.toContain('RRULE:FREQ=WEEKLY');
  await user.click(await screen.findByRole('button', { name: 'Cancel my sign-up' }));
  await user.click(await screen.findByRole('button', { name: 'Every time' }));
  await user.click(screen.getByRole('button', { name: 'Sign up' }));
  expect(await screen.findByText("You're signed up for every time: 1 person")).toBeVisible();
  expect(link()).toContain('recur=RRULE:FREQ=WEEKLY');
  await user.click(screen.getByRole('button', { name: /iPhone or computer calendar/ }));
  expect(FILES[1]).toContain('RRULE:FREQ=WEEKLY');
  // Once they can't come. The other times stay.
  await user.click(screen.getByRole('button', { name: "I can't come on December 25" }));
  expect(await screen.findByText(/signed up for every time except December 25/)).toBeVisible();
  expect(screen.getByText('Nobody has signed up yet.')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Back to the board' }));
  await user.click(await screen.findByRole('radio', { name: 'By week' }));
  await user.click(screen.getByRole('button', { name: 'Next week' }));
  expect(screen.getByRole('button', { name: /Test evening.*✓ Signed up/ })).toBeVisible();
});

it('gives updates privately, with the calendar only when asked', async () => {
  const user = userEvent.setup();
  await OTHER.add(SLUG, 'admin-events', { ...event, signup: false }, 'members');
  await renderApp();
  await user.click(await screen.findByRole('button', { name: /Test evening/ }));
  expect(screen.queryByRole('button', { name: 'Sign up' })).toBeNull();
  await user.click(await screen.findByRole('button', { name: 'Get updates about it' }));
  expect(await screen.findByText("You're getting updates about this event.")).toBeVisible();
  expect(FILES).toHaveLength(0);
  expect(await OTHER.list(SLUG, 'signups', {})).toHaveLength(0);
  await user.click(screen.getByRole('button', { name: /iPhone or computer calendar/ }));
  expect(FILES[0]).toContain('SUMMARY:Test evening');
});

it('shows a week at a time, filters it, and opens an event', async () => {
  const user = userEvent.setup();
  const weekly = { ...event, title: 'Test run', type: 'sport', weekly: true };
  await OTHER.add(SLUG, 'admin-events', weekly, 'members');
  await OTHER.add(SLUG, 'admin-events', { ...event, day: '2027-01-08' }, 'members');
  await renderApp();
  await user.click(await screen.findByRole('radio', { name: 'By week' }));
  expect(screen.getByRole('heading', { name: 'December 20 – December 26' })).toBeVisible();
  expect(screen.getByRole('group', { name: /December 25.*Today/ })).toHaveTextContent('Test run');
  await user.click(screen.getByRole('button', { name: 'Next week' }));
  await user.click(screen.getByRole('button', { name: 'Next week' }));
  expect(screen.getByRole('heading', { name: 'January 3 – January 9' })).toBeVisible();
  const friday = screen.getByRole('group', { name: /January 8/ });
  expect(within(friday).getAllByRole('button')).toHaveLength(2);
  await user.click(screen.getByRole('button', { name: /Filter/ }));
  await user.click(screen.getByRole('combobox', { name: 'Category' }));
  await user.click(await screen.findByRole('option', { name: /Sport/ }));
  expect(within(friday).getAllByRole('button')).toHaveLength(1);
  await user.click(within(friday).getByRole('button', { name: /Test run/ }));
  expect(screen.getByRole('heading', { level: 1, name: 'Test run' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Back to the board' }));
  await user.click(screen.getByRole('button', { name: 'Back to this week' }));
  expect(screen.getByRole('heading', { name: 'December 20 – December 26' })).toBeVisible();
});

it('publishes an event on several dates', async () => {
  const user = userEvent.setup();
  await renderApp({ user: MANAGER });
  await user.click(screen.getByRole('button', { name: /Add an event/ }));
  await user.type(screen.getByLabelText('Name of the event'), 'Test evenings');
  await user.click(screen.getByRole('button', { name: /Culture/ }));
  await user.click(screen.getByRole('button', { name: 'On several dates' }));
  await user.type(screen.getByLabelText('First date'), '2027-01-31');
  await user.type(screen.getByLabelText('Starts at'), '21:00');
  await user.click(screen.getByRole('button', { name: 'Publish event' }));
  expect(screen.getByLabelText('Date 2')).toHaveFocus();
  await user.type(screen.getByLabelText('Date 2'), '2026-12-31');
  await user.click(screen.getByRole('button', { name: 'Publish event' }));
  expect(await screen.findByText('Coming dates: December 31 · January 31')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Back to the board' }));
  const name = /December 31.*Test evenings.*2 dates/;
  expect(await screen.findByRole('button', { name })).toBeVisible();
});

it('makes a weekly summary with dates, cancellations and changed hours', async () => {
  const user = userEvent.setup();
  await OTHER.add(SLUG, 'admin-events', { ...event, cancelled: ['2026-12-25'] }, 'members');
  const closed = { from: '2026-12-27', until: '2026-12-27', ranges: [], note: 'Stocktaking' };
  await OTHER.add(SLUG, 'admin-places', { ...place, specials: [closed] }, 'members');
  await renderApp({ user: MANAGER });
  await user.click(screen.getByRole('button', { name: 'All management options' }));
  await user.click(await screen.findByRole('button', { name: 'Make a weekly summary to share' }));
  const { value } = await screen.findByLabelText<HTMLTextAreaElement>('Text to send');
  expect(value).toContain('• Cancelled: Friday');
  expect(value).toContain('Test evening · Room 1');
  expect(value).toMatch(/Shop, Sunday.*: Closed \(Stocktaking\)/);
  await user.click(screen.getByRole('button', { name: 'Copy the text' }));
  expect(await screen.findByText(/^Copied/)).toBeVisible();
  expect(await navigator.clipboard.readText()).toContain('*This week at the kibbutz*');
});

it('offers to try again when loading fails', async () => {
  const offline = { ...OTHER, list: () => Promise.reject(new Error('offline')) };
  await renderApp({ data: offline });
  expect(await screen.findAllByRole('button', { name: 'Try again' })).toHaveLength(3);
});

it('lets each text field follow the direction of what is written in it', async () => {
  const user = userEvent.setup();
  await renderApp({ user: MANAGER });
  await user.click(screen.getByRole('button', { name: /Add an event/ }));
  for (const label of ['Name of the event', /^Where/, /^More details/, /^Who organises it/]) {
    const field = screen.getByLabelText(label);
    // Empty, "auto" would mean left-to-right, also in Hebrew.
    expect(field).not.toHaveAttribute('dir');
    await user.type(field, 'a');
    expect(field).toHaveAttribute('dir', 'auto');
  }
});

it('keeps what was typed when saving fails', async () => {
  const user = userEvent.setup();
  await renderApp({
    user: MANAGER,
    data: { ...OTHER, add: () => Promise.reject(new Error('offline')) },
  });
  await user.click(screen.getByRole('button', { name: 'All management options' }));
  await user.click(screen.getByRole('button', { name: /New notice/ }));
  await user.type(screen.getByLabelText('Title'), 'Test notice');
  await user.click(screen.getByRole('button', { name: 'Publish notice' }));
  expect(await screen.findByText(/We couldn't save/)).toBeVisible();
  expect(screen.getByLabelText('Title')).toHaveValue('Test notice');
});

it('goes back one screen with the back button of the phone, without leaving the board', async () => {
  const user = userEvent.setup();
  await OTHER.add(SLUG, 'admin-events', event, 'members');
  await renderApp({ user: MANAGER });
  await user.click(screen.getByRole('button', { name: 'All management options' }));
  await user.click(await screen.findByRole('button', { name: 'Edit: Test evening' }));
  expect(screen.getByRole('heading', { level: 1, name: 'Edit event' })).toBeVisible();
  act(() => history.back());
  expect(await screen.findByRole('heading', { level: 1, name: 'Manage the board' })).toBeVisible();
  // The button on the screen and the one of the phone can be mixed.
  await user.click(screen.getByRole('button', { name: 'Edit: Test evening' }));
  await user.click(screen.getByRole('button', { name: 'Back' }));
  expect(await screen.findByRole('heading', { level: 1, name: 'Manage the board' })).toBeVisible();
  await waitFor(() => expect(history.state).toMatchObject({ zikimScreens: 1 }));
  act(() => history.back());
  await waitFor(() =>
    expect(screen.queryByRole('heading', { level: 1, name: 'Manage the board' })).toBeNull(),
  );
  expect(screen.getByRole('heading', { level: 1, name: manifest.name.en })).toBeVisible();
});

it('copies an event as text for a chat group', async () => {
  const user = userEvent.setup();
  const cancelled = { cancelled: [event.day], reasons: { [event.day]: 'Rain' } };
  await OTHER.add(SLUG, 'admin-events', { ...event, ...cancelled }, 'members');
  await renderApp();
  await user.click(await screen.findByRole('button', { name: /Test evening/ }));
  await user.click(screen.getByRole('button', { name: /Share the event/ }));
  expect(await screen.findByText(/^Copied/)).toBeVisible();
  const text = await navigator.clipboard.readText();
  expect(text).toContain('*Test evening*');
  expect(text).toContain('❌ Cancelled: Rain');
  expect(text).toContain('📍 Room 1');
});
