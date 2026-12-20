# RTL and multiple languages

Hebrew is the default and right-to-left; English, Spanish and Portuguese are left-to-right. The
hub sets `<html lang dir>` from the user's setting, and Mantine's `DirectionProvider` follows it.
Your job is to not fight it.

## Layout

- Think **start/end**, never left/right. Use logical CSS properties (`margin-inline-start`,
  `padding-inline-end`, `inset-inline-start`, `text-align: start`) and Mantine's logical
  props. Hard-coded `left`/`right` will look wrong in one of the directions.
- Flex rows and grids flip automatically with `dir`; don't reverse them by hand.
- Reading order follows direction: in Hebrew the most important item is on the right.

## Icons: what to mirror

Mirror icons that show **direction or progression in reading order**:

- back/forward arrows and chevrons (the kit's `PageHeader` already flips the back arrow)
- "next"/"previous", breadcrumbs separators, carousels
- icons of text lines or lists with bullets, "send" (paper plane), undo/redo, reply
- progress bars and sliders (fill from the start side)

Do **not** mirror:

- clocks and circular "refresh/sync" arrows that represent time
- checkmarks, plus, close (x), search magnifier, settings gear
- media controls (play, fast-forward), which follow tape direction
- logos, real-world objects (phone, camera, headphones) and anything with Latin text or numbers

Mirror with `style={{ transform: 'scaleX(-1)' }}` only when the direction is RTL: get it with
`directionOf(useSettings().locale)` from `@zikim/sdk`. Prefer kit components that already
handle this (`PageHeader`).

## Mixed-direction text

- User-generated content (names, posts, comments) can be in any language. Render it with
  `dir="auto"` (or `<bdi>`) so a Spanish post in the Hebrew UI displays correctly and
  punctuation doesn't jump to the wrong end.
- Emails, URLs, phone numbers and codes are always left-to-right: wrap or set `dir="ltr"` on
  them, including the input fields.
- Numbers use Western digits in all four languages; format them and dates with `useFormat()`
  so separators and order follow the locale.

## Text length

- Design for the longest translation. Spanish and Portuguese often run 20–35% longer than
  English; German-like extremes don't apply here, but "Configurações" is still much longer
  than "הגדרות".
- Never give text containers fixed widths or heights. Let buttons grow and labels wrap to two
  lines; avoid truncation with "…" for labels people need to read.
- Check every new screen in Portuguese at phone width and at extra-large text size.

## Language switching

- Show language options in their own name and script ("עברית", "English", "Español",
  "Português") with the right `lang` attribute, so screen readers pronounce them correctly.
- Never use flags for languages; a language is not a country.
- Switching language must not lose what the user was doing.

## Fonts

- Rubik covers Hebrew and Latin, so both scripts share one look. If you embed another font
  (you shouldn't need to), it must cover Hebrew and every accented Latin character used in
  Spanish and Portuguese (á, ã, ç, ñ, õ, ü…).
