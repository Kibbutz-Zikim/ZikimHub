import { act, cleanup, render, screen } from '@testing-library/react';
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
import App from '../src/index';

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
  expect(await screen.findByText(/The backup has it now/)).toBeVisible();
  // Whoever just cancelled isn't asked to be the backup.
  expect(screen.queryByRole('button', { name: 'Be the backup' })).toBeNull();

  await openAs('u3');
  expect(await screen.findByText(/Tester Two can't make it, so it's yours now/)).toBeVisible();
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
