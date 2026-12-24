import type { SupabaseClient } from '@supabase/supabase-js';
import type { AppRecord, DataBackend, RecordData, Visibility } from '@zikim/sdk';

/** A row of hub.app_records with the owner's display name embedded. */
interface Row {
  id: string;
  data: RecordData;
  owner_id: string | null;
  visibility: Visibility;
  created_at: string;
  updated_at: string;
  owner: { display_name: string } | null;
}

const COLUMNS =
  'id, data, owner_id, visibility, created_at, updated_at, owner:profiles(display_name)';

function toRecord(row: Row, me: string | null): AppRecord {
  return {
    id: row.id,
    data: row.data,
    ownerId: row.owner_id,
    ownerName: row.owner?.display_name ?? null,
    isMine: me !== null && row.owner_id === me,
    visibility: row.visibility,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * The record store backed by hub.app_records (ADR 0015). Row-level security in the database is
 * what decides access; this only translates calls.
 */
export function createSupabaseDataBackend(client: SupabaseClient, userId: string): DataBackend {
  const table = () => client.schema('hub').from('app_records');
  const fail = (error: { message: string } | null) => {
    if (error) throw new Error(error.message);
  };

  return {
    async list(app, collection, options) {
      let query = table().select(COLUMNS).eq('app_slug', app).eq('collection', collection);
      if (options.mine) query = query.eq('owner_id', userId);
      if (options.where) query = query.contains('data', options.where);
      const { data, error } = await query
        .order('created_at', { ascending: options.order === 'oldest' })
        .limit(Math.min(options.limit ?? 100, 500));
      fail(error);
      return ((data ?? []) as unknown as Row[]).map((row) => toRecord(row, userId));
    },
    async get(app, collection, id) {
      const { data, error } = await table()
        .select(COLUMNS)
        .eq('app_slug', app)
        .eq('collection', collection)
        .eq('id', id)
        .maybeSingle();
      fail(error);
      return data ? toRecord(data as unknown as Row, userId) : null;
    },
    async add(app, collection, data, visibility) {
      const { data: row, error } = await table()
        .insert({ app_slug: app, collection, data, visibility })
        .select(COLUMNS)
        .single();
      fail(error);
      return toRecord(row as unknown as Row, userId);
    },
    async update(app, collection, id, data) {
      const { data: row, error } = await table()
        .update({ data })
        .eq('app_slug', app)
        .eq('collection', collection)
        .eq('id', id)
        .select(COLUMNS)
        .maybeSingle();
      fail(error);
      if (!row) throw new Error('Record not found, or you may not change it.');
      return toRecord(row as unknown as Row, userId);
    },
    async remove(app, collection, id) {
      const { data, error } = await table()
        .delete()
        .eq('app_slug', app)
        .eq('collection', collection)
        .eq('id', id)
        .select('id');
      fail(error);
      // Row-level security silently skips rows you may not delete; say so instead.
      if (!data || data.length === 0)
        throw new Error('Record not found, or you may not remove it.');
    },
    async chargeNumbers(userIds) {
      const numbers: Record<string, string> = {};
      // In parts, because the IDs travel in the address, which has a length limit.
      for (let i = 0; i < userIds.length; i += 100) {
        const { data, error } = await client
          .schema('hub')
          .from('charge_numbers')
          .select('user_id, charge_number')
          .in('user_id', userIds.slice(i, i + 100));
        fail(error);
        for (const row of data ?? []) numbers[row.user_id as string] = row.charge_number as string;
      }
      return numbers;
    },
  };
}
