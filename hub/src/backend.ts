import type { HubEnvironment } from '@zikim/sdk';

/**
 * Which Supabase project each environment talks to (ADR 0004).
 *
 * The URL and the publishable key are public by design: they ship inside the app. What a visitor
 * can read or change is enforced in the database by row-level security, never by hiding these.
 * Secret keys and the database password never go in the repo.
 */
export interface BackendConfig {
  url: string;
  publishableKey: string;
}

export const BACKENDS: Record<HubEnvironment, BackendConfig | null> = {
  // "Zikim Hub" project in the Kibbutz Zikim Supabase organization, eu-central-1. Fake data only.
  dev: {
    url: 'https://dqwmzqmlarepxeldwheg.supabase.co',
    publishableKey: 'sb_publishable_QZ_tFFX9ITWh115VucaV0w_yJbG5NOr',
  },
  // Not created yet: a separate project for real residents (roadmap, P1).
  prod: null,
};
