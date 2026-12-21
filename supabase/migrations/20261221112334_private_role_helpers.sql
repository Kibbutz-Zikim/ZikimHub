-- Move the role helpers out of the exposed `hub` schema into `hub_internal`, which the Data API
-- doesn't serve. Policies keep working: they refer to the functions, not to their names.
-- Only the caller's own status was ever visible, but there's no need to offer them as API calls.

create schema if not exists hub_internal;
comment on schema hub_internal is 'Helpers for row-level security. Not exposed through the Data API.';
grant usage on schema hub_internal to authenticated, service_role;

alter function hub.is_hub_admin() set schema hub_internal;
alter function hub.is_hub_owner() set schema hub_internal;
alter function hub.is_app_admin(text) set schema hub_internal;

-- is_app_admin calls is_hub_admin by name, so point it at the new place.
create or replace function hub_internal.is_app_admin(slug text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select hub_internal.is_hub_admin()
    or exists (
      select 1 from hub.app_admins where app_slug = slug and user_id = (select auth.uid())
    );
$$;
