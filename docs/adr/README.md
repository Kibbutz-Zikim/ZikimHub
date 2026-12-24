# Architecture Decision Records

Each file records one decision: the context, what we chose, and what follows from it.
Status is one of: **Accepted**, **Proposed** (direction agreed, details open), **Superseded**.

To change a decision, add a new ADR that supersedes the old one. Don't rewrite history.

| #                                             | Decision                                                     | Status   |
| --------------------------------------------- | ------------------------------------------------------------ | -------- |
| [0001](0001-monorepo-single-stack.md)         | Sub-apps live in one monorepo on one stack                   | Accepted |
| [0002](0002-pwa-delivery.md)                  | Deliver as a Progressive Web App (PWA)                       | Accepted |
| [0003](0003-tech-stack.md)                    | Tech stack                                                   | Accepted |
| [0004](0004-backend-and-hosting.md)           | Supabase backend, Cloudflare Pages hosting, $0 budget        | Accepted |
| [0005](0005-authentication.md)                | Passwordless sign-in, allowlist, persistent sessions         | Accepted |
| [0006](0006-roles-and-governance.md)          | Roles, governance, guardians and children                    | Accepted |
| [0007](0007-privacy-and-pii.md)               | Privacy and personal data                                    | Accepted |
| [0008](0008-localization.md)                  | Localization: Hebrew first, RTL                              | Accepted |
| [0009](0009-accessibility.md)                 | Accessibility for every age                                  | Accepted |
| [0010](0010-ci-and-pr-gates.md)               | CI, PR gates and environments                                | Accepted |
| [0011](0011-backup-and-recovery.md)           | Backup and disaster recovery                                 | Accepted |
| [0012](0012-sdk-evolution.md)                 | SDK evolution: shared-tool proposals and patch notes         | Accepted |
| [0013](0013-licensing.md)                     | Licensing: contributor consent + PolyForm Noncommercial      | Accepted |
| [0014](0014-no-real-money.md)                 | No real money; wallet uses the kibbutz account system        | Proposed |
| [0015](0015-app-data-record-store.md)         | App data: a shared record store first, per-app schemas later | Accepted |
| [0016](0016-admin-apps-and-developer-mode.md) | Built-in admin apps and developer mode                       | Accepted |
| [0017](0017-github-pages-and-moving-later.md) | GitHub Pages for now, and how we'd move later                | Accepted |
| [0018](0018-charge-approval-and-numbers.md)   | Charge approval and charge numbers                           | Accepted |
| [0019](0019-admin-only-collections.md)        | Admin-only collections                                       | Accepted |
| [0020](0020-optional-phone-numbers.md)        | Optional phone numbers                                       | Accepted |
