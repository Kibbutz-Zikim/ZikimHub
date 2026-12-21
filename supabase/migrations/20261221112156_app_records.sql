-- The shared record store for sub-apps (ADR 0015). Apps never write SQL: the SDK saves JSON
-- records in named collections, and these fixed rules decide who sees and changes what.
--
--   visibility 'members'  every signed-in person can read it
--   visibility 'private'  only its owner and the app's admins can read it
--   writing               you add records as yourself; the owner or an app admin can change or
--                         remove them; nobody can move a record to another app, collection or owner
-- Anonymous visitors get nothing.

create table hub.app_records (
  id uuid primary key default gen_random_uuid(),
  app_slug text not null check (app_slug ~ '^[a-z][a-z0-9-]{1,30}$'),
  collection text not null check (collection ~ '^[a-z][a-z0-9_-]{0,40}$'),
  owner_id uuid default auth.uid() references hub.profiles (id) on delete set null,
  visibility text not null default 'members' check (visibility in ('members', 'private')),
  data jsonb not null default '{}'::jsonb
    check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 16384),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table hub.app_records is
  'Sub-app data as JSON records in named collections (ADR 0015). Never put contact details or secrets here.';
comment on column hub.app_records.owner_id is
  'Who created the record. Null after the account is deleted ("former member", ADR 0007).';

create index app_records_lookup_idx on hub.app_records (app_slug, collection, created_at desc);
create index app_records_owner_idx on hub.app_records (owner_id);
create index app_records_data_idx on hub.app_records using gin (data jsonb_path_ops);

create trigger app_records_touch_updated_at
before update on hub.app_records
for each row execute function hub.touch_updated_at();

-- True when the signed-in person administers this app (or is a hub admin).
create function hub.is_app_admin(slug text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select hub.is_hub_admin()
    or exists (
      select 1 from hub.app_admins where app_slug = slug and user_id = (select auth.uid())
    );
$$;
comment on function hub.is_app_admin(text) is
  'True when the signed-in user is an admin of the given sub-app, or a hub admin.';
revoke all on function hub.is_app_admin(text) from public, anon;
grant execute on function hub.is_app_admin(text) to authenticated, service_role;

alter table hub.app_records enable row level security;

grant select, insert, delete on hub.app_records to authenticated;
-- Only the content and who may see it can change after creation.
grant update (data, visibility) on hub.app_records to authenticated;
grant all on hub.app_records to service_role;

create policy "Read shared records, your own, or all as app admin" on hub.app_records
  for select to authenticated
  using (
    visibility = 'members'
    or owner_id = (select auth.uid())
    or (select hub.is_app_admin(app_slug))
  );

create policy "Add records as yourself" on hub.app_records
  for insert to authenticated
  with check (owner_id = (select auth.uid()));

create policy "Change your own records, or any as app admin" on hub.app_records
  for update to authenticated
  using (owner_id = (select auth.uid()) or (select hub.is_app_admin(app_slug)))
  with check (owner_id = (select auth.uid()) or (select hub.is_app_admin(app_slug)));

create policy "Remove your own records, or any as app admin" on hub.app_records
  for delete to authenticated
  using (owner_id = (select auth.uid()) or (select hub.is_app_admin(app_slug)));
