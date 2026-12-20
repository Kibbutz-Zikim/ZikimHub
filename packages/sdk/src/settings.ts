import { useSyncExternalStore } from 'react';
import { DEFAULT_LOCALE, isLocale, type Locale } from './locales';

/** Text size options (ADR 0009). The hub scales the whole UI; sub-apps inherit it. */
export const TEXT_SIZES = ['normal', 'large', 'xlarge'] as const;
export type TextSize = (typeof TEXT_SIZES)[number];

export const CONTRASTS = ['normal', 'high'] as const;
export type Contrast = (typeof CONTRASTS)[number];

export interface HubSettings {
  locale: Locale;
  textSize: TextSize;
  contrast: Contrast;
}

export const DEFAULT_SETTINGS: HubSettings = {
  locale: DEFAULT_LOCALE,
  textSize: 'normal',
  contrast: 'normal',
};

const STORAGE_KEY = 'zikim.settings.v1';

function readStored(): HubSettings {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<HubSettings>;
    return {
      locale: isLocale(parsed.locale) ? parsed.locale : DEFAULT_SETTINGS.locale,
      textSize: (TEXT_SIZES as readonly string[]).includes(parsed.textSize ?? '')
        ? (parsed.textSize as TextSize)
        : DEFAULT_SETTINGS.textSize,
      contrast: (CONTRASTS as readonly string[]).includes(parsed.contrast ?? '')
        ? (parsed.contrast as Contrast)
        : DEFAULT_SETTINGS.contrast,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

let current: HubSettings | undefined;
const listeners = new Set<() => void>();

export function getSettings(): HubSettings {
  current ??= readStored();
  return current;
}

export function updateSettings(patch: Partial<HubSettings>): void {
  current = { ...getSettings(), ...patch };
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Storage can be unavailable (private mode); settings then last for this visit only.
  }
  listeners.forEach((listener) => listener());
}

/** For tests: forget the cached settings so the next read comes from storage again. */
export function resetSettingsCache(): void {
  current = undefined;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The user's hub-wide display settings. Re-renders when they change. */
export function useSettings(): HubSettings {
  return useSyncExternalStore(subscribe, getSettings, getSettings);
}
