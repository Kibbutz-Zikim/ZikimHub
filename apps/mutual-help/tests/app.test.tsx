import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it } from 'vitest';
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
} from '@zikim/sdk';
import { ZikimProvider, uiResources } from '@zikim/ui';
import manifest from '../manifest.json';
import type { HelpRequest, Offer } from '../src/data';
import App from '../src/index';
import { addDays, dayKey } from '../src/logic';

const NAMES = { u1: 'Tester One', u2: 'Tester Two', u3: 'Tester Three', admin: 'Tester Admin' };

/** Opens the app as a made-up person. Records are shared between people within one test. */
async function openAs(
  id: keyof typeof NAMES,
  data: DataBackend = createLocalDataBackend(id, NAMES[id]),
) {
  cleanup();
  updateSettings({ locale: 'en' });
  const i18n = createI18n({ en: { ui: uiResources.en } });
  await loadNamespace(
    i18n,
    `app.${manifest.slug}`,
    async (l) => (await import(`../locales/${l}.json`)).default,
  );
  await act(async () => {
    render(
      <ZikimProvider env="test">
        <AppContext.Provider
          value={{ manifest: manifest as AppManifest, basePath: `/apps/${manifest.slug}` }}
        >
          <UserContext.Provider
            value={{
              id,
              displayName: NAMES[id],
              avatarUrl: null,
              avatarEmoji: null,
              kind: 'member',
              isHubAdmin: false,
              appAdminOf: id === 'admin' ? [manifest.slug] : [],
            }}
          >
            <DataContext.Provider value={data}>
              <App />
            </DataContext.Provider>
          </UserContext.Provider>
        </AppContext.Provider>
      </ZikimProvider>,
    );
  });
}

const press = async (name: string | RegExp) =>
  userEvent.click(await screen.findByRole('button', { name }));

async function askForTechHelp() {
  await press(/^Ask for help/);
  await press(/Phone and computer/);
  await press('Continue');
  await userEvent.type(screen.getByRole('textbox'), 'Set up my phone');
  await press('Post request');
  await screen.findByText(/Waiting for a volunteer/);
}

beforeEach(() => {
  localStorage.clear();
  resetSettingsCache();
});

it('goes all the way from a request to done', async () => {
  await openAs('u1');
  await askForTechHelp();

  await openAs('u2');
  await press(/^Volunteer/);
  await press(/Phone and computer/);
  await press('Save');
  expect(await screen.findByRole('heading', { name: /1 request suits you/ })).toBeVisible();
  await press('I can help');
  await userEvent.type(await screen.findByRole('textbox'), 'Coming at five');
  await press("Yes, I'll help");
  expect(await screen.findByRole('heading', { name: /What I'm helping with/ })).toBeVisible();

  await openAs('u1');
  expect(await screen.findByText(/Help found: Tester Two/)).toBeVisible();
  expect(screen.getByText('Coming at five')).toBeVisible();

  await openAs('u2');
  await press('Done');
  expect(await screen.findByText('No open requests right now')).toBeVisible();
  expect(screen.queryByText('Set up my phone')).toBeNull();

  await openAs('u1');
  await press('All sorted, delete it');
  await press('💛 Thank you so much!');
  expect(await screen.findByText(/Your thanks were sent/)).toBeVisible();
  expect(screen.queryByText('Set up my phone')).toBeNull();

  await openAs('u2');
  expect(await screen.findByText(/Tester One: Thank you so much!/)).toBeVisible();
});

it('puts a request back on the board when help is still needed', async () => {
  await openAs('u1');
  await askForTechHelp();
  await openAs('u2');
  await press('See open requests (1)');
  await press('I can help');
  await press("Yes, I'll help");
  await press('Done');
  await openAs('u1');
  await press('I still need help');
  expect(await screen.findByText(/Waiting for a volunteer/)).toBeVisible();
  await openAs('u2');
  await press('See open requests (1)');
  expect(await screen.findByRole('button', { name: 'I can help' })).toBeVisible();
});

it('asks for a few words before posting', async () => {
  await openAs('u1');
  await press(/^Ask for help/);
  await press(/A ride/);
  await press('Continue');
  await press('Post request');
  expect(screen.getByText('Write a few words so people know how to help.')).toBeVisible();
});

it('offers to try again when loading fails', async () => {
  await openAs('u1', {
    ...createLocalDataBackend('u1'),
    list: () => Promise.reject(new Error('offline')),
  });
  expect(await screen.findByRole('button', { name: 'Try again' })).toBeVisible();
});

it('shows the management screen to app admins only', async () => {
  await openAs('u1');
  expect(await screen.findByRole('button', { name: /^Ask for help/ })).toBeVisible();
  expect(screen.queryByRole('button', { name: /Manage/ })).toBeNull();
  await openAs('admin');
  expect(await screen.findByRole('button', { name: /Manage/ })).toBeVisible();
});

it('lets an admin add a topic and a request for a resident, then delete the request', async () => {
  await openAs('admin');
  await press(/Manage/);
  await userEvent.click(screen.getByRole('tab', { name: 'Topics' }));
  await press('Remove: A ride');
  await userEvent.type(screen.getByLabelText(/Name \(עברית\)/), 'כלבים');
  await userEvent.type(screen.getByLabelText(/Name \(English\)/), 'Dog walking');
  await press('Add');
  expect(await screen.findByRole('button', { name: 'Remove: Dog walking' })).toBeVisible();

  await userEvent.click(screen.getByRole('tab', { name: 'Requests' }));
  await press('Add a request for a resident');
  expect(screen.queryByRole('button', { name: /A ride/ })).toBeNull();
  await press(/Dog walking/);
  await press('Continue');
  await userEvent.type(screen.getByLabelText(/Who is it for/), 'Tester Three');
  await userEvent.type(screen.getByLabelText(/A few words/), 'Walk my dog');
  await press('Post request');
  expect(await screen.findByText('For Tester Three')).toBeVisible();

  await press('Delete request');
  await userEvent.click((await screen.findAllByRole('button', { name: 'Delete request' })).at(-1)!);
  expect(await screen.findByText('No requests right now')).toBeVisible();
});

it('tells the requester when the volunteer cannot make it', async () => {
  await openAs('u1');
  await askForTechHelp();
  await openAs('u2');
  expect(screen.queryByRole('button', { name: 'I can help' })).toBeNull(); // Not a volunteer yet.
  await press('See open requests (1)');
  await press('I can help');
  await press("Yes, I'll help");
  await press("I can't make it, put it back");
  await openAs('u1');
  expect(await screen.findByText(/Tester Two can't make it/)).toBeVisible();
  await openAs('u2');
  await press('See open requests (1)');
  await press('I can help');
  await press("Yes, I'll help");
  await openAs('u1');
  expect(await screen.findByText(/Help found: Tester Two/)).toBeVisible();
});

it('hands the request to the backup when the first volunteer cancels', async () => {
  const volunteer = async () => {
    await press(/^Volunteer/);
    await press(/Phone and computer/);
    await press('Save');
  };
  await openAs('u1');
  await askForTechHelp();
  await openAs('u2');
  await volunteer();
  await press('I can help');
  await press("Yes, I'll help");

  await openAs('u3');
  await volunteer();
  await press('Be the backup');
  expect(await screen.findByText(/If Tester Two can't make it/)).toBeVisible();

  await openAs('u2');
  await press("I can't make it, put it back");
  expect(await screen.findByText(/up to the backup to confirm/)).toBeVisible();
  // Whoever just cancelled isn't asked to be the backup.
  expect(screen.queryByRole('button', { name: 'Be the backup' })).toBeNull();

  // Until the backup confirms, nobody is told that someone is coming.
  await openAs('u1');
  expect(await screen.findByText(/Waiting for the backup to confirm: Tester Three/)).toBeVisible();
  await openAs('admin');
  await press(/Manage \(1 needs attention\)/);
  expect(await screen.findByText(/Tester Three, hasn't confirmed yet/)).toBeVisible();

  await openAs('u3');
  expect(await screen.findByText(/Tester Two can't make it. Can you come instead/)).toBeVisible();
  await press("Yes, I'm coming");
  expect(await screen.findByText(/can see that you're coming/)).toBeVisible();
  await openAs('admin');
  expect(await screen.findByRole('button', { name: /Manage$/ })).toBeVisible();
  await openAs('u1');
  expect(await screen.findByText(/Coming instead: Tester Three/)).toBeVisible();
});

it('tells the admin at once when someone cancels and there is no backup', async () => {
  await openAs('u1');
  await askForTechHelp();
  await openAs('u2');
  await press('See open requests (1)');
  await press('I can help');
  await press("Yes, I'll help");
  await press("I can't make it, put it back");
  await openAs('admin');
  await press(/Manage \(1 needs attention\)/);
  expect(await screen.findByText(/Tester Two cancelled/)).toBeVisible();
  expect(screen.getByText('Urgent')).toBeVisible();
});

// Records saved straight to the store, and a store that misbehaves.

const SLUG = manifest.slug;
const today = () => dayKey(new Date());
const store = (id: keyof typeof NAMES) => createLocalDataBackend(id, NAMES[id]);
const saveRequest = (change: Partial<Record<keyof HelpRequest, unknown>> = {}) =>
  store('u1').add(
    SLUG,
    'requests',
    {
      kind: 'tech',
      text: 'Set up my phone',
      lang: 'en',
      date: today(),
      part: 'any',
      urgent: false,
      forOther: false,
      declined: [],
      ...change,
    },
    'members',
  );
const saveOffer = (id: keyof typeof NAMES, requestId: string, change: Partial<Offer> = {}) =>
  store(id).add(
    SLUG,
    'offers',
    { requestId, note: '', lang: 'en', done: false, ...change },
    'members',
  );
const offersNow = () => store('admin').list(SLUG, 'offers', {});
const yesterday = () => addDays(today(), -1);

it('never shows a taken request as open while the offers are missing', async () => {
  const { id } = await saveRequest();
  await saveOffer('u2', id);
  const base = store('u1');
  await openAs('u1', {
    ...base,
    list: (app, name, options) =>
      name === 'offers' ? Promise.reject(new Error('offline')) : base.list(app, name, options),
  });
  expect(await screen.findByRole('button', { name: 'Try again' })).toBeVisible();
  expect(screen.queryByText('Set up my phone')).toBeNull();
});

it('skips records that do not fit', async () => {
  await saveRequest({ text: 'Bad date', date: 'x' });
  await saveRequest({ text: 'No such day', date: '2026-02-31' });
  await saveRequest({ text: 'No list', declined: undefined });
  const { id } = await saveRequest({ text: 'Good one' });
  await store('u2').add(SLUG, 'offers', { requestId: id }, 'members');
  await store('u2').add(SLUG, 'thanks', { to: 'admin', kind: 'nope' }, 'members');
  await store('u2').add(SLUG, 'volunteers', { kinds: 'all' }, 'private');
  await store('admin').add(SLUG, 'admin-topics', { key: 5 }, 'members');
  await openAs('admin');
  await press(/Manage/);
  expect(await screen.findByText('Good one')).toBeVisible();
  expect(screen.queryByText(/Bad date|No such day|No list/)).toBeNull();
  await userEvent.click(screen.getByRole('tab', { name: 'Volunteers' }));
  expect(await screen.findByText('No volunteers yet')).toBeVisible();
});

it('does not open an empty volunteer form when the saved choices fail to load', async () => {
  const saved = { kinds: ['ride'], days: [1], parts: ['evening'] };
  await store('u2').add(SLUG, 'volunteers', saved, 'private');
  const base = store('u2');
  let offline = true;
  await openAs('u2', {
    ...base,
    list: (app, name, options) =>
      offline && name === 'volunteers'
        ? Promise.reject(new Error('offline'))
        : base.list(app, name, options),
  });
  await press(/^Volunteer/);
  expect(await screen.findByText("We couldn't load your choices")).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  offline = false;
  await press('Try again');
  await press(/Phone and computer/);
  await press('Save');
  await screen.findByText(/^Saved/);
  const records = await store('u2').list(SLUG, 'volunteers', {});
  expect(records.map((r) => r.data)).toEqual([{ ...saved, kinds: ['ride', 'tech'] }]);
});

it('leaves no hidden offer when the check after taking fails', async () => {
  await saveRequest();
  const base = store('u2');
  let added = false;
  let offline = true;
  await openAs('u2', {
    ...base,
    add: (...args) => {
      added = true;
      return base.add(...args);
    },
    get: (...args) => (added && offline ? Promise.reject(new Error('offline')) : base.get(...args)),
  });
  await press('See open requests (1)');
  await press('I can help');
  await press("Yes, I'll help");
  expect(await screen.findByText(/That didn't save/)).toBeVisible();
  expect(await offersNow()).toEqual([]);
  offline = false;
  await press("Yes, I'll help");
  expect(await screen.findByText(/It's now on your list/)).toBeVisible();
  expect(await offersNow()).toHaveLength(1);
});

it('uses an offer that was saved earlier instead of adding a second one', async () => {
  const { id } = await saveRequest();
  await openAs('u2');
  await press('See open requests (1)');
  await saveOffer('u2', id); // Saved, though this screen never heard back.
  await press('I can help');
  await press("Yes, I'll help");
  expect(await screen.findByText(/It's now on your list/)).toBeVisible();
  expect(await offersNow()).toHaveLength(1);
});

it('asks for a new day before a past request goes back on the board', async () => {
  const { id } = await saveRequest({ date: yesterday() });
  await saveOffer('u2', id, { done: true });
  await openAs('u1');
  await press('I still need help');
  await press('Tomorrow');
  expect(await screen.findByText(/Your request is posted/)).toBeVisible();
  await openAs('u2');
  await press('See open requests (1)');
  expect(await screen.findByText('Tomorrow')).toBeVisible();
});

it('lets an admin give a past request a new day', async () => {
  await saveRequest({ date: yesterday() });
  await openAs('admin');
  await press(/Manage/);
  await press('Put back on the board');
  await press('Any day is fine');
  expect(await screen.findByText(/back on the board/)).toBeVisible();
  expect(await screen.findByText('Any day is fine')).toBeVisible();
});

it('reports a delete as done even if an offer is already gone', async () => {
  const { id } = await saveRequest();
  await saveOffer('u2', id);
  const base = store('admin');
  await openAs('admin', {
    ...base,
    remove: (app, name, record) =>
      name === 'offers'
        ? Promise.reject(new Error('Record not found.'))
        : base.remove(app, name, record),
  });
  await press(/Manage/);
  await press('Delete request');
  await userEvent.click((await screen.findAllByRole('button', { name: 'Delete request' })).at(-1)!);
  expect(await screen.findByText('The request was deleted.')).toBeVisible();
  expect(screen.queryByText(/That didn't save/)).toBeNull();
});

it('asks before deleting, and keeps the request if someone has just taken it', async () => {
  const { id } = await saveRequest();
  await openAs('u1');
  await press('Delete request');
  await press('No, keep it');
  await saveOffer('u2', id); // The open screen doesn't know yet.
  await press('Delete request');
  await press('Yes, delete it');
  expect(await screen.findByText(/someone has just offered to help/)).toBeVisible();
  expect(await screen.findByText(/Help found: Tester Two/)).toBeVisible();
});

it('deletes a request nobody took', async () => {
  await saveRequest();
  await openAs('u1');
  await press('Delete request');
  await press('Yes, delete it');
  expect(await screen.findByText('The request was deleted.')).toBeVisible();
  expect(await store('u1').list(SLUG, 'requests', {})).toEqual([]);
});

it('counts help once and tidies the offer, whoever confirms first', async () => {
  // The requester confirms before the volunteer does, and without a message.
  await saveOffer('u2', (await saveRequest()).id);
  await openAs('u1');
  await press('All sorted, delete it');
  await press('Delete without a message');
  await screen.findByText('The request was deleted.');
  await openAs('u2');
  expect(await screen.findByText(/You've helped once/)).toBeVisible();
  expect(screen.queryByText('Thanks you received')).toBeNull();
  await waitFor(async () => expect(await offersNow()).toEqual([]));

  // Both of them confirm.
  await saveOffer('u2', (await saveRequest()).id);
  await openAs('u2');
  await press('Done');
  await screen.findByText(/Well done/);
  await openAs('u1');
  await press('All sorted, delete it');
  await press('💛 Thank you so much!');
  await screen.findByText(/Your thanks were sent/);
  await openAs('u2');
  expect(await screen.findByText(/You've helped 2 times/)).toBeVisible();
  await waitFor(async () => expect(await offersNow()).toEqual([]));
  expect(screen.getByText(/You've helped 2 times/)).toBeVisible();
});
