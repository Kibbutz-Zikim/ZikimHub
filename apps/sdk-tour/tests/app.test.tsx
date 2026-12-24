import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it } from 'vitest';
import {
  AppContext,
  createI18n,
  loadNamespace,
  resetSettingsCache,
  updateSettings,
  type AppManifest,
} from '@zikim/sdk';
import { ZikimProvider, uiResources } from '@zikim/ui';
import manifest from '../manifest.json';
import SdkTourApp from '../src/index';

async function renderApp(locale: 'he' | 'en' = 'en') {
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
          <SdkTourApp />
        </AppContext.Provider>
      </ZikimProvider>,
    );
  });
}

beforeEach(() => resetSettingsCache());

it('shows the tour title and a tile per section', async () => {
  await renderApp('en');
  expect(await screen.findByRole('heading', { level: 1, name: 'SDK tour' })).toBeVisible();
  expect(screen.getByRole('button', { name: /Formatting lab/ })).toBeVisible();
  expect(screen.getByRole('button', { name: /Coming soon/ })).toBeVisible();
});

it('opens a section and goes back to all sections', async () => {
  const user = userEvent.setup();
  await renderApp('en');
  await user.click(screen.getByRole('button', { name: /Texts and plurals/ }));
  expect(screen.getByRole('heading', { level: 1, name: 'Texts and plurals' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'All sections' }));
  expect(screen.getByRole('heading', { level: 1, name: 'SDK tour' })).toBeVisible();
});

it('uses the Hebrew form for two', async () => {
  const user = userEvent.setup();
  await renderApp('he');
  await user.click(screen.getByRole('button', { name: /טקסטים ורבים/ }));
  // The plural demo starts at 2: Hebrew has its own form, English uses "other".
  expect(screen.getByText('שני תפוחים בסל')).toBeVisible();
  expect(screen.getByText('2 apples in the basket')).toBeVisible();
});

it('lets people type a negative number', async () => {
  const user = userEvent.setup();
  await renderApp('en');
  await user.click(await screen.findByRole('button', { name: /Formatting lab/ }));
  const field = screen.getByRole('textbox', { name: 'How far from now' });
  await user.clear(field);
  await user.type(field, '-3');
  expect(field).toHaveValue('-3');
});
