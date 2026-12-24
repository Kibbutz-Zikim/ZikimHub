import { beforeEach, describe, expect, it } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
  type HubUser,
} from '@zikim/sdk';
import { ZikimProvider, uiResources } from '@zikim/ui';
import manifest from '../manifest.json';
import ZikMarketApp from '../src/index';

const ADMIN_USER: HubUser = {
  id: 'u-admin',
  displayName: 'Admin Tester',
  avatarUrl: null,
  avatarEmoji: null,
  kind: 'member',
  isHubAdmin: false,
  appAdminOf: ['zikmarket'],
};

async function renderApp(user: HubUser = ADMIN_USER) {
  updateSettings({ locale: 'en' });
  const i18n = createI18n({ he: { ui: uiResources.he }, en: { ui: uiResources.en } });
  await loadNamespace(
    i18n,
    `app.${manifest.slug}`,
    async (l) => (await import(`../locales/${l}.json`)).default,
  );
  const backend = createLocalDataBackend(user.id, user.displayName);

  await act(async () => {
    render(
      <ZikimProvider env="test">
        <AppContext.Provider
          value={{ manifest: manifest as AppManifest, basePath: `/apps/${manifest.slug}` }}
        >
          <UserContext.Provider value={user}>
            <DataContext.Provider value={backend}>
              <ZikMarketApp />
            </DataContext.Provider>
          </UserContext.Provider>
        </AppContext.Provider>
      </ZikimProvider>,
    );
  });
}

describe('ZikMarketApp', () => {
  beforeEach(() => {
    localStorage.clear();
    resetSettingsCache();
  });

  it('renders the Buying / Selling tabs and empty board state', async () => {
    await renderApp();
    expect(await screen.findByText('ZikMarket')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Offering/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Looking for/ })).toBeInTheDocument();
    expect(await screen.findByText('The board is empty')).toBeInTheDocument();
  });

  it('shows the Manage tab for app admins and opens the 3 admin tabs', async () => {
    const user = userEvent.setup();
    await renderApp(ADMIN_USER);

    const manageBtn = await screen.findByRole('button', { name: 'Manage' });
    await user.click(manageBtn);

    await waitFor(() => {
      expect(screen.getByText('Manage ZikMarket')).toBeInTheDocument();
    });
    expect(screen.getByRole('tab', { name: 'Listings' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Categories' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Deals' })).toBeInTheDocument();
  });
});
