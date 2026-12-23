# 0016 — Built-in admin apps and developer mode

**Status:** Accepted (2026-12-23)

## Context

Hub admins need a screen for deciding who may sign in. It should look like any other app, but it
shows emails, and sub-apps must never see emails (ADR 0007). Separately, the SDK tour and test apps
are useful to developers and confusing to everyone else.

## Decision

**Built-in apps.** The hub has a few apps of its own, listed in `hub/src/apps/builtIn.ts`. They get
a tile and a page under `/apps/<slug>` like any app, but their code lives in `hub/src/admin/`, so the
rule for sub-apps stays without exceptions. Their slugs are reserved. An app marked
`audience: 'hubAdmins'` is shown only to hub admins; a sub-app's manifest can't ask for that.

**People** (`/apps/people`) is the first one. Admins add, rename and remove people, and mark
developers. Registration stays manual: there is no self-registration.

- `hub.allowed_identities` is the single list. Database triggers copy name and developer changes to
  the profile, and removing someone deletes their account.
- Owners alone grant and revoke hub admin. Nobody can remove themselves or an owner from the app,
  and only an owner can remove an admin. The database enforces this, not only the screen.
- An email can't be edited: remove the person and add the new address.

**Developer mode.** A person marked as a **developer** gets a "Developer mode" switch in Settings,
off by default and remembered per device. While it is on, apps with `"developerOnly": true` in their
manifest are shown. It decides what is shown, never what is allowed: it gives no access to data. The
`environments` rule still applies first, so a dev-only app isn't in the production build at all.

**Shared test accounts are never hub admins.** Their password is known to all participants, and a hub
admin can read every email. They are developers, so participants can open the SDK tour.

## Consequences

- Anyone who can sign in as a hub admin can read all emails. Keep the group small.
- To try "app admin" features with a test account, grant it on one app
  ([runbook](../runbooks/people-and-access.md)).
