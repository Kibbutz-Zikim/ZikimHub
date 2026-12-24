# 0013 — Licensing: CLA + PolyForm Noncommercial

**Status:** Proposed. Direction agreed and the owner is known; **pending a short legal review** of the license notice and the CLA.

## Context

The repo is public. We want every hackathon participant to contribute now, but keep the option to protect use later. Without an agreement, each contributor keeps the copyright to their code, which would block relicensing later.

## Decision (proposed)

- **A Contributor License Agreement (CLA)**, enforced on every PR by the CLA Assistant GitHub app. It grants the project owner the right to use, modify and relicense contributions.
- **License: PolyForm Noncommercial 1.0.0.** Source is visible, and non-commercial use is allowed. Commercial use needs permission.
- **The owner is מתיישבי זיקים - אגודה להתיישבות קהילתית אגודה שיתופית בע"מ** (in English, transliterated: "Zikim Residents - Community Settlement Cooperative Society Ltd."; there is no official English name). Confirmed by the hackathon organizers on 2026-12-21.

## Current state (2026-12-21)

- `LICENSE.md` holds the official PolyForm Noncommercial 1.0.0 text, unchanged, with a `Required Notice:` line naming the owner in English and Hebrew.
- `CLA.md` is a plain-language draft naming the owner. It is not in force until reviewed.
- **2026-12-24:** both are with a reviewer. Until they're approved, participants' pull requests stay open and aren't merged. Setup steps: [runbook](../runbooks/cla-signing.md).
- Before the first external contribution (the hackathon start): get a short legal review of both, then set up the CLA Assistant app to point at the final CLA. We are not lawyers.
