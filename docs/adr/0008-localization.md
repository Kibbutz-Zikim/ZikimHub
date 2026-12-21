# 0008 — Localization: Hebrew first, RTL

**Status:** Accepted (2026-12-19)

## Decision

- Supported languages: **Hebrew (`he`, default, right-to-left)**, English (`en`), Spanish (`es`), Portuguese (`pt`).
- The hub sets `<html lang dir>` from the user's language. The UI kit uses direction-neutral CSS (`margin-inline-start`, not `margin-left`), so layouts flip automatically.
- Every user-visible string goes through i18next. Each sub-app owns a namespace: `apps/<slug>/locales/{he,en,es,pt}.json`.
- Dates, numbers and currency are formatted with the browser's `Intl` API through SDK helpers, never by hand.
- Fonts must cover Hebrew and Latin scripts (for example, Rubik or Heebo).

## CI gates

- Every key must exist in all four languages, with no empty values.
- Hard-coded user-visible strings in JSX fail lint.
- End-to-end tests take screenshots of each sub-app in `he` and `en`, so RTL and LTR layout breaks are caught.

## As built (2026-12-21): text written by residents

- Resident-written text is always shown in its original language, whatever the reader's settings
  (kit component `UserText`).
- Translating it is optional, on request, and **on the device only**, through the browser's built-in
  Translator and LanguageDetector. It's free and the text never leaves the device. Where the
  browser doesn't offer it (today mostly everything except Chrome and Edge on computers), no
  translate button is shown. Every step has a time limit, because some browsers expose the feature
  but never answer.
- Wider coverage (phones, Safari) would need an online translation service: see open topics.

## Consequences

- Agents can draft the translations, but a human reviews the Hebrew, at least for hub-level strings.
