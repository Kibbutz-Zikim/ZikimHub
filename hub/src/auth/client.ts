import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { HubEnvironment } from '@zikim/sdk';
import { BACKENDS } from '../backend';

/**
 * The Supabase client for this build, or null when sign-in is off: no backend for this
 * environment, or `VITE_HUB_AUTH=off` (the public showcase).
 * Sessions are kept in the browser and refreshed automatically, so a device stays signed in
 * until the person signs out (ADR 0005).
 */
export function createHubClient(env: HubEnvironment): SupabaseClient | null {
  const backend = BACKENDS[env];
  if (!backend || import.meta.env.VITE_HUB_AUTH === 'off') return null;
  return createClient(backend.url, backend.publishableKey, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'zikim.auth.v1' },
  });
}
