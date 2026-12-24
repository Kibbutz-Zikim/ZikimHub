# 0004 — Supabase backend, Cloudflare Pages hosting, $0 budget

**Status:** Accepted (2026-12-19). The hosting part is replaced by [ADR 0017](0017-github-pages-and-moving-later.md): GitHub Pages for now.

## Context

Under 50 users at first, maybe more later. **The budget is strictly $0.** If we approach a free-tier limit, we raise a flag ([cost-watch.md](../cost-watch.md)) rather than silently pay or degrade.

## Decision

- **Supabase (free plan):** Postgres, sign-in, file storage, realtime and Edge Functions.
  Two free projects: `zikimhub-dev` (hackathon and testing, fake data) and `zikimhub-prod` (real residents).
  _As built (2026-12-21):_ the dev project is "Zikim Hub" (`dqwmzqmlarepxeldwheg`, eu-central-1) in the Kibbutz Zikim Supabase organization; prod is not created yet. Project URLs and publishable keys live in `hub/src/backend.ts`.
- **Cloudflare Pages (free plan)** hosts the static app at `*.pages.dev`. No paid domain for now.
- Builds run in **GitHub Actions** (unlimited minutes on public repos), and the output is uploaded to Pages with `wrangler pages deploy`. This keeps us off Cloudflare's own build quota (500 builds per month). _Check that direct uploads really don't count toward that quota._
- **Email codes** are sent through custom SMTP from a dedicated Gmail account (with an app password). That is free and doesn't need a domain we own. _Check that Gmail app-password SMTP is still available when we set it up._

## Why Supabase

Postgres gives us relational data and ACID transactions (bookings, account ledgers). Row Level Security (RLS) enforces "who can see what" inside the database, even if a sub-app's code is buggy. Sign-in, storage and realtime come in the same free product.

Alternatives considered:

- **Firebase:** NoSQL is a poor fit for this data, and phone sign-in needs the paid plan.
- **Cloudflare D1:** we would have to build sign-in ourselves.
- **PocketBase on a VPS:** costs money and we would operate a server.

## Known free-tier limits (to verify on each review; see cost-watch)

- Supabase Free: about 500 MB database, 1 GB file storage, 5 GB egress, 50k monthly active users, 2 projects. **Paused after about 7 days of low activity. No automatic backups.**
- Cloudflare Pages Free: 500 builds per month (bypassed by direct upload), 20,000 files per site.
- Gmail SMTP: roughly 500 recipients per day.

## Consequences

- We need our own backups (ADR 0011).
- The dev project may pause between hackathon sessions. A scheduled GitHub Action keeps both projects active.
- Moving to Supabase Pro ($25/month) is the natural upgrade path. It needs an explicit decision because it breaks the $0 rule.
