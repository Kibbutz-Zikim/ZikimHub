import type { SupabaseClient } from '@supabase/supabase-js';

/** One person who may sign in, as hub admins see them. The only place the hub shows emails. */
export interface Person {
  email: string;
  name: string;
  isDeveloper: boolean;
  /** Null until their first sign-in. */
  userId: string | null;
  avatarEmoji: string | null;
  level: 'owner' | 'admin' | null;
}

export type SaveProblem = 'exists' | 'refused' | 'failed';

export class PeopleError extends Error {
  readonly problem: SaveProblem;
  constructor(problem: SaveProblem) {
    super(problem);
    this.problem = problem;
  }
}

interface Row {
  email: string;
  display_name: string;
  is_developer: boolean;
  user_id: string | null;
  profile: {
    avatar_emoji: string | null;
    admin: { level: 'owner' | 'admin' } | null;
  } | null;
}

const COLUMNS =
  'email, display_name, is_developer, user_id, ' +
  'profile:profiles(avatar_emoji, admin:hub_admins!hub_admins_user_id_fkey(level))';

function check(error: { code?: string } | null): void {
  if (!error) return;
  if (error.code === '23505') throw new PeopleError('exists');
  if (error.code === '42501') throw new PeopleError('refused');
  throw new PeopleError('failed');
}

/** Row-level security silently skips rows you may not change; treat that as a refusal. */
function checkChanged(rows: unknown[] | null): void {
  if (!rows || rows.length === 0) throw new PeopleError('refused');
}

/** What hub admins can do with the list of people. The database decides who may do it. */
export function createPeopleApi(client: SupabaseClient, myId: string) {
  const hub = client.schema('hub');
  return {
    async list(): Promise<Person[]> {
      const { data, error } = await hub
        .from('allowed_identities')
        .select(COLUMNS)
        .order('display_name');
      check(error);
      return ((data ?? []) as unknown as Row[]).map((row) => ({
        email: row.email,
        name: row.display_name,
        isDeveloper: row.is_developer,
        userId: row.user_id,
        avatarEmoji: row.profile?.avatar_emoji ?? null,
        level: row.profile?.admin?.level ?? null,
      }));
    },
    async add(person: { email: string; name: string; isDeveloper: boolean }): Promise<void> {
      const { error } = await hub.from('allowed_identities').insert({
        email: person.email,
        display_name: person.name,
        is_developer: person.isDeveloper,
      });
      check(error);
    },
    async update(email: string, change: { name: string; isDeveloper: boolean }): Promise<void> {
      const { data, error } = await hub
        .from('allowed_identities')
        .update({ display_name: change.name, is_developer: change.isDeveloper })
        .eq('email', email)
        .select('email');
      check(error);
      checkChanged(data);
    },
    async setAdmin(userId: string, admin: boolean): Promise<void> {
      if (admin) {
        const { error } = await hub
          .from('hub_admins')
          .insert({ user_id: userId, level: 'admin', granted_by: myId });
        check(error);
        return;
      }
      const { data, error } = await hub
        .from('hub_admins')
        .delete()
        .eq('user_id', userId)
        .select('user_id');
      check(error);
      checkChanged(data);
    },
    /** Deletes the person's account too, which signs them out everywhere. */
    async remove(person: Person): Promise<void> {
      const { data, error } = await hub
        .from('allowed_identities')
        .delete()
        .eq('email', person.email)
        .select('email');
      check(error);
      checkChanged(data);
      if (!person.userId) return;
      const photos = client.storage.from('avatars');
      const { data: files } = await photos.list(person.userId);
      if (files && files.length > 0) {
        await photos.remove(files.map((file) => `${person.userId}/${file.name}`));
      }
    },
  };
}

export type PeopleApi = ReturnType<typeof createPeopleApi>;
