# Visual design

How to make a screen look intentional. Most of this comes down to hierarchy, space and
restraint. Values below refer to theme tokens in `packages/ui/src/theme.ts`; use the token
names (`gap="md"`, `c="dimmed"`, `radius="lg"`, `shadow="sm"`), not raw values.

## Hierarchy

People scan; they don't read. In the first second they should see what this screen is and what
they can do.

- Three levers create hierarchy: **size, weight and colour**. Use weight and colour before
  size. A medium title with dimmed secondary text beats a giant title with everything else in
  black.
- **De-emphasise instead of emphasising.** If something competes with the main element, make
  the competitor quieter (dimmer, smaller, lighter weight) rather than making the main element
  louder.
- Use at most **three levels of text emphasis** on a screen: primary (default text colour,
  600–700 weight for headings), secondary (dimmed), and tertiary (dimmed and smaller). More
  levels read as noise.
- Labels are secondary to values. In "Opening hours: 08:00–12:00" the hours matter; the
  label can be small and dimmed, or dropped if the context is clear.
- **One primary button per screen.** Other actions use lighter variants (`light`, `subtle`,
  `default`) or plain links. Destructive actions are secondary in look, red only at the moment
  of confirmation.
- Semantics and looks are separate: use the right heading level (`h1`, `h2`) for screen
  readers, then style it with size/weight props as the design needs.

## Space

- Use the theme's spacing scale (`xs`, `sm`, `md`, `lg`, `xl`), which is built on 4/8 px
  steps. Mixing arbitrary values is what makes layouts feel slightly wrong.
- **Start with too much space, then remove.** Cramped is the most common failure; generous
  space reads as calm and readable, which matters for seniors and children.
- **Proximity groups things.** Space inside a group (between a label and its field) must be
  clearly smaller than space between groups (between two sections). Roughly: `xs`/`sm` inside,
  `lg`/`xl` between.
- Keep line length for body text around 45–75 characters (Mantine `Container size="sm"` or
  `md` on desktop). Long full-width text on a desktop is tiring.
- It's fine for a short screen to have empty space at the bottom. Don't stretch or centre
  content vertically to fill it.

## Typography

- One family (Rubik), weights 400 (body), 600 (titles, buttons), 700 (rare emphasis).
- Body text is at least 16 px at "normal" size; the Settings text-size control scales the whole
  root, so size things in rem (Mantine does this) and never fix pixel heights on text containers.
- Hebrew reads better with a little extra line height: about 1.6 for body text, 1.25–1.35 for
  headings.
- A small type scale is enough: caption, body, body-large, section title, screen title. If you
  need a sixth size, you probably need better hierarchy instead.
- Align text to the start (right in Hebrew). Centre only short, standalone things: an empty
  state, a tile label, a single call to action.
- Avoid all-caps and letter-spacing tricks; they don't exist in Hebrew and hurt readability in
  Latin text for older readers.

## Colour

- Colours have **roles**, not just values:
  - **Primary (sea blue):** actions, links, selected state, focus. Not for large text blocks.
  - **Accent (warm sunset):** small highlights, a badge for something new, an illustration
    detail. At most one or two accent spots per screen.
  - **Neutrals (warm):** text, surfaces, dividers. Tinted slightly warm, never pure grey.
  - **Feedback:** green for success, amber for warning, red for errors. Always paired with an
    icon and words.
- Backgrounds create structure: a warm off-white page with white cards on it gives depth
  without a single border.
- Use a light tint of a colour (`variant="light"`) for soft emphasis (a selected chip, an info
  banner) instead of a saturated fill.
- Never use colour as the only signal (red text alone for errors, green dot alone for
  "available"). Add an icon and a word.
- Don't add colours that aren't in the theme. If you need one, it goes into the theme with a
  checked contrast ratio.
- High-contrast mode replaces tints with black/white and outlines. Make sure your design still
  makes sense when shadows and tints disappear (that's why every card also gets a border in
  high contrast).

## Depth: borders, shadows, surfaces

- **Not every box needs a border.** Prefer, in order: spacing → a background difference → a
  soft shadow → a thin, light border.
- Raised = interactive. Use a small shadow on tappable cards/tiles; flat for static content.
  Keep shadows soft and consistent (theme `shadow` tokens), with light coming from above.
- Generous, consistent corner radius (theme `defaultRadius`) gives the friendly feel. Don't mix
  sharp and round corners on one screen.
- Avoid boxes inside boxes inside boxes. One level of card on a page is usually enough; inside
  a card, use spacing and dividers.

## Icons, emoji and imagery

- Sub-apps have no icon set yet: use emoji, always next to a text label. Hub code may use Tabler icons (`@tabler/icons-react`) at one stroke width, sized relative to the text they sit
  next to (about 1.25× the font size).
- Icons always come with a visible label. Use familiar meanings only: a house for home, a gear
  for settings, a magnifier for search. If you need to explain an icon, it's the wrong icon.
- Sub-app icons are emoji in the manifest. Present them consistently: same size, centred on a
  soft tinted circle or rounded square, so a grid of different emoji still looks like one set.
- Pictures of real residents need consent and never go in the repo. Prefer emoji, simple
  illustrations or abstract shapes (waves, sun, dunes) for warmth.

## Motion

- Use motion to explain change (a sheet sliding up, an item fading out when deleted), not to
  decorate. Keep transitions short: 150–250 ms.
- Respect `prefers-reduced-motion`; the kit's CSS already turns transitions off for it.
- Nothing flashes, auto-plays or moves on its own for more than a few seconds.

## Avoiding the "admin form" look

Signs a screen looks like a back-office tool, and the fix:

| Symptom                                     | Fix                                                                |
| ------------------------------------------- | ------------------------------------------------------------------ |
| Bare white page, title, then controls       | Warm page background, a header area with context or a greeting     |
| Every section in an outlined box            | Remove borders; group with space or a single card with soft shadow |
| All text the same black and weight          | Dim secondary text, bold only titles and values that matter        |
| Grey everywhere                             | Warm neutrals, one colour for actions, one small accent            |
| Controls stretched to full width on desktop | Constrain content width; let the page breathe                      |
| Labels like "Text size" with no example     | Show the effect: a live preview, an icon, or a short description   |
