import { useSyncExternalStore } from 'react';

/**
 * The browser's "install this app" offer (Chrome, Edge, Android). It fires once, early, so it's
 * caught as soon as this module loads (imported from main.tsx) and kept for the Settings screen.
 * Safari on iPhone and iPad has no such offer: people add the app from the Share menu instead.
 */
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let offer: InstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault(); // we offer it from Settings instead of a browser banner
    offer = event as InstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    offer = null;
    notify();
  });
}

function runningAsApp(): boolean {
  return (
    installed ||
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isAppleMobile(): boolean {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
}

/** `appleOtherBrowser`: iPhone/iPad in Chrome, Firefox etc., where only Safari can add to the home screen. */
export type InstallState =
  'installed' | 'available' | 'apple' | 'appleOtherBrowser' | 'unavailable';

function snapshot(): InstallState {
  if (runningAsApp()) return 'installed';
  if (offer) return 'available';
  if (isAppleMobile())
    return /CriOS|FxiOS|EdgiOS|OPiOS/.test(navigator.userAgent) ? 'appleOtherBrowser' : 'apple';
  return 'unavailable';
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Whether and how this device can install the hub as an app. */
export function useInstallState(): InstallState {
  return useSyncExternalStore(subscribe, snapshot, () => 'unavailable');
}

/** Shows the browser's install dialog (only when the state is `available`). */
export async function installApp(): Promise<boolean> {
  if (!offer) return false;
  await offer.prompt();
  const { outcome } = await offer.userChoice;
  offer = null;
  notify();
  return outcome === 'accepted';
}

/** The link to share or put in a QR code: opens the hub with the install banner showing. */
export function installLink(): string {
  return `${window.location.origin}${import.meta.env.BASE_URL}?install=1`;
}

const DISMISSED_KEY = 'zikim.install.dismissed';

/** Whether the person said "not now" to the install banner (a QR/install link shows it again). */
export function bannerDismissed(): boolean {
  if (new URLSearchParams(window.location.search).has('install')) return false;
  try {
    return localStorage.getItem(DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function dismissBanner(): void {
  try {
    localStorage.setItem(DISMISSED_KEY, '1');
  } catch {
    // Storage unavailable: it just shows again next time.
  }
}
