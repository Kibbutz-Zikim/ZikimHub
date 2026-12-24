# 0002 — Deliver as a Progressive Web App (PWA)

**Status:** Accepted (2026-12-19)

## Context

The app has to run on Android, iOS and PC on a $0 budget. Hackathon teams build web code with AI agents.

## Decision

Ship one web app that is installable as a PWA (home-screen icon, full screen, offline shell, web push notifications).

## Consequences

- No app-store accounts, fees or review delays, and updates reach everyone at once.
- On iOS, push notifications only work after the user adds the app to the home screen (iOS 16.4+). Onboarding must walk users through "Add to Home Screen".
- If we want store presence later, the same code can be wrapped with Capacitor without a rewrite.

## As built (2026-12-21)

- `vite-plugin-pwa` generates the web app manifest (name "זיקים שלנו", short name "זיקים", Hebrew,
  right-to-left) and a service worker. Icons are made from the kibbutz mark: 192 and 512 px, a
  "maskable" 512 px version with margin for Android's shapes, and a 180 px Apple touch icon.
- The service worker caches only the app itself (code, styles, fonts, icons, about 1.1 MB), so it
  opens offline; it never caches data. A new version starts within seconds of
  opening the app. An app left open looks for one when someone comes back to it (at most every 10 minutes)
  and starts it once they leave, never while they are typing (`hub/src/keepUpToDate.ts`).
- Settings has "Install on your phone": the browser's install button where offered (Chrome, Edge,
  Android), step-by-step "Add to Home Screen" instructions on iPhone and iPad, nothing once installed.
- Checked in Edge: no installability errors, service worker in control, opens with the network off.
- **Shortcut to install:** a link ending in `?install=1` opens the hub with an install banner (also
  shown on the home and sign-in screens until someone taps "Not now"): one tap on Android and
  computers, the single Share-menu step on iPhone (Safari only; other iPhone browsers are told to
  open Safari). Settings shows that link as a QR code, so one phone can install the hub on another.
  A printable QR for the showcase is in `docs/print/install-qr-showcase.svg`; regenerate it when the
  address changes.
