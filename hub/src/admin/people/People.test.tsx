import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { resetSettingsCache, SDK_VERSION, updateSettings } from '@zikim/sdk';
import { Hub } from '../../Hub';
import { createHubI18n } from '../../i18n';
import { builtInApps } from '../../apps/builtIn';
import { createRegisteredApp, type RegisteredApp } from '../../apps/registeredApp';
import { resetDevModeCache } from '../../devMode';

interface Call {
  table: string;
  action: string;
  value?: unknown;
}

/** A signed-in stand-in for Supabase: answers from `rows` and records every change. */
function fakeClient(options: { admin: boolean; developer?: boolean; insertError?: string }) {
  const calls: Call[] = [];
  const entry = (
    email: string,
    name: string,
    userId: string | null,
    level: string | null,
    chargeNumber: string | null = null,
  ) => ({
    email,
    display_name: name,
    is_developer: false,
    charge_approved: chargeNumber !== null,
    charge_number: chargeNumber,
    sees_charge_numbers: false,
    user_id: userId,
    profile: userId
      ? {
          kind: userId === 'kid' ? 'child' : 'member',
          phone: userId === 'u2' ? { phone: '0500000001' } : null,
          avatar_emoji: null,
          admin: level ? { level } : null,
          apps: userId === 'u2' ? [{ app_slug: 'gym' }] : [],
        }
      : null,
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
    charge_settings: null,
    allowed_identities: [
      entry('owner@example.test', 'Owner Tester', 'me', 'owner'),
      entry('joined@example.test', 'Joined Tester', 'u2', null, '12'),
      entry('new@example.test', 'New Tester', null, null),
      entry('kid@example.test', 'Kid Tester', 'kid', null),
    ],
  };
  const from = (table: string) => {
    let result: { data: unknown; error: unknown } = { data: rows[table], error: null };
    const query: Record<string, unknown> = {};
    for (const step of ['select', 'in', 'order', 'single', 'maybeSingle'])
      query[step] = () => query;
    // Filters matter only for looking up who has a charge number.
    const filter =
      (keep: (a: unknown, b: unknown) => boolean) => (column: string, value: unknown) => {
        if (table === 'allowed_identities' && Array.isArray(result.data) && !changed) {
          const all = result.data as Record<string, unknown>[];
          result = { ...result, data: all.filter((row) => keep(row[column], value)) };
        }
        return query;
      };
    let changed = false;
    query.eq = filter((a, b) => a === b);
    query.neq = filter((a, b) => a !== b);
    for (const action of ['insert', 'upsert', 'update', 'delete']) {
      query[action] = (value?: unknown) => {
        changed = true;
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

function app(slug: string, name: string) {
  const text = { he: name, en: name, es: name, pt: name };
  return createRegisteredApp({
    manifest: {
      slug,
      kind: 'internal',
      name: text,
      description: text,
      icon: '🧪',
      sdkVersion: SDK_VERSION,
      environments: ['dev'],
      roles: ['member'],
    },
    loadLocale: async () => ({}),
  });
}

async function renderHub(
  client: SupabaseClient,
  path = '/apps/people',
  otherApps: RegisteredApp[] = [],
) {
  await act(async () => {
    render(
      <MemoryRouter initialEntries={[path]}>
        <Hub
          i18n={createHubI18n()}
          apps={[...builtInApps, ...otherApps]}
          env="dev"
          uiEnv="test"
          auth={client}
        />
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
        value: {
          email: 'dev@example.test',
          display_name: 'Dev Tester',
          is_developer: true,
          charge_approved: false,
          charge_number: null,
          sees_charge_numbers: false,
        },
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

  it('asks before giving a new person a charge number someone else has', async () => {
    const user = userEvent.setup();
    const { client, calls } = fakeClient({ admin: true });
    await renderHub(client);
    await user.click(await screen.findByRole('button', { name: 'Add a person' }));
    await user.type(screen.getByRole('textbox', { name: /Name/ }), 'Partner');
    await user.type(screen.getByRole('textbox', { name: /Email/ }), 'partner@example.test');
    await user.click(screen.getByRole('switch', { name: /^Charge approval/ }));
    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(screen.getByText('Please enter the number, digits only.')).toBeVisible();
    await user.type(screen.getByRole('textbox', { name: /Charge number/ }), '12');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(await screen.findByText(/already belongs to Joined Tester/)).toBeVisible();
    expect(calls).toEqual([]);

    // Going back keeps everything that was typed.
    await user.click(screen.getByRole('button', { name: 'Change the number' }));
    expect(screen.getByRole('textbox', { name: /Charge number/ })).toHaveValue('12');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    await user.click(await screen.findByRole('button', { name: 'Yes, share the number' }));
    expect(await screen.findByText('Partner was added.')).toBeVisible();
    expect(calls).toMatchObject([
      { action: 'insert', value: { charge_approved: true, charge_number: '12' } },
    ]);
  });

  it('saves a number nobody has without asking, and lets someone see the numbers', async () => {
    const user = userEvent.setup();
    const { client, calls } = fakeClient({ admin: true });
    await renderHub(client);
    await user.click(await screen.findByRole('button', { name: 'Edit New Tester' }));
    await user.click(screen.getByRole('switch', { name: /^Charge approval/ }));
    await user.type(screen.getByRole('textbox', { name: /Charge number/ }), '007');
    await user.click(screen.getByRole('switch', { name: /^Can see charge numbers/ }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('New Tester was updated.')).toBeVisible();
    expect(calls).toMatchObject([
      {
        table: 'allowed_identities',
        action: 'update',
        value: { charge_approved: true, charge_number: '007', sees_charge_numbers: true },
      },
    ]);
  });

  it("doesn't ask about a number that didn't change, and keeps it when approval ends", async () => {
    const user = userEvent.setup();
    const { client, calls } = fakeClient({ admin: true });
    await renderHub(client);
    await user.click(await screen.findByRole('button', { name: 'Edit Joined Tester' }));
    await user.click(screen.getByRole('switch', { name: /^Charge approval/ }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Joined Tester was updated.')).toBeVisible();
    expect(calls).toMatchObject([
      { action: 'update', value: { charge_approved: false, charge_number: '12' } },
    ]);
  });

  it('shows that hub admins always see charge numbers', async () => {
    const user = userEvent.setup();
    await renderHub(fakeClient({ admin: true }).client);
    await user.click(await screen.findByRole('button', { name: 'Edit Owner Tester' }));
    const sees = screen.getByRole('switch', { name: /^Can see charge numbers/ });
    expect(sees).toBeChecked();
    expect(sees).toBeDisabled();
  });

  it('chooses which apps someone manages, in a section that starts closed', async () => {
    const user = userEvent.setup();
    const { client, calls } = fakeClient({ admin: true });
    await renderHub(client, '/apps/people', [app('gym', 'Gym'), app('pub', 'Pub')]);
    await user.click(await screen.findByRole('button', { name: 'Edit Joined Tester' }));
    const section = screen.getByRole('button', { name: 'Apps they manage (1)' });
    expect(section).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('checkbox', { name: /Gym/ })).not.toBeInTheDocument();
    await user.click(section);
    expect(section).toHaveAttribute('aria-expanded', 'true');
    expect(screen.queryByRole('checkbox', { name: /People/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: /Gym/ }));
    await user.click(screen.getByRole('checkbox', { name: /Pub/ }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Joined Tester was updated.')).toBeVisible();
    expect(calls).toMatchObject([
      { table: 'allowed_identities', action: 'update' },
      { table: 'app_admins', action: 'upsert', value: [{ app_slug: 'pub', user_id: 'u2' }] },
      { table: 'app_admins', action: 'delete' },
    ]);
  });

  it("leaves rights to an app that isn't in this build alone", async () => {
    const user = userEvent.setup();
    const { client, calls } = fakeClient({ admin: true });
    await renderHub(client, '/apps/people', [app('pub', 'Pub')]); // they manage "gym"
    await user.click(await screen.findByRole('button', { name: 'Edit Joined Tester' }));
    await user.click(screen.getByRole('button', { name: 'Apps they manage' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Joined Tester was updated.')).toBeVisible();
    expect(calls).toMatchObject([{ table: 'allowed_identities', action: 'update' }]);
    expect(calls).toHaveLength(1);
  });

  it('changes a phone number, and checks it first', async () => {
    const user = userEvent.setup();
    const { client, calls } = fakeClient({ admin: true });
    await renderHub(client);
    await user.click(await screen.findByRole('button', { name: 'Edit Joined Tester' }));
    const phone = screen.getByRole('textbox', { name: /Phone number/ });
    expect(phone).toHaveValue('0500000001');
    await user.clear(phone);
    await user.type(phone, '1234');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText(/doesn't look like a full phone number/)).toBeVisible();
    expect(calls).toEqual([]);
    await user.clear(phone);
    await user.type(phone, '050-000-0002');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Joined Tester was updated.')).toBeVisible();
    expect(calls).toMatchObject([
      { table: 'allowed_identities', action: 'update' },
      {
        table: 'contact_phones',
        action: 'upsert',
        value: { user_id: 'u2', phone: '0500000002' },
      },
    ]);
  });

  it('removes a phone number when the field is emptied', async () => {
    const user = userEvent.setup();
    const { client, calls } = fakeClient({ admin: true });
    await renderHub(client);
    await user.click(await screen.findByRole('button', { name: 'Edit Joined Tester' }));
    await user.clear(screen.getByRole('textbox', { name: /Phone number/ }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Joined Tester was updated.')).toBeVisible();
    expect(calls).toMatchObject([
      { table: 'allowed_identities', action: 'update' },
      { table: 'contact_phones', action: 'delete' },
    ]);
  });

  it("doesn't offer a phone number for children, or before the first sign-in", async () => {
    const user = userEvent.setup();
    await renderHub(fakeClient({ admin: true }).client);
    await user.click(await screen.findByRole('button', { name: 'Edit Kid Tester' }));
    expect(screen.queryByRole('textbox', { name: /Phone number/ })).not.toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Cancel' }).at(-1)!);
    await user.click(screen.getByRole('button', { name: 'Edit New Tester' }));
    expect(screen.queryByRole('textbox', { name: /Phone number/ })).not.toBeInTheDocument();
    expect(screen.getByText(/add a phone number after they sign in/)).toBeVisible();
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
