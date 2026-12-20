# 0003 — Tech stack

**Status:** Accepted (2026-12-19)

## Decision

| Concern                            | Choice                                                                     |
| ---------------------------------- | -------------------------------------------------------------------------- |
| Language                           | TypeScript (strict)                                                        |
| UI framework                       | React + Vite, built as a static single-page app (no app server)            |
| Component library                  | Mantine, wrapped by our own `packages/ui` (RTL and accessibility defaults) |
| Routing                            | React Router; each sub-app gets the route `/apps/<slug>/*`                 |
| Data and sign-in                   | `@supabase/supabase-js`, accessed only through `packages/sdk`              |
| Translations                       | i18next + react-i18next, one namespace per sub-app                         |
| Unit tests                         | Vitest + Testing Library                                                   |
| End-to-end and accessibility tests | Playwright + axe-core                                                      |
| Package manager                    | pnpm workspaces                                                            |
| Node                               | the current LTS line (pinned in `.nvmrc` / `package.json` `engines`)       |

## Why

- React and TypeScript are what AI agents write most reliably, and types let CI catch agent mistakes.
- A static build needs only free static hosting, with no server to operate.
- Mantine has first-class RTL support and accessible components.

## Consequences

- Server-side logic lives in Supabase: Postgres functions for transactional logic, Edge Functions for third-party calls and secrets.
- Only Node and pnpm are needed locally. **Docker is not required**: participants develop against a shared dev Supabase project (ADR 0010).

## Version pins (2026-12-20)

- **TypeScript 6.0.x, not 7.x:** typescript-eslint 8 supports TypeScript below 6.1 only.
- **ESLint 9, not 10:** eslint-plugin-jsx-a11y supports ESLint up to 9.

Revisit both when those plugins catch up.
