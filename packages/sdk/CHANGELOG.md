# SDK changelog

Written for the agents and people who build sub-apps (ADR 0012). Each entry says what changed, how
to update your app, and gives an example. Before working on an app, read every entry newer than
its `manifest.json` `sdkVersion`, then set `sdkVersion` to the newest version.

## 0.11.0 (2026-12-24)

For apps whose admins need to call someone, such as whoever manages the clubhouse bookings.

- **New: an optional phone number in the hub profile.** Adults add, change and remove their own.
- **New: `usePhoneNumbers(userIds)`** gives your app's admins (and hub admins) the numbers of people
  who have a record in your app. Everyone else gets `status: 'notAllowed'`. The database enforces it.
- **New: `me.hasPhone`** says whether the signed-in person added a number, never the number itself.

```tsx
const { phones } = usePhoneNumbers(bookings.map((b) => b.ownerId ?? ''));
phones[booking.ownerId ?? '']; // '0500000000', or undefined if they haven't added one
```

How to update: nothing to do, unless your app asks people for a phone number. Then remove that field, stop
saving numbers in records, and use `usePhoneNumbers()` on the admins' screen. The number is optional, so
your app must work without one. See ADR 0020.

## 0.10.0 (2026-12-24)

For apps with records people must be able to trust, such as prices or purchases.

- **New: admin-only collections.** Start a collection's name with `admin-`, and only your app's admins
  (and hub admins) can add, change or remove its records. The database enforces it, so nobody can get
  around it. Reading works as before.

```tsx
const prices = useCollection<Price>('admin-prices');
await prices.add({ item: 'Lemonade', price: 10 }); // fails for anyone who isn't an app admin
```

How to update: nothing to do, unless your app has records that only its admins should write. Then rename
that collection to start with `admin-`. Records saved under the old name stay there, so add them again. In
tests, give the fake `UserContext` user `appAdminOf: ['your-slug']`.

## 0.9.0 (2026-12-24)

For apps where staff pick who to charge, such as a bartender adding a drink to someone's tab.

- **New: `useChargeablePeople()`** lists everyone with charge approval: `id`, `displayName`,
  `avatarEmoji` and `chargeNumber`. Only hub admins and people allowed to see charge numbers get it;
  everyone else gets `status: 'notAllowed'`. It isn't a list of all residents.

How to update: nothing to do, unless your staff choose people. Then see "When staff pick the person" in
the `zikim-app` skill, `references/charging.md`.

## 0.8.1 (2026-12-24)

Fixes in the kit. Your app gets them without any change:

- **`SegmentedControl`** no longer cuts off long labels: options that don't fit in one row move to the
  next. Each option is now at least 48 px high.
- **`OptionCard`** labels stay clear of the edge in two columns on a phone at extra-large text.
- **High contrast:** `Alert`, `Skeleton`, `SegmentedControl` and a switched-off or disabled `Switch` are
  now clearly visible.

How to update: nothing to do. If you added your own workaround for one of these, you can remove it.

## 0.8.0 (2026-12-24)

For apps where something costs money. The app still never charges anyone: it makes a list, and someone
does the charging outside the app.

- **`useCurrentUser()`** now also has `canBeCharged` (this person has charge approval) and
  `seesChargeNumbers` (this person may see charge numbers).
- **New: `useChargeNumbers(userIds)`** gives the charge numbers of the people on your list, to those few
  only. Everyone else gets `status: 'notAllowed'`.
- **App admins** are now chosen in the hub's People app, once your app is part of the hub.
- **`Modal`** is wider on computers (about 620 px). To keep the old width, pass `size="md"`.

How to update: nothing to do if your app is free to use. Otherwise see `references/charging.md` in the
`zikim-app` skill. Remove any field where people type in their own number.

## 0.7.0 (2026-12-23)

Fixes in the kit and the SDK. Your app gets them without any change:

- **`Badge`** shows text as you wrote it, no longer in capitals.
- **`Modal`**'s close button now says "Close" in the reader's language and is 48 px high.
- **`AppTile`** breaks long words inside the tile at large text sizes.
- **`NumberInput`** shows negative numbers correctly in Hebrew ("-2", not "2-").
- **`format.relative`** in Hebrew no longer adds a digit: "לפני שעה", not "לפני שעה (1)".
- **New:** `formatRelative(locale, value, unit)`, the same text for a language you choose.

How to update: nothing to do. You can remove these workarounds: `tt="none"` on a `Badge`, an
`aria-label` in a `Modal`'s `closeButtonProps`, and `dir="ltr"` on a `NumberInput`. To word the close button
differently, pass `closeButtonProps={{ children: t('…') }}`.

## 0.6.0 (2026-12-23)

- **New manifest field: `developerOnly`** (optional). `true` hides the app from everyone except
  people marked as developers who turned on **developer mode** in Settings. The SDK tour and the
  hub's test app use it.
- **Reserved slug:** `people` belongs to the hub's own screen for managing who can sign in.

How to update: nothing to do. **Leave `developerOnly` out of your own app**, or residents and the
other participants won't see its tile. To open the SDK tour: Settings → Developer mode.

## 0.5.0 (2026-12-21)

- **New in the kit: `UserText`** for anything a resident wrote (posts, comments, descriptions). It
  always shows the original language, whatever the reader's settings, and right-to-left or
  left-to-right as the text needs. Where the device can translate on its own (currently mostly
  Chrome and Edge on computers), a small "Translate to …" / "Show original" button appears below.
  Translation runs on the device: free, and the text is never sent anywhere. Elsewhere, no button.

How to update: replace `<Text dir="auto">{userWritten}</Text>` with
`<UserText>{userWritten}</UserText>`. If you know the language it was written in (for example you
saved the writer's `useSettings().locale` with the record), pass `lang`. Set `"sdkVersion": "0.5.0"`.

## 0.4.0 (2026-12-21)

- **New in the kit: `Avatar`** shows a person's photo, chosen emoji, or initials on a colour that
  stays the same for them: `<Avatar name={me.displayName} seed={me.id} src={me.avatarUrl}
emoji={me.avatarEmoji} />`.
- **`useCurrentUser()`** now also has `avatarEmoji`. `avatarUrl` is a short-lived link to the
  person's photo (adults only; children never have photos).
- **Hub:** a profile page (picture, roles, sign out here or everywhere), reached from the "Me"
  button in the header. People can't change their own display name: the community team sets it,
  so `displayName` reliably identifies the person.
- **Kit:** buttons wrap long labels instead of cutting them off.

How to update: nothing breaks. Use `Avatar` wherever you show the current person. Set
`"sdkVersion": "0.4.0"`.

## 0.3.0 (2026-12-21)

- **New: saving and sharing data** (ADR 0015). No SQL: records are JSON objects in named
  collections of your app.
  - `useCollection<T>(name)` → `list(options)`, `get(id)`, `add(data, { visibility })`,
    `update(id, data)`, `remove(id)`.
  - `useRecords<T>(name, options)` → `{ status: 'loading' | 'ready' | 'error', records, reload }`,
    the easy way to show a list without lint trouble.
  - Each record has `id`, `data`, `ownerId`, `ownerName`, `isMine`, `visibility`, `createdAt`,
    `updatedAt`. `visibility` is `members` (everyone signed in can read) or `private` (only the
    owner and your app's admins). Only the owner or an app admin can change or remove a record.
  - Without sign-in (tests, the public showcase) records stay in the browser, so your app works
    the same.
- **For tests:** `DataContext` and `createLocalDataBackend()`.

- Declare record data with `type X = { … }`, not `interface` (it must fit `Record<string, unknown>`).
  Details and habits: `CATALOG.md`, "Saving and sharing data".

How to update: move the data in your `src/data.ts` stand-in to `useCollection`, and replace
hand-written loading effects with `useRecords`. Set `"sdkVersion": "0.3.0"`.

```tsx
const fruit = useCollection<{ name: string }>('fruit');
const { status, records, reload } = useRecords<{ name: string }>('fruit');
async function addApple() {
  await fruit.add({ name: 'apple' });
  reload();
}
```

## 0.2.0 (2026-12-21)

- **New: `useCurrentUser()`** returns the signed-in person, `{ id, displayName, avatarUrl, roles,
isAppAdmin }`, or `null` when sign-in is off (tests, the public showcase). It never contains an
  email or phone number (ADR 0007). `isAppAdmin` is true for your app's own admins and for hub
  admins.
- **New, for tests:** `UserContext` and the `HubUser` type, to render your app as a given person.
- **Hub:** residents now sign in with a one-time email code; only allowlisted emails get in.
  Children see only apps whose manifest `roles` include `child`.

How to update: replace any fake "current user" in your `src/data.ts` with `useCurrentUser()` and
handle `null`. Set `"sdkVersion": "0.2.0"` in your manifest.

```tsx
const me = useCurrentUser();
return <Text>{me ? t('hello', { name: me.displayName }) : t('helloGuest')}</Text>;
```

## 0.1.0 (2026-12-20)

The first version, for building sub-apps before sign-in and data are available.

- **App:** `useApp()` (manifest, `basePath`), `SDK_VERSION`, the `AppManifest`, `HubRole` and
  `HubEnvironment` types.
- **Translations:** `useAppT()` for the app's own `locales/*.json` under the namespace `app.<slug>`,
  with plurals (Hebrew needs `_one`, `_two`, `_other`).
- **Settings:** `useSettings()`, `updateSettings()`, `SUPPORTED_LOCALES`, `DEFAULT_LOCALE`,
  `LOCALE_NATIVE_NAMES`, `directionOf()`, `TEXT_SIZES`, `CONTRASTS`.
- **Formatting:** `useFormat()` with `date`, `time`, `number` and `relative`.
- **UI kit:** `Page`, `PageHeader`, `Hero`, `Section`, `OptionCard`, `AppTile`, `IconBubble`,
  `StateMessage`, plus the approved Mantine building blocks (see [CATALOG.md](CATALOG.md)).
- **Not yet:** the current user, data, navigation, uploads and notifications. Use the stand-ins
  described in the `zikim-app` skill (`references/not-yet.md`).

How to update: nothing to migrate. Set `"sdkVersion": "0.1.0"` in your manifest.
