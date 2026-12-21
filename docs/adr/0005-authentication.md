# 0005 — Passwordless sign-in, allowlist, persistent sessions

**Status:** Accepted (2026-12-19)

## Context

Only community members may use the hub, but it isn't a high-security system. Users span every age, so typing a password on every visit isn't acceptable.

## Decision

- **No passwords in production.** Sign-in is a one-time code (OTP) sent by **email**.
- **WhatsApp codes: wanted, deferred.** WhatsApp authentication messages cost money (roughly $0.005 each in Israel, through Meta or Twilio), which breaks the $0 rule. They also need a verified Meta Business account and an approved message template. Tracked in [open-topics.md](../open-topics.md). Sign-in through Supabase's Send-SMS hook is designed so WhatsApp can be added later without changing the app.
- **No SMS.** Phone numbers are not used as a sign-in method.
- **Allowlist before sending:** a code is sent only if the address is on the allowlist (`hub.allowed_identities`). Unknown addresses get the same neutral "if you're registered, a code is on its way" message, so the hub doesn't reveal who is a member.
- **Remembered devices:** sessions stay alive until sign-out (refresh tokens rotate automatically). Users sign in about once per device.
- **QR device pairing** (no code typing) for children and for anyone who needs help, such as seniors. See ADR 0006.
- **Dev project only:** seeded fake test users can also sign in with a password, so hackathon participants don't use up the email quota. Password sign-in stays **off** in prod.

## As built (2026-12-21)

- The allowlist check is a `before insert` trigger on `auth.users` (`hub.enforce_allowlist`): an
  email that isn't in `hub.allowed_identities` can't become a user, so no code is sent. The sign-in
  screen shows the same neutral message either way.
- A second trigger creates the `hub.profiles` row with the display name from the allowlist. People
  can't change that name themselves (ADR 0007); hub owners can.
- Sessions are stored in the browser under `zikim.auth.v1` and refresh automatically.
- Day-to-day steps: [runbooks/people-and-access.md](../runbooks/people-and-access.md).
- Dev only: fake test accounts (`tester1..3@example.test`, `testchild@example.test`) sign in with a shared password from `node scripts/seed-dev-test-users.mjs`; the option appears only in dev builds. The password lives in the git-ignored `supabase/.dev-test-password`.
- Not built yet: QR device pairing.

## Why this is secure enough

- One-time codes avoid password reuse, which is the most common way accounts get taken over.
- The main residual risk is someone taking over a user's email account. That's acceptable for this threat model.
- Checking the allowlist first stops strangers from triggering message sends.

## Consequences

- Prod email sending is limited by the SMTP quota (see cost-watch).
- A lost device stays signed in until a hub admin revokes its sessions. The admin UI needs a "sign out everywhere" action.
