import { apps as discovered } from 'virtual:zikim-apps';
import { createRegisteredApp, type RegisteredApp } from './registeredApp';

/**
 * The sub-apps included in this build. The `zikimApps` Vite plugin discovers them
 * from `apps/*` and leaves out apps whose manifest doesn't list this environment.
 */
export function buildRegistry(): RegisteredApp[] {
  return discovered.map(({ manifest, load, locales }) =>
    createRegisteredApp({
      manifest,
      load,
      loadLocale: async (locale) => {
        const loader = locales[locale];
        return loader ? (await loader()).default : {};
      },
    }),
  );
}
