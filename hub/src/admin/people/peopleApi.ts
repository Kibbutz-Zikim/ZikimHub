import type { SupabaseClient } from '@supabase/supabase-js';

/** Charge approval and numbers (ADR 0018). */
export interface ChargeDetails {
  canBeCharged: boolean;
  /** Digits as text. May be kept while there is no approval. */
  chargeNumber: string | null;
  seesChargeNumbers: boolean;
}

/** What an admin fills in about a person, apart from the email. */
export interface PersonDetails extends ChargeDetails {
  name: string;
  isDeveloper: boolean;
}

/** One person who may sign in, as hub admins see them. The only place the hub shows emails. */
export interface Person extends PersonDetails {
  email: string;
  /** Null until their first sign-in. */
  userId: string | null;
  /** Children can't have a phone number. False until their first sign-in. */
  isChild: boolean;
  /** Optional (ADR 0020). Can be set after their first sign-in. */
  phone: string | null;
  avatarEmoji: string | null;
  level: 'owner' | 'admin' | null;
  /** Slugs of the apps they are the admin of. */
  appAdminOf: string[];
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
  charge_approved: boolean;
  charge_number: string | null;
  sees_charge_numbers: boolean;
  user_id: string | null;
  profile: {
    kind: string;
    avatar_emoji: string | null;
    phone: { phone: string } | null;
    admin: { level: 'owner' | 'admin' } | null;
    apps: { app_slug: string }[];
  } | null;
}

const COLUMNS =
  'email, display_name, is_developer, charge_approved, charge_number, sees_charge_numbers, user_id, ' +
  'profile:profiles(kind, avatar_emoji, phone:contact_phones(phone), admin:hub_admins!hub_admins_user_id_fkey(level), ' +
  'apps:app_admins!app_admins_user_id_fkey(app_slug))';

function toColumns(person: PersonDetails) {
  return {
    display_name: person.name,
    is_developer: person.isDeveloper,
    charge_approved: person.canBeCharged,
    charge_number: person.chargeNumber,
    sees_charge_numbers: person.seesChargeNumbers,
  };
}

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
        canBeCharged: row.charge_approved,
        chargeNumber: row.charge_number,
        seesChargeNumbers: row.sees_charge_numbers,
        userId: row.user_id,
        isChild: row.profile?.kind === 'child',
        phone: row.profile?.phone?.phone ?? null,
        avatarEmoji: row.profile?.avatar_emoji ?? null,
        level: row.profile?.admin?.level ?? null,
        appAdminOf: (row.profile?.apps ?? []).map((app) => app.app_slug).sort(),
      }));
    },
    /** Names of the other people with this charge number, read fresh from the database. */
    async whoHasNumber(chargeNumber: string, exceptEmail: string): Promise<string[]> {
      const { data, error } = await hub
        .from('allowed_identities')
        .select('display_name')
        .eq('charge_number', chargeNumber)
        .neq('email', exceptEmail)
        .order('display_name');
      check(error);
      return (data ?? []).map((row) => row.display_name as string);
    },
    async add(person: PersonDetails & { email: string }): Promise<void> {
      const { error } = await hub
        .from('allowed_identities')
        .insert({ email: person.email, ...toColumns(person) });
      check(error);
    },
    async update(email: string, change: PersonDetails): Promise<void> {
      const { data, error } = await hub
        .from('allowed_identities')
        .update(toColumns(change))
        .eq('email', email)
        .select('email');
      check(error);
      checkChanged(data);
    },
    /** Safe to repeat, so a save that failed halfway can simply be tried again. */
    async setManagedApps(userId: string, before: string[], after: string[]): Promise<void> {
      const added = after.filter((slug) => !before.includes(slug));
      const removed = before.filter((slug) => !after.includes(slug));
      if (added.length > 0) {
        const { error } = await hub.from('app_admins').upsert(
          added.map((slug) => ({ app_slug: slug, user_id: userId, granted_by: myId })),
          { onConflict: 'app_slug,user_id', ignoreDuplicates: true },
        );
        check(error);
      }
      if (removed.length > 0) {
        const { error } = await hub
          .from('app_admins')
          .delete()
          .eq('user_id', userId)
          .in('app_slug', removed);
        check(error);
      }
    },
    /** Null removes the number. */
    async setPhone(userId: string, phone: string | null): Promise<void> {
      const phones = hub.from('contact_phones');
      const { error } = phone
        ? await phones.upsert({ user_id: userId, phone })
        : await phones.delete().eq('user_id', userId);
      check(error);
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
