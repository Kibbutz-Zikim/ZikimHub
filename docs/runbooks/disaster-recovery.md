# Disaster-recovery runbook

> **Status: draft.** Commands are filled in and verified when the backup workflow is built (ADR 0011).
> Each scenario is checked during the restore drill. Keep this file short and exact.

## Before anything goes wrong

- [ ] At least 2 hub owners have Supabase and GitHub admin access, with 2FA turned on.
- [ ] All 3 hub owners (at least 2 at any time) hold the `age` backup **private key**, offline (a password manager plus a printed copy).
- [ ] The nightly backup workflow is green, and the last restore drill is less than 35 days old.
- [ ] This runbook is linked from the README, and owners know where it is.

## General rules during an incident

1. **Stop the bleeding first:** put the hub in maintenance mode (flag `hub.settings.maintenance = true`) or disable the affected sub-app.
2. **Don't "fix" prod by hand** unless a step below says so. Write down every action you take, with a timestamp.
3. Tell the community in plain language (for example in the kibbutz WhatsApp group) what's affected and when you'll update them next.
4. Afterwards, write a short blameless post-mortem in `docs/incidents/`.

## Scenarios

### A. One sub-app is broken or misbehaving

1. Hub admin: Admin → Apps → turn the app **off**. It disappears for users at once.
2. Revert the offending PR on GitHub (the revert goes through the normal gates and deploy).
3. Turn the app back on once the fix is deployed.

### B. Bad deploy (the whole hub is broken)

1. Revert the bad commit on `main`. The site redeploys by itself in a few minutes (ADR 0017).
2. If that fails, start the deploy workflow by hand: GitHub → Actions → the Pages workflow → **Run workflow**.

### C. Bad migration: data corrupted or lost

1. Turn on maintenance mode.
2. If the damage is limited to one app's schema, restore **only that schema** from last night's backup into a scratch schema, then copy the affected rows back. _(Commands: TBD.)_
3. If it's widespread, follow D.
4. Data lost since the last nightly backup can't be recovered (up to 24 hours).

### D. Full database restore

1. Turn on maintenance mode.
2. Download the latest backup from the private `zikimhub-backups` repo.
3. Decrypt it: `age -d -i <private-key-file> backup.tar.age > backup.tar`. _(Exact steps: TBD.)_
4. Restore into a **fresh** Supabase project (never over the broken one, which you keep for forensics). _(Commands: TBD.)_
5. Point the app's config (Supabase URL and anon key) at the new project and redeploy.
6. Re-apply sign-in settings: SMTP, redirect URLs and hooks (listed in `supabase/config.toml`).
7. Smoke-test sign-in, a sub-app and the admin pages, then turn off maintenance mode.
8. Users may need to sign in again on each device.

### E. Supabase project paused (free-tier inactivity)

1. Supabase dashboard → the project → **Resume project**. Possible for up to a year after it was
   paused, and the data comes back with it.
2. Check why the **Database watch** workflow didn't keep it awake (GitHub → Actions), and fix it:
   GitHub may have turned it off ([cost watch](../cost-watch.md#automation)).

### F. Lost access to the Supabase or GitHub account

1. Another hub owner with access takes over and removes the lost account's access.
2. If **no one** has access: create new accounts and follow D (with backups from the private repo) plus a new website address. This is why we keep 2 or more owners everywhere.

### G. Leaked secret (service-role key, SMTP password)

1. **Rotate it immediately** at the provider (Supabase → API settings; Google account → app passwords).
2. Update the GitHub Actions secrets.
3. Check the Supabase logs for misuse during the exposure window. If personal data may have been exposed, follow H.

### H. Personal data may have leaked

1. Contain it (G, and remove any public copy).
2. Notify the legal owner (מתיישבי זיקים - אגודה להתיישבות קהילתית אגודה שיתופית בע"מ) right away. Israeli privacy law may require reporting to the Privacy Protection Authority and telling the affected people.
3. Record what was exposed, when, and who was affected.

### I. A hub admin's account is compromised

1. Another owner revokes that user's admin role and all of their sessions (Admin → Users → "Sign out everywhere").
2. Review the audit log for actions taken by that account, and undo them.

## Restore drill (monthly, and before onboarding real residents)

1. Run scenario D against the **dev** project, using the latest prod backup.
2. Check row counts against prod for key tables, and sign in as a test user.
3. Wipe the dev project back to fake seed data afterwards. (Prod data must not stay in dev.)
4. Record the date and result here:

| Date | Who | Backup used | Result | Notes |
| ---- | --- | ----------- | ------ | ----- |
|      |     |             |        |       |
