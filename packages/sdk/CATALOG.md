# SDK and UI kit catalog

Everything a sub-app can use, with an example. **Check here before building anything generic**
(ADR 0012). If something you need is missing, see "Needing something the SDK doesn't have" in the
`zikim-app` skill.

Current version: **SDK 0.11.0**. Changes: [CHANGELOG.md](CHANGELOG.md).

## `@zikim/sdk`

### App

| Export           | What it does                                         | Example                                       |
| ---------------- | ---------------------------------------------------- | --------------------------------------------- |
| `useApp()`       | Your manifest and the app's URL path.                | `const { manifest, basePath } = useApp();`    |
| `AppManifest`    | Type of `manifest.json`.                             | `manifest as AppManifest`                     |
| `HubRole`        | `'member' \| 'child'`.                               | `manifest.roles.includes('child')`            |
| `HubEnvironment` | `'dev' \| 'prod'`.                                   |                                               |
| `SDK_VERSION`    | The SDK version string, for `manifest.sdkVersion`.   | `SDK_VERSION // "0.11.0"`                     |
| `AppContext`     | For tests only: provides `useApp()` outside the hub. | See the `zikim-app` skill, testing reference. |

### The signed-in person

| Export                   | What it does                                                                                                                                                                               | Example                                                                                                                                  |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `useCurrentUser()`       | `{ id, displayName, avatarUrl, roles, isAppAdmin, canBeCharged, seesChargeNumbers, hasPhone }`, or `null` when sign-in is off. Never an email or the phone number itself.                  | `const me = useCurrentUser(); me?.isAppAdmin && <AdminTools />`                                                                          |
| `CurrentUser`            | Type of the value above.                                                                                                                                                                   |                                                                                                                                          |
| `UserContext`, `HubUser` | For tests only: provide a fake signed-in person. `useCurrentUser()` turns it into `roles: [kind]` and `isAppAdmin: isHubAdmin \|\| appAdminOf.includes(<your slug>)` (needs `AppContext`). | `<UserContext.Provider value={{ id: 'u1', displayName: 'Tester', avatarUrl: null, kind: 'member', isHubAdmin: false, appAdminOf: [] }}>` |

### Calling someone (ADR 0020)

Adults can add a phone number in their hub profile. It is optional.

| Export                     | What it does                                                                                                                                                                                                                                                                                   |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `me?.hasPhone`             | From `useCurrentUser()`: whether this person added a number, so you can suggest adding one in their profile.                                                                                                                                                                                   |
| `usePhoneNumbers(userIds)` | `{ status, phones, reload }`, for your app's admins and hub admins. `phones` maps a person's ID (a record's `ownerId`) to their number, as text. `status` is `loading`, `ready`, `error` or `notAllowed`. Only people with a record in your app are included, and only if they added a number. |

```tsx
const { phones } = usePhoneNumbers(bookings.map((b) => b.ownerId ?? ''));
const phone = phones[booking.ownerId ?? '']; // undefined: "No phone number"
```

- **Your app must work without a number.** Never make it a condition for booking or signing up.
- **Never ask people to type a number in your app, and never save one in a record.** Look it up when you
  show it.
- **In tests**, set `hasPhone` or `appAdminOf: ['your-slug']` on the fake `UserContext` user. The local data
  backend returns fake numbers.

### Charging someone's kibbutz account (ADR 0018)

The app never charges anyone. It collects who agreed to pay, and someone with permission charges them
outside the app, using their charge numbers.

| Export                      | What it does                                                                                                                                                                                                                                                                    |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `me?.canBeCharged`          | From `useCurrentUser()`: whether this person has charge approval. Your app decides what happens without it; say what the alternative is, such as paying in cash.                                                                                                                |
| `me?.seesChargeNumbers`     | Whether this person may see charge numbers. Not the same as `isAppAdmin`: a hub admin gives each one separately.                                                                                                                                                                |
| `useChargeNumbers(userIds)` | `{ status, numbers, reload }`. `numbers` maps a person's ID (a record's `ownerId`) to their number, as text. `status` is `loading`, `ready`, `error` or `notAllowed`. People without approval are missing from `numbers`.                                                       |
| `useChargeablePeople()`     | `{ status, people, reload }`: everyone with charge approval, sorted by name, for staff who pick a person. Each is a `ChargeablePerson`: `{ id, displayName, avatarEmoji, chargeNumber }`. Same `status` and same permission as `useChargeNumbers`. Not a list of all residents. |

```tsx
const { numbers, status } = useChargeNumbers(signups.map((s) => s.ownerId ?? ''));
```

- **Never save a number in a record** or ask people to type theirs. Look it up when you show the list.
- **Ask before anyone commits to paying:** show what it is and how much, with a clear "Yes" button.
- A full example is in the `zikim-app` skill, `references/charging.md`.
- **In tests**, set `canBeCharged` or `seesChargeNumbers` on the fake `UserContext` user. The local data
  backend returns made-up numbers and five made-up people.

### Saving and sharing data (ADR 0015)

Records are JSON objects (up to about 16 KB) in named collections of your app. No SQL, no setup.

```tsx
type Shape = { kind: string; colour: string }; // a `type`, not an `interface` (see below)

const shapes = useCollection<Shape>('shapes'); // call hooks at the top of your component
const { status, records, reload } = useRecords<Shape>('shapes', { order: 'newest' });

async function addCircle() {
  await shapes.add({ kind: 'circle', colour: 'blue' }); // shared with all members
  reload(); // useRecords doesn't refresh by itself
}
```

| Export                                    | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `useCollection<T>(name)`                  | `list(options)`, `get(id)`, `add(data, { visibility })`, `update(id, data)`, `remove(id)`; all async. `update` and `remove` throw if the record isn't there or isn't yours to change (unless you're an app admin).                                                                                                                                                                                                                                           |
| `useRecords<T>(name, options)`            | Loads a list: `{ status, records, reload }`, with `status` `loading`, `ready` or `error`. Call `reload()` after `add`, `update` or `remove`, and from your error message's "Try again"; other people's changes also appear on reload. While reloading, `records` keeps the previous list, so show a skeleton only when it's empty (and only after ~300 ms, which `useRecords` doesn't do for you). `options` is compared by value: an inline object is fine. |
| `ListOptions`                             | `mine: true` (only yours), `where` (data contains these values, e.g. `{ colour: 'blue' }`; arrays match if they contain the listed items), `order` (`'newest'` default, or `'oldest'`), `limit` (default 100, max 500; more than that is cut off).                                                                                                                                                                                                           |
| `AppRecord<T>`                            | `id`, `data`, `ownerId`, `ownerName`, `isMine`, `visibility`, `createdAt`, `updatedAt`. Dates are ISO strings: `new Date(record.createdAt)`. `ownerName` is null for a former member (deleted account).                                                                                                                                                                                                                                                      |
| `Visibility`                              | `'members'` (everyone signed in reads it, the default) or `'private'` (only the owner and your app's admins).                                                                                                                                                                                                                                                                                                                                                |
| `DataContext`, `createLocalDataBackend()` | For tests: `createLocalDataBackend(id, displayName)` keeps records in memory/localStorage. Use the same `id` as your fake `UserContext` user, so `isMine` is right, and clear `localStorage` in `beforeEach`.                                                                                                                                                                                                                                                |

Rules and good habits:

- **Record types must be `type` aliases**, e.g. `type Shape = { kind: string }`. An `interface` fails
  TypeScript's check against `Record<string, unknown>` (error TS2344).
- **Collection names:** lower-case letters, digits, `-` or `_`, starting with a letter (up to 41
  characters), e.g. `'shapes'`, `'my-items'`. Anything else throws while rendering.
- **Records only your app's admins may write:** start the name with `admin-`, e.g. `'admin-prices'`.
  For anyone else `add`, `update` and `remove` fail, even on a record they own (ADR 0019). In every other
  collection anyone signed in can add a record, even if your app hides the button, so use `admin-` for
  prices, purchases and results. Who can read them still depends on `visibility`.
- **Show "Change" and "Remove" only when you may:** `record.isMine || me?.isAppAdmin`
  (`me = useCurrentUser()`).
- **Without sign-in** (tests, the public showcase) records stay in this browser, and `ownerName` is
  your own name on your records.
- **Never store secrets or contact details** in records: any app the person uses could read what
  they can read.
- To see your error states, test with a backend whose calls fail (see the SDK tour's tests), or turn
  the browser offline.

### Translations

| Export                        | What it does                                                                                            | Example                                                                         |
| ----------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `useAppT()`                   | `t()` for your app's texts (`locales/*.json`, namespace `app.<slug>`). Pass `lng` for another language. | `const { t } = useAppT(); t('replies', { count })`, `t('title', { lng: 'pt' })` |
| `createI18n`, `loadNamespace` | For tests only: set up translations like the hub does.                                                  | See the testing reference.                                                      |

### Language, settings, direction

| Export                    | What it does                                                           | Example                                       |
| ------------------------- | ---------------------------------------------------------------------- | --------------------------------------------- |
| `useSettings()`           | The resident's language, text size and contrast; re-renders on change. | `const { locale, textSize } = useSettings();` |
| `updateSettings(patch)`   | Change a setting (rarely needed; the hub has a Settings screen).       | `updateSettings({ locale: 'en' })`            |
| `Locale`                  | Type: `'he' \| 'en' \| 'es' \| 'pt'`.                                  |                                               |
| `SUPPORTED_LOCALES`       | `['he', 'en', 'es', 'pt']`.                                            |                                               |
| `DEFAULT_LOCALE`          | `'he'`.                                                                |                                               |
| `LOCALE_NATIVE_NAMES`     | Each language's name in its own script.                                | `LOCALE_NATIVE_NAMES.pt // "Português"`       |
| `directionOf(locale)`     | `'rtl'` or `'ltr'`.                                                    | `dir={directionOf(locale)}`                   |
| `TEXT_SIZES`, `CONTRASTS` | The setting values: `normal/large/xlarge`, `normal/high`.              |                                               |
| `resetSettingsCache()`    | For tests only: re-read settings from storage.                         | `beforeEach(() => resetSettingsCache())`      |

### Formatting

`const format = useFormat();` formats in the resident's language. Never format by hand.

| Method                           | Example                                                              | Hebrew result (example) |
| -------------------------------- | -------------------------------------------------------------------- | ----------------------- |
| `format.date(value, options?)`   | `format.date(d, { weekday: 'long', day: 'numeric', month: 'long' })` | "יום שני, 21 בדצמבר"    |
| `format.time(value, options?)`   | `format.time(d)`                                                     | "18:30"                 |
| `format.number(value, options?)` | `format.number(12.5, { style: 'unit', unit: 'kilometer' })`          | "12.5 ק״מ"              |
| `format.relative(value, unit)`   | `format.relative(3, 'day')`                                          | "בעוד 3 ימים"           |

Options are the standard `Intl.DateTimeFormat` / `Intl.NumberFormat` options.
Outside a component, or for a language other than the reader's: `formatRelative(locale, value, unit)`.

## `@zikim/ui`

Import every component from `@zikim/ui`, never from `@mantine/*`: the hub sets their defaults
(sizes, radius, contrast). Follow the `zikim-ui-ux` skill for how to use them.

### ZikimHub components

Each screen has exactly one main heading (h1): use **either** `PageHeader` **or** `Hero` at the top,
not both. `Section` and `StateMessage` titles are h2.

| Component      | Props                                                                                                             | Heading | Use it for                                                                                                                                                                                                                                                                                                   |
| -------------- | ----------------------------------------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Page`         | `children`                                                                                                        |         | The outer wrapper of every screen (width, spacing).                                                                                                                                                                                                                                                          |
| `PageHeader`   | `title`, `description?`, `onBack?`, `backLabel?`                                                                  | h1      | A screen's title; `onBack` adds a labelled back button.                                                                                                                                                                                                                                                      |
| `Hero`         | `title`, `subtitle?`, `children?`                                                                                 | h1      | A friendly coloured band at the top of a main screen.                                                                                                                                                                                                                                                        |
| `Section`      | `title`, `description?`, `icon?` (emoji), `titleId?`, `children`                                                  | h2      | A titled card for grouping content.                                                                                                                                                                                                                                                                          |
| `OptionCard`   | `selected`, `onClick`, `children`, `lang?`                                                                        |         | A big selectable card for choices; better than small radios.                                                                                                                                                                                                                                                 |
| `AppTile`      | `icon` (emoji), `label`, `description?`, `onClick`                                                                |         | A large tappable tile, e.g. a menu of your app's areas.                                                                                                                                                                                                                                                      |
| `IconBubble`   | `children` (emoji), `size?` (`md`/`lg`/`xl`), `color?` (`sand`/`sea`/`sunset`)                                    |         | An emoji on a soft tinted circle.                                                                                                                                                                                                                                                                            |
| `Avatar`       | `name`, `seed?` (the person's id, for a stable colour), `src?`, `emoji?`, `size?` (`sm`/`md`/`lg`/`xl`), `label?` |         | A person's picture: photo, emoji or initials. `<Avatar name={me.displayName} seed={me.id} src={me.avatarUrl} emoji={me.avatarEmoji} />`                                                                                                                                                                      |
| `UserText`     | `children` (the text), `lang?` (language it was written in, if saved), `fz?`                                      |         | **Anything a resident wrote.** Shown as written, in its original language, whatever the reader's settings, with `dir="auto"`. Where the device can translate on its own, a small "Translate / Show original" button appears below; nothing is sent to any service. `<UserText>{record.data.text}</UserText>` |
| `StateMessage` | `title`, `icon?`, `message?`, `action?: { label, onClick }`                                                       | h2      | Empty and error states.                                                                                                                                                                                                                                                                                      |

Example: `<StateMessage icon="🍋" title={t('empty.title')} action={{ label: t('add'), onClick: add }} />`

### Standard building blocks

Layout: `Box`, `Container`, `Stack`, `Group`, `Grid`, `SimpleGrid`, `Center`, `Divider`, `Paper`, `Card`.
Text: `Title`, `Text`, `Anchor`, `List`, `Badge`.
Actions and inputs: `Button`, `TextInput`, `Textarea`, `NumberInput`, `Select`, `Checkbox`,
`Radio`, `Switch`, `SegmentedControl` (for a few short choices).
`NumberInput` gives `''` or `'-'` while someone types: keep that value in state
(`useState<number | string>`) and convert it where you use it (`Number(value) || 0`).
Feedback and structure: `Alert`, `Loader`, `Skeleton`, `Modal` (its × already says "Close", translated; about 620 px wide on a computer, `size` changes it), `Tabs`, `Table`, `Image`.

Not available yet: icons, Chip, Menu, toast notifications, Accordion, date picker, image
picker. Also not yet in the SDK: navigation, uploads, notifications.
See the `zikim-app` skill's `not-yet` reference for what to do meanwhile.
