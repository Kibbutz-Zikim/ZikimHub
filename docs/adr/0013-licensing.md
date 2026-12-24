# 0013 — Licensing: contributor consent + PolyForm Noncommercial

**Status:** Accepted (2026-12-24) for the contributor consent. The review of the license notice in `LICENSE.md` is still open.

## Context

The repo is public. We want every hackathon participant to contribute now, but keep the option to protect use later. Without an agreement, each contributor keeps the copyright to their code, which would block relicensing later.

## Decision

- **A one-paragraph contributor consent** ([CLA.md](../../CLA.md)), collected on the first PR by the CLA Assistant GitHub app. Contributors keep ownership and let the project owner use, change and relicense what they add. It replaces the full-page agreement (CLA) we drafted first.
- **License: PolyForm Noncommercial 1.0.0.** Source is visible, and non-commercial use is allowed. Commercial use needs permission.
- **The owner is מתיישבי זיקים - אגודה להתיישבות קהילתית אגודה שיתופית בע"מ** (in English, transliterated: "Zikim Residents - Community Settlement Cooperative Society Ltd."; there is no official English name). Confirmed by the hackathon organizers on 2026-12-21.

## Current state (2026-12-24)

- `LICENSE.md` holds the official PolyForm Noncommercial 1.0.0 text, unchanged, with a `Required Notice:` line naming the owner in English and Hebrew.
- `CLA.md` holds the approved consent in English and Hebrew. Changing it needs a new approval.
- A participant's pull request is merged only after they agree. Setup steps: [runbook](../runbooks/cla-signing.md).
- The short text leaves out what the full agreement had: a patent section, the owner's promise to keep the project available for non-commercial use, rules for under-18s, and the choice of Israeli law. We are not lawyers.
