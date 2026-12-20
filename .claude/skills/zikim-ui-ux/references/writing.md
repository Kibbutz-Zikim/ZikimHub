# Writing UI text

Words are most of the interface. In a four-language app used by children and seniors, they need
to be short, plain and consistent.

## Voice

- A helpful neighbour: warm, direct, calm. Not corporate, not cutesy, no exclamation marks
  everywhere.
- Speak to the person ("Your bookings"), about their goal, in their words, not the system's.
- Humour is fine in an empty state or a celebration, never in errors or anything about money,
  safety or other people.

## Plain language

- Words a 10-year-old understands. Short sentences (aim for under 15 words), one idea each.
- No tech or internal jargon: avoid "sync", "session", "invalid", "authenticate", "submit",
  "error 403", "null". Say "sign in", "something went wrong", "try again".
- Lead with the important part: "Pool closed today: maintenance", not "Due to scheduled
  maintenance, please be advised that…".
- Be specific: "Saved 2 minutes ago" beats "Saved"; "Book by Thursday 12:00" beats "Book soon".
- Use the same word for the same thing everywhere (pick "booking" or "reservation", not both).

## Buttons and links

- Verbs that say what happens: "Book the room", "Send", "Cancel booking". Avoid "OK", "Yes",
  "Submit", "Click here".
- Two to four words. They will grow in Spanish and Portuguese.
- Links describe their destination ("Library opening hours", not "more").

## Hebrew

- **Use the infinitive for actions** ("לשמור", "לשלוח", "לנסות שוב", "להירשם"). The imperative
  ("שמור", "שלחי") is gendered; the infinitive is neutral and standard in modern Hebrew UI.
- Avoid gendered second person where possible: rephrase around the action or the object
  ("ההזמנה נשמרה" rather than "שמרת את ההזמנה"), or use plural forms when addressing a group.
- Hebrew needs `_one`, `_two` and `_other` plural forms ("יום", "יומיים", "3 ימים"). The
  translation check enforces this.
- Write numbers as digits; dates and times via `useFormat()` so they follow the locale.
- Avoid English loanwords where a common Hebrew word exists ("הגדרות", not "סטינגס").

## Spanish and Portuguese

- Neutral, informal address: Spanish "tú", Portuguese "você". Avoid regional slang.
- Expect strings to be 20–35% longer than English; keep the English short so the others fit.
- Both have extra plural categories in some cases (`_many`); our check treats them as optional.

## Errors and messages

Pattern: **what happened → is my stuff safe → what to do.**

- "We couldn't save your booking. Nothing was lost. Check your connection and try again."
- Not: "Error: request failed (500)."
- Field errors say how to fix: "Enter the email you gave the office", not "Invalid email".

## Text for children

- Even shorter: a few words, concrete nouns, present tense.
- Every option also has a picture or emoji.
- Encouraging, never shaming ("Let's try again" rather than "Wrong").

## Translation keys

- Keys describe meaning, not wording: `booking.cancelConfirm.title`, not `areYouSure`.
- Never build sentences by concatenating pieces; word order differs. Use interpolation with the
  whole sentence in each language: `"Booked for {{day}} at {{time}}"`.
- Write all four languages in the same change; the CI check fails on missing keys.
