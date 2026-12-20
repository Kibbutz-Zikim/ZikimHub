---
name: zikim-ui-ux
description: >-
  How to design and review screens for ZikimHub, the Kibbutz Zikim community app, and its
  sub-apps so they look warm and polished and work for every resident, from young children to
  seniors, in Hebrew (right-to-left), English, Spanish and Portuguese. Use this skill whenever
  you create or change anything a user sees in this repo: a page, component, layout, theme,
  colour, spacing, icon, empty/loading/error state, form, navigation or UI text. Also use it
  when someone says a screen looks plain, ugly, cluttered, "like an admin form", hard to read,
  or asks to improve the look and feel or the UX, even if they don't say "design".
---

# ZikimHub UI/UX

ZikimHub is the app residents of a small seaside kibbutz open to borrow a book, book the
clubhouse or read the community board. The same screen will be used by a 7-year-old, a busy
parent holding a toddler, and an 80-year-old with reading glasses, often in Hebrew,
sometimes in Spanish or Portuguese. Good design here means **calm, warm, obvious and big**,
not trendy.

Most screens that look "off" fail on a few basics: no clear hierarchy, everything the same
weight, grey-on-white with borders around everything, and no personality. This skill is
about fixing those basics before reaching for decoration.

## House style in one paragraph

Coastal and neighbourly. Sea blue carries actions and links. Surfaces are warm (sand-tinted
off-white, never cold grey), cards sit on them with soft shadows rather than hard borders, and
corners are generously rounded. One warm accent (sunset/coral) is used sparingly for
highlights, never for body text. Type is Rubik: friendly and rounded, readable in Hebrew and
Latin. Text speaks like a helpful neighbour: short, plain, warm, never cute at the user's
expense. The concrete values (colours, radius, shadows, sizes) live in
`packages/ui/src/theme.ts`; use them by name, never as raw hex or px.

Theme colours by name: `zikim` (sea blue, the primary), `sand` (warm neutrals; the page
background is sand 0) and `sunset` (the accent). Cards and papers already get a soft shadow
and a rounded corner by default, so don't add `withBorder`.

### Kit building blocks (from `@zikim/ui`)

Reach for these before building your own; they already handle RTL, high contrast and size:

- `Page`, `PageHeader` (title, optional description, labelled back button)
- `Hero`: the sea-coloured greeting band for a main screen (title, subtitle, children)
- `Section`: a titled card with an icon bubble, for grouping content or settings
- `AppTile`: a big tappable tile (emoji in a bubble, name, description)
- `OptionCard`: a big selectable option with a visible check mark (pass `selected`)
- `IconBubble`: puts an emoji or icon on a soft tinted circle (`sand`, `sea`, `sunset`)
- `StateMessage`: empty, error and "not found" states with an optional action

## Hard rules (from the ADRs: not up for debate in a PR)

- All UI comes from `@zikim/ui`. Sub-apps never import Mantine, CSS frameworks or other UI
  libraries directly. If the kit lacks something, hub developers add it to `packages/ui`;
  sub-app developers open an SDK-proposal issue and build the smallest local version meanwhile.
- Touch targets are at least **48×48 px**, with at least 8 px between neighbouring targets.
  Child-facing primary actions are bigger (see `references/all-ages.md`).
- Every action has a **visible text label**. An icon alone is never enough; icons support words.
- Text contrast is at least **4.5:1** (3:1 for text 24 px and larger, bold 19 px and larger, and for
  borders/icons that carry meaning). The kit's colours already pass, so don't invent new ones.
- Every string is translated into he/en/es/pt; Hebrew is default and RTL. Use logical layout
  (start/end), never left/right.
- No personal data in screenshots, fixtures or examples. Use clearly fake names.
- Never rely on colour, sound, animation or a gesture alone to convey something.

## Workflow

### 1. Start from the person and the task, not the layout

Before touching code, write down in one or two lines: who is most likely using this screen,
what they came to do, and what the **one main action** is. Design the screen around that
action. Everything else is secondary and should look secondary.

If the screen will be used by children (role `child`) or is likely to be used by seniors
(anything everyone uses: launcher, settings, sign-in, booking, the board), read
`references/all-ages.md` first.

### 2. Lay out with hierarchy and space

Read `references/visual-design.md` the first time you style anything in a session. The short
version:

- **One primary action per screen**: a filled button. Secondary actions are light/subtle
  variants or text buttons. Destructive actions are never the most prominent thing.
- **Hierarchy through weight and colour first, size second.** Make secondary text dimmer and
  smaller rather than making the title huge.
- **Group with space, not lines.** More space between groups than within them. When in doubt,
  add space. Use the theme's spacing scale (`xs`–`xl`), never ad-hoc pixel values.
- **Fewer borders.** Separate with spacing, a tinted background or a soft shadow.
- **Give every screen a top**: a clear title, and on top-level screens a friendly header area
  (greeting, date, a coloured band), so it doesn't open as a bare form.
- **Put the important stuff within thumb reach** on mobile (lower-middle of the screen) and
  keep primary navigation at the bottom on phones.

### 3. Use the right pattern

For home/launcher, navigation, lists, forms, sign-in, confirmations, and the empty, loading,
error and success states, follow `references/patterns.md`. Every data screen needs all four
states (loading, empty, error, content) designed, not just the happy path.

### 4. Write the words

Read `references/writing.md` before writing UI text. Key points: plain words a 10-year-old
understands; Hebrew buttons use the gender-neutral infinitive ("לשמור", not "שמור");
error messages say what happened and what to do; no jargon ("sync", "session", "invalid").

### 5. Make it work in every language and direction

Read `references/rtl-and-languages.md` whenever you place icons, arrows, numbers, mixed-language
text or anything with a fixed width. Design for the longest language (usually Portuguese or
Spanish, 20–35% longer than English), and expect Hebrew to be shorter.

### 6. Review it like a user would

Don't hand over UI you haven't looked at. Run the hub (`pnpm dev`, http://localhost:5173),
open your screen and check it at **phone size (375×812)** and desktop, then walk through
`references/review-checklist.md`. At minimum check:

1. Hebrew at phone size: does it read right-to-left, with arrows pointing the right way?
2. Portuguese at phone size: does anything overflow, truncate or wrap badly?
3. Extra-large text (Settings): does the layout still work without horizontal scrolling?
4. High contrast (Settings): is everything still visible and outlined?
5. Keyboard only: can you reach and see focus on everything, and is nothing hidden under a
   sticky header or bottom bar?
6. The squint test: blur your eyes at the screenshot. Can you tell in one second what the
   main thing and the main action are?

Fix what fails, then describe to the user what you checked, with screenshots when you can.

## When the user says "I don't like how it looks"

Ask (or infer from context) what bothers them: too plain, too busy, cold, childish, hard to
read? Then make a small number of deliberate changes in this order, re-checking after each:
hierarchy and spacing → surfaces and depth (remove borders, warm the background, add soft
shadows) → colour (one accent, used sparingly) → personality (header, illustration/emoji
treatment, copy tone). Show before/after screenshots. Big visual changes to the hub belong in
`packages/ui` and the theme so every sub-app benefits.

## Reference files

| File                              | Read when                                                        |
| --------------------------------- | ---------------------------------------------------------------- |
| `references/visual-design.md`     | Styling anything: hierarchy, spacing, type, colour, depth, icons |
| `references/all-ages.md`          | Screens for children, seniors or everyone                        |
| `references/patterns.md`          | Home, navigation, lists, forms, sign-in, states, confirmations   |
| `references/writing.md`           | Writing or translating any UI text                               |
| `references/rtl-and-languages.md` | Icons, arrows, numbers, mixed-direction text, text length        |
| `references/review-checklist.md`  | Before handing over any UI change                                |
| `references/sources.md`           | You need the evidence behind a rule, or want to read further     |
