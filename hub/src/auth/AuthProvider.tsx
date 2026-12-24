import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { DataContext, UserContext, type HubRole, type HubUser } from '@zikim/sdk';
import { createSupabaseDataBackend } from '../data/supabaseData';

/**
 * `disabled`: no backend for this build (tests, or sign-in switched off for a showcase).
 * `loading`:  checking the remembered session, or loading the profile after sign-in.
 * `signedOut`, `signedIn`: as named. `error`: signed in, but the profile couldn't be loaded.
 */
export type AuthStatus = 'disabled' | 'loading' | 'signedOut' | 'signedIn' | 'error';

interface AuthState {
  status: AuthStatus;
  user: HubUser | null;
  /** May turn on developer mode in Settings (ADR 0016). Not a permission. */
  isDeveloper: boolean;
  /** Their own optional phone number (ADR 0020). Apps only learn whether there is one. */
  phone: string | null;
  client: SupabaseClient | null;
  signOut: (everywhere?: boolean) => Promise<void>;
  retry: () => void;
  /** Reloads the profile after a change (name, picture), without leaving the screen. */
  refresh: () => void;
}

const AuthContext = createContext<AuthState>({
  status: 'disabled',
  user: null,
  isDeveloper: false,
  phone: null,
  client: null,
  signOut: async () => {},
  retry: () => {},
  refresh: () => {},
});

export function useAuth(): AuthState {
  return useContext(AuthContext);
}

/** What the hub loads at sign-in: the part the SDK may know, and what only the hub needs. */
interface LoadedUser {
  user: HubUser;
  isDeveloper: boolean;
  phone: string | null;
}

/** Reads the signed-in person's profile and roles from the hub schema. */
async function loadHubUser(client: SupabaseClient, session: Session): Promise<LoadedUser> {
  const hub = client.schema('hub');
  const id = session.user.id;
  const [profile, admin, appAdmins, charges, phones] = await Promise.all([
    hub
      .from('profiles')
      .select('display_name, avatar_emoji, avatar_path, kind, is_developer')
      .eq('id', id)
      .single(),
    hub.from('hub_admins').select('level').eq('user_id', id).maybeSingle(),
    hub.from('app_admins').select('app_slug').eq('user_id', id),
    hub.from('charge_settings').select('approved, sees_numbers').eq('user_id', id).maybeSingle(),
    hub.from('contact_phones').select('phone').eq('user_id', id).maybeSingle(),
  ]);
  if (profile.error) throw profile.error;
  if (admin.error) throw admin.error;
  if (appAdmins.error) throw appAdmins.error;
  if (charges.error) throw charges.error;
  // The number is optional, so failing to load it doesn't keep anyone out.
  const phone = (phones.data?.phone as string | undefined) ?? null;
  // Photos are in a private bucket: hand out a link that expires (a reload makes a new one).
  const path = profile.data.avatar_path as string | null;
  let avatarUrl: string | null = null;
  if (path) {
    const signed = await client.storage.from('avatars').createSignedUrl(path, 6 * 60 * 60);
    avatarUrl = signed.data?.signedUrl ?? null;
  }
  return {
    user: {
      id,
      displayName: profile.data.display_name as string,
      avatarUrl,
      avatarEmoji: (profile.data.avatar_emoji as string | null) ?? null,
      kind: profile.data.kind as HubRole,
      isHubAdmin: admin.data !== null,
      appAdminOf: appAdmins.data.map((row) => row.app_slug as string),
      canBeCharged: charges.data?.approved === true,
      seesChargeNumbers: charges.data?.sees_numbers === true,
      hasPhone: phone !== null,
    },
    isDeveloper: profile.data.is_developer === true,
    phone,
  };
}

export function AuthProvider({
  client,
  children,
}: {
  client: SupabaseClient | null;
  children: ReactNode;
}) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [loaded, setLoaded] = useState<LoadedUser | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!client) return;
    let alive = true;
    void client.auth.getSession().then(({ data }) => alive && setSession(data.session));
    const { data } = client.auth.onAuthStateChange((_event, next) => {
      if (!alive) return;
      setSession(next);
      if (!next) setLoaded(null);
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, [client]);

  // Load the profile whenever the signed-in person changes (not on every token refresh).
  const userId = session?.user.id;
  useEffect(() => {
    if (!client || !session || !userId) return;
    let alive = true;
    loadHubUser(client, session).then(
      (next) => alive && setLoaded(next),
      () => alive && setFailed(true),
    );
    return () => {
      alive = false;
    };
    // `session` changes on every token refresh; reload only for a different person or a retry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, userId, attempt]);

  const retry = useCallback(() => {
    setFailed(false);
    setAttempt((n) => n + 1);
  }, []);

  const refresh = useCallback(() => setAttempt((n) => n + 1), []);

  const signOut = useCallback(
    async (everywhere = false) => {
      if (!client) return;
      await client.auth.signOut({ scope: everywhere ? 'global' : 'local' });
      setLoaded(null);
    },
    [client],
  );

  const user = loaded?.user ?? null;
  const isDeveloper = loaded?.isDeveloper ?? false;
  const phone = loaded?.phone ?? null;
  let status: AuthStatus;
  if (!client) status = 'disabled';
  else if (session === undefined) status = 'loading';
  else if (session === null) status = 'signedOut';
  else if (failed) status = 'error';
  else if (!user || user.id !== userId) status = 'loading';
  else status = 'signedIn';

  // Signed in: the record store goes to the database. Sign-in off: null, so the SDK falls back
  // to its local stand-in (data stays in this browser).
  const signedInId = status === 'signedIn' ? userId : undefined;
  const data = useMemo(
    () => (client && signedInId ? createSupabaseDataBackend(client, signedInId) : null),
    [client, signedInId],
  );

  return (
    <AuthContext.Provider
      value={{ status, user, isDeveloper, phone, client, signOut, retry, refresh }}
    >
      <UserContext.Provider value={status === 'signedIn' ? user : null}>
        <DataContext.Provider value={data}>{children}</DataContext.Provider>
      </UserContext.Provider>
    </AuthContext.Provider>
  );
}
