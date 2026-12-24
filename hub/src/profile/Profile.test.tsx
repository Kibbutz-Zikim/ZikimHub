import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { resetSettingsCache, updateSettings } from '@zikim/sdk';
import { Hub } from '../Hub';
import { createHubI18n } from '../i18n';
import { cleanPhone } from './cleanPhone';

/** A signed-in stand-in for Supabase that keeps one phone number and records every change. */
function fakeClient(options: { phone?: string; kind?: string; fail?: boolean }) {
  const changes: unknown[] = [];
  let phone = options.phone ?? null;
  const from = (table: string) => {
    let change: (() => void) | null = null;
    const query: Record<string, unknown> = {};
    for (const step of ['select', 'eq', 'single', 'maybeSingle']) query[step] = () => query;
    query.upsert = (row: { phone: string }) => {
      change = () => (phone = row.phone);
      changes.push({ table, row });
      return query;
    };
    query.delete = () => {
      change = () => (phone = null);
      changes.push({ table, removed: true });
      return query;
    };
    query.then = (resolve: (r: unknown) => void) => {
      if (change && options.fail) return resolve({ data: null, error: { code: '42501' } });
      change?.();
      const rows: Record<string, unknown> = {
        profiles: { display_name: 'Tester', kind: options.kind ?? 'member' },
        app_admins: [],
        contact_phones: phone ? { phone } : null,
      };
      return resolve({ data: rows[table] ?? null, error: null });
    };
    return query;
  };
  const client = {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: 'me' } } }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
    schema: () => ({ from }),
    storage: { from: () => ({}) },
  } as unknown as SupabaseClient;
  return { client, changes };
}

async function renderProfile(client: SupabaseClient) {
  await act(async () => {
    render(
      <MemoryRouter initialEntries={['/profile']}>
        <Hub i18n={createHubI18n()} apps={[]} env="dev" auth={client} />
      </MemoryRouter>,
    );
  });
  await screen.findByRole('heading', { name: 'My profile' });
}

beforeEach(() => {
  localStorage.clear();
  resetSettingsCache();
  updateSettings({ locale: 'en' });
});

describe('phone number in the profile', () => {
  it('can be added, and is saved without spaces and dashes', async () => {
    const { client, changes } = fakeClient({});
    await renderProfile(client);
    expect(screen.queryByRole('button', { name: 'Remove the number' })).toBeNull();
    await userEvent.type(screen.getByLabelText('Your phone number'), '050-000 0001');
    await userEvent.click(screen.getByRole('button', { name: 'Save the number' }));
    expect(await screen.findByText('Phone number saved.')).toBeInTheDocument();
    expect(changes).toEqual([
      { table: 'contact_phones', row: { user_id: 'me', phone: '0500000001' } },
    ]);
    expect(await screen.findByRole('button', { name: 'Remove the number' })).toBeInTheDocument();
  });

  it('asks to check something that is not a phone number', async () => {
    const { client, changes } = fakeClient({});
    await renderProfile(client);
    await userEvent.type(screen.getByLabelText('Your phone number'), '1234');
    await userEvent.click(screen.getByRole('button', { name: 'Save the number' }));
    expect(screen.getByText(/doesn't look like a full phone number/)).toBeInTheDocument();
    expect(changes).toEqual([]);
  });

  it('can be removed', async () => {
    const { client, changes } = fakeClient({ phone: '0500000001' });
    await renderProfile(client);
    expect(screen.getByLabelText('Your phone number')).toHaveValue('0500000001');
    await userEvent.click(screen.getByRole('button', { name: 'Remove the number' }));
    expect(await screen.findByText('Phone number removed.')).toBeInTheDocument();
    expect(screen.getByLabelText('Your phone number')).toHaveValue('');
    expect(changes).toEqual([{ table: 'contact_phones', removed: true }]);
  });

  it('says so when saving fails', async () => {
    const { client } = fakeClient({ fail: true });
    await renderProfile(client);
    await userEvent.type(screen.getByLabelText('Your phone number'), '0500000001');
    await userEvent.click(screen.getByRole('button', { name: 'Save the number' }));
    expect(await screen.findByText("That didn't save. Please try again.")).toBeInTheDocument();
  });

  it("isn't offered to children", async () => {
    const { client } = fakeClient({ kind: 'child' });
    await renderProfile(client);
    expect(screen.queryByText('Phone number')).toBeNull();
  });

  it('accepts the ways people write numbers', () => {
    expect(cleanPhone(' +972 (50) 000-0001 ')).toBe('+972500000001');
    expect(cleanPhone('\u200e050‑000‑0001\u200f')).toBe('0500000001');
    for (const bad of ['', '12345678', '050000000a', '05+00000001', '1234567890123456'])
      expect(cleanPhone(bad)).toBeNull();
  });
});
