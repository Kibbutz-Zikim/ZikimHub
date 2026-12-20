# 0011 — Backup and disaster recovery

**Status:** Accepted (2026-12-19)

## Context

The Supabase free plan has **no automatic backups**. The ledger, bookings and the user list must survive mistakes, a bad migration, account loss or a provider failure. The budget is $0.

## Decision

- A **nightly GitHub Action** dumps the prod database with the Supabase CLI: roles, schema and data, **including the `auth` schema** (users and identities).
- File storage (images, attachments) is synced in the same job.
- The dump is **encrypted** with `age`, using a public key. The private key is held offline by two or more hub owners and never stored in GitHub.
- The encrypted dump is pushed to a **separate private GitHub repository** (`zikimhub-backups`).
  Never to the public repo, and never as a workflow artifact (artifacts on public repos are downloadable).
- Retention: 14 daily copies, 8 weekly copies and 12 monthly copies (older files are pruned by the job).
- The job fails loudly if a dump is empty or much smaller than the previous one.
- **Restore drill:** before real residents are onboarded, and then monthly, the latest backup is restored into the dev project and checked.
- Procedures live in [runbooks/disaster-recovery.md](../runbooks/disaster-recovery.md).

## Consequences

- Worst-case data loss is about 24 hours (recovery point objective, RPO). The target time to restore is a few hours (RTO).
- Losing the `age` private key makes every backup useless, so it is held by at least two people.
- Supabase Pro would add managed daily backups. That requires a budget decision.
