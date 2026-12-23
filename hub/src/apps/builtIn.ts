import { SDK_VERSION } from '@zikim/sdk';
import { createRegisteredApp, type RegisteredApp } from './registeredApp';

/**
 * Apps that are part of the hub itself (ADR 0016). They look like any other app, but their code
 * lives in `hub/src`, because they need things sub-apps must never get, such as emails.
 * Their slugs are reserved in validateManifest.ts.
 */
export const builtInApps: RegisteredApp[] = [
  createRegisteredApp({
    manifest: {
      slug: 'people',
      kind: 'internal',
      name: { he: 'ניהול אנשים', en: 'People', es: 'Personas', pt: 'Pessoas' },
      description: {
        he: 'מי יכול להיכנס לאפליקציה',
        en: 'Who can sign in to the app',
        es: 'Quién puede entrar en la app',
        pt: 'Quem pode entrar no app',
      },
      icon: '👥',
      sdkVersion: SDK_VERSION,
      environments: ['dev', 'prod'],
      roles: ['member'],
    },
    audience: 'hubAdmins',
    load: () => import('../admin/people/People'),
    loadLocale: async () => ({}), // its texts are in the hub's own translations
  }),
];
