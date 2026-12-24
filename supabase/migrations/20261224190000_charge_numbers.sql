-- Charge approval and charge numbers (ADR 0018).
--
-- A charge number is a member's number in the kibbutz's own account system. Knowing it is enough to
-- buy in that person's name, so it is treated like a contact detail. Hub admins set it on
-- hub.allowed_identities; triggers copy it to two tables with separate access rules:
--   charge_settings  is this person approved, may they see numbers: only the person themselves
--   charge_numbers   the numbers of approved people: hub admins, and people allowed to see them
-- People can't see their own number unless they are allowed to see numbers.

alter table hub.allowed_identities
  add column charge_approved boolean not null default false,
  add column charge_number text check (charge_number ~ '^[0-9]{1,9}$'),
  add column sees_charge_numbers boolean not null default false,
  add constraint approval_needs_a_number check (not charge_approved or charge_number is not null);
comment on column hub.allowed_identities.charge_approved is
  'Agreed to be charged through the kibbutz account system. The charge itself is made outside the app.';
comment on column hub.allowed_identities.charge_number is
  'Text, not a number: "012" and "12" differ. Several people may share one (a household).';
comment on column hub.allowed_identities.sees_charge_numbers is
  'May see the charge numbers of everyone approved. Hub admins always may.';

grant insert (charge_approved, charge_number, sees_charge_numbers)
  on hub.allowed_identities to authenticated;
grant update (charge_approved, charge_number, sees_charge_numbers)
  on hub.allowed_identities to authenticated;

create table hub.charge_settings (
  user_id uuid primary key references hub.profiles (id) on delete cascade,
  approved boolean not null default false,
  sees_numbers boolean not null default false
);
comment on table hub.charge_settings is
  'Copied from allowed_identities. Each person reads only their own row. No row means no to both.';

create table hub.charge_numbers (
  user_id uuid primary key references hub.profiles (id) on delete cascade,
  charge_number text not null
);
comment on table hub.charge_numbers is
  'Copied from allowed_identities, for approved people only. Read by hub admins and people with sees_numbers.';

create function hub_internal.sees_charge_numbers()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select hub_internal.is_hub_admin()
    or exists (
      select 1 from hub.charge_settings
      where user_id = (select auth.uid()) and sees_numbers
    );
$$;
comment on function hub_internal.sees_charge_numbers() is
  'True when the signed-in user may see other people''s charge numbers.';
revoke all on function hub_internal.sees_charge_numbers() from public, anon;
grant execute on function hub_internal.sees_charge_numbers() to authenticated, service_role;

alter table hub.charge_settings enable row level security;
alter table hub.charge_numbers enable row level security;
grant select on hub.charge_settings, hub.charge_numbers to authenticated;
grant all on hub.charge_settings, hub.charge_numbers to service_role;

create policy "People read their own charge settings" on hub.charge_settings
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Permitted people read charge numbers" on hub.charge_numbers
  for select to authenticated using ((select hub_internal.sees_charge_numbers()));

create function hub_internal.sync_charge_details()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.user_id is null then
    return new;
  end if;
  insert into hub.charge_settings (user_id, approved, sees_numbers)
  values (new.user_id, new.charge_approved, new.sees_charge_numbers)
  on conflict (user_id) do update
    set approved = excluded.approved, sees_numbers = excluded.sees_numbers;
  if new.charge_approved then
    insert into hub.charge_numbers (user_id, charge_number)
    values (new.user_id, new.charge_number)
    on conflict (user_id) do update set charge_number = excluded.charge_number;
  else
    delete from hub.charge_numbers where user_id = new.user_id;
  end if;
  return new;
end;
$$;
revoke all on function hub_internal.sync_charge_details() from public, anon, authenticated;

-- user_id is set at the first sign-in, which carries over what was entered before it.
create trigger allowed_identities_sync_charge_details
after insert or update of charge_approved, charge_number, sees_charge_numbers, user_id
on hub.allowed_identities
for each row execute function hub_internal.sync_charge_details();
