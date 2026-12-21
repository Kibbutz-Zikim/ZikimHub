import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it } from 'vitest';
import { createLocalDataBackend, resetSettingsCache, type DataBackend } from '@zikim/sdk';
import { TESTER, renderTour } from './renderTour';

// jsdom has no scrollIntoView; the kit's Select calls it when its list opens.
Element.prototype.scrollIntoView ??= () => {};

beforeEach(() => {
  localStorage.clear();
  resetSettingsCache();
});

async function openSaving(...args: Parameters<typeof renderTour>) {
  const user = userEvent.setup();
  await renderTour(...args);
  await user.click(screen.getByRole('button', { name: /Saving data/ }));
  return user;
}

const list = () => screen.findByRole('list');

it('starts empty, adds a private shape and removes it with undo', async () => {
  const user = await openSaving({ user: TESTER, data: createLocalDataBackend(TESTER.id) });
  expect(await screen.findByRole('heading', { name: 'The jar is empty' })).toBeVisible();

  await user.click(screen.getByRole('button', { name: /Heart/ }));
  await user.click(screen.getByRole('button', { name: /Purple/ }));
  await user.click(screen.getByRole('button', { name: /Only me/ }));
  await user.click(screen.getByRole('button', { name: 'Add to the jar' }));

  expect(await screen.findByText('✅ Added: Purple heart')).toBeVisible();
  const row = within(await list()).getByRole('listitem');
  expect(within(row).getByText('Purple heart')).toBeVisible();
  expect(within(row).getByText('Mine')).toBeVisible();
  expect(within(row).getByText(/Private/)).toBeVisible();
  expect(within(row).getByText('Tester One')).toBeVisible();
  expect(within(row).getByText('Just now')).toBeVisible();

  await user.click(within(row).getByRole('button', { name: /^Remove/ }));
  expect(await screen.findByRole('heading', { name: 'The jar is empty' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Put it back' }));
  expect(await within(await list()).findByText('Purple heart')).toBeVisible();
});

it("lists other people's shapes without a Remove button, and filters to mine", async () => {
  await createLocalDataBackend('u2').add(
    'sdk-tour',
    'tour-items',
    { shape: 'square', colour: 'green' },
    'members',
  );
  const data = createLocalDataBackend(TESTER.id);
  await data.add('sdk-tour', 'tour-items', { shape: 'circle', colour: 'red' }, 'members');
  const user = await openSaving({ user: TESTER, data });

  expect(await screen.findByText('2 shapes')).toBeVisible();
  const theirs = within(await list())
    .getAllByRole('listitem')
    .find((li) => within(li).queryByText('Green square'))!;
  expect(within(theirs).queryByRole('button', { name: /^Remove/ })).toBeNull();
  expect(within(theirs).queryByText('Mine')).toBeNull();

  await user.click(screen.getByRole('switch', { name: /Only mine/ }));
  expect(await screen.findByText('1 shape')).toBeVisible();
  expect(within(await list()).getByText('Red circle')).toBeVisible();
});

it('filters by colour with where, and offers to clear the filters', async () => {
  const data = createLocalDataBackend(TESTER.id);
  await data.add('sdk-tour', 'tour-items', { shape: 'circle', colour: 'red' }, 'members');
  const user = await openSaving({ user: TESTER, data });
  expect(await screen.findByText('1 shape')).toBeVisible();

  await user.click(screen.getByRole('combobox', { name: /Colour/ }));
  await user.click(await screen.findByRole('option', { name: 'Blue' }));
  expect(await screen.findByRole('heading', { name: 'No shapes match' })).toBeVisible();

  await user.click(screen.getByRole('button', { name: 'Show all shapes' }));
  expect(await screen.findByText('1 shape')).toBeVisible();
});

it('shows the error state and recovers with Try again', async () => {
  const local = createLocalDataBackend(TESTER.id);
  let failures = 1;
  const flaky: DataBackend = {
    ...local,
    list: (...args) =>
      failures-- > 0 ? Promise.reject(new Error('offline')) : local.list(...args),
  };
  const user = await openSaving({ user: TESTER, data: flaky });
  expect(await screen.findByRole('heading', { name: "We couldn't open the jar" })).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByRole('heading', { name: 'The jar is empty' })).toBeVisible();
});

it('works with sign-in off: records stay in the browser', async () => {
  const user = await openSaving();
  expect(await screen.findByText('Saved in this browser only')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Add to the jar' }));
  const row = await within(await screen.findByRole('list')).findByRole('listitem');
  expect(within(row).getByText('Blue circle')).toBeVisible();
  expect(within(row).getByText('you, in this browser')).toBeVisible();
});

it('says in words when adding fails', async () => {
  const user = await openSaving({ user: TESTER, data: createLocalDataBackend(TESTER.id) });
  await screen.findByRole('heading', { name: 'The jar is empty' });
  await user.click(screen.getByRole('switch', { name: /Pretend the connection is down/ }));
  expect(await screen.findByRole('heading', { name: "We couldn't open the jar" })).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Add to the jar' }));
  expect(await screen.findByText(/We couldn't add it/)).toBeVisible();
});

it('names the shape in Hebrew word order', async () => {
  const data = createLocalDataBackend(TESTER.id);
  await data.add('sdk-tour', 'tour-items', { shape: 'circle', colour: 'blue' }, 'members');
  const user = userEvent.setup();
  await renderTour({ locale: 'he', user: TESTER, data });
  await user.click(screen.getByRole('button', { name: /שמירת נתונים/ }));
  expect(await screen.findByText('עיגול כחול')).toBeVisible();
  expect(screen.getByText('צורה אחת')).toBeVisible();
});

it('places "Saving data" after "Loading, empty, error"', async () => {
  const user = userEvent.setup();
  await renderTour();
  await user.click(screen.getByRole('button', { name: /Loading, empty, error/ }));
  expect(screen.getByRole('button', { name: /Saving data →/ })).toBeVisible();
});
