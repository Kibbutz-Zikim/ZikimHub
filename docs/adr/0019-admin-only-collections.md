# 0019 — Admin-only collections

**Status:** Accepted (2026-12-24). Extends [ADR 0015](0015-app-data-record-store.md).

## Context

In the shared record store, anyone signed in can add a record to any app. That suits posts and sign-ups. It doesn't suit records people must be able to trust, such as prices or what someone bought: hiding the "Add" button from people who aren't admins doesn't stop them, because the hub's API accepts the record anyway. The review of the first app that records purchases showed that a made-up purchase would end up on another person's bill.

## Decision

- **A collection whose name starts with `admin-` can be written only by that app's admins** (and hub admins), e.g. `admin-purchases`. This covers adding, changing and removing, even for a record's own owner once they are no longer an admin.
- **The database enforces it**, with extra rules on `hub.app_records` that apply on top of the existing ones. The SDK refuses first, so tests and the local stand-in behave the same.
- **Reading doesn't change:** `members` or `private`, as before.

## Why the name, and not a setting

A setting in the app's manifest would have to be copied into the database, and an app would be unprotected whenever the two didn't match. The name travels with every record, needs no setup, and shows in the code what is protected.

## Consequences

- Staff who record sales must be admins of the app. That also lets them see each other's records.
- Records that are already in another collection don't move. To protect them, an app switches to a new `admin-` name.
- The rule says who may write a record, not whether its content makes sense. Apps should still skip records that don't fit.
- Members' own records, such as sign-ups, stay in normal collections. An app must still treat their content as something the member can change.
