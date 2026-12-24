# ZikimHub: notes for agents working on the hub itself

These notes are for work on the **hub platform**. Hackathon participants building a sub-app use the `zikim-app` skill in `.claude/skills/` instead.

## Read first

- Decisions: `docs/adr/`. Follow them. To change one, propose a new ADR rather than silently deviating.
- Open questions: `docs/open-topics.md`. Don't decide these on your own.
- Bugs and open work: GitHub issues (public, so no personal data in them).
- Budget is **$0**: anything that could add cost or approach a free-tier limit must be flagged (`docs/cost-watch.md`).

## Non-negotiables

- **No personal data in the repo**: no real names, emails or phones in code, seeds, tests, fixtures, issues or screenshots.
- Every user-visible string is translated into `he`, `en`, `es` and `pt`. Hebrew is the default and right-to-left.
- Sub-apps never see emails. The SDK exposes only ID, display name, avatar, roles, locale, and whether the
  person can be charged and has added a phone number. Charge numbers reach only people with permission
  (ADR 0018); phone numbers reach only admins of an app the person has used (ADR 0020).
- Every database table has RLS turned on. Sub-apps store data through the SDK's shared record store (ADR 0015); per-app `app_<slug>` schemas come later, one reviewed app at a time.
- UI goes through `packages/ui` (accessible, RTL-ready). No icon-only actions; touch targets of at least 48 px.
  For any visual or UX work, follow the `zikim-ui-ux` skill in `.claude/skills/`.
- Keep `docs/` up to date when behavior changes, especially the DR runbook and the SDK CHANGELOG/CATALOG.

## Environment

- Windows dev machine; Node 24, pnpm 10. No Docker, so use the shared dev Supabase project, not a local stack.

## Commands

```
pnpm install            # once
pnpm dev                # hub at http://localhost:5173 (dev environment, includes dev-only apps)
pnpm run check          # everything CI runs: format, lint, typecheck, translations, database, tests, build
pnpm new-app <slug>     # creates a working sub-app from scripts/new-app-template/
pnpm test               # unit tests only
pnpm check:i18n         # translation completeness only
pnpm check:db           # migrations and access rules, on a temporary database (no Docker needed)
```

## How sub-apps are wired

- Apps have no `package.json`; `@zikim/sdk`, `@zikim/ui` and `react` are root dependencies. A new app then
  never touches `pnpm-lock.yaml`, so pull requests don't fail CI's frozen install or conflict.
- `hub/build/zikimApps.ts` (a Vite plugin) discovers `apps/*/manifest.json` at build time and generates
  `virtual:zikim-apps`. Apps whose `environments` don't include the build's environment are not imported at all.
  An invalid manifest fails the build. Restart `pnpm dev` after adding a new app folder.
- The hub loads each app lazily, inside an error boundary, with its translations under the namespace `app.<slug>`.
- `apps/hello` is a dev-only test fixture for the hub. It is not the participant demo app.
