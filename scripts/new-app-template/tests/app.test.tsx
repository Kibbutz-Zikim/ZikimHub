import { act, render, screen } from '@testing-library/react';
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
  type HubUser,
} from '@zikim/sdk';
import { ZikimProvider, uiResources } from '@zikim/ui';
import manifest from '../manifest.json';
import App from '../src/index';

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

/** Renders the app the way the hub does, with records kept in this test only. */
async function renderApp(
  locale: 'he' | 'en' = 'en',
  data: DataBackend = createLocalDataBackend(TESTER.id, TESTER.displayName),
) {
  updateSettings({ locale });
  const i18n = createI18n({ he: { ui: uiResources.he }, en: { ui: uiResources.en } });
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
          <UserContext.Provider value={TESTER}>
            <DataContext.Provider value={data}>
              <App />
            </DataContext.Provider>
          </UserContext.Provider>
        </AppContext.Provider>
      </ZikimProvider>,
    );
  });
}

beforeEach(() => {
  localStorage.clear();
  resetSettingsCache();
});

it('shows its name and an empty state in Hebrew', async () => {
  await renderApp('he');
  expect(screen.getByRole('heading', { level: 1, name: manifest.name.he })).toBeVisible();
  expect(await screen.findByText('עדיין אין פריטים')).toBeVisible();
});

it('adds an item and removes it again', async () => {
  const user = userEvent.setup();
  await renderApp();
  await user.type(screen.getByRole('textbox'), 'A test item');
  await user.click(screen.getByRole('button', { name: 'Add' }));
  expect(await screen.findByText('A test item')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Remove' }));
  expect(await screen.findByText('No items yet')).toBeVisible();
});

it('offers to try again when loading fails', async () => {
  const offline = {
    ...createLocalDataBackend(TESTER.id),
    list: () => Promise.reject(new Error('offline')),
  };
  await renderApp('en', offline);
  expect(await screen.findByRole('button', { name: 'Try again' })).toBeVisible();
});
