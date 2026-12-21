import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetSettingsCache, updateSettings } from '@zikim/sdk';
import { ZikimProvider } from '@zikim/ui';
import { createHubI18n } from '../i18n';
import { InstallBanner } from './InstallBanner';

function renderBanner() {
  updateSettings({ locale: 'en' });
  return render(
    <I18nextProvider i18n={createHubI18n()}>
      <ZikimProvider env="test">
        <InstallBanner />
      </ZikimProvider>
    </I18nextProvider>,
  );
}

/** Pretend the browser offered to install the app (Chrome, Edge, Android). */
function offerInstall() {
  const prompt = vi.fn(async () => {});
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt,
    userChoice: Promise.resolve({ outcome: 'accepted' as const }),
  });
  act(() => {
    window.dispatchEvent(event);
  });
  return prompt;
}

describe('install banner', () => {
  beforeEach(() => {
    localStorage.clear();
    resetSettingsCache();
    window.history.replaceState(null, '', '/');
  });

  it('shows nothing where the device cannot install the app', () => {
    const { container } = renderBanner();
    expect(container.querySelector('.mantine-Card-root')).toBeNull();
  });

  it('installs with one tap when the browser offers it', async () => {
    const user = userEvent.setup();
    renderBanner();
    const prompt = offerInstall();
    await user.click(await screen.findByRole('button', { name: 'Install the app' }));
    expect(prompt).toHaveBeenCalledOnce();
  });

  it('stays hidden after "Not now", but an install link shows it again', async () => {
    const user = userEvent.setup();
    const first = renderBanner();
    offerInstall();
    await user.click(await screen.findByRole('button', { name: 'Not now' }));
    expect(screen.queryByRole('button', { name: 'Install the app' })).toBeNull();
    first.unmount();

    renderBanner();
    offerInstall();
    expect(screen.queryByRole('button', { name: 'Install the app' })).toBeNull();

    window.history.replaceState(null, '', '/?install=1');
    renderBanner();
    offerInstall();
    expect(await screen.findByRole('button', { name: 'Install the app' })).toBeInTheDocument();
  });
});
