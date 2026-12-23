import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { resetSettingsCache, updateSettings } from '@zikim/sdk';
import { Hub } from '../Hub';
import { createHubI18n } from '../i18n';

/** A stand-in for the Supabase client with no remembered session. */
function fakeClient(otpError: Error | null = null) {
  const signInWithOtp = vi.fn(async () => ({ data: {}, error: otpError }));
  const client = {
    auth: {
      getSession: async () => ({ data: { session: null }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
      signInWithOtp,
      verifyOtp: vi.fn(async () => ({ data: {}, error: new Error('invalid') })),
    },
  } as unknown as SupabaseClient;
  return { client, signInWithOtp };
}

async function renderHub(client: SupabaseClient, path = '/') {
  await act(async () => {
    render(
      <MemoryRouter initialEntries={[path]}>
        <Hub i18n={createHubI18n()} apps={[]} env="dev" uiEnv="test" auth={client} />
      </MemoryRouter>,
    );
  });
}

describe('sign-in', () => {
  beforeEach(() => {
    localStorage.clear();
    resetSettingsCache();
    updateSettings({ locale: 'en' });
  });

  it('asks for an email before showing the hub', async () => {
    await renderHub(fakeClient().client);
    expect(screen.getByRole('heading', { name: 'Welcome to Our Zikim' })).toBeVisible();
    expect(screen.getByRole('textbox', { name: /Email/ })).toBeVisible();
  });

  it('keeps settings reachable before signing in', async () => {
    await renderHub(fakeClient().client, '/settings');
    expect(screen.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
  });

  it('shows the same neutral message even when the email is refused', async () => {
    const user = userEvent.setup();
    const { client, signInWithOtp } = fakeClient(new Error('Database error saving new user'));
    await renderHub(client);
    await user.type(screen.getByRole('textbox', { name: /Email/ }), 'someone@example.test');
    await user.click(screen.getByRole('button', { name: 'Email me a code' }));
    expect(signInWithOtp).toHaveBeenCalledOnce();
    expect(await screen.findByText(/we've sent it a code/)).toBeVisible();
    expect(screen.getByRole('textbox', { name: /Code from the email/ })).toBeVisible();
  });

  it('lets someone type a code they already have, without asking for another', async () => {
    const user = userEvent.setup();
    const { client, signInWithOtp } = fakeClient();
    await renderHub(client);
    await user.type(screen.getByRole('textbox', { name: /Email/ }), 'someone@example.test');
    await user.click(screen.getByRole('button', { name: 'I already have a code' }));
    await user.type(screen.getByRole('textbox', { name: /Your code/ }), '12345678');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(signInWithOtp).not.toHaveBeenCalled();
    expect(client.auth.verifyOtp).toHaveBeenCalledWith({
      email: 'someone@example.test',
      token: '12345678',
      type: 'email',
    });
  });

  it('rejects an email that is clearly mistyped without calling the server', async () => {
    const user = userEvent.setup();
    const { client, signInWithOtp } = fakeClient();
    await renderHub(client);
    await user.type(screen.getByRole('textbox', { name: /Email/ }), 'not-an-email');
    await user.click(screen.getByRole('button', { name: 'Email me a code' }));
    expect(signInWithOtp).not.toHaveBeenCalled();
    expect(screen.getByText("That email doesn't look right. Please check it.")).toBeVisible();
  });
});
