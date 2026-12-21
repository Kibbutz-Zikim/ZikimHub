/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  /** 'dev' or 'prod'. Decides which sub-apps are included (ADR 0010). */
  readonly VITE_HUB_ENV?: 'dev' | 'prod';
  /** 'off' runs the hub without sign-in, e.g. for the public showcase. */
  readonly VITE_HUB_AUTH?: 'off';
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module 'virtual:zikim-apps' {
  import type { ComponentType } from 'react';
  import type { AppManifest, Locale } from '@zikim/sdk';
  export const apps: Array<{
    manifest: AppManifest;
    load?: () => Promise<{ default: ComponentType }>;
    locales: Partial<Record<Locale, () => Promise<{ default: Record<string, unknown> }>>>;
  }>;
}
