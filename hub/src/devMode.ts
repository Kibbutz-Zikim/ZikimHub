import { useSyncExternalStore } from 'react';

/**
 * Developer mode (ADR 0016): shows developer-only apps such as the SDK tour. Remembered on this
 * device. It only has an effect for people marked as developers, and it never gives extra access
 * to data: the database rules don't know about it.
 */
const STORAGE_KEY = 'zikim.devMode.v1';
const listeners = new Set<() => void>();
let current: boolean | undefined;

function read(): boolean {
  if (current === undefined) {
    try {
      current = globalThis.localStorage?.getItem(STORAGE_KEY) === 'on';
    } catch {
      current = false;
    }
  }
  return current;
}

export function setDevMode(on: boolean): void {
  current = on;
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, on ? 'on' : 'off');
  } catch {
    // Storage can be unavailable (private mode); the choice then lasts for this visit only.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useDevMode(): boolean {
  return useSyncExternalStore(subscribe, read, read);
}

/** For tests: forget the cached value so the next read comes from storage again. */
export function resetDevModeCache(): void {
  current = undefined;
}
