# Designing for all ages

ZikimHub has managed child accounts (role `child`, first name only, set up by a guardian) and
many older residents. A design that works for a tired 80-year-old and an excited 7-year-old
also works better for everyone in between.

## Older adults (roughly 65+, especially 70+)

What goes wrong in usability studies: text too small and too light, targets too small, hidden
navigation, unforgiving input and vague errors.

- **Text:** never smaller than the kit's body size; avoid light grey text for anything that
  must be read. Dimmed text in our theme is tuned to pass contrast, so use that, not lighter.
- **Targets:** the 48 px minimum is a floor, not a goal. Primary actions should be full-width
  on phones. Keep 8 px or more between tappable things so a slightly-off tap doesn't hit the
  neighbour.
- **Navigation:** keep it visible and labelled (bottom bar with words, a "back" button with
  the word "back"). No hamburger menus hiding main destinations, no gestures as the only way.
- **One thing per screen** for multi-step tasks, with a clear "step 2 of 3".
- **Forgiving input:** accept spaces, dashes and different formats; trim whitespace; never reject
  for punctuation. Let people type a date or time instead of forcing a fiddly picker.
- **Errors:** short and specific, next to the field, saying how to fix it. Keep what they typed.
- **Stability:** don't move things around between visits. Familiar positions are how people
  find things.
- **Time:** no timeouts that lose work; no messages that disappear before they can be read
  (toasts stay at least 5 seconds, and anything important stays until dismissed).
- **Help:** a way to get help or reach a person in the same place on every screen (WCAG 2.2
  "consistent help").

## Children (role `child`, roughly 6–12)

Children differ a lot by age: a 6-year-old may barely read; an 11-year-old handles most adult
UI. Design child screens for the younger end of that band.

- **Bigger targets:** primary actions on child screens should be about 64–75 px tall. Small
  close/"x" buttons defeat young children; make "back" and "close" big and labelled.
- **Tap, don't drag.** Avoid drag-and-drop, long-press, multi-finger gestures and anything
  that needs quick reactions. If a drag exists, offer a tap alternative (also a WCAG 2.2
  requirement for everyone).
- **Pictures with words.** Pair every option with a clear picture or emoji so non-readers can
  choose, and keep the text short for early readers.
- **Obvious feedback.** Subtle changes are missed. When a child taps, something clearly happens:
  a visible state change, a short animation, a message. Never rely on sound alone (audio is
  often blocked or muted).
- **Shallow structure.** Fewer levels; offer the next thing in place rather than sending them
  back to the home screen to find it.
- **Familiar metaphors** over abstract symbols.
- **Forgive everything:** easy undo, no dead ends, no scary error text.
- **Keep adult things out of reach.** Settings that a guardian controls, anything involving
  other residents' information, and anything irreversible don't appear in child sessions, or
  sit behind a guardian step.
- **No ads, no dark patterns, no streaks or pressure mechanics.** Children can't tell
  promotions from content. Reward progress gently, if at all.
- Avoid placing important buttons at the very bottom edge on child screens, where they're
  tapped by accident while holding the device.

## Low literacy, new Hebrew speakers and other languages

Some residents read Hebrew as a second language. Plain words, short sentences, icons with
labels and consistent wording help them as much as children. See `writing.md`.

## Motor and vision differences at any age

- Respect the user's text-size and contrast settings; test at "extra large".
- Everything works with a keyboard and a screen reader: real buttons and links, labels on
  inputs, focus that's always visible and never hidden behind sticky bars.
- Sign-in must not require solving puzzles or remembering codes: allow pasting and
  autofill of the email code (`autocomplete="one-time-code"`), WCAG 2.2 "accessible
  authentication".
- Don't make people re-enter information they already gave in the same flow (WCAG 2.2
  "redundant entry").
