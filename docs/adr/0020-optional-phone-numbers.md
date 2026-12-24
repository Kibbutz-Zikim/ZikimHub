# 0020 — Optional phone numbers

**Status:** Accepted (2026-12-24, decided by the hub team). Amends [ADR 0007](0007-privacy-and-pii.md), which kept phone numbers out of the hub's data and away from every sub-app.

## Context

Some apps need a person to call another: whoever manages the clubhouse has to reach the person who booked it. Without a hub feature, each app would ask for a number in its own form and keep its own copy, readable by whoever that app allows and never deleted.

## Decision

- **Adults may add their phone number in their hub profile.** It is optional. They can change or remove it at any time. Hub admins can also add, change or remove it in the People app, once the person has signed in for the first time. Children can't have one.
- **Who can read it:** the person, hub admins, and admins of an app **in which that person created a record**. Other residents can't. The profile page says so where the number is entered.
- **Apps get it only through `usePhoneNumbers(userIds)`**, which works for the app's admins. For everyone else, an app knows only whether the signed-in person has added one (`me.hasPhone`).
- **Apps never ask people to type a number and never save one in a record.** They look it up when they show it, so there is one copy.
- **The database enforces who can read it** (`hub.contact_phones`). It is deleted with the profile.

## Why "created a record in the app"

An app admin needs to call people about something they did in the app, not to have a list of every resident's number. A record's owner is always the person who created it and can't be changed, so an app admin can't extend this to others.

## Consequences

- An app must work for someone without a number.
- An app admin can see the number of anyone who ever used their app, for as long as a record of theirs is there. Choose app admins with that in mind.
- An app where staff create the record for someone else doesn't give access to that person's number.
- In the dev project, use made-up numbers only: participants share the test accounts, and some of them may manage an app.
- Emails stay as they were: hub admins only, never sub-apps.
