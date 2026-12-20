import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetSettingsCache, type AppManifest } from '@zikim/sdk';
import { Hub } from './Hub';
import { createHubI18n } from './i18n';
import { createRegisteredApp, type RegisteredApp } from './apps/registeredApp';

const manifest = (slug: string, overrides: Partial<AppManifest> = {}): AppManifest => ({
  slug,
  kind: 'internal',
  name: { he: `${slug}-he`, en: `${slug}-en`, es: `${slug}-es`, pt: `${slug}-pt` },
  description: { he: 'תיאור', en: 'Description', es: 'Descripción', pt: 'Descrição' },
  icon: '⭐',
  sdkVersion: '0.1.0',
  environments: ['dev'],
  roles: ['member'],
  ...overrides,
});

function Broken(): never {
  throw new Error('boom');
}

const apps: RegisteredApp[] = [
  createRegisteredApp({
    manifest: manifest('good'),
    load: async () => ({ default: () => <p>good app body</p> }),
    loadLocale: async () => ({}),
  }),
  createRegisteredApp({
    manifest: manifest('broken'),
    load: async () => ({ default: Broken }),
    loadLocale: async () => ({}),
  }),
];

function renderHub(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Hub i18n={createHubI18n()} apps={apps} env="dev" uiEnv="test" />
    </MemoryRouter>,
  );
}

/** Sub-app routes suspend while loading; awaiting act lets React finish them. */
async function renderHubAndSettle(path: string) {
  await act(async () => {
    renderHub(path);
  });
}

describe('Hub', () => {
  beforeEach(() => {
    resetSettingsCache();
    document.documentElement.removeAttribute('dir');
  });

  it('starts in Hebrew, right-to-left, and lists the apps', async () => {
    renderHub();
    expect(await screen.findByRole('heading', { name: 'האפליקציות שלנו' })).toBeInTheDocument();
    expect(screen.getByText('good-he')).toBeInTheDocument();
    await waitFor(() => expect(document.documentElement.dir).toBe('rtl'));
    expect(document.documentElement.lang).toBe('he');
  });

  it('switches language and direction from settings', async () => {
    const user = userEvent.setup();
    renderHub('/settings');
    await user.click(screen.getByRole('button', { name: 'English' }));
    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    await waitFor(() => expect(document.documentElement.dir).toBe('ltr'));
    expect(document.documentElement.lang).toBe('en');
    expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('scales text and turns on high contrast', async () => {
    const user = userEvent.setup();
    renderHub('/settings');
    await user.click(screen.getByRole('button', { name: 'גדול מאוד' }));
    await user.click(screen.getByRole('button', { name: 'גבוהה' }));
    await waitFor(() => expect(document.documentElement.style.fontSize).toBe('137.5%'));
    expect(document.documentElement.dataset.contrast).toBe('high');
    expect(screen.getByRole('button', { name: 'גדול מאוד' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('opens a sub-app', async () => {
    await renderHubAndSettle('/apps/good');
    expect(await screen.findByText('good app body')).toBeInTheDocument();
  });

  it('contains a crashing sub-app and keeps the hub usable', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    await renderHubAndSettle('/apps/broken');
    expect(await screen.findByText('משהו השתבש באפליקציה הזאת')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'הגדרות' })).toBeInTheDocument();
    spy.mockRestore();
  });

  it('shows a friendly message for an unknown app', async () => {
    await renderHubAndSettle('/apps/nope');
    expect(await screen.findByText('לא מצאנו את האפליקציה')).toBeInTheDocument();
  });
});
