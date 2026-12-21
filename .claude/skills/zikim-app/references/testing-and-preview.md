# Running, checking and testing your app

## Run it

```
pnpm dev            # the hub with all dev apps at http://localhost:5173
```

Open `http://localhost:5173/apps/<slug>`. Edits reload instantly. Restart `pnpm dev` after adding a
new app folder or changing `environments` in the manifest. Run only one dev server; it has to be
on port 5173.

## Look at it like a resident

Check at phone size (375×812, the browser's device toolbar) and on a desktop width. Switch
language, text size and contrast on the hub's **Settings** screen (the button in the header). These
combinations catch most problems:

1. **Hebrew:** reads right-to-left, arrows point the right way, nothing is mirrored that shouldn't be.
2. **Portuguese at extra-large text:** the longest language at the biggest size. Nothing cut off,
   overlapping or scrolling sideways.
3. **High contrast:** everything is still visible and outlined.
4. **Keyboard only:** Tab reaches every control, and focus is visible.
5. **Every state:** loading, empty, error and full, not just the happy path.

The full checklist is `references/review-checklist.md` in the `zikim-ui-ux` skill.

If you take screenshots by script, settings are in `localStorage` under `zikim.settings.v1`, e.g.
`{"locale":"pt","textSize":"xlarge","contrast":"high"}`. Set it, then reload.

## The checks (what CI runs on your pull request)

```
pnpm run check                      # formatting, lint, types, translations, tests, both builds
npx prettier --write apps/<slug>    # fixes formatting in your folder only
```

Run it before every push. It builds both the residents' (prod) version and the dev version, so a
dev-only app is built too. If formatting fails, fix your folder with the prettier line above
(`pnpm format` would reformat the whole repo, touching files outside your folder).

## Tests

Tests go in `apps/<slug>/tests/` and run with `pnpm test` (Vitest, jsdom, Testing Library). Test
your logic in plain `.test.ts` files first; it's the cheapest win.

To render your app in a test, wrap it in the same providers the hub uses. There's no SDK helper for
this yet, so copy this template:

```tsx
import { act, render, screen } from '@testing-library/react';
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
import MyApp from '../src/index';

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
          <MyApp />
        </AppContext.Provider>
      </ZikimProvider>,
    );
  });
}

beforeEach(() => resetSettingsCache());

it('shows the title in Hebrew', async () => {
  await renderApp('he');
  expect(await screen.findByRole('heading', { name: 'הספרייה' })).toBeVisible();
});
```

Find elements by role and visible name (`getByRole('button', { name: 'לשמור' })`), the way a
resident or screen reader would, not by CSS class. A full example is `apps/sdk-tour/tests/app.test.tsx`.
