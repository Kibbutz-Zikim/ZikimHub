# Participant rehearsal, 2026-12-20

A subagent played a hackathon participant expanding `apps/demo` with only the participant-facing materials, editing only its own app folder. Below is its friction log, unedited.

Organizer corrections after review:

- Gap "CI skips dev-only apps": CI already builds with `VITE_HUB_ENV=dev`; only the local `pnpm run check` builds prod only.
- Gap "Button size md is 42 px": confirmed for the kit's `PageHeader` back button and the hub header Settings button (both set `size="md"`); the theme default is `lg`.

---

# Friction log: participant rehearsal (community board, apps/demo)

Persona: a resident at the hackathon, alone with Claude Code, repo cloned, `pnpm install` done.
Task: "Expand the community board in apps/demo into a polished SDK/UI-kit showcase that passes the checks."
Started 2026-12-20 18:09, finished 18:31 (local clock; the agent works faster than a person, so a participant would take several hours). Entries were written as I went; the times in headings after #11 were guessed and run ahead of the real clock, so read them as order, not duration.

Severity: **Blocker** (needs an organizer) · **Costly** (>10 min, or likely wrong/non-mergeable code) · **Annoyance** · **Good** (worked first time).

---

## 1. Where do participant instructions live? (18:10)

- **Trying to:** find the "how to build a sub-app" guide.
- **Looked:** `README.md`, `CLAUDE.md`, `.claude/skills/`.
- **Expected:** a participant quick-start or integration skill (ADR 0001, 0010 and 0012 all refer to "the integration skill").
- **Found:** `CLAUDE.md` opens with "These notes are for work on the **hub platform**. Hackathon participants … use the integration skill in `.claude/skills/` (coming soon) instead." Only `zikim-ui-ux` exists. The README has no participant section. So the first thing a participant's agent reads tells it that it's reading the wrong file, and that the right file doesn't exist.
- **Did:** read CLAUDE.md anyway (it is the only guide), then reverse-engineered the contract from `hub/build/zikimApps.ts`, `hub/src/apps/validateManifest.ts`, `hub/src/pages/AppHost.tsx`, `packages/sdk/src/*`, `packages/ui/src/index.ts`, `eslint.config.js`, `scripts/check-i18n.mjs` and the two example apps.
- **Cost / severity:** ~15 min of reading hub internals. **Blocker-level gap for the event** (no participant guide at all); for an experienced agent it's "Costly", because the contract _can_ be derived from code.
- **Fix:** ship the integration skill (`.claude/skills/zikim-app/SKILL.md`) and a short "Participants start here" section in README. Put a pointer at the very top of CLAUDE.md that a participant agent can follow. Content suggestions are collected at the end of this log.

## 2. The app contract: derived from code, not docs (18:15)

- **Trying to:** learn manifest fields, entry point, translation layout, allowed imports.
- **Looked:** `packages/sdk/src/app.ts` (`AppManifest` type, well commented: good), `hub/build/zikimApps.ts` (entry must be exactly `apps/<slug>/src/index.tsx` with a **default export**; locales must be `apps/<slug>/locales/<lang>.json`), `validateManifest.ts`, `eslint.config.js` (import boundaries), `AppHost.tsx` (translations are namespace `app.<slug>`; app is mounted at `/apps/<slug>/*`, so sub-routes are possible).
- **Found / good:** the `AppManifest` TSDoc and the hello example made the shape clear quickly. CLAUDE.md's "How sub-apps are wired" paragraph is accurate and helpful.
- **Gaps:** nothing says the entry must be `src/index.tsx` with `export default` except the plugin source. Nothing says a missing entry silently becomes `load: undefined` → "app not found" page rather than a build error (a typo like `src/Index.tsx` or `src/main.tsx` would give a confusing runtime "not found").
- **Cost / severity:** included in #1. **Costly** for a less experienced participant.
- **Fix:** document the contract in the skill as a checklist (folder layout tree, required default export, manifest field table). Make the plugin **fail** when an `internal` app has no `src/index.tsx`.

## 3. Docs promise SDK features that don't exist (18:18)

- **Trying to:** see what the SDK gives me for users, roles, data, notifications.
- **Looked:** ADR 0007 ("The SDK gives sub-apps a user's ID, display name, avatar, roles and locale"), CLAUDE.md non-negotiables (same), roadmap Mon 12-21 ("`packages/sdk` v0.1: user, roles, `t()`, db client scoped to the app's schema"), ADR 0007 ("use the SDK's notification service").
- **Found:** `@zikim/sdk` 0.1.0 exports only locales, settings, i18n, formatting, app context (manifest + basePath) and `SDK_VERSION`. **No current user, no roles, no data client, no notifications, no navigation, no storage/images.** `HubRole` type exists but nothing tells me the viewer's role.
- **Did:** decided to keep the board in-memory (like the existing demo) with fake authors, and mark "who am I" as a local stand-in. Logged SDK proposals.
- **Cost / severity:** ~5 min to confirm by reading. **Blocker for any real app** (a community board with no persistence and no user identity can't be merged as a real feature). For this demo, an Annoyance.
- **Fix:** either land the Monday SDK items before the event, or publish an honest "What the SDK can do today / what's coming" page (that's CATALOG.md, which doesn't exist yet: see #4) and an official mock (`useCurrentUser()` returning a fake dev user, an in-memory `useAppStore()`), so participants write code against the final API shape.

## 4. CATALOG.md / CHANGELOG.md are referenced but missing (18:19)

- **Looked:** ADR 0012, CLAUDE.md ("Keep `docs/` up to date … especially the SDK CHANGELOG/CATALOG"), `packages/sdk/src/version.ts` ("Keep in sync with package.json and CHANGELOG.md").
- **Found:** neither `packages/sdk/CATALOG.md` nor `packages/sdk/CHANGELOG.md` exists. No SDK-proposal issue template in `.github/` either (only two workflows), and no CODEOWNERS.
- **Did:** wrote my SDK proposals into this log instead of an issue.
- **Severity:** **Costly** (the ADR's whole "check the catalog before building anything generic" workflow can't be followed).
- **Fix:** create CATALOG.md (one line + example per export), CHANGELOG.md with a 0.1.0 entry, and `.github/ISSUE_TEMPLATE/sdk-proposal.md`.

## 5. Allowed imports: docs vs lint vs examples disagree (18:21)

- **Looked:** ADR 0001/0010 ("imports only from its own folder, `@zikim/sdk` and `@zikim/ui`"), the lint rule comment (same wording), `apps/hello/src/index.tsx`.
- **Found:** `apps/hello` imports `useNavigate` from **`react-router`** and lists it as a dependency, while the demo's comment says "No SDK navigation API yet, so back uses the browser history". The lint rule only blocks `@supabase/*`, `@mantine/*`, `hub/`, `packages/` and `../../*`; it doesn't actually enforce the allow-list (I could import `@tabler/icons-react`, `i18next`, `react-i18next`, `date-fns` if installed). So a participant can't tell if `react-router` is allowed: the reference says yes, the ADR says no.
- **Did:** stayed with the stricter reading: only `react`, `@zikim/sdk`, `@zikim/ui` (React is obviously needed and isn't in the list either).
- **Severity:** **Costly** (an agent will happily copy `react-router` from hello, then fail review or a future stricter gate).
- **Fix:** decide. Either add an SDK navigation API (`useAppNavigate()`, `<AppLink>`, `goHome()`, see proposals) or bless `react-router` explicitly. Make the lint rule an allow-list (`no-restricted-imports` with a pattern of everything except `react`, `react/*`, `@zikim/*`, `./*`), and mention React in the docs.

## 6. Icons: skill says the kit provides Tabler icons; it doesn't (18:24)

- **Looked:** skill `visual-design.md` ("Tabler icons (from `@zikim/ui`)"), `Section` prop doc ("A Tabler icon element"), `packages/ui/src/index.ts`.
- **Found:** `@zikim/ui` re-exports no icons. `@tabler/icons-react` is a dependency of the kit, not of apps, so with pnpm a sub-app can't import it without adding a dependency (which I'm not allowed to do). Lint wouldn't stop me if I did.
- **Did:** use emoji in `IconBubble` / `Section icon` (the existing demo does this too). Fine visually, but contradicts the skill.
- **Severity:** **Annoyance**, will cost every team 5 min and some will add the dependency.
- **Fix:** re-export a curated icon set from `@zikim/ui` (e.g. `export { IconSearch, IconPlus, … } from '@tabler/icons-react'`, or `export * as Icons`), or change the skill to say "use emoji".

## 7. UI kit gaps a notice board hits immediately (18:26)

- **Looked:** `packages/ui/src/index.ts` approved list.
- **Found missing:** `Avatar` (for author initials), `Chip` (the skill's own patterns.md says "filters as chips above the list"), `Menu` (row actions "behind a menu"), notifications/toasts (patterns.md: "Toasts are fine…"), `Indicator`, `Tooltip`, `Accordion`, `Progress`, `ScrollArea`, a date/time picker, `FileInput`/image upload, `ActionIcon` (fine: icon-only is banned anyway), `Pagination`, `Highlight`, `CloseButton`, `Spoiler`.
- **Did:** `OptionCard` grid for filters (as the demo), `Badge` + `IconBubble` with initials instead of `Avatar`, `Modal` for confirmations, `Alert` for inline success instead of a toast, `TextInput type="date"`/`type="time"` for dates.
- **Severity:** **Annoyance** each; collectively they push teams toward importing Mantine directly (which lint blocks, good).
- **Fix:** add at least `Avatar`, `Chip`/`Chip.Group`, `Menu`, `Accordion`, `Progress`, and a kit-styled toast (`notify()`) before the event; a date input.

## 8. Seeing my app: second dev server and screenshots (18:11–18:25)

- **Trying to:** run the hub to look at my screen (skill step 6 says `pnpm dev`, port 5173).
- **Found:** a second Vite on the same repo refuses to start: `Found another Vite dev process for this project at http://localhost:5173/ … Pass --bypass-lock`. Needed `--bypass-lock`. Then headless Edge `--window-size=375,812` lays the page out wider than 375 and crops it (the hub header itself looked clipped), so a naive phone screenshot looks broken. Git Bash also rewrote my `/apps/demo` argument into `C:/Program Files/Git/apps/demo` when passed to node (needed `MSYS_NO_PATHCONV=1`).
- **Did:** wrote a small CDP script (device-metrics emulation + localStorage settings + clicks).
- **Cost / severity:** ~15 min. **Annoyance** for participants who use `pnpm dev` (one server is fine); **Costly** for agents that try to screenshot their own work, which the skill asks them to do ("Don't hand over UI you haven't looked at").
- **Fix:** ship a `pnpm shot <route> [--locale he --size xlarge --contrast high]` script (Playwright is already planned for CI) so agents can take phone screenshots in all variants with one command. Mention it in the skill's review step.

## 9. No test harness for sub-apps (18:27)

- **Trying to:** add a render test for my app, as CI runs `vitest`.
- **Looked:** `hub/src/Hub.test.tsx`, `vitest.setup.ts`, `vitest.config.ts` (includes `apps/**/*.test.tsx`), tsconfig (includes `apps/*/tests`).
- **Found:** good: `apps/<slug>/tests/` is wired into tsconfig and vitest. But there is no `renderApp()` helper. To render my app I must assemble `AppContext.Provider` + `I18nextProvider` + `createI18n` + `loadNamespace` + `ZikimProvider env="test"` myself, using exports that look hub-internal. `react-i18next` isn't in my package.json, so I can't import `I18nextProvider` legally.
- **Did:** pure-logic unit tests for `data.ts` and the relative-time helper, plus a render test only if I find a legal way (see later entry).
- **Severity:** **Costly** (participants will either skip tests or import hub internals).
- **Fix:** export `renderSubApp(<App/>, { slug, locale, role })` from a `@zikim/sdk/testing` entry point.

## 10. `useFormat().relative()` gives "לפני שעתיים (2)" in Hebrew (18:29)

- **Found:** `Intl.RelativeTimeFormat('he', {numeric:'auto'}).format(-2, 'hour')` → `"לפני שעתיים (2)"` (an ICU/CLDR quirk for the dual). Visible in the existing demo's first post. Also every app has to pick the unit itself (the demo ships its own `relativeParts`).
- **Severity:** **Annoyance** (looks like a bug to every Hebrew reader).
- **Fix:** SDK `format.relativeFrom(date, now?)` that picks the unit and cleans the Hebrew dual (strip the trailing ` (2)`), so every app shows the same wording.

## 11. Navigation and "back": no SDK API, both examples do different things (18:30)

- **Found:** hello uses `react-router` `navigate('/')`; demo uses `history.back()`. `history.back()` is wrong when the app was opened from a link or after a refresh (it leaves the hub, or goes nowhere). `window.location.assign('/')` would reload everything and ignores the GitHub Pages base path. Deep links into an app (`/apps/<slug>/*` is routed) are possible but there's no API to read or set the sub-path.
- **Did:** a `goHome()` helper in `src/shared-candidate/navigation.ts` (ADR 0012 location) that pushes `import.meta.env.BASE_URL` and fires `popstate`, which react-router picks up without a reload. In-app screens are tabs held in React state.
- **Severity:** **Costly** (every app needs "back to hub"; a wrong one strands seniors).
- **Fix:** SDK `useHubNavigation()` → `{ goHome(), openApp(slug), subPath, setSubPath(path) }`, or let `PageHeader` default `onBack` to "go home".

## 12. Good: first full build of the app passed i18n, typecheck and lint first time (18:35)

- After writing ~1,000 lines and four 300-line locale files, `pnpm check:i18n`, `pnpm typecheck` and `eslint apps/demo` were all green on the first run. The Hebrew dual (`_two`) rule is enforced and its error text (`plural "x" needs "x_two"`) would say exactly what to add. The `AppManifest` types and Mantine prop types made mistakes visible in the editor. **Good.**

## 13. The i18n check can't see keys used in code (18:36)

- **Found:** `check-i18n.mjs` only compares the four locale files with each other. A typo in code (`t('post.thank')`) or a key I forgot to add in _all four_ files passes every check and shows the raw key (`post.thank`) to residents. Unused keys also pile up silently.
- **Severity:** **Costly** (likely to produce visibly broken, still-mergeable UI; agents write keys in code first and JSON later).
- **Fix:** typed keys (generate a `.d.ts` per app from `en.json` and type `useAppT()`'s `t`, i18next supports `CustomTypeOptions`), or extend the check to grep `t('…')` literals and report missing/unused keys. Template-literal keys (`categories.${c}`) need the typed approach.

## 14. Kit defaults that break the skill's own rules (18:40)

- **Badge is ALL CAPS** in Latin languages (Mantine's default `text-transform: uppercase`): "FIXADO", "COMUNICADOS". The skill says "Avoid all-caps". Invisible in Hebrew, so a Hebrew-first developer won't notice. Did: `tt="none"` on every Badge.
- **SegmentedControl doesn't wrap**: in Portuguese at extra-large text, "Mais agradecidos" is cut off inside the control (no page overflow, so the overflow check doesn't catch it). The existing demo used one for 3 categories in the write form; with longer labels it would break. The skill's patterns.md recommends "segmented controls … for 2–5 options". Did: replaced with `OptionCard`s in a 2-column grid.
- **`Button size="md"` is 42 px**, under the 48 px rule. The existing demo's "Thanks" buttons use `size="md"`, and so does the kit's own `PageHeader` back button and the hub's Settings button. Did: kept the theme default (`lg`, 50 px) everywhere.
- **Modal's built-in close button is icon-only** (an "×"), banned by ADR 0009. Did: `withCloseButton={false}` and labelled Close/Cancel buttons. Modal titles are small by default; passed a styled `Text`.
- **Severity:** **Costly** in aggregate (each is non-obvious and will repeat in every team's app).
- **Fix:** in `theme.ts`: `Badge: { defaultProps: { tt: 'none' } }`, `Modal: { defaultProps: { withCloseButton: false } }` (or a kit `Dialog` wrapper with a labelled close), a minimum-height CSS rule for `Button` sizes below `lg`, and either a wrapping SegmentedControl style or remove it from the approved list / the skill's recommendation.

## 15. Seed data with weekday names goes stale (18:41)

- Small self-inflicted one, worth a skill note: I first wrote "Water off on Tuesday morning" while the date was computed as "today + 2 days". Seed text should never contain relative dates; show the date via `useFormat()`. **Annoyance.** Fix: one line in the skill's writing guide about fake data.

## 16. Render test: possible with SDK/kit exports only, but by guesswork (18:48)

- Follow-up to #9. I found a legal way: `createI18n` + `loadNamespace` + `AppContext.Provider` from `@zikim/sdk`, `ZikimProvider env="test"` + `uiResources` from `@zikim/ui`. It works because `createI18n` registers itself with react-i18next globally, so no `I18nextProvider` is needed. I only knew this by reading `sdk/src/i18n.ts` and `hub/src/Hub.test.tsx`. Also `resetSettingsCache()` is needed between tests, and the app's module-level store needs its own reset. 3 render tests + 8 logic tests pass.
- **Cost:** ~10 min. **Costly** for a typical participant. **Fix:** same as #9 (`renderSubApp`), and mark hub-only exports (`createI18n`, `loadNamespace`, `AppContext`, `resetSettingsCache`) with `@internal` TSDoc or move them to `@zikim/sdk/hub`, so app authors can tell the app API from the hub plumbing.

## 17. Hebrew relative time: "(1)" too, not only "(2)" (18:49)

- Update to #10: ICU also writes `לפני דקה (1)`, `לפני שעה (1)`, `בעוד שעה (1)`, `לפני שבועיים (2)`. I first fixed only "(2)" and spotted "(1)" in the replies screenshot. The local helper now strips a trailing `(1)`/`(2)`. Strengthens the case for an SDK `relativeFrom()` that every app shares.

## 18. CI's build step never builds dev-only apps (18:52)

- **Found:** `pnpm run check` → `pnpm build` builds the **prod** environment, and the demo is `"environments": ["dev"]`, so the plugin doesn't import it at all. The output has a single JS chunk; my app was never bundled. Typecheck covers types, but a Vite-only failure (a bad JSON import, an asset path, `import.meta.env` misuse, a circular lazy import) in a dev-only app passes CI. All hackathon apps will likely start as dev-only.
- **Severity:** **Costly** (green CI that doesn't exercise the app). **Fix:** run the build twice in CI (`VITE_HUB_ENV=dev` too), or have the check build every app's entry.

## 19. Hub chrome at extra-large text (18:53)

- Not my folder, noticed while testing: at extra-large text in Portuguese the sticky hub header wraps to two rows ("Nosso Zikim" / "Ajustes") and takes ~140 px of an 812 px phone screen. High contrast: the "off" Switch track is still pale grey on white. **Annoyance**, for the hub owners (a compact header at xlarge, a stronger switch border in high contrast).

## 20. Screenshot tooling leftovers (18:55)

- My CDP script killed only Edge's launcher process; ~140 headless Edge child processes stayed alive until I stopped them by profile path. A participant's agent doing this all evening would slowly eat the laptop's memory. Another reason for an official `pnpm shot` (#8).

## 21. What a real community board still needs (summary of gaps)

- **Persistence:** posts must be shared between residents. Today: `localStorage` stand-in in `src/shared-candidate/appStorage.ts`. Need: an SDK data client scoped to `app_<slug>` with RLS, plus a migration template and docs for `apps/<slug>/migrations/` (ADR 0010 mentions the folder; nothing explains it).
- **Users and roles:** need `useCurrentUser()` (ID, display name, avatar, roles), and a way to show _another_ user's display name and avatar by ID (authors of posts). Today: stand-in in `src/shared-candidate/currentUser.ts`, with a demo switch to view the app as a child.
- **Moderation / admin:** the board needs a sub-app admin (ADR 0006) who can pin notices and remove posts. Need: `useAppRole()` → `'admin' | 'member' | 'child'` for the current app.
- **Images:** lost-and-found posts really want a photo. Need: an SDK upload helper (Supabase Storage, size and count limits for the 1 GB free tier, EXIF stripping for privacy) and a kit `ImagePicker`. Skipped.
- **Notifications:** "someone replied to your post", "event tomorrow". ADR 0007 says to use the SDK notification service, which doesn't exist yet (roadmap P2). Skipped.
- **Deep links / sharing:** a link to one post (`/apps/demo/post/123`). Needs the navigation API (#11).
- **Realtime:** nice-to-have (new posts appear without reload).

## 22. What the participant skill should contain (from this run)

1. A 10-line "app contract": folder tree, `src/index.tsx` default export, manifest field table, locales layout and namespace, allowed imports (incl. React; decide on `react-router`).
2. "What the SDK can do today" with one example each, and an honest "not yet" list with the official stand-ins (#3).
3. The `shared-candidate/` + SDK-proposal workflow from ADR 0012, with the issue template link.
4. A dev loop: one dev server, how to screenshot phone size in all languages/sizes/contrast (#8), how to write a render test (#9/#16).
5. Kit gotchas (#14) until they're fixed in the theme; "use emoji, there are no icons" (#6).
6. i18n gotchas: keys aren't checked against code (#13), Hebrew `_two`, `_zero` support, `_many` for es/pt millions, `dir="auto"` for user text, `useFormat()` for every date/number.
7. The definition of done: `pnpm run check` green, plus screenshots in he and pt at xlarge and high contrast.
