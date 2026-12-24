-- Hub admins may add, change and remove an adult's phone number in the People app (ADR 0020).
-- The person can still change or remove it themselves. App admins can still only read.

create policy "Hub admins add numbers for adults" on hub.contact_phones
  for insert to authenticated
  with check (
    (select hub_internal.is_hub_admin())
    and exists (select 1 from hub.profiles p where p.id = user_id and p.kind = 'member')
  );

create policy "Hub admins change adults' numbers" on hub.contact_phones
  for update to authenticated
  using ((select hub_internal.is_hub_admin()))
  with check (
    (select hub_internal.is_hub_admin())
    and exists (select 1 from hub.profiles p where p.id = user_id and p.kind = 'member')
  );

create policy "Hub admins remove numbers" on hub.contact_phones
  for delete to authenticated
  using ((select hub_internal.is_hub_admin()));

comment on table hub.contact_phones is
  'Optional numbers, set by the person or a hub admin (ADR 0020). No row means no number. Deleted with the profile.';
