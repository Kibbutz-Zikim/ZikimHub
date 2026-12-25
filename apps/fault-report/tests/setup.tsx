import { act, render } from '@testing-library/react';
import {
  AppContext,
  DataContext,
  UserContext,
  createI18n,
  createLocalDataBackend,
  loadNamespace,
  updateSettings,
  type AppManifest,
  type DataBackend,
  type HubUser,
} from '@zikim/sdk';
import { ZikimProvider, uiResources } from '@zikim/ui';
import manifest from '../manifest.json';
import App from '../src/index';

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
export const RESIDENT = someone('u1', 'Tester One');
export const NEIGHBOUR = someone('u2', 'Tester Two');
export const MANAGER = someone('m1', 'Manager One', true);

/** Renders the app the way the hub does. Everyone in a test shares its local storage. */
export async function renderApp(
  user: HubUser,
  { locale = 'en', data }: { locale?: 'he' | 'en'; data?: Partial<DataBackend> } = {},
) {
  updateSettings({ locale });
  const i18n = createI18n({ he: { ui: uiResources.he }, en: { ui: uiResources.en } });
  await loadNamespace(
    i18n,
    `app.${manifest.slug}`,
    async (l) => (await import(`../locales/${l}.json`)).default,
  );
  const backend = { ...createLocalDataBackend(user.id, user.displayName), ...data };
  let view!: ReturnType<typeof render>;
  await act(async () => {
    view = render(
      <ZikimProvider env="test">
        <AppContext.Provider
          value={{ manifest: manifest as AppManifest, basePath: `/apps/${manifest.slug}` }}
        >
          <UserContext.Provider value={user}>
            <DataContext.Provider value={backend}>
              <App />
            </DataContext.Provider>
          </UserContext.Provider>
        </AppContext.Provider>
      </ZikimProvider>,
    );
  });
  return view;
}
