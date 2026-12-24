# 0010 — CI, PR gates and environments

**Status:** Accepted (2026-12-19)

## Repository layout

```
hub/                  shell: sign-in, launcher, settings, admin
packages/sdk/         platform API for sub-apps (+ CHANGELOG.md)
packages/ui/          accessible, RTL-ready components
apps/<slug>/          manifest.json, src/, locales/, tests/, migrations/
supabase/             config, hub migrations, Edge Functions
.claude/skills/       the participant integration skill
.github/              workflows, CODEOWNERS, PR template
docs/                 ADRs, runbooks, roadmap
```

## Gates on every PR (all required)

1. **Manifest check:** valid slug, translated names, icon, roles, `sdkVersion`, environments.
2. **Boundary check:** a sub-app imports only from its own folder, `@zikim/sdk` and `@zikim/ui`. No `auth.users` access.
3. **Lint, format and typecheck** (strict TypeScript).
4. **Unit tests** (Vitest).
5. **Translation completeness** in all four languages.
6. **DB migration check:** migrations apply cleanly to an empty database. Every new table has RLS turned on, and each app's tables are in its own schema (`app_<slug>`).
   _As built (2026-12-24):_ `pnpm check:db` runs on a temporary in-memory Postgres (PGlite) with a small stand-in for Supabase's own parts, so it needs no Docker. It also tries what each kind of person may do.
7. **Build and bundle-size budget.**
8. **End-to-end smoke and accessibility scan** (Playwright + axe) on a preview deployment.
9. **Preview URL** posted on the PR.

## Ownership and merging

- `CODEOWNERS`: hub code owners own everything by default. Each `apps/<slug>/` folder adds its team.
- Changes to `packages/`, `hub/`, `supabase/` (outside an app's own migrations folder) or `.github/` need hub code-owner approval.
- `main` is protected: PR required, all gates green, code-owner review, no force-push.
- Merging to `main` deploys to production automatically.

## Environments

| Env     | Supabase project | Frontend                  | Data      | Who                   |
| ------- | ---------------- | ------------------------- | --------- | --------------------- |
| Preview | dev              | one URL per PR            | fake seed | everyone              |
| Dev     | dev              | `dev.<project>.pages.dev` | fake seed | participants, testers |
| Prod    | prod             | `<project>.pages.dev`     | real      | residents             |

- Sub-apps with `"environments": ["dev"]` (for example the SDK demo app) are excluded from the production build.
- Migrations reach prod only through the merge pipeline, never by hand (except in the disaster-recovery runbook).

## Contributor access

GitHub Actions doesn't give secrets to PRs from forks, so preview deploys wouldn't work for fork PRs. Participants are therefore added as **repository collaborators** and push branches to the main repo, with `main` protected.

## Consequences

- Collaborators can push to any branch except `main`. That's acceptable.
- A **free GitHub organization** (instead of a personal account) would allow team-based CODEOWNERS and an easy handover to the kibbutz later. See open-topics.
