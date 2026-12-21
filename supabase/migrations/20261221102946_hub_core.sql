-- Hub core: profiles, runtime roles and the sign-in allowlist.
-- ADR 0005 (allowlisted email sign-in), ADR 0006 (roles), ADR 0007 (privacy).
--
-- Who can see what:
--   allowed_identities  emails of people allowed to sign in: hub admins only
--   profiles            display name, avatar, member/child: any signed-in user; edit your own
--   hub_admins          who the hub admins are: any signed-in user; owners grant "admin"
--   app_admins          sub-app admins: any signed-in user; hub admins grant them
-- Visitors who aren't signed in (the "anon" role) get nothing from this schema.

create schema if not exists hub;
comment on schema hub is 'ZikimHub platform tables. Sub-apps never read this schema directly; they use the SDK.';

grant usage on schema hub to authenticated, service_role;
-- The auth service inserts into auth.users, which fires the triggers below.
grant usage on schema hub to supabase_auth_admin;

create extension if not exists citext with schema extensions;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table hub.allowed_identities (
  email extensions.citext primary key
    check (email operator(extensions.~) '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  display_name text not null check (length(btrim(display_name)) between 1 and 60),
  added_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
comment on table hub.allowed_identities is
  'Emails allowed to sign in, with the display name their profile starts with. Contact details: hub admins only (ADR 0007).';

create table hub.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (length(btrim(display_name)) between 1 and 60),
  avatar_url text check (avatar_url is null or avatar_url like 'https://%'),
  kind text not null default 'member' check (kind in ('member', 'child')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table hub.profiles is
  'What the hub and sub-apps may know about a person: no email or phone (ADR 0007).';

create table hub.hub_admins (
  user_id uuid primary key references hub.profiles (id) on delete cascade,
  level text not null check (level in ('owner', 'admin')),
  granted_by uuid references hub.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
comment on table hub.hub_admins is
  'Hub owners and admins (ADR 0006). Owners are granted directly in the database, never through the API.';

create table hub.app_admins (
  app_slug text not null check (app_slug ~ '^[a-z][a-z0-9-]{1,30}$'),
  user_id uuid not null references hub.profiles (id) on delete cascade,
  granted_by uuid references hub.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (app_slug, user_id)
);
comment on table hub.app_admins is 'Admins of one sub-app each (ADR 0006), granted by hub admins.';

create index app_admins_user_id_idx on hub.app_admins (user_id);
create index hub_admins_granted_by_idx on hub.hub_admins (granted_by);
create index app_admins_granted_by_idx on hub.app_admins (granted_by);
create index allowed_identities_added_by_idx on hub.allowed_identities (added_by);

-- ---------------------------------------------------------------------------
-- Role helpers, for policies and for the hub app
-- ---------------------------------------------------------------------------

create function hub.is_hub_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from hub.hub_admins where user_id = (select auth.uid()));
$$;
comment on function hub.is_hub_admin() is 'True when the signed-in user is a hub admin or owner.';

create function hub.is_hub_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from hub.hub_admins where user_id = (select auth.uid()) and level = 'owner'
  );
$$;
comment on function hub.is_hub_owner() is 'True when the signed-in user is a hub owner.';

revoke all on function hub.is_hub_admin(), hub.is_hub_owner() from public, anon;
grant execute on function hub.is_hub_admin(), hub.is_hub_owner() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Sign-up gate and profile creation (triggers on auth.users)
-- ---------------------------------------------------------------------------

-- Only allowlisted emails can become users. Signing in with an unknown address fails here,
-- before any code is sent, so strangers can't make the hub send email (ADR 0005).
create function hub.enforce_allowlist()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is null
    or not exists (
      select 1 from hub.allowed_identities a where a.email = new.email::extensions.citext
    )
  then
    raise exception 'This email is not on the ZikimHub allowlist.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create function hub.create_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into hub.profiles (id, display_name)
  select new.id, a.display_name
  from hub.allowed_identities a
  where a.email = new.email::extensions.citext;
  return new;
end;
$$;

revoke all on function hub.enforce_allowlist(), hub.create_profile() from public, anon, authenticated;
grant execute on function hub.enforce_allowlist(), hub.create_profile() to supabase_auth_admin;

create trigger hub_enforce_allowlist
before insert on auth.users
for each row execute function hub.enforce_allowlist();

create trigger hub_create_profile
after insert on auth.users
for each row execute function hub.create_profile();

-- Keep profiles.updated_at current.
create function hub.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_touch_updated_at
before update on hub.profiles
for each row execute function hub.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Privileges and row-level security
-- ---------------------------------------------------------------------------

alter table hub.allowed_identities enable row level security;
alter table hub.profiles enable row level security;
alter table hub.hub_admins enable row level security;
alter table hub.app_admins enable row level security;

grant select, insert, update, delete on hub.allowed_identities to authenticated;
grant select on hub.profiles to authenticated;
grant update (display_name, avatar_url) on hub.profiles to authenticated;
grant select, insert, delete on hub.hub_admins to authenticated;
grant select, insert, delete on hub.app_admins to authenticated;
grant all on all tables in schema hub to service_role;

-- allowed_identities: hub admins only.
create policy "Hub admins read the allowlist" on hub.allowed_identities
  for select to authenticated using ((select hub.is_hub_admin()));
create policy "Hub admins add to the allowlist" on hub.allowed_identities
  for insert to authenticated with check ((select hub.is_hub_admin()));
create policy "Hub admins edit the allowlist" on hub.allowed_identities
  for update to authenticated
  using ((select hub.is_hub_admin())) with check ((select hub.is_hub_admin()));
create policy "Hub admins remove from the allowlist" on hub.allowed_identities
  for delete to authenticated using ((select hub.is_hub_admin()));

-- profiles: everyone signed in sees names; you edit only your own.
create policy "Signed-in users read profiles" on hub.profiles
  for select to authenticated using (true);
create policy "Users edit their own profile" on hub.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- hub_admins: visible to everyone signed in; owners grant and revoke "admin" (not "owner").
create policy "Signed-in users see the hub admins" on hub.hub_admins
  for select to authenticated using (true);
create policy "Owners grant hub admin" on hub.hub_admins
  for insert to authenticated with check ((select hub.is_hub_owner()) and level = 'admin');
create policy "Owners revoke hub admin" on hub.hub_admins
  for delete to authenticated using ((select hub.is_hub_owner()) and level = 'admin');

-- app_admins: visible to everyone signed in; hub admins grant and revoke.
create policy "Signed-in users see app admins" on hub.app_admins
  for select to authenticated using (true);
create policy "Hub admins grant app admin" on hub.app_admins
  for insert to authenticated with check ((select hub.is_hub_admin()));
create policy "Hub admins revoke app admin" on hub.app_admins
  for delete to authenticated using ((select hub.is_hub_admin()));
