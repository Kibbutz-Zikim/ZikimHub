---
name: zikim-app
description: How to build, change, test and submit a sub-app for ZikimHub, the Kibbutz Zikim community app, during and after the hackathon. Use this skill whenever you create or work on anything under `apps/` in this repo (a new app, a feature, translations, tests, a manifest), when the user says they are a hackathon participant or wants to "make an app", "add my project", "plug into the hub" or "use the SDK", or when you need to know what `@zikim/sdk` and `@zikim/ui` offer. Use it even if the user only describes their idea ("a library app for the kibbutz") without mentioning the hub.
---

# Building a ZikimHub sub-app

ZikimHub is one installable app for the residents of Kibbutz Zikim. Each hackathon project is a
**sub-app**: a folder under `apps/<slug>/` that the hub discovers, shows as a tile on its home screen
and opens inside its own frame (header, settings, language, text size, contrast). You build only
your folder; the hub gives you everything else through two packages: `@zikim/sdk` (data about the
app, language, settings, formatting) and `@zikim/ui` (the accessible, right-to-left-ready component
kit).

Residents range from young children to seniors, in Hebrew (default, right-to-left), English,
Spanish and Portuguese. That is why the rules below exist: they are what lets 14 independent apps
feel like one app that everyone can use.

## The contract in 10 lines

```
apps/<slug>/
  manifest.json        # name, icon, who sees it (checked at build time)
  src/index.tsx        # export default function MyApp() { ... }
  locales/he.json      # your app's texts; also en.json, es.json, pt.json with the same keys
  tests/*.test.tsx     # optional but recommended (Vitest + Testing Library)
```

- **Imports:** only your own files, `@zikim/sdk`, `@zikim/ui` and `react`. Not Mantine, not a
  router, not a database client, not other apps. Lint enforces this.
- **No hard-coded text** in JSX: every string goes through `t()` from `useAppT()`. Lint enforces this.
- **Same keys in all four `locales/*.json`.** The translation check enforces this.
- **URL:** your app lives at `/apps/<slug>`. The hub header always links back home, so don't build
  your own "back to home" button.

Full details (manifest fields, validation rules, what the hub does for you):
`references/app-contract.md`.

## Workflow

1. **Read before you build.** Check `packages/sdk/CATALOG.md` for what already exists, and the
   entries in `packages/sdk/CHANGELOG.md` newer than your manifest's `sdkVersion`. Never rebuild
   something the catalog lists.
2. **Create or open your folder.** For a new app, run (from the repo root):

   ```
   pnpm new-app library --en "Library" --he "הספרייה" --es "Biblioteca" --pt "Biblioteca" --icon 📚
   ```

   It creates a working app: add, list and remove records, all four languages, every state, and
   tests. Replace its content with your idea. `apps/sdk-tour` shows every SDK and kit feature with
   copyable code. Then **restart `pnpm dev`** so the hub discovers the folder, and sign in with a
   test account (`references/testing-and-preview.md`).

3. **Build the screens** with `@zikim/ui` and follow the `zikim-ui-ux` skill in this repo for every
   visual and text decision (it covers layout, states, all ages, writing, RTL).
4. **Write every text in all four languages** as you go, not at the end:
   `references/translations.md`.
5. **Save data with `useCollection` / `useRecords`** (no SQL). Put collection names and record
   types in one module (`src/data.ts`) so the rest of the app stays simple. If only your app's admins
   should write something (prices, purchases, results), start its collection name with `admin-`.
6. **Check it like a resident would** and run the checks: `references/testing-and-preview.md`.
7. **Submit:** work on a branch named after your app, open a pull request that says what the app does and how you checked it
   (languages, text sizes, contrast). Only change files inside `apps/<slug>/`. If you need something from the hub, see
   "Needing something the SDK doesn't have" below.

## What the SDK and kit give you today

| Need                                  | Use                                                                                                                      |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Your texts, with plurals              | `const { t } = useAppT();` then `t('posts', { count })`                                                                  |
| Dates, times, numbers, "in 3 days"    | `const format = useFormat();` `format.date(d)`, `format.time(d)`, `format.number(n, opts)`, `format.relative(-2, 'day')` |
| Current language, text size, contrast | `const { locale, textSize, contrast } = useSettings();`                                                                  |
| Text direction for a language         | `directionOf(locale)` → `'rtl' \| 'ltr'`                                                                                 |
| Your manifest and URL path            | `const { manifest, basePath } = useApp();`                                                                               |
| Who is signed in (no email, ever)     | `const me = useCurrentUser();` → `me?.displayName`, `me?.roles`, `me?.isAppAdmin` (null when sign-in is off)             |
| Saving and sharing data (no SQL)      | `useCollection('items').add({ … })`, `useRecords('items')` → `{ status, records, reload }`                               |
| Page structure                        | `Page`, `PageHeader`, `Hero`, `Section`, `StateMessage` (empty, error), `Skeleton` (loading)                             |
| Choices and tiles                     | `OptionCard`, `AppTile`, `IconBubble`                                                                                    |
| Standard controls                     | `Button`, `TextInput`, `Textarea`, `NumberInput`, `Select`, `Checkbox`, `Radio`, `Switch`, `Tabs`, `Modal`, `Table`…     |

The complete list with examples is `packages/sdk/CATALOG.md`.

## Not available yet: plan around it

Sign-in and saving data work today. For anything in this table, **do not** add your own
backend, login, database client or analytics; they would bypass the residents' privacy protections
and can't be merged.

| Not yet                                                  | Do this meanwhile                                                                                                                                                 |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Navigation inside your app                               | Switch views with React state or `Tabs`. No router.                                                                                                               |
| Calling someone about a booking or sign-up               | `usePhoneNumbers()`, for your app's admins only. Optional for people, so never require it, ask for it or save it                                                  |
| Something that costs money                               | `me?.canBeCharged`, and `useChargeNumbers()` for the organizer's list, or `useChargeablePeople()` when staff pick the person. Read `references/charging.md` first |
| Images and uploads, notifications, maps, online payments | Leave them out, or use emoji and text. The app never takes payments itself.                                                                                       |

Details and the expected shape of the coming APIs: `references/not-yet.md`.

## Needing something the SDK doesn't have

If a capability would help two or more apps (a date picker, image upload, a QR scanner):

1. Build the smallest version inside your app under `apps/<slug>/src/shared-candidate/`, behind a
   clean interface, so the hub can later move it into the SDK.
2. Open a GitHub issue with the **"SDK proposal"** form (New issue → SDK proposal): what it does, the API, which
   other apps could use it, and where your version lives.
3. Never edit `packages/`, `hub/` or other apps in your pull request; the hub team promotes accepted
   proposals.

## Definition of done

- `pnpm run check` is green (formatting, lint, types, translations, tests, build).
- You looked at your app at phone size (375×812) in **Hebrew** and **Portuguese**, at **extra-large
  text** and in **high contrast**, and every screen has loading, empty and error states.
- No personal data anywhere: fake names only in demo data, tests and screenshots.
- `manifest.json` has the `sdkVersion` you built against (the value of `SDK_VERSION`).

## Common mistakes

- Importing from `@mantine/core`, `react-router` or another app: import from `@zikim/ui` and keep
  views in state.
- Writing a Hebrew-only or English-only string in JSX, or a key that exists in one language file only.
- Formatting a date or number by hand (`toLocaleDateString`, string concatenation): use `useFormat()`.
- Using `left`/`right` CSS or `marginLeft`: use logical start/end props so Hebrew mirrors correctly.
- Icon-only buttons or buttons smaller than the theme default: keep the default size and a visible label.
- Showing user-written text without `dir="auto"`: a Hebrew post inside an English screen must still
  read right-to-left.

## Reference files

| File                                | Read when                                                               |
| ----------------------------------- | ----------------------------------------------------------------------- |
| `references/app-contract.md`        | Creating an app, editing the manifest, or a build error about apps      |
| `references/translations.md`        | Writing any text, plurals, or a translation-check error                 |
| `references/testing-and-preview.md` | Running the app, writing tests, checking screens, running the checks    |
| `references/not-yet.md`             | You need users, data, navigation, images or anything not in the SDK yet |
| `packages/sdk/CATALOG.md`           | Before building anything generic                                        |
| `packages/sdk/CHANGELOG.md`         | Starting work on an app, or after updating the repo                     |
| `.claude/skills/zikim-ui-ux/`       | Any visual, layout, state or wording decision                           |
