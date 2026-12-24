# 0017 — GitHub Pages for now, and how we'd move later

**Status:** Accepted (2026-12-24). Replaces the Cloudflare Pages part of [ADR 0004](0004-backend-and-hosting.md); the rest of it stands.
The `pages.dev` addresses and the link per pull request in [ADR 0010](0010-ci-and-pr-gates.md) no longer apply either.

## Context

The showcase already runs on GitHub Pages at no cost. A second hosting account would add work and
nothing we need today. We may still move one day, and by then residents will have the app on their
phones and the old address on posters and in messages.

## Decision

- **GitHub Pages hosts the app for now**, for residents too.
- **The residents' app gets its own host name.** Browsers keep the remembered sign-in per host name,
  not per folder. If the showcase (`kibbutz-zikim.github.io/ZikimHub/`) and the residents' app shared
  `kibbutz-zikim.github.io`, any app on the showcase could read a resident's sign-in. Free ways to
  get another host name: a second free GitHub organization, or a subdomain of a domain the kibbutz
  already owns (question A4 in [organizer-questions.md](../organizer-questions.md)). Settle this
  before residents join.
- **If we move, the old address stays and forwards** to the new one, for at least a year.
- **Don't rename the repository or the organization.** That changes the address, and GitHub Pages
  doesn't forward the old one.

## How forwarding would work

GitHub Pages can't send a real redirect, so the old site is replaced by a small page that:

1. opens the same screen at the new address (`index.html`, with a copy as `404.html` for deep links);
2. says in all four languages that the app has moved, with a button in case it doesn't open by itself;
3. **removes the installed offline copy.** Phones keep a copy of the app and would go on opening the
   old version. The old site must therefore publish a service worker at the same path (`sw.js`) that
   deletes itself (`selfDestroying` in `vite-plugin-pwa`).

Forwarding can't carry over everything. After a move, people:

- sign in once more, with an email code;
- choose their language and text size again on each device;
- install the app again from the new address, because the old icon belongs to the old address.

Their data isn't affected: it's in the database, not on the website.

A domain of our own avoids most of this, because the host can change behind it while the address
stays. A subdomain of an existing kibbutz domain would cost nothing. The best time to start using
one is **before** residents install the app.

## Consequences

- One account less to own and secure. Limits are in [cost-watch.md](../cost-watch.md).
- No preview link per pull request. Participants preview on their own machine.
- GitHub says Pages isn't for sensitive transactions such as sending passwords or card numbers.
  Residents sign in with email codes (ADR 0005), and there's no real money (ADR 0014).
- Undoing a bad release means running an earlier version's deploy again, not one click as on Cloudflare.
