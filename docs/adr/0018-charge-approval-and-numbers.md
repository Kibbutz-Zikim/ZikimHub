# 0018 — Charge approval and charge numbers

**Status:** Accepted (2026-12-24). Amends ADR 0007 (what sub-apps may see) and settles the "how is a
person linked to an account number" question in ADR 0014.

## Context

Members have a number in the kibbutz's own account system and buy with it, for example at the pub.
Someone who organizes a paid event needs a list of who to charge. The hub doesn't charge anyone; the
organizer uses the list outside the app. Knowing a number is enough to buy in that person's name, so
numbers have to be protected like contact details. The kibbutz agreed to the hub storing them.

## Decision

- **Hub admins enter it by hand** in the People app, per person: **charge approval** ("הרשאה לחיוב")
  and a **charge number** ("מספר לחיוב", digits, kept as text). Later the numbers may come from the
  kibbutz's system.
- **Several people may share a number** (a household). The admin is first shown who already has it and
  has to confirm.
- **Who sees numbers:** hub admins, and people a hub admin gave **"can see charge numbers"**. It is set
  per person and is separate from managing an app: the pub's admin may need it, the library's may not.
  Nobody else sees them, not even their own.
- **They see the numbers of everyone approved,** not only of people who signed up in their app.
- **Each app decides what charge approval means there.** `useCurrentUser().canBeCharged` tells an app
  about the signed-in person only. An app can let everyone in and limit one feature, and should say
  what the alternative is, such as paying in cash.
- **Apps get numbers through `useChargeNumbers(userIds)`**, which returns nothing without permission.
  Row-level security enforces it (`hub.charge_numbers`), not only the SDK.
- **Staff can pick a person from a list** (added 2026-12-24, for the pub): `useChargeablePeople()` gives
  the name, emoji and number of everyone with charge approval, only to those who may see numbers. They could
  already read all of it. It isn't a resident directory, which is still undecided (open topic 6). Photos are
  left out to save traffic.
- **Apps must not save a number in a record,** where other people could read it.

## Consequences

- The rules know the person, not the app: every app that a permitted person opens could read the
  numbers. Give the permission to few people, and check for `useChargeNumbers` and
  `useChargeablePeople` when reviewing an app.
- Looking at numbers isn't logged. Actual charging from the app would need a log and a new decision.
- **Never give a shared test account this permission while the database holds real numbers.** Its
  password is known to all participants. Real numbers wait for the residents' own database.
- Children have no approval by default (ADR 0014).
