# Skill test run, 2026-12-21

A fresh agent built the SDK tour (`apps/sdk-tour`) using only the participant materials (the `zikim-app` skill, catalog, changelog, README). Its friction log follows, unedited. Fixes made afterwards: the local check builds the dev version too; the kit back button and hub Settings button are 48 px; the skill now has a lint-clean loading pattern, the extra-large-text, NumberInput, high-contrast and styling notes, `lng` and Latin-in-Hebrew guidance; the catalog lists component props and heading levels.

---

# Friction log: rehearsal 2, `apps/sdk-tour`

- Start: 10:05 (2026-12-21)
- First screen rendering in the hub: **10:07:43, about 2.5 minutes after start** (scaffold from the
  `app-contract.md` templates). Full app, green check: about 10:30.

## Reading phase (10:05–10:07)

Read in order: README → zikim-app SKILL.md → its 4 references → CATALOG → CHANGELOG → apps/hello →
zikim-ui-ux SKILL.md + 6 references. About 3 minutes of reading; the materials are well organised
and the reference table at the bottom of each skill made the order obvious.

### Worked first time / good

- README → skill → references chain is clear; "contract in 10 lines" is an excellent entry point.
- manifest field table with validation rules: complete and precise.
- Test-render template in `testing-and-preview.md`: copy-pasteable.
- Known kit issues listed up front (Badge `tt="none"`, Modal close button, SegmentedControl).

## Entries

### 1. Running my own dev server: Vite refuses a second server (Annoyance, rehearsal-specific)

- Trying: run the hub on 5174 because the organizer's server holds 5173.
- Looked: `testing-and-preview.md` ("Run only one dev server; it has to be on port 5173").
- True: `npx vite --port 5174` fails with Vite's `vite:command-lock` ("Found another Vite dev process… Pass --bypass-lock"). Needed `--bypass-lock`.
- Time: 1 min.
- Note for the hackathon: participants share one repo checkout per laptop, so this only bites if two
  people/agents run on the same checkout. But the skill also says "Restart `pnpm dev` after adding a
  new app folder"; an agent that can't restart the user's server (or is told not to) has no documented
  alternative. Fix: one line in `testing-and-preview.md`: "If 5173 is busy with someone else's server,
  `cd hub && npx vite --port 5174 --bypass-lock`."

### 2. First screen: 10:07:43, ~2.5 minutes after start (worked first time)

- Copying the manifest/package.json/index.tsx templates from `app-contract.md`, `pnpm install`, start
  server: the app rendered at `/apps/sdk-tour` on the first try. The contract docs are accurate.

### 3. Showing a text in all four languages at once (Costly) — READ SOURCE

- Trying: the plurals section, showing the same key in he/en/es/pt side by side.
- Looked: translations.md, CATALOG (`useAppT()`: "t() for your app's texts"). Silent on whether all
  locales are loaded and on reading a specific language.
- Had to read `packages/sdk/src/i18n.ts` and `app.ts`: `loadNamespace` loads **every** locale, and
  `useAppT()` returns react-i18next's `useTranslation` result, so `t(key, { count, lng: 'pt' })` and
  `i18n` work. Nothing in the materials says what `useAppT()` returns beyond `t`.
- Time: 4 min.
- Fix: CATALOG row for `useAppT()`: "Returns `{ t, i18n }` (react-i18next). All four languages are
  loaded, so `t('key', { lng: 'en' })` reads one language explicitly (e.g. language names, previews)."

### 4. Formatting in a language other than the resident's (Costly) — READ SOURCE

- Trying: formatting lab showing every locale side by side.
- Looked: CATALOG Formatting ("formats in the resident's language. Never format by hand").
- True (from `packages/sdk/src/format.ts`): `useFormat()` takes no argument; it's always the current
  locale. There is no sanctioned way to format for another locale, and the rule "never format by hand"
  forbids `Intl` directly.
- Did: `src/shared-candidate/formatterFor.ts` mirroring `useFormat()` with an explicit locale (the
  skill's sanctioned route). Would also need an "SDK proposal" issue, which I can't open here.
- Time: 3 min.
- Fix (platform): `useFormat(locale?)` or export `formatterFor(locale)` from the SDK. Real apps need it
  too (e.g. show an event date in the language of the person who wrote the note).

### 5. Kit component props aren't documented (Costly) — READ SOURCE

- Trying: use `AppTile`, `OptionCard`, `Section`, `IconBubble`, `StateMessage`, `PageHeader`.
- Looked: CATALOG ("`AppTile`: A large tappable tile with emoji, label and description") — names
  the concepts, not the props. TypeScript errors would get there eventually, but slowly.
- Read `packages/ui/src/components.tsx` for prop names: `AppTile {icon,label,description,onClick}`,
  `OptionCard {selected,onClick,children,lang}`, `StateMessage {icon,title,message,action:{label,onClick}}`,
  `PageHeader {title,description,onBack,backLabel}`, `IconBubble {children,size:'md'|'lg'|'xl',color}`.
- Also learned things that matter for layout and are written nowhere: `PageHeader` and `Hero` both
  render an **h1** (two h1s if combined); `Section` and `StateMessage` render **h2**; `StateMessage`
  has `role="status"`; `Page` is `Container size="md"` with `Stack gap="xl"`.
- Time: 5 min.
- Fix: in CATALOG, one signature line per kit component, e.g.
  `<AppTile icon="📚" label={…} description={…} onClick={…} />`, plus heading levels.

### 6. Catalog vs source: `Section` icon (Annoyance)

- CATALOG: "`Section` — A titled card with an emoji or icon bubble". Source JSDoc: "A Tabler icon
  element" — but sub-apps can't use Tabler. Emoji works (it's a ReactNode). Fix the JSDoc to say emoji.

### 7. Kit's own back button is below the 48 px rule (Costly, platform bug)

- `PageHeader` renders its back `Button` with `size="md"`, while `not-yet.md` says "Don't pass
  `size="md"` or smaller: it makes touch targets too small" and the theme default is `lg`. So every app
  that uses `onBack` gets a sub-48 px back button. To verify in the browser (below).

### 8. The obvious "load data in useEffect" pattern fails lint (Costly)

- Trying: the loading/empty/error demo with an async `loadShapes()` from `src/data.ts`, exactly as
  `not-yet.md` asks ("async functions … Show loading and error states for those calls").
- Looked: `not-yet.md`, `patterns.md`. Neither gives a code pattern for loading.
- True: the repo's lint uses `eslint-plugin-react-hooks` 7, whose `react-hooks/set-state-in-effect`
  rule rejects `useEffect(() => { setStatus({kind:'loading'}); load().then(…) }, [x])` — the pattern
  every tutorial and most agents write first. Error text points to "you might not need an effect".
- Did: set "loading" in the event handler that starts the load; the effect only sets state in the
  async callbacks, with an `alive` flag for unmounts.
- Time: 5 min. Every data app in the hackathon will hit this in the first hour.
- Fix: add a 15-line "Loading data from src/data.ts" snippet to `not-yet.md` (or a `useAsync`
  helper in the SDK) that is lint-clean, including retry and the 300 ms skeleton delay from
  `patterns.md`. The SDK tour's States section now shows this pattern.

### 9. `pnpm format` formats the whole repo, not just my folder (Annoyance)

- `testing-and-preview.md`: "If formatting fails, run `pnpm format`". That's `prettier --write .`, which
  would also rewrite any unformatted file outside `apps/<slug>/`, against "Only change files inside
  `apps/<slug>/`". (Today the repo was clean, so no harm.) Fix: suggest
  `npx prettier --write apps/<slug>`.

### 10. Noisy TypeScript: `noUncheckedIndexedAccess` (Annoyance, worked as intended)

- Regex match groups are `string | undefined`. Not documented, but the error is clear. 1 min.

### 11. Identifiers and paths inside Hebrew sentences break bidi (Annoyance)

- Hebrew strings like "כל מה שכאן מגיע מ־@zikim/sdk…packages/sdk/CATALOG.md." render scrambled:
  the leading `@` and the trailing period jump sides. A "SDK 0.1.0 · 7 חלקים" line also reorders.
- Looked: `rtl-and-languages.md` covers user-written text (`dir="auto"`) and emails/URLs/codes
  (`dir="ltr"` on their element) but not Latin identifiers _inside_ a translated Hebrew sentence.
- Did: move identifiers out of sentences into their own `dir="ltr"` elements/badges, or add U+200E
  (LRM) next to them.
- Fix: one bullet in `rtl-and-languages.md`/`translations.md`: "Keep code names, paths and versions
  out of Hebrew sentences; put them in their own element with `dir="ltr"`. If you can't, add U+200E
  after them."

### 12. Kit components and extra-large text (Costly: found only by looking)

- `AppTile` in two columns at 375 px (what `patterns.md` asks: "Two columns on phones") overflows its
  card in Portuguese at extra-large text: "Configurações", "componentes" stick out of the tile (no
  hyphenation / `overflow-wrap`). The hub launcher probably has the same problem.
- `Button` labels never wrap (Mantine `white-space: nowrap`): my "Next: Laboratório de formatos →"
  buttons were cut off at extra-large. `rtl-and-languages.md` says "Let buttons grow and labels wrap
  to two lines", but the kit's Button can't without a `styles` override. Did: `styles={{ root:
{ height: 'auto' }, label: { whiteSpace: 'normal' } }}` — not documented as allowed.
- `Section` puts the title+description in a `nowrap` row beside the icon bubble: at extra-large the
  description becomes a narrow column of 2–3 words per line.
- `OptionCard` in 2 columns: "Português" touches the card edge and the check mark at extra-large.
- Did: switched the tile/language grids to one column when `textSize !== 'normal'` (reads
  `useSettings()`), wrapped buttons via `styles`.
- Fix (platform): `overflow-wrap: anywhere` + `hyphens: auto` in `.zikim-tile`/`.zikim-option`; a
  theme default letting Button labels wrap; `Section` header `wrap="wrap"` or icon above text at
  large sizes. Skill: say whether `styles`/`style` overrides are OK in sub-apps.

### 13. Negative numbers in `NumberInput` in Hebrew (Annoyance)

- `-2` shows as "2-" in an RTL NumberInput. Numbers are supposed to be LTR (`rtl-and-languages.md`
  covers emails/codes but not numeric inputs). Fix: kit default `dir="ltr"` on NumberInput's input.

### 14. High contrast: `Alert` keeps its tints (Annoyance, platform)

- In high contrast, Cards get outlines (good) but Alerts keep coloured tinted backgrounds, and
  `Skeleton` nearly disappears. `visual-design.md` says high contrast "replaces tints with
  black/white and outlines". Not something a sub-app can fix.

### 15. No code-block component (Annoyance, specific to this app)

- No `Code` in `@zikim/ui` (Mantine has one). Built from `Box component="pre"` with `ff`, `bg`,
  `dir="ltr"`, `tabIndex={0}`. Fine for the tour; listed in "Coming soon" as a kit gap.

### 16. `pnpm run check` doesn't build dev-only apps (Costly, false green)

- `testing-and-preview.md`: "CI also builds the dev environment, so your dev-only app is built there
  too." True for CI (`ci.yml` runs `pnpm build` with `VITE_HUB_ENV=dev`), but the local
  `pnpm run check` runs only the prod build, where a `["dev"]` app is excluded. So a participant's
  green local check never bundles their app (every hackathon app starts `["dev"]`). Typecheck and lint
  still cover most errors, but bundling/import errors would only show in CI.
- Found by reading `hub/vite.config.ts` and `.github/workflows/ci.yml` (hub code).
- Did: `cd hub && VITE_HUB_ENV=dev npx vite build --outDir <scratch>` — built fine with sdk-tour.
- Fix (platform): make `check` run both builds, e.g. `"build:dev": "cross-env VITE_HUB_ENV=dev pnpm build"`
  (or a node script, Windows has no inline env vars) and add it to `check`. Or document the command.

### 17. Kit's own buttons below 48 px — CONFIRMED (Costly, platform)

- Measured in the browser: `PageHeader`'s back button ("כל החלקים") is **42 px** tall, and so is the
  hub header's "הגדרות" button. The skill's hard rule is 48 px and `not-yet.md` tells apps not to use
  `size="md"` — which is exactly what the kit uses. Fix in `packages/ui` (`PageHeader`) and the hub header.

### 18. Smaller notes

- `Locale` type is exported and needed (e.g. for helpers taking a language), but CATALOG doesn't list it.
- The test-render template in `testing-and-preview.md` worked first time, including `userEvent`.
  jsdom prints "Not implemented: window.scrollTo" if the app scrolls on view change; harmless.
- `pnpm check:i18n` correctly accepted optional `_zero` everywhere and `_many` only in es/pt.
- i18next does use `_zero` for 0 in every language (the materials say "optional", true and works).
- The organizer's server on 5173 still needs a restart to show the new app (skill says so; correct).
- Skill rule "Don't set global CSS" left it unclear whether an app may import its own CSS file
  (scoped class names). I avoided CSS entirely and used Mantine style props + `style`.

## Ranked summary

1. Costly: `pnpm run check` never builds dev-only apps (16).
2. Costly: canonical data-loading `useEffect` fails `react-hooks/set-state-in-effect`; no lint-clean pattern in the skill (8).
3. Costly: kit violates its own 48 px rule (PageHeader back, hub header) (7, 17).
4. Costly: kit components break at extra-large Portuguese (AppTile overflow, Button no-wrap, Section header, OptionCard) (12).
5. Costly: kit props undocumented, had to read components.tsx (5).
6. Costly: no way to format/translate for a specific locale documented / available (3, 4).
7. Annoyance: bidi of code names inside Hebrew text (11); NumberInput negatives in RTL (13); HC Alerts (14);
   `pnpm format` scope (9); second dev server lock (1); Section JSDoc (6); no Code component (15).
