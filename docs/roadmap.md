# Roadmap

**Hackathon starts:** Thursday 2026-12-24, 19:00 Israel time. That leaves about 5 days from 2026-12-19.

The goal for the hackathon is not a finished hub. It's a hub that participants' agents can **integrate into reliably**: shell, sign-in, SDK, UI kit, CI gates, scaffold, skill. Features that only real residents need come after.

## Accounts Ofir needs to create (these can't be done by the agent)

- [ ] GitHub: a free organization (recommended, see open-topics #7) or a personal repo, public.
- [ ] Supabase account, with two free projects: `zikimhub-dev` and `zikimhub-prod`. Region: closest to Israel (for example, Frankfurt `eu-central-1`).
- [ ] Cloudflare account (free) for Pages.
- [ ] A dedicated Gmail account for sending sign-in codes (2-step verification on, plus an app password).
- [ ] A private GitHub repo `zikimhub-backups` (can wait until after the hackathon).

## Before the hackathon (P0)

| Day       | Work                                                                                                                                                                                                                                                                                                |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sat 12-19 | ✅ Decisions (ADRs), open topics, cost watch, DR runbook draft. Repo initialized.                                                                                                                                                                                                                   |
| Sun 12-20 | ✅ Monorepo skeleton (pnpm workspaces). Hub shell: layout, launcher, settings (language, text size, contrast). `packages/ui` base on Mantine with RTL. i18n wiring for 4 languages. CI: lint, typecheck, unit tests, build. _(PWA install support moved to Mon.)_                                   |
| Mon 12-21 | Supabase hub schema: profiles, roles, allowlist, app registry, app admins, RLS. Email-code sign-in with the allowlist check and persistent sessions. `packages/sdk` v0.1: user, roles, `t()`, db client scoped to the app's schema, formatting helpers. Preview deploys to Cloudflare from Actions. |
| Tue 12-22 | `pnpm new-app <slug>` scaffold and manifest schema. Reference sub-app. CI gates: manifest, boundaries, translation completeness, migration and RLS check, Playwright + axe. CODEOWNERS, PR template, SDK-proposal issue template, SDK CATALOG and CHANGELOG. Draft of the **integration skill**.    |
| Wed 12-23 | **Dogfood:** a fresh agent builds the SDK demo app (dev-only) using only the skill. Fix every gap it hits. Seed fake data in dev. Participant quick-start doc. CLA drafted. Invite collaborators.                                                                                                   |
| Thu 12-24 | Buffer and freeze by noon. Final run-through of the participant flow from a clean machine.                                                                                                                                                                                                          |

**Minimal admin for the hackathon:** allowlist and roles can be managed in the Supabase dashboard. The full admin UI comes later.

## After the hackathon, before real residents (P1, the gate to production)

- [ ] Nightly encrypted backups, plus the **first restore drill** passing (ADR 0011).
- [ ] Admin UI: allowlist, roles, app admins, revoke sessions, turn apps on or off.
- [ ] Guardian and child profiles, QR device pairing, child-to-adult conversion (ADR 0006).
- [ ] Privacy notice in 4 languages; account deletion.
- [ ] Hebrew review of hub strings.
- [ ] Keep-alive workflow and the cost-watch usage automation.
- [ ] Review the hackathon sub-apps for prod readiness, one by one.

## Later (P2)

- Web push notifications (SDK service).
- Opt-in resident directory.
- Wallet gateway to the kibbutz account system (ADR 0014).
- WhatsApp sign-in codes (when the budget allows).
