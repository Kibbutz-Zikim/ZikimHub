# 0007 — Privacy and personal data

**Status:** Accepted (2026-12-19). Amended by [ADR 0020](0020-optional-phone-numbers.md): adults may add a phone number.

## Context

Emails (and, if WhatsApp is ever added, phone numbers) are personal data and must be protected. Israel's Privacy Protection Law (Amendment 13, in force since August 2025) applies. Minors need extra care. The repository is public.

## Decision

1. **Collect as little as possible.**
   - Adults: display name, email, and optionally an avatar.
   - Children: first name or nickname only. No email, phone, birth date or photo.
2. **Contact details never reach sub-apps.**
   - Email lives only in Supabase's `auth` schema, which the public API doesn't expose.
   - The SDK gives sub-apps a user's ID, display name, avatar, roles and locale. Nothing else.
   - CI fails any sub-app migration or code that touches `auth.users` (other than `auth.uid()`).
3. **Only hub admins can see contact details**, through an admin-only path, for managing the allowlist.
4. **Directory is opt-in.** Members aren't anonymous inside sub-apps (for example, "booked by Dana"), but appearing in a browsable resident directory is a per-user setting that defaults to hidden.
5. **No personal data in the repository.** No real names, emails or phones in code, seeds, tests, issues or screenshots. Seeds use obviously fake data. Backups go only to private storage, encrypted (ADR 0011).
6. **No third-party analytics or trackers.**
7. **Deleting an account** removes the personal data. A sub-app may keep records it needs (such as a loan history), shown as "former member".

## As built (2026-12-21): names

- **People can't rename themselves.** The display name comes from the allowlist entry made by a hub
  admin, and only hub owners change it (runbooks/people-and-access.md). The database refuses a
  rename from the person's own account. Reason: the hub isn't anonymous, and a member must not be
  able to pose as someone else.

## As built (2026-12-21): profile pictures

- A person's picture is their initials by default, or an emoji they pick, or (adults only) a photo.
- Photos are shrunk on the device to a 256 px square (about 20 KB) and kept in the **private**
  `avatars` storage bucket, one folder per person. Only signed-in members can see them, through
  links that expire; only the person can add, replace or remove their own.
- **Children can't upload photos.** The database refuses a photo for a child profile, and the
  profile page offers them emoji only.

## As built (2026-12-24): charge numbers

- A member's number in the kibbutz's account system is protected like a contact detail. Only hub
  admins and people they permit can see it ([ADR 0018](0018-charge-approval-and-numbers.md)).
- This is an exception to point 2: an app can show these numbers, only to those people.

## As built (2026-12-24): phone numbers

- An adult can add their phone number in their profile, and change or remove it. It is optional. Hub
  admins can set it too.
- It is the second exception to point 2: hub admins see it, and so do the admins of an app the person
  has used ([ADR 0020](0020-optional-phone-numbers.md)). Emails still never reach sub-apps.

## Consequences

- Sub-apps that need to contact a user (for example "your book is due") use the SDK's notification service, never the address directly.
- A short privacy notice is shown at first sign-in, in all four languages.
