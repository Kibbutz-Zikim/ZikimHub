# 0006 — Roles, governance, guardians and children

**Status:** Accepted (2026-12-19)

## Two separate layers

| Layer       | Who                                           | Where it's defined        | Controls                      |
| ----------- | --------------------------------------------- | ------------------------- | ----------------------------- |
| **Code**    | Hub code owners; sub-app code owners          | GitHub `CODEOWNERS`       | What gets merged and deployed |
| **Runtime** | Hub admins; sub-app admins; members; children | Database (`hub.*` tables) | What people can do in the app |

## Runtime roles

- **Hub owner** (a small set, the hub code owners): granted directly in the database by someone with Supabase project access. Admin emails never go in the public repo. Owners grant and revoke hub admin.
- **Hub admin** ("the selected few"): approves new users (adds them to the allowlist), assigns roles, revokes sessions, pairs devices.
- **Sub-app admin:** one or more per sub-app, scoped to that sub-app only, for example the gym admin. Granted by hub admins.
- **Member:** a signed-in adult resident.
- **Child:** a managed profile with no email (see below).

Each sub-app has one or more **code owners** (GitHub) and one or more **admins** (runtime). They can be different people.

## Guardians and children

- A guardian (an adult member) creates a **child profile** with a **first name or nickname only**. Nothing else is collected (ADR 0007).
- **Signing in a child's device:**
  1. The child's device opens the hub and shows a QR code (a short-lived pairing request).
  2. The guardian scans it with their signed-in hub app.
  3. The guardian's app asks **"Who is signing in?"** and lists their registered children.
  4. The guardian picks a child and confirms. The child's device is signed in as that child.
- The same pairing flow lets a **hub admin sign in a senior's device**, choosing an adult account instead.
- Children get the `child` role. Sub-apps declare which features children may use (for example, no wallet).
- **Child to adult:** a hub admin (or the guardian) converts the profile. They attach an email, change the role to `member` and remove the guardian link. **The user ID stays the same**, so history (loans, bookings) carries over.

## Implementation notes

- A pairing request lives in `hub.device_pairings` (random ID, a few minutes' lifetime, single use). Approval runs in an Edge Function with service privileges, which issues a one-time sign-in token that only the waiting device can redeem.
- A child auth user is created with an internal placeholder address that never receives mail.
