# 0001 — Sub-apps live in one monorepo on one stack

**Status:** Accepted (2026-12-19)

## Context

Hackathon teams (about 14, mostly one person each, mostly using AI agents) will build sub-apps such as a library, community board, wallet and facility booking. The community has to maintain these after the hackathon, and the users range from young children to seniors, so a consistent UX matters a lot.

## Decision

- All sub-apps live in the hub repository under `apps/<slug>/` and use the same stack (ADR 0003).
- Sub-apps reach the platform only through the hub **SDK** (`packages/sdk`) and **UI kit** (`packages/ui`).
- The hub loads each sub-app lazily (code splitting) and wraps it in an error boundary, so one crashing sub-app can't take down the hub.
- Each sub-app has an on/off flag in the database, so an app can be disabled without a redeploy.
- Escape hatch: a sub-app manifest can declare `"kind": "external"` with a URL. The hub then shows a launcher tile that opens it. External apps get no SDK, no sign-in and no data access.

## Consequences

- One build and one deploy. Consistent accessibility, RTL and theming.
- Teams can't choose their own framework. Agents follow the stack prescribed in the integration skill.
- PRs from many teams land in one repo, so folder ownership (CODEOWNERS) and CI gates are essential (ADR 0010).
