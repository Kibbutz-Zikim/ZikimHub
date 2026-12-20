import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { AppManifest, Locale } from '@zikim/sdk';

export type AppModule = { default: ComponentType };
export type LocaleLoader = (locale: Locale) => Promise<Record<string, unknown>>;

export interface RegisteredApp {
  manifest: AppManifest;
  /** The app's root component, loaded on first use. Undefined for external apps. */
  Component?: LazyExoticComponent<ComponentType>;
  loadLocale: LocaleLoader;
}

/** Build a registry entry. Also used by tests to register fake apps. */
export function createRegisteredApp(entry: {
  manifest: AppManifest;
  load?: () => Promise<AppModule>;
  loadLocale: LocaleLoader;
}): RegisteredApp {
  return {
    manifest: entry.manifest,
    Component: entry.load ? lazy(entry.load) : undefined,
    loadLocale: entry.loadLocale,
  };
}
