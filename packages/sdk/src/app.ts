import { createContext, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import type { LocalizedText } from './locales';

export type HubEnvironment = 'dev' | 'prod';
export type HubRole = 'member' | 'child';

/** The contents of `apps/<slug>/manifest.json`. */
export interface AppManifest {
  /** Lower-case letters, digits and dashes; also the folder name and the URL path. */
  slug: string;
  /** `internal` = built in this repo with the SDK; `external` = just a link tile. */
  kind: 'internal' | 'external';
  name: LocalizedText;
  description: LocalizedText;
  /** One emoji shown on the launcher tile. */
  icon: string;
  /** SDK version the app was last built against (ADR 0012). */
  sdkVersion: string;
  /** Where the app is included. A demo app is `["dev"]` only. */
  environments: HubEnvironment[];
  /** Which roles see the app. Omit `child` to hide it from children. */
  roles: HubRole[];
  /**
   * Show the app only to people marked as developers who turned on developer mode in Settings.
   * For references and test apps; leave it out for apps meant for residents.
   */
  developerOnly?: boolean;
  /** Only for `kind: "external"`. */
  url?: string;
}

export interface AppContextValue {
  manifest: AppManifest;
  /** The app's root URL path, e.g. `/apps/library`. */
  basePath: string;
}

export const AppContext = createContext<AppContextValue | null>(null);

/** Information about the sub-app currently running. Only valid inside a sub-app. */
export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp() must be called inside a ZikimHub sub-app.');
  return value;
}

/** Translate with the current sub-app's own namespace (`apps/<slug>/locales/*.json`). */
export function useAppT() {
  const { manifest } = useApp();
  return useTranslation(`app.${manifest.slug}`);
}
