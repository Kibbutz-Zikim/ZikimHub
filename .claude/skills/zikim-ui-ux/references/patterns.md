# Patterns

Proven layouts for the screens ZikimHub needs. Follow these unless there's a strong reason not
to; consistency across sub-apps is itself a usability feature.

## Home / launcher

- Greet the person by first name and give quick context (date, maybe one timely item). It makes
  the app feel like it belongs to the community, not to a vendor.
- App tiles: big, tappable, consistent. Emoji icon on a soft tinted shape, name below, optional
  one-line description. Two columns on phones, more on wider screens.
- Keep the number of choices manageable. With more than about 8 apps, group them (for example,
  "Everyday", "Events", "Services") or put favourites first. People find things faster among
  fewer, clearly grouped options.
- Most important or most used first. Order should be stable, not shuffled.
- One tile with a single app still needs to look intentional: a lone small card in a big empty
  page looks broken. Make tiles fill the row on phones, or show a friendly section around them.

## Navigation

- On phones, primary navigation is a **bottom bar with 3–5 labelled destinations** (for example
  Home, Apps, Settings). Labels are always visible, never icon-only, never truncated.
- Inside a sub-app, use the kit's `PageHeader` with a labelled back button. The back button goes
  to the previous level, predictably.
- Don't hide main destinations behind a hamburger menu.
- Keep the current location obvious: highlighted bottom-bar item, a screen title.
- Sticky headers and bottom bars must not cover focused elements or the last item of a list
  (add bottom padding equal to the bar height, plus the device safe area).
- Respect safe areas (notches, home indicator) in installed PWA mode:
  `env(safe-area-inset-*)`.

## Lists

- Each row is one tappable target with a clear primary line and an optional dimmed secondary
  line. Put the most identifying information first.
- Use avatars or emoji to make scanning easier.
- Long lists: add search when there are more than about 20 items; filters as chips above the list.
- Destructive row actions go behind a menu or a confirmation, not a swipe alone.

## Forms

- One column. Labels above fields (not placeholders as labels; placeholders disappear).
- Ask for as little as possible. Every field is a reason to quit.
- Mark the few optional fields "(optional)" rather than starring required ones.
- Use the right input types (`type="email"`, `inputMode="numeric"`) so phones show the right
  keyboard. Email and phone fields are `dir="ltr"` even in Hebrew.
- Validate on submit or on blur, not on every keystroke. Put the error under the field, in
  words, with how to fix it, and move focus to the first error.
- The submit button says what it does ("לשלוח בקשה", "Book the room"), not "OK" or "Submit".
- Prefer choices over typing: segmented controls or big radio cards for 2–5 options.

## Sign-in (email code)

- Two simple steps: email → code. Explain what will happen ("We'll email you a 6-digit code").
- Code input accepts paste and autofill; one field, not six boxes that break paste.
- Neutral message whether or not the email is on the allowlist; offer "didn't get it? Send
  again" after a short delay, and say where to get help.
- Never say "invalid"; say what to do.

## Loading

- If something takes longer than about 0.4 s, show progress. Wait about 300 ms before showing
  a loader so fast loads don't flicker.
- Prefer skeletons (grey shapes in the layout of the real content) for content screens, and a
  spinner with a short label for actions ("Saving…").
- Buttons that start an action show a loading state and can't be tapped twice.

## Empty states

An empty state is a first impression, not an error. Include:

1. A friendly visual (emoji or simple illustration).
2. A short headline saying what will appear here ("No bookings yet").
3. One sentence on why it's empty or what to do.
4. The primary action that fills it ("Book a room"), when the user can.

Distinguish "nothing here yet", "no results for this search" (offer to clear filters) and
"couldn't load" (that's an error, below).

## Errors

- Say what happened in plain words, whether their work is safe, and what to do next, with a
  retry button when it might help.
- Never blame the user, never show codes or stack traces, never use humour for errors.
- Keep the rest of the screen working if only one part failed (the hub's error boundary
  contains crashed sub-apps; do the same inside your app for independent sections).

## Success and feedback

- Every action gets visible feedback within a moment: a state change, a short message, a moved
  item.
- Confirm completion in words ("Booked for Tuesday 18:00") and show the result, not just a
  checkmark.
- Toasts are fine for low-stakes confirmations; keep them on screen at least 5 seconds and
  never put the only copy of important information in a toast.

## Confirmations and undo

- Prefer **undo** over "Are you sure?" for reversible actions.
- For irreversible actions, confirm with a dialog that names the thing and the consequence, with
  buttons that say the action ("Cancel booking" / "Keep booking"), not "Yes/No".

## Settings

- Show the effect, not just the option: language buttons in their own language and script;
  text size with a live preview; contrast with a sample.
- Group related settings, short descriptions under each, save automatically and say so.
