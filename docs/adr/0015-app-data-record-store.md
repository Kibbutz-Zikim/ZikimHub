# 0015 — App data: a shared record store first, per-app schemas later

**Status:** Accepted (2026-12-21). Amends ADR 0010's "each app's tables are in its own schema (`app_<slug>`)" for the hackathon period. Extended by [ADR 0019](0019-admin-only-collections.md): collections that only an app's admins can write.

## Context

Hackathon apps are built in one night, mostly by AI agents, by people who are often new to databases. Per-app schemas would mean every participant writes SQL migrations and row-level security, CI has to verify them, and each new schema must be exposed in the Data API: a dashboard step that proved unreliable on 2026-12-21 (the saved setting didn't reach the running service until it was re-saved). A mistake in a participant's RLS would expose residents' data.

## Decision

- **One shared table, `hub.app_records`, with fixed rules.** Each record belongs to an app (`app_slug`), a named collection (`"items"`, `"votes"`), an owner (the person who added it) and a visibility:
  - `members`: every signed-in person can read it;
  - `private`: only its owner and the app's admins.
    Owners and app admins can change or remove a record; nobody can move a record to another app, collection or owner. Anonymous visitors get nothing. The data is a JSON object of at most 16 KB.
- **Apps never write SQL.** The SDK gives them `useCollection(name)` (`list`, `get`, `add`, `update`, `remove`) and `useRecords(name)` (loading, error and reload handled). The owner's display name comes with each record, never an email.
- **Without a backend** (tests, the public showcase with sign-in off), the SDK uses a local stand-in that keeps records in the browser, so apps work unchanged.
- **Per-app schemas remain the path for apps that outgrow this** (relational data, constraints, ledgers, heavy queries). They are designed and reviewed one app at a time, after the hackathon, through the merge pipeline.

## Consequences

- Isolation between apps is by convention, not by the database: row-level security knows the person, not which app's code is asking. A record visible to a member can be read by any app that member uses. Apps must not store secrets or contact details in records (the docs and the SDK say so).
- No relational queries or constraints: apps filter with simple "data contains" matches and do the rest in code. Fine for hackathon-scale data.
- One table holds all app data, so the free tier's 500 MB is shared. Cost watch tracks the database size; records are capped at 16 KB each.
- `app_slug` isn't checked against the apps that exist. A registry check can be added if misuse ever appears.
