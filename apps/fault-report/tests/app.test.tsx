import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createLocalDataBackend, resetSettingsCache } from '@zikim/sdk';
import manifest from '../manifest.json';
import { smallPhoto } from '../src/shared-candidate/smallPhoto';
import { MANAGER, NEIGHBOUR, renderApp, RESIDENT } from './setup';

// jsdom has no canvas, so the shrinking itself is checked in a real browser.
vi.mock('../src/shared-candidate/smallPhoto', () => ({ smallPhoto: vi.fn() }));
const PICTURE = 'data:image/jpeg;base64,AAAA';

Element.prototype.scrollIntoView ??= () => {};

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const tab = (name: string) => screen.getByRole('tab', { name });

beforeEach(() => {
  localStorage.clear();
  resetSettingsCache();
  vi.mocked(smallPhoto).mockReset().mockResolvedValue(PICTURE);
});

afterEach(() => vi.unstubAllGlobals());

/** Stands in for the device's location service. */
function stubLocation(
  answer: Partial<GeolocationCoordinates> | 'denied',
  sitePermission: PermissionState = 'denied',
) {
  const getCurrentPosition = vi.fn((found: PositionCallback, failed: PositionErrorCallback) => {
    if (answer === 'denied') failed({ code: 1 } as GeolocationPositionError);
    else found({ coords: answer } as GeolocationPosition);
  });
  vi.stubGlobal(
    'navigator',
    Object.assign(Object.create(navigator), {
      geolocation: { getCurrentPosition },
      permissions: { query: async () => ({ state: sitePermission }) },
    }),
  );
  return getCurrentPosition;
}

async function report(location: string, { type = 'Plumbing', urgency = 'Normal' } = {}) {
  const user = userEvent.setup();
  await user.click(button(type));
  await user.type(screen.getByLabelText('Where is it?'), location);
  await user.type(screen.getByLabelText('What is wrong?'), `Broken: ${location}`);
  await user.click(button(urgency));
  await user.click(button('Send report'));
  await screen.findByText('Report sent');
}

it('opens in Hebrew with the report form, and no manager screen for residents', async () => {
  await renderApp(RESIDENT, { locale: 'he' });
  expect(screen.getByRole('heading', { level: 1, name: manifest.name.he })).toBeVisible();
  for (const type of ['אינסטלציה', 'נוי', 'חשמל', 'תקלה בבית', 'תקשורת']) {
    expect(button(type)).toBeVisible();
  }
  expect(screen.queryByRole('tab', { name: 'ניהול' })).toBeNull();
});

it('says what is missing and moves to the first missing field', async () => {
  const user = userEvent.setup();
  await renderApp(RESIDENT);
  await user.click(button('Send report'));
  expect(screen.getByText('Choose the type of fault.')).toBeVisible();
  expect(screen.getByText('Write where the fault is.')).toBeVisible();
  expect(button('Plumbing')).toHaveFocus();
});

it('takes a report from the resident to the manager and back', async () => {
  const user = userEvent.setup();
  const resident = await renderApp(RESIDENT);
  await report('Example path', { urgency: 'Urgent' });
  await user.click(button('Show my reports'));
  expect(await screen.findByText('Broken: Example path')).toBeVisible();
  resident.unmount();

  const manager = await renderApp(MANAGER);
  expect(await screen.findByText('1 new report is waiting')).toBeVisible();
  await user.click(button('Show the reports'));
  await user.click(await screen.findByRole('button', { name: /See details/ }));
  expect(screen.getByText('Tester One')).toBeVisible();
  expect(await screen.findByRole('link', { name: /^050000/ })).toBeVisible();
  await user.click(button('Mark as read'));
  expect(await screen.findByText(/Marked as read/)).toBeVisible();
  await user.click(button('Mark as handled'));
  expect(await screen.findByText(/Marked as handled/)).toBeVisible();
  await user.click(button('Back to the list'));
  expect(await screen.findByText('No open reports')).toBeVisible();
  await user.click(screen.getByRole('radio', { name: 'History' }));
  expect(await screen.findByText('Broken: Example path')).toBeVisible();
  manager.unmount();

  const later = await renderApp(RESIDENT);
  expect(await screen.findByText('There is an update on 1 of your reports')).toBeVisible();
  await user.click(button('Show the update'));
  expect(await screen.findByText('New update')).toBeVisible();
  expect(screen.getByText('Handled')).toBeVisible();
  await user.click(tab('New report'));
  await waitFor(() => expect(screen.queryByText(/There is an update/)).toBeNull());
  later.unmount();

  await renderApp(RESIDENT);
  await user.click(tab('My reports'));
  expect(await screen.findByText('Handled')).toBeVisible();
  expect(screen.queryByText('New update')).toBeNull();
});

it('shows residents only their own reports', async () => {
  const user = userEvent.setup();
  const first = await renderApp(RESIDENT);
  await report('Example path');
  first.unmount();
  await renderApp(NEIGHBOUR);
  await user.click(tab('My reports'));
  expect(await screen.findByText('No reports yet')).toBeVisible();
});

it('filters the list, and says when nothing matches', async () => {
  const user = userEvent.setup();
  await renderApp(MANAGER);
  await report('First place');
  await user.click(button('Report another fault'));
  await report('Second place', { type: 'Electricity', urgency: 'Urgent' });
  await user.click(tab('Manage'));
  const cards = await screen.findAllByRole('button', { name: /See details/ });
  expect(cards[0]).toHaveAccessibleName(/Second place/); // urgent first

  const choose = async (filter: string, option: string) => {
    await user.click(screen.getByRole('combobox', { name: filter }));
    await user.click(await screen.findByRole('option', { name: option }));
  };
  await choose('Type', 'Plumbing');
  expect(screen.getByText('Broken: First place')).toBeVisible();
  expect(screen.queryByText('Broken: Second place')).toBeNull();
  await choose('Urgency', 'Urgent');
  expect(screen.getByText('No reports match these filters')).toBeVisible();
  await user.click(button('Clear filters'));
  expect(screen.getAllByRole('button', { name: /See details/ })).toHaveLength(2);
});

it('opens a report on its own page, and comes back to the list as it was', async () => {
  const user = userEvent.setup();
  await renderApp(MANAGER);
  await report('First place');
  await user.click(button('Report another fault'));
  await report('Second place', { type: 'Electricity' });
  await user.click(tab('Manage'));
  await user.click(await screen.findByRole('combobox', { name: 'Type' }));
  await user.click(await screen.findByRole('option', { name: 'Plumbing' }));
  await user.click(screen.getByRole('button', { name: /See details/ }));
  expect(screen.getByRole('heading', { level: 1, name: 'Plumbing' })).toBeVisible();
  expect(screen.queryByRole('tab')).toBeNull();
  await user.click(button('Back to the list'));
  expect(await screen.findByText('Broken: First place')).toBeVisible();
  expect(screen.queryByText('Broken: Second place')).toBeNull();
});

it('sends a picture with the report', async () => {
  const user = userEvent.setup();
  await renderApp(RESIDENT);
  await user.upload(
    screen.getByLabelText('Picture (optional)'),
    new File(['x'], 'example.png', { type: 'image/png' }),
  );
  expect(await screen.findByRole('img', { name: /picture added/ })).toHaveAttribute('src', PICTURE);
  await report('Example path');
  await user.click(button('Show my reports'));
  await user.click(await screen.findByRole('button', { name: 'Show the picture' }));
  expect(await screen.findByRole('img', { name: /picture added/ })).toHaveAttribute('src', PICTURE);
});

it('keeps what was written when sending fails', async () => {
  const user = userEvent.setup();
  await renderApp(RESIDENT, { data: { add: () => Promise.reject(new Error('offline')) } });
  await user.click(button('Gardening'));
  await user.type(screen.getByLabelText('Where is it?'), 'Example path');
  await user.type(screen.getByLabelText('What is wrong?'), 'A branch fell');
  await user.click(button('Send report'));
  expect(await screen.findByText(/The report wasn't sent/)).toBeVisible();
  expect(screen.getByLabelText('What is wrong?')).toHaveValue('A branch fell');
});

it('offers to try again when loading fails', async () => {
  const user = userEvent.setup();
  const working = createLocalDataBackend(MANAGER.id, MANAGER.displayName);
  let offline = true;
  await renderApp(MANAGER, {
    data: {
      list: (...args) => (offline ? Promise.reject(new Error('offline')) : working.list(...args)),
    },
  });
  await user.click(tab('Manage'));
  const retry = await screen.findByRole('button', { name: 'Try again' });
  offline = false;
  await user.click(retry);
  expect(await screen.findByText('No open reports')).toBeVisible();
});

it('points to the profile for a phone number instead of asking for it', async () => {
  const first = await renderApp(RESIDENT);
  expect(screen.getByText(/There is no number in your profile/)).toBeVisible();
  first.unmount();
  await renderApp({ ...RESIDENT, hasPhone: true });
  const form = screen.getByRole('tabpanel');
  expect(within(form).getByText(/can call the number in your profile/)).toBeVisible();
});

it('adds the exact location only when asked, and gives the manager a map link', async () => {
  const user = userEvent.setup();
  const locate = stubLocation({ latitude: 10.1234567, longitude: 20.7654321, accuracy: 7.2 });
  const resident = await renderApp(RESIDENT);
  expect(locate).not.toHaveBeenCalled();
  await user.click(button('Add exact location'));
  expect(await screen.findByText('Exact location added')).toBeVisible();
  expect(screen.getByText('Accurate to about 8 meters')).toBeVisible();
  await report('Example path');
  resident.unmount();

  await renderApp(MANAGER);
  await user.click(tab('Manage'));
  await user.click(await screen.findByRole('button', { name: /See details/ }));
  expect(screen.getByRole('link', { name: 'Open in a map' })).toHaveAttribute(
    'href',
    'https://www.google.com/maps/search/?api=1&query=10.12346,20.76543',
  );
});

it('still sends a report when the location is not allowed', async () => {
  const user = userEvent.setup();
  stubLocation('denied');
  await renderApp(RESIDENT);
  await user.click(button('Add exact location'));
  expect(await screen.findByText(/Location isn't allowed/)).toBeVisible();
  await report('Example path');
  await user.click(button('Show my reports'));
  expect(await screen.findByText('Broken: Example path')).toBeVisible();
  expect(screen.queryByRole('link', { name: 'Open in a map' })).toBeNull();
});

it('explains the app to a resident the first time only, and again when asked', async () => {
  const user = userEvent.setup();
  const first = await renderApp(RESIDENT, { firstTime: true });
  expect(await screen.findByText('Step 1 of 3')).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Report a fault', level: 3 })).toBeVisible();
  await user.click(button('Next'));
  await user.click(button('Next'));
  expect(screen.getByText('Follow the repair')).toBeVisible();
  await user.click(button('Get started'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  first.unmount();

  await renderApp(RESIDENT, { firstTime: true });
  await user.click(button('Send report')); // the form is ready: nothing is in the way
  expect(screen.queryByRole('dialog')).toBeNull();
  await user.click(button('How does it work?'));
  expect(await screen.findByText('Step 1 of 3')).toBeVisible();
});

it('shows a new manager only what they have not seen', async () => {
  const user = userEvent.setup();
  const before = await renderApp({ ...MANAGER, appAdminOf: [] }, { firstTime: true });
  await user.click(await screen.findByRole('button', { name: 'Skip' }));
  before.unmount();

  const after = await renderApp(MANAGER, { firstTime: true });
  expect(await screen.findByText('For managers: find the reports')).toBeVisible();
  expect(screen.getByText('Step 1 of 3')).toBeVisible();
  await user.click(button('Next'));
  await user.click(button('Next'));
  expect(screen.getByText('Mark it as handled')).toBeVisible();
  await user.click(button('Get started'));
  after.unmount();

  await renderApp(MANAGER, { firstTime: true });
  await user.click(button('How does it work?'));
  expect(await screen.findByText('Step 1 of 6')).toBeVisible();
});

it('says when the device blocks location although the site is allowed', async () => {
  const user = userEvent.setup();
  stubLocation('denied', 'granted');
  await renderApp(RESIDENT);
  await user.click(button('Add exact location'));
  expect(await screen.findByText(/Your device doesn't let the browser/)).toBeVisible();
});
