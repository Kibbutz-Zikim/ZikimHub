# The app contract

Everything the hub expects from `apps/<slug>/`, and what it does for you in return.

## How the hub finds and runs your app

- At build time (and when `pnpm dev` starts), the hub reads every `apps/*/manifest.json`. An
  invalid manifest **fails the build** with a message naming the field. A folder without a
  manifest also fails.
- Apps whose `environments` don't include the current build are left out completely: their code
  isn't even bundled. `pnpm dev` and preview builds are `dev`; the residents' app is `prod`.
- Your app opens at `/apps/<slug>`. The hub loads your code and translations only when someone
  opens it, wraps it in an error boundary (a crash shows a friendly error, not a blank hub), and
  renders it below the hub header, inside the hub's theme, language, text size and contrast.
- Your app is shown only to the roles listed in `roles`.

## Folder layout

`pnpm new-app <slug>` creates all of this, working, in four languages.

```
apps/<slug>/
  manifest.json
  src/index.tsx            # default export: your root component
  src/...                  # any other files of yours
  src/shared-candidate/    # generic pieces you propose for the SDK (see SKILL.md)
  locales/he.json en.json es.json pt.json
  tests/*.test.ts(x)       # picked up by `pnpm test`
```

Apps don't have database tables or migrations: they save data with the SDK's record store
(`useCollection`, ADR 0015). Per-app tables may come later for apps that outgrow it.

## manifest.json

```json
{
  "slug": "library",
  "kind": "internal",
  "name": { "he": "הספרייה", "en": "Library", "es": "Biblioteca", "pt": "Biblioteca" },
  "description": {
    "he": "לשאול ולהחזיר ספרים",
    "en": "Borrow and return books",
    "es": "Pedir y devolver libros",
    "pt": "Pegar e devolver livros"
  },
  "icon": "📚",
  "sdkVersion": "0.3.0",
  "environments": ["dev"],
  "roles": ["member", "child"]
}
```

| Field           | Rule (checked at build time)                                                                                                     |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `slug`          | 2–31 characters: lower-case letters, digits, dashes; starts with a letter. **Must equal the folder name.** `people` is reserved. |
| `kind`          | `"internal"` (built here with the SDK) or `"external"` (just a tile that links to an `https://` `url`).                          |
| `name`          | Non-empty in `he`, `en`, `es` and `pt`. Short: it's the tile label (aim for 2–3 words).                                          |
| `description`   | Non-empty in all four languages. One short line shown under the name on the tile.                                                |
| `icon`          | One emoji.                                                                                                                       |
| `sdkVersion`    | The `SDK_VERSION` you built against, e.g. `"0.3.0"`.                                                                             |
| `environments`  | Non-empty: `["dev"]` while building or for demos; `["dev", "prod"]` once it's ready for residents.                               |
| `roles`         | Non-empty: `"member"` for adults; add `"child"` only if the app is suitable for children.                                        |
| `developerOnly` | Optional. `true` shows the app only in developer mode. **Leave it out**, or others won't see your tile.                          |
| `url`           | Only for `kind: "external"`; must start with `https://`.                                                                         |

Restart `pnpm dev` after creating a folder or changing `environments`.

## No package.json

Apps have no `package.json`: `@zikim/sdk`, `@zikim/ui` and `react` come from the repo root. Don't add
one, and don't run `pnpm add`. It would change the shared `pnpm-lock.yaml`, which fails the pull
request checks and collides with everyone else's. Anything you need from outside goes through an SDK
proposal.

## src/index.tsx

```tsx
import { useAppT } from '@zikim/sdk';
import { Page, PageHeader, StateMessage } from '@zikim/ui';

export default function LibraryApp() {
  const { t } = useAppT();
  return (
    <Page>
      <PageHeader title={t('title')} description={t('subtitle')} />
      <StateMessage icon="📚" title={t('empty.title')} message={t('empty.message')} />
    </Page>
  );
}
```

- The default export is rendered with no props. Get what you need from SDK hooks.
- Don't render your own page chrome (top bar, settings, language switcher): the hub does that.
- Don't set the document title, `<html dir>`, fonts or global CSS; the hub owns them.

## Allowed imports

| Allowed                   | Not allowed (lint error)                                  |
| ------------------------- | --------------------------------------------------------- |
| Your own files (relative) | `@mantine/*`: use the same component from `@zikim/ui`     |
| `@zikim/sdk`, `@zikim/ui` | `react-router`: switch views with state or `Tabs`         |
| `react`                   | `@supabase/*` or any database or auth client              |
|                           | Anything from `hub/`, `packages/` or another app's folder |

If lint rejects an import, the message says what to use instead.
