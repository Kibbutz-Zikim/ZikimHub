import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { resetSettingsCache, updateSettings } from '@zikim/sdk';
import { Hub } from '../../Hub';
import { createHubI18n } from '../../i18n';
import { builtInApps } from '../../apps/builtIn';
import { resetDevModeCache } from '../../devMode';

interface Call {
  table: string;
  action: string;
  value?: unknown;
}

/** A signed-in stand-in for Supabase: answers from `rows` and records every change. */
function fakeClient(options: { admin: boolean; developer?: boolean; insertError?: string }) {
  const calls: Call[] = [];
  const entry = (email: string, name: string, userId: string | null, level: string | null) => ({
    email,
    display_name: name,
    is_developer: false,
    user_id: userId,
    profile: userId ? { avatar_emoji: null, admin: level ? { level } : null } : null,
  });
  const rows: Record<string, unknown> = {
    profiles: {
      display_name: 'Owner Tester',
      avatar_emoji: null,
      avatar_path: null,
      kind: 'member',
      is_developer: options.developer ?? false,
    },
    hub_admins: options.admin ? { level: 'owner' } : null,
    app_admins: [],
    allowed_identities: [
      entry('owner@example.test', 'Owner Tester', 'me', 'owner'),
      entry('joined@example.test', 'Joined Tester', 'u2', null),
      entry('new@example.test', 'New Tester', null, null),
    ],
  };
  const from = (table: string) => {
    let result: { data: unknown; error: unknown } = { data: rows[table], error: null };
    const query: Record<string, unknown> = {};
    for (const step of ['select', 'eq', 'order', 'single', 'maybeSingle'])
      query[step] = () => query;
    for (const action of ['insert', 'update', 'delete']) {
      query[action] = (value?: unknown) => {
        calls.push({ table, action, value });
        const code = action === 'insert' ? options.insertError : undefined;
        result = { data: [{}], error: code ? { code } : null };
        return query;
      };
    }
    query.then = (resolve: (r: unknown) => void) => resolve(result);
    return query;
  };
  const session = { user: { id: 'me' } };
  const client = {
    auth: {
      getSession: async () => ({ data: { session }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
    schema: () => ({ from }),
    storage: { from: () => ({ list: async () => ({ data: [] }) }) },
  } as unknown as SupabaseClient;
  return { client, calls };
}

async function renderHub(client: SupabaseClient, path = '/apps/people') {
  await act(async () => {
    render(
      <MemoryRouter initialEntries={[path]}>
        <Hub i18n={createHubI18n()} apps={builtInApps} env="dev" uiEnv="test" auth={client} />
      </MemoryRouter>,
    );
  });
}

describe('people admin', () => {
  beforeEach(() => {
    localStorage.clear();
    resetSettingsCache();
    resetDevModeCache();
    updateSettings({ locale: 'en' });
  });

  it('is not reachable for someone who is not a hub admin', async () => {
    await renderHub(fakeClient({ admin: false }).client);
    expect(await screen.findByText("We couldn't find this app")).toBeVisible();
    expect(screen.queryByText('joined@example.test')).not.toBeInTheDocument();
  });

  it('adds a developer', async () => {
    const user = userEvent.setup();
    const { client, calls } = fakeClient({ admin: true });
    await renderHub(client);
    await user.click(await screen.findByRole('button', { name: 'Add a person' }));
    await user.type(screen.getByRole('textbox', { name: /Name/ }), ' Dev Tester ');
    await user.type(screen.getByRole('textbox', { name: /Email/ }), 'Dev@Example.test');
    await user.click(screen.getByRole('switch', { name: /^Developer/ }));
    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(await screen.findByText('Dev Tester was added.')).toBeVisible();
    expect(calls).toEqual([
      {
        table: 'allowed_identities',
        action: 'insert',
        value: { email: 'dev@example.test', display_name: 'Dev Tester', is_developer: true },
      },
    ]);
  });

  it('says when the email is already on the list, and keeps what was typed', async () => {
    const user = userEvent.setup();
    await renderHub(fakeClient({ admin: true, insertError: '23505' }).client);
    await user.click(await screen.findByRole('button', { name: 'Add a person' }));
    await user.type(screen.getByRole('textbox', { name: /Name/ }), 'Twice');
    await user.type(screen.getByRole('textbox', { name: /Email/ }), 'joined@example.test');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(await screen.findByText('This email is already on the list.')).toBeVisible();
    expect(screen.getByRole('textbox', { name: /Name/ })).toHaveValue('Twice');
  });

  it('asks again before removing someone', async () => {
    const user = userEvent.setup();
    const { client, calls } = fakeClient({ admin: true });
    await renderHub(client);
    await user.click(await screen.findByRole('button', { name: 'Edit Joined Tester' }));
    await user.click(screen.getByRole('button', { name: 'Remove from the hub' }));
    expect(calls).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Yes, remove' }));
    expect(await screen.findByText('Joined Tester was removed.')).toBeVisible();
    expect(calls).toMatchObject([{ table: 'allowed_identities', action: 'delete' }]);
  });

  it("doesn't offer to remove yourself, or to make someone an admin before they sign in", async () => {
    const user = userEvent.setup();
    await renderHub(fakeClient({ admin: true }).client);
    await user.click(await screen.findByRole('button', { name: 'Edit Owner Tester' }));
    let dialog = within(screen.getByRole('dialog'));
    expect(dialog.queryByRole('button', { name: 'Remove from the hub' })).not.toBeInTheDocument();
    expect(dialog.queryByRole('switch', { name: /^Hub admin/ })).not.toBeInTheDocument();
    await user.click(dialog.getAllByRole('button', { name: 'Cancel' }).at(-1)!);
    await user.click(screen.getByRole('button', { name: 'Edit New Tester' }));
    dialog = within(screen.getByRole('dialog'));
    expect(dialog.queryByRole('switch', { name: /^Hub admin/ })).not.toBeInTheDocument();
    expect(dialog.getByText(/after signing in for the first time/)).toBeVisible();
  });
});

describe('developer mode', () => {
  beforeEach(() => {
    localStorage.clear();
    resetSettingsCache();
    resetDevModeCache();
    updateSettings({ locale: 'en' });
  });

  it('is offered in Settings to developers only, and is remembered', async () => {
    const user = userEvent.setup();
    await renderHub(fakeClient({ admin: false, developer: true }).client, '/settings');
    await user.click(await screen.findByRole('switch', { name: 'Developer mode' }));
    expect(screen.getByRole('switch', { name: 'Developer mode' })).toBeChecked();
    expect(localStorage.getItem('zikim.devMode.v1')).toBe('on');
  });

  it('is not offered to anyone else', async () => {
    await renderHub(fakeClient({ admin: true }).client, '/settings');
    expect(await screen.findByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
    expect(screen.queryByRole('switch', { name: 'Developer mode' })).not.toBeInTheDocument();
  });
});
