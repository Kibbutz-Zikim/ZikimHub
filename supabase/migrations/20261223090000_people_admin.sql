-- People admin (ADR 0016): hub admins add, edit and remove people in the app, and mark developers.
--
-- hub.allowed_identities is the one list admins work with. Triggers carry its changes over:
--   name or developer changed  -> the person's profile follows
--   person removed             -> their account is deleted, which signs them out everywhere
-- Who may do it is still decided by the row-level security from hub_core (hub admins only).

alter table hub.allowed_identities
  add column is_developer boolean not null default false,
  add column user_id uuid unique references hub.profiles (id) on delete set null;
comment on column hub.allowed_identities.is_developer is
  'May turn on developer mode in Settings (SDK tour, test apps). Gives no extra data access.';
comment on column hub.allowed_identities.user_id is
  'The person''s profile once they have an account; null until their first sign-in.';
alter table hub.allowed_identities alter column added_by set default auth.uid();

alter table hub.profiles add column is_developer boolean not null default false;
comment on column hub.profiles.is_developer is
  'Copied from allowed_identities. Shows developer mode in Settings; not a permission.';

update hub.allowed_identities a
set user_id = u.id
from auth.users u
where u.email::extensions.citext = a.email;

-- The API may set only these columns. The email can't be changed (it is what links the account):
-- remove the person and add the new address instead.
revoke insert, update on hub.allowed_identities from authenticated;
grant insert (email, display_name, is_developer) on hub.allowed_identities to authenticated;
grant update (display_name, is_developer) on hub.allowed_identities to authenticated;

-- First sign-in: the profile starts from the allowlist entry, and the entry points to it.
create or replace function hub.create_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into hub.profiles (id, display_name, is_developer)
  select new.id, a.display_name, a.is_developer
  from hub.allowed_identities a
  where a.email = new.email::extensions.citext;

  update hub.allowed_identities set user_id = new.id
  where email = new.email::extensions.citext;
  return new;
end;
$$;

create function hub_internal.sync_person_to_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update hub.profiles
  set display_name = new.display_name, is_developer = new.is_developer
  where id = new.user_id;
  return new;
end;
$$;

-- Nobody can lock the hub out from inside the app: you can't remove yourself or an owner, and only
-- an owner can remove an admin. The SQL Editor (no signed-in user) isn't restricted.
create function hub_internal.guard_person_removal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_level text;
begin
  if auth.uid() is null or old.user_id is null then
    return old;
  end if;
  select level into target_level from hub.hub_admins where user_id = old.user_id;
  if old.user_id = auth.uid()
    or target_level = 'owner'
    or (target_level = 'admin' and not hub_internal.is_hub_owner())
  then
    raise exception 'This person can''t be removed by you.' using errcode = '42501';
  end if;
  return old;
end;
$$;

create function hub_internal.delete_person_account()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from auth.users where id = old.user_id;
  return old;
end;
$$;

revoke all on function
  hub_internal.sync_person_to_profile(),
  hub_internal.guard_person_removal(),
  hub_internal.delete_person_account()
from public, anon, authenticated;

create trigger allowed_identities_sync_profile
after update of display_name, is_developer on hub.allowed_identities
for each row execute function hub_internal.sync_person_to_profile();

create trigger allowed_identities_guard_removal
before delete on hub.allowed_identities
for each row execute function hub_internal.guard_person_removal();

create trigger allowed_identities_delete_account
after delete on hub.allowed_identities
for each row execute function hub_internal.delete_person_account();

-- Removing a person also removes their photo.
create policy "Hub admins remove profile photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (select hub_internal.is_hub_admin()));
