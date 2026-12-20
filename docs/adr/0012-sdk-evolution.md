# 0012 — SDK evolution: shared-tool proposals and patch notes

**Status:** Accepted (2026-12-19)

## Context

Teams will build capabilities that other sub-apps also need: image upload, notifications, a calendar picker, a QR scanner. We want these promoted into the shared SDK instead of duplicated. AI agents also have to know when the SDK changes.

## Decision

### Catalog

`packages/sdk/CATALOG.md` lists every SDK and UI kit capability with a one-line description and an example. The integration skill tells the agent to **check the catalog before building anything generic**.

### Proposing a shared tool

1. The agent judges a capability "generic" (useful to two or more sub-apps, not tied to one domain). It then builds it inside its own app under `apps/<slug>/src/shared-candidate/`, behind a clean interface.
2. It opens a GitHub issue using the **"SDK proposal"** template, covering what the tool does, its API, who else could use it and where it lives.
3. Hub code owners review it. If they accept, they promote it into `packages/sdk` or `packages/ui` (moving the code and updating the original app), and record it in the catalog and changelog.

### Patch notes for agents

- The SDK is versioned with semver. Every change adds an entry to `packages/sdk/CHANGELOG.md`, written for an agent reader: what changed, how to migrate, and an example.
- Every sub-app manifest records the `sdkVersion` it was built against.
- The skill tells the agent to read the changelog entries newer than its app's `sdkVersion` before working on that app, then update the field.
- CI warns when an app is behind on minor versions and **fails** when it's behind a major (breaking) version.

## Consequences

- Hub code owners are the bottleneck for promotions. During the hackathon itself, promotions are rare and batched.
