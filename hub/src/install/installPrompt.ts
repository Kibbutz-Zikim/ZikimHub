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

export type InstallState = 'installed' | 'available' | 'apple' | 'unavailable';

function snapshot(): InstallState {
  if (runningAsApp()) return 'installed';
  if (offer) return 'available';
  if (isAppleMobile()) return 'apple';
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
