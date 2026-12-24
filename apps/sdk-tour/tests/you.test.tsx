import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it } from 'vitest';
import { resetSettingsCache } from '@zikim/sdk';
import { TESTER, renderTour } from './renderTour';

beforeEach(() => resetSettingsCache());

async function openYou(...args: Parameters<typeof renderTour>) {
  const user = userEvent.setup();
  await renderTour(...args);
  await user.click(screen.getByRole('button', { name: /^You\b/ }));
  return user;
}

it('places "You" right after "Your app"', async () => {
  const user = userEvent.setup();
  await renderTour();
  await user.click(screen.getByRole('button', { name: /Your app/ }));
  expect(screen.getByRole('button', { name: /You →/ })).toBeVisible();
});

it('shows a neutral guest view when sign-in is off', async () => {
  await openYou();
  expect(screen.getByRole('heading', { level: 1, name: 'You' })).toBeVisible();
  expect(screen.getAllByText('Nobody is signed in').length).toBeGreaterThan(0);
  expect(screen.getByText('null')).toBeVisible();
  expect(screen.getByText('Hello, welcome')).toBeVisible();
  // The signed-in example uses a made-up name.
  expect(screen.getByText('Hello, Alex Sample')).toBeVisible();
});

it('shows the signed-in person: name, role and admin', async () => {
  await openYou({ user: { ...TESTER, appAdminOf: ['sdk-tour'] } });
  expect(screen.getByRole('heading', { level: 3, name: 'Tester One' })).toBeVisible();
  expect(screen.getByText('Adults')).toBeVisible();
  expect(screen.getByText(/Yes: can manage this app/)).toBeVisible();
  expect(screen.getByText('Hello, Tester One')).toBeVisible();
  // The raw value has no contact details, only what the SDK exposes: not the phone number itself,
  // just whether there is one.
  const value = screen.getByText(/"displayName": "Tester One"/);
  expect(value.textContent).toContain('"isAppAdmin": true');
  const fields = JSON.parse(value.textContent) as Record<string, unknown>;
  expect(Object.keys(fields).sort()).toEqual([
    'avatarEmoji',
    'avatarUrl',
    'canBeCharged',
    'displayName',
    'hasPhone',
    'id',
    'isAppAdmin',
    'roles',
    'seesChargeNumbers',
  ]);
  expect(fields.hasPhone).toBe(false);
});

it('is not an admin of the app without being listed', async () => {
  await openYou({ user: TESTER });
  expect(screen.getByText('No')).toBeVisible();
});

it('reads right to left in Hebrew', async () => {
  const user = userEvent.setup();
  await renderTour({ locale: 'he' });
  await user.click(screen.getByRole('button', { name: /מי כאן/ }));
  expect(screen.getByRole('heading', { level: 1, name: 'מי כאן' })).toBeVisible();
  expect(screen.getByText('שלום, ברוכים הבאים')).toBeVisible();
});
