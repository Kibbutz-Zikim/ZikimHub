import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { AppManifest, Locale } from '@zikim/sdk';

export type AppModule = { default: ComponentType };
export type LocaleLoader = (locale: Locale) => Promise<Record<string, unknown>>;

export interface RegisteredApp {
  manifest: AppManifest;
  /** The app's root component, loaded on first use. Undefined for external apps. */
  Component?: LazyExoticComponent<ComponentType>;
  loadLocale: LocaleLoader;
  /** Set only on built-in hub apps: who sees them. Sub-apps can't ask for this (ADR 0016). */
  audience?: 'hubAdmins';
}

/** Build a registry entry. Also used by tests to register fake apps. */
export function createRegisteredApp(entry: {
  manifest: AppManifest;
  load?: () => Promise<AppModule>;
  loadLocale: LocaleLoader;
  audience?: 'hubAdmins';
}): RegisteredApp {
  return {
    manifest: entry.manifest,
    Component: entry.load ? lazy(entry.load) : undefined,
    loadLocale: entry.loadLocale,
    audience: entry.audience,
  };
}
