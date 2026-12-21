import { act, render } from '@testing-library/react';
import {
  AppContext,
  DataContext,
  UserContext,
  createI18n,
  loadNamespace,
  updateSettings,
  type AppManifest,
  type DataBackend,
  type HubUser,
} from '@zikim/sdk';
import { ZikimProvider, uiResources } from '@zikim/ui';
import manifest from '../manifest.json';
import SdkTourApp from '../src/index';

/** A made-up person for tests. Never a real name. */
export const TESTER: HubUser = {
  id: 'u1',
  displayName: 'Tester One',
  avatarUrl: null,
  avatarEmoji: null,
  kind: 'member',
  isHubAdmin: false,
  appAdminOf: [],
};

/**
 * Renders the tour the way the hub does (the testing reference's template), optionally as a
 * signed-in person and with a given record store.
 */
export async function renderTour({
  locale = 'en',
  user = null,
  data = null,
}: {
  locale?: 'he' | 'en';
  user?: HubUser | null;
  data?: DataBackend | null;
} = {}) {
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
          <UserContext.Provider value={user}>
            <DataContext.Provider value={data}>
              <SdkTourApp />
            </DataContext.Provider>
          </UserContext.Provider>
        </AppContext.Provider>
      </ZikimProvider>,
    );
  });
}
