-- Records only an app's admins may write (ADR 0019).
--
-- Anyone signed in can add records to any app, which is right for posts and sign-ups but not for
-- prices or purchases. In a collection whose name starts with "admin-", only that app's admins
-- (and hub admins) can add, change or remove records, even ones they own. Who can read them
-- doesn't change: that still depends on each record's visibility.
--
-- "restrictive" means these rules must hold in addition to the existing ones, never instead.

create policy "Only app admins add to admin collections" on hub.app_records
  as restrictive for insert to authenticated
  with check (collection not like 'admin-%' or (select hub_internal.is_app_admin(app_slug)));

create policy "Only app admins change admin collections" on hub.app_records
  as restrictive for update to authenticated
  using (collection not like 'admin-%' or (select hub_internal.is_app_admin(app_slug)))
  with check (collection not like 'admin-%' or (select hub_internal.is_app_admin(app_slug)));

create policy "Only app admins remove from admin collections" on hub.app_records
  as restrictive for delete to authenticated
  using (collection not like 'admin-%' or (select hub_internal.is_app_admin(app_slug)));
