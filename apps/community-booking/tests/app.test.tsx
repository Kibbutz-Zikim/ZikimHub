import { act, render, screen } from '@testing-library/react';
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

it('shows its name and an empty home in Hebrew', async () => {
  await renderApp('he');
  expect(screen.getByRole('heading', { level: 1, name: manifest.name.he })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'עוד רגע אפשר להזמין' })).toBeVisible();
});
