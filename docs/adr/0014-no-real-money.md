# 0014 — No real money; wallet uses the kibbutz account system

**Status:** Proposed. How we integrate with the kibbutz system is still unknown.

## Context

Handling real money would bring payment-services regulation. The kibbutz already runs a numbered account system: a member buys with their number (for example "123") and the amount is charged to their kibbutz account.

## Decision

- The hub and its sub-apps **never process real money**. No cards, no bank transfers, no stored payment details.
- A "wallet" sub-app works against the **existing kibbutz account system** (showing the balance and recent charges, maybe making charges).
- All communication with the kibbutz system goes through a hub-owned **Edge Function gateway**, exposed as an SDK module. Credentials stay server-side. Sub-apps never talk to the kibbutz system directly.
- Charges require explicit user confirmation and are written to an audit log.
- **Children:** no access to the wallet by default.

## Open

- What the kibbutz system is (vendor or product), and whether it has an API, an export or nothing.
- Whether we may only read, or also charge.
- ~~How a hub user is linked to a kibbutz account number, and who verifies the link.~~ Decided in
  [ADR 0018](0018-charge-approval-and-numbers.md): hub admins enter the number by hand.
