# Roadmap

**Hackathon starts:** Thursday 2026-12-24, 19:00 Israel time. That leaves about 5 days from 2026-12-19.

The goal for the hackathon is not a finished hub. It's a hub that participants' agents can **integrate into reliably**: shell, sign-in, SDK, UI kit, CI gates, scaffold, skill. Features that only real residents need come after.

## Accounts Ofir needs to create (these can't be done by the agent)

- [x] GitHub: a free organization (`Kibbutz-Zikim`), public repo `ZikimHub`. Done 2026-12-20.
- [x] Supabase organization and the **dev** project ("Zikim Hub", eu-central-1, free). Done 2026-12-21. Prod project: later (P1).
- [ ] ~~Cloudflare account~~: not needed for the hackathon. GitHub Pages only for now; participants preview locally (open topic 13).
- [ ] A dedicated Gmail account for sending sign-in codes (2-step verification on, plus an app password).
- [ ] A private GitHub repo `zikimhub-backups` (can wait until after the hackathon).

## Status on Mon 2026-12-21

**Done, including work pulled forward from Tue/Wed:** restyled hub and UI kit, kibbutz logo, app name, GitHub org and push, showcase on GitHub Pages, the participant skill (`zikim-app`), SDK CATALOG and CHANGELOG, the SDK tour reference app, two participant rehearsals (logs in `docs/trials/`), router and boundary lint, dev build in the local check, LICENSE and draft CLA.

**Slipped, blocked on accounts:** the Supabase schema, email-code sign-in, and the SDK user, roles and data client (no Supabase dev project or sender Gmail yet). ~~PWA install support~~ (done 12-21). Per-PR preview deploys (waiting on the hosting decision, open topic 13).

**Done since (12-21, later):** the hub schema with RLS on dev, allowlisted email-code sign-in (waiting on the sender Gmail to test with real email), dev test accounts with password sign-in, SDK 0.2.0 `useCurrentUser()`, CODEOWNERS, PR and SDK-proposal templates, branch protection on `main`.

**Done 12-23:** `pnpm new-app` (new apps no longer need a `package.json`), the People app, developer mode, the participant quick start ([he](quick-start.he.md), [en](quick-start.en.md)).

**Not started:** migration/RLS and Playwright + axe gates, fake seed data, inviting collaborators (needs participant GitHub usernames, organizer question B1). Kit fixes found in the rehearsals (all-caps badges, unlabelled modal close button, wrapping at extra-large text, `NumberInput` in Hebrew, Hebrew relative time, a key check for translations used in code).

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
- [ ] Admin UI: ~~allowlist, hub admins~~ (done 12-23, the People app); app admins, revoke sessions, turn apps on or off.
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

## Feature backlog (added 2026-12-21, not yet scheduled)

1. **Dark/light theme in Settings.** A third setting next to text size and contrast (light, dark,
   follow the device). The kit provides both palettes; a sub-app can optionally supply its own
   light and dark colour overrides through the SDK, checked for 4.5:1 contrast in both.
2. **"Report a bug / suggest a feature" button** in the hub (and offered to every app). It opens a
   short form and creates a GitHub issue through a small server function holding a GitHub token, so
   residents need no GitHub account. No email account is needed for this. Issues are public: the form
   must warn people not to include personal details, and the function must never attach the
   reporter's email.
3. **Charge approvals (wallet groundwork).** The kibbutz keeps a list of residents who allowed
   charges to their account, plus a lookup by kibbutz member number. Open questions first (open
   topics 5, organizer D1/D2): who owns that data, can we read it online, and may we store member
   numbers at all. Until decided, the XML must never enter the repo or a shared chat; any import
   would go straight into an admin-only table, with only an "approved: yes/no" flag visible to apps.
4. **Fake users on demand for the hackathon.** A dev-only tool (admin page or script) where a
   participant creates test users for their app: adult, child, app admin, different languages and
   text sizes, without touching real email. Extends today's fixed `tester1..3` accounts.
5. **Notification controls in Settings** (added 2026-12-23). One "Notifications" menu, collapsible,
   where each person chooses what they get: a switch for the hub as a whole, and one per app. Turning
   the hub switch off silences every app. Goes together with web push (P2 above); apps send only
   through the SDK, so the hub can enforce these choices.
6. ✅ **User registration by hub admins, in the app** (added and built 2026-12-23, ADR 0016). A hub-admin screen to add,
   approve and remove the people who may sign in. Deliberately manual for now, with no open
   self-registration, so the community keeps close control over who is in. This is the allowlist part
   of the P1 "Admin UI" item. The screen shows emails, so only hub admins may open it, and it must
   never be reachable with a shared test account once real addresses are on the list.
