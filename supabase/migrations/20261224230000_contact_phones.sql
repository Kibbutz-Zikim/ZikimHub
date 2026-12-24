-- Optional phone numbers (ADR 0020).
--
-- An adult may add their own phone number in their hub profile, change it and remove it. It can be
-- read by:
--   the person themselves
--   hub admins, who can already see emails
--   admins of an app this person has used, meaning the app holds a record they created
-- An app admin can't collect everyone's number: a record's owner is always whoever created it, and
-- can't be changed. Nobody can set a number for someone else.

create table hub.contact_phones (
  user_id uuid primary key default auth.uid() references hub.profiles (id) on delete cascade,
  phone text not null check (phone ~ '^\+?[0-9]{9,15}$')
);
comment on table hub.contact_phones is
  'Optional numbers people chose to add (ADR 0020). No row means no number. Deleted with the profile.';

create function hub_internal.manages_app_used_by(person uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from hub.app_admins a
    join hub.app_records r on r.app_slug = a.app_slug
    where a.user_id = (select auth.uid()) and r.owner_id = person
  );
$$;
comment on function hub_internal.manages_app_used_by(uuid) is
  'True when the signed-in user administers an app in which this person created a record.';
revoke all on function hub_internal.manages_app_used_by(uuid) from public, anon;
grant execute on function hub_internal.manages_app_used_by(uuid) to authenticated, service_role;

alter table hub.contact_phones enable row level security;
grant select, insert, update, delete on hub.contact_phones to authenticated;
grant all on hub.contact_phones to service_role;

create policy "Read your own number, or as an admin who may need to call" on hub.contact_phones
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select hub_internal.is_hub_admin())
    or hub_internal.manages_app_used_by(user_id)
  );

create policy "Adults add their own number" on hub.contact_phones
  for insert to authenticated
  with check (user_id = (select auth.uid()) and (select hub_internal.is_adult_member()));

create policy "Adults change their own number" on hub.contact_phones
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (select hub_internal.is_adult_member()));

create policy "People remove their own number" on hub.contact_phones
  for delete to authenticated
  using (user_id = (select auth.uid()));
