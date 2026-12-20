# 0009 — Accessibility for every age

**Status:** Accepted (2026-12-19)

## Context

Users range from young children to seniors. We target WCAG 2.1 AA, which also covers the Israeli standard IS 5568, as good practice.

## Decision

Accessibility is enforced by the platform, not left to each team:

- **Sub-apps must use `packages/ui` components.** Those components carry the defaults below.
- Touch targets of at least 48×48 px, generous spacing, and body text of at least 16 px.
- **A hub-wide text-size setting** (normal, large, extra-large) that every sub-app inherits, plus a high-contrast option.
- Icons always come with a text label. No action depends on a gesture alone (swipe, long-press).
- Simple, consistent navigation: the same "back to hub" control everywhere, and at most two levels deep inside a sub-app where possible.
- Plain language in every locale. Clear confirmations before anything destructive or binding (a booking or ledger charge).
- **CI:** axe-core runs on every sub-app route, and serious or critical violations fail the PR.

## Consequences

- The UI kit has to exist and be good before the hackathon. It's on the critical path.
