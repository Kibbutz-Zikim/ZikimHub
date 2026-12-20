# 0007 — Privacy and personal data

**Status:** Accepted (2026-12-19)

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

## Consequences

- Sub-apps that need to contact a user (for example "your book is due") use the SDK's notification service, never the address directly.
- A short privacy notice is shown at first sign-in, in all four languages.
