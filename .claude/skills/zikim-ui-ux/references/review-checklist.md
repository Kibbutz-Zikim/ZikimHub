# Review checklist

Run through this before handing over any UI change. Open the screen in the running hub
(`pnpm dev`), at phone size (375×812) and at desktop size. Change language, text size and
contrast from the hub's Settings page.

## First impression (squint test)

- [ ] In one second, can you tell what the screen is and what the main action is?
- [ ] Exactly one primary (filled) button; everything else is visibly secondary.
- [ ] Secondary text is dimmer/smaller; no more than three levels of emphasis.
- [ ] It feels warm and calm: warm background, soft depth, not a grid of outlined boxes.
- [ ] Nothing looks unfinished: no lone tiny element floating in a big empty area.

## Layout and spacing

- [ ] Spacing uses theme tokens; more space between groups than within them.
- [ ] Body text lines aren't too long on desktop; content width is constrained.
- [ ] No horizontal scrolling at 375 px wide, in any language, at extra-large text.
- [ ] Main actions are reachable with a thumb on a phone; nothing important hides behind
      sticky bars.

## Touch and interaction

- [ ] Every target is at least 48×48 px with space between targets; child-facing primary
      actions are larger.
- [ ] Every action has a visible text label.
- [ ] Nothing requires drag, long-press, swipe or a multi-finger gesture without a tap alternative.
- [ ] Every tap gives visible feedback; buttons show loading and can't double-submit.

## States

- [ ] Loading, empty, error and content states all exist and look designed.
- [ ] Errors say what happened and what to do, with retry when it helps; no codes or jargon.
- [ ] Destructive actions are confirmed by name or can be undone.

## Language and direction

- [ ] Hebrew: right-to-left, directional icons mirrored, non-directional icons not.
- [ ] Portuguese and Spanish: nothing truncated or overflowing.
- [ ] All new strings exist in he/en/es/pt (`pnpm check:i18n`); Hebrew actions use the infinitive.
- [ ] User-generated text uses `dir="auto"`; emails/codes are `dir="ltr"`.
- [ ] Dates and numbers come from `useFormat()`.

## Accessibility

- [ ] High contrast mode: everything visible, cards outlined, nothing relies on a tint or shadow.
- [ ] Keyboard only: every control reachable in a sensible order, focus always visible.
- [ ] Inputs have visible labels; images and icons that carry meaning have text alternatives.
- [ ] Colour is never the only signal.
- [ ] Respects reduced motion; nothing flashes.

## Repo rules

- [ ] UI comes only from `@zikim/ui` (sub-apps import nothing from Mantine or other UI libraries).
- [ ] No new raw colours or pixel values; new tokens went into the theme.
- [ ] No real names, emails, phones or photos in code, fixtures or screenshots.
- [ ] `pnpm run check` passes.
