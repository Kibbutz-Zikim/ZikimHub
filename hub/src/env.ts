import type { HubEnvironment } from '@zikim/sdk';

/** Which environment this build is for. Set by vite.config.ts (ADR 0010). */
export const HUB_ENV: HubEnvironment = import.meta.env.VITE_HUB_ENV === 'dev' ? 'dev' : 'prod';
