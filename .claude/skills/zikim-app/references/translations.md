# Translations

Every text a resident sees exists in Hebrew, English, Spanish and Portuguese. Hebrew is the
default and reads right-to-left. Write all four as you go: the translation check fails a pull
request with a missing key.

## Where texts live

- Your texts: `apps/<slug>/locales/{he,en,es,pt}.json`, loaded under the namespace `app.<slug>`.
  Read them with `const { t } = useAppT();`.
- The tile name and description: in `manifest.json`, not in the locale files.
- Nest keys by screen: `{ "board": { "title": "…", "empty": { "title": "…" } } }` → `t('board.empty.title')`.

## What the check verifies (and what it doesn't)

`pnpm check:i18n` checks that all four files exist and parse, that every key exists in all four
with a non-empty value, and that plural keys have the forms each language needs.

It does **not** check your code: a key you mistype in `t('...')`, or forget to add to every file,
passes the check and shows the raw key on screen. Look at every screen in at least Hebrew and one
other language before you finish.

## Plurals

Use `t('key', { count })` with suffixed keys. Forms required by the check:

| Language   | Required forms           | Notes                                                          |
| ---------- | ------------------------ | -------------------------------------------------------------- |
| Hebrew     | `_one`, `_two`, `_other` | `_two` is a real form: "שתי תגובות", "יומיים", "שעתיים".       |
| English    | `_one`, `_other`         |                                                                |
| Spanish    | `_one`, `_other`         | `_many` (optional) is used only for millions: "1 millón de …". |
| Portuguese | `_one`, `_other`         | Same as Spanish.                                               |

`_zero` is optional in every language, for a friendlier "No replies yet" instead of "0 replies".

```json
// he.json
{ "replies_zero": "אין עדיין תגובות", "replies_one": "תגובה אחת", "replies_two": "שתי תגובות", "replies_other": "{{count}} תגובות" }
// en.json
{ "replies_zero": "No replies yet", "replies_one": "1 reply", "replies_other": "{{count}} replies" }
```

## Interpolation and formatting

- Insert values with `{{name}}`: `t('greeting', { name })`. Values are not HTML-escaped by i18n,
  but React escapes them on render, so plain strings are safe.
- Never build sentences by joining pieces (`t('a') + name + t('b')`): word order differs between
  languages. Put the whole sentence in one key with placeholders.
- Format numbers, dates and times with `useFormat()` before inserting them:
  `t('due', { date: format.date(due, { dateStyle: 'long' }) })`.
- `format.relative(value, unit)` takes a signed number and a unit you choose
  (`format.relative(-2, 'day')` → "שלשום" / "2 days ago"). **Known issue:** in Hebrew, one and two
  hours/minutes come out as "לפני שעה (1)". Until it's fixed, prefer days for anything over a
  day, or show the time instead.

## Showing a specific language

To show a text in a language other than the resident's (a language picker preview, a side-by-side
comparison), pass `lng`: `t('greeting', { lng: 'es' })`. All four languages of your app are loaded.
`useFormat()` always uses the resident's language; there's no per-language formatter yet.

## Latin words inside Hebrew sentences

A Latin name or code inside a Hebrew sentence can make the words around it jump to the wrong place
("SDK", a version number, an English product name). Keep such words out of the sentence where you
can. Otherwise put them in their own element with `dir="ltr"`, or add a left-to-right mark (U+200E)
right after the Latin word in the translation.

## Text written by residents

Show anything a resident wrote (a post, a comment, a description) with the kit's `UserText`:

```tsx
const { locale } = useSettings();
await notes.add({ text, lang: locale }); // save the writer's language with the record
<UserText lang={record.data.lang}>{record.data.text}</UserText>;
```

It always shows the **original** language, whatever the reader's settings, reading right-to-left or
left-to-right as the text needs. Never translate it for them automatically. Where the device can
translate on its own, `UserText` adds a small "Translate / Show original" button; nothing is sent
to any outside service. Don't add other translation services: they cost money or send residents'
words to a third party.

## Writing style

Follow `references/writing.md` in the `zikim-ui-ux` skill. In short: plain words a 10-year-old
understands; Hebrew buttons in the gender-neutral infinitive ("לשמור", not "שמור"); Spanish "tú",
Portuguese "você"; error messages say what happened and what to do next.
