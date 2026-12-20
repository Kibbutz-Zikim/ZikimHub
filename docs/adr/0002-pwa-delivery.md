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
