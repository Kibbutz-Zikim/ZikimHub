# Roadmap

**Hackathon starts:** Thursday 2026-12-24, 19:00 Israel time. That leaves about 5 days from 2026-12-19.

The goal for the hackathon is not a finished hub. It's a hub that participants' agents can **integrate into reliably**: shell, sign-in, SDK, UI kit, CI gates, scaffold, skill. Features that only real residents need come after.

## Accounts Ofir needs to create (these can't be done by the agent)

- [x] GitHub: a free organization (`Kibbutz-Zikim`), public repo `ZikimHub`. Done 2026-12-20.
- [x] Supabase organization and the **dev** project ("Zikim Hub", eu-central-1, free). Done 2026-12-21. Prod project: later (P1).
- [ ] ~~Cloudflare account~~: not needed for the hackathon. GitHub Pages only for now; participants preview locally (open topic 13).
- [x] A dedicated Gmail account for sending sign-in codes (2-step verification on, plus an app password).
- [ ] A private GitHub repo `zikimhub-backups` (can wait until after the hackathon).

## Status on Mon 2026-12-21

**Done, including work pulled forward from Tue/Wed:** restyled hub and UI kit, kibbutz logo, app name, GitHub org and push, showcase on GitHub Pages, the participant skill (`zikim-app`), SDK CATALOG and CHANGELOG, the SDK tour reference app, two participant rehearsals (logs in `docs/trials/`), router and boundary lint, dev build in the local check, LICENSE and draft CLA.

**Slipped, blocked on accounts:** the Supabase schema, email-code sign-in, and the SDK user, roles and data client (no Supabase dev project or sender Gmail yet). ~~PWA install support~~ (done 12-21). Per-PR preview deploys (waiting on the hosting decision, open topic 13).

**Done since (12-21, later):** the hub schema with RLS on dev, allowlisted email-code sign-in (tested with a real email on 12-24), dev test accounts with password sign-in, SDK 0.2.0 `useCurrentUser()`, CODEOWNERS, PR and SDK-proposal templates, branch protection on `main`.

**Done 12-23:** `pnpm new-app` (new apps no longer need a `package.json`), the People app, developer mode, kit fixes from the rehearsals (SDK 0.7.0), the participant quick start ([he](quick-start.he.md), [en](quick-start.en.md)).

**Not started:** see [Open work](#open-work).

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

## Open work

Bugs, ideas and everything left to do are tracked as [GitHub issues](https://github.com/Kibbutz-Zikim/ZikimHub/issues) (since 2026-12-24), so this
page no longer lists them. The [project board](https://github.com/orgs/Kibbutz-Zikim/projects/1/views/2) shows what's to do, in progress and done.

- [Needed before real residents join](https://github.com/Kibbutz-Zikim/ZikimHub/issues?q=is%3Aissue+is%3Aopen+label%3Abefore-launch): the gate to
  production.
- [Someone needs to decide](https://github.com/Kibbutz-Zikim/ZikimHub/issues?q=is%3Aissue+is%3Aopen+label%3Adecision). The background and current
  assumptions stay in [open-topics.md](open-topics.md).
- [Bugs](https://github.com/Kibbutz-Zikim/ZikimHub/issues?q=is%3Aissue+is%3Aopen+label%3Abug)
- [Later](https://github.com/Kibbutz-Zikim/ZikimHub/issues?q=is%3Aissue+is%3Aopen+label%3Alater)
