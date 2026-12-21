# SDK changelog

Written for the agents and people who build sub-apps (ADR 0012). Each entry says what changed, how
to update your app, and gives an example. Before working on an app, read every entry newer than
its `manifest.json` `sdkVersion`, then set `sdkVersion` to the newest version.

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
