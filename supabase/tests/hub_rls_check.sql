-- Checks the hub tables' sign-up gate and row-level security against a real database.
-- Runs by itself in `pnpm check:db`, on a temporary database. It can also run against the dev
-- project (never against residents' data):
--   npx supabase db query --linked -f supabase/tests/hub_rls_check.sql
-- Uses fake users at example.test. A failed check aborts the block, which undoes everything;
-- on success the block removes what it created.
do $$
declare
  a uuid := gen_random_uuid();  -- a regular member
  b uuid := gen_random_uuid();  -- another member
  n int;
  failed boolean;
begin
  -- Setup (as the migration owner): two allowlisted fake people.
  insert into hub.allowed_identities (email, display_name) values
    ('rls-a@example.test', 'Tester A'), ('rls-b@example.test', 'Tester B');
  update hub.allowed_identities set charge_approved = true, charge_number = '7'
    where email = 'rls-a@example.test';
  insert into auth.users (id, email, aud, role) values
    (a, 'rls-a@example.test', 'authenticated', 'authenticated'),
    (b, 'rls-b@example.test', 'authenticated', 'authenticated');

  -- 1. Sign-up gate: allowlisted users got a profile; unknown emails are refused.
  select count(*) into n from hub.profiles where id in (a, b);
  assert n = 2, 'profiles were not created for allowlisted users';
  select count(*) into n from hub.charge_numbers where user_id = a and charge_number = '7';
  assert n = 1, 'charge details entered before the first sign-in are lost';
  begin
    insert into auth.users (id, email, aud, role)
      values (gen_random_uuid(), 'stranger@example.test', 'authenticated', 'authenticated');
    failed := false;
  exception when others then failed := true;
  end;
  assert failed, 'a non-allowlisted email was able to become a user';

  -- 2. As member A.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';

  select count(*) into n from hub.allowed_identities;
  assert n = 0, 'a regular member can read the allowlist (emails)';
  select count(*) into n from hub.profiles where id in (a, b);
  assert n = 2, 'a member cannot read profiles';
  begin
    update hub.profiles set display_name = 'Someone Else' where id = a;
    failed := false;
  exception when insufficient_privilege then failed := true;
  end;
  assert failed, 'a member can rename themselves (names are set by hub admins)';
  update hub.profiles set avatar_emoji = '🐢' where id = a;
  get diagnostics n = row_count;
  assert n = 1, 'a member cannot change their own picture';
  update hub.profiles set avatar_emoji = '🦊' where id = b;
  get diagnostics n = row_count;
  assert n = 0, 'a member can change someone else''s picture';
  begin
    update hub.profiles set kind = 'child' where id = a;
    failed := false;
  exception when insufficient_privilege then failed := true;
  end;
  assert failed, 'a member can change their own kind (member/child)';
  begin
    insert into hub.hub_admins (user_id, level) values (a, 'admin');
    failed := false;
  exception when insufficient_privilege then failed := true;
  end;
  assert failed, 'a member can make themselves a hub admin';
  begin
    insert into hub.allowed_identities (email, display_name) values ('x@example.test', 'X');
    failed := false;
  exception when insufficient_privilege then failed := true;
  end;
  assert failed, 'a member can add to the allowlist';
  assert not hub_internal.is_hub_admin(), 'a member is reported as hub admin';

  -- Optional phone numbers (ADR 0020): A sets their own, and only their own.
  insert into hub.contact_phones (phone) values ('0500000001');
  update hub.contact_phones set phone = '+972500000001' where user_id = a;
  get diagnostics n = row_count;
  assert n = 1, 'a member cannot change their own phone number';
  begin
    insert into hub.contact_phones (user_id, phone) values (b, '0500000002');
    failed := false;
  exception when insufficient_privilege then failed := true;
  end;
  assert failed, 'a member can set someone else''s phone number';
  begin
    update hub.contact_phones set phone = 'call me' where user_id = a;
    failed := false;
  exception when check_violation then failed := true;
  end;
  assert failed, 'a phone number can hold something other than a number';

  -- 2b. The record store (ADR 0015), still as member A, then as member B.
  insert into hub.app_records (app_slug, collection, visibility, data)
    values ('rls-test', 'things', 'members', '{"n": 1}'), ('rls-test', 'things', 'private', '{"n": 2}');
  select count(*) into n from hub.app_records where app_slug = 'rls-test' and owner_id = a;
  assert n = 2, 'a member cannot add records as themselves';

  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  select count(*) into n from hub.app_records where app_slug = 'rls-test';
  assert n = 1, 'another member sees a private record (or not the shared one)';
  update hub.app_records set data = '{"n": 99}' where app_slug = 'rls-test';
  get diagnostics n = row_count;
  assert n = 0, 'a member can change someone else''s record';
  delete from hub.app_records where app_slug = 'rls-test';
  get diagnostics n = row_count;
  assert n = 0, 'a member can remove someone else''s record';
  begin
    insert into hub.app_records (app_slug, collection, owner_id) values ('rls-test', 'things', a);
    failed := false;
  exception when insufficient_privilege then failed := true;
  end;
  assert failed, 'a member can add a record in someone else''s name';
  insert into hub.app_records (app_slug, collection, data) values ('rls-test', 'things', '{"n": 3}');
  begin
    update hub.app_records set app_slug = 'other-app' where app_slug = 'rls-test' and owner_id = b;
    failed := false;
  exception when insufficient_privilege then failed := true;
  end;
  assert failed, 'a record can be moved to another app';
  begin
    insert into hub.app_records (app_slug, collection) values ('rls-test', 'admin-things');
    failed := false;
  exception when insufficient_privilege then failed := true;
  end;
  assert failed, 'a member can add to an admin-only collection';

  select count(*) into n from hub.contact_phones;
  assert n = 0, 'a member can see someone else''s phone number';
  update hub.contact_phones set phone = '0500000009' where user_id = a;
  get diagnostics n = row_count;
  assert n = 0, 'a member can change someone else''s phone number';

  -- An app admin sees the numbers of people who used their app, and no others.
  execute 'reset role';
  insert into hub.app_admins (app_slug, user_id) values ('rls-unused', b);
  execute 'set local role authenticated';
  insert into hub.app_records (app_slug, collection) values ('rls-unused', 'things');
  select count(*) into n from hub.contact_phones;
  assert n = 0, 'an app admin can see the phone number of someone who never used their app';
  execute 'reset role';
  delete from hub.app_admins where app_slug = 'rls-unused';
  delete from hub.app_records where app_slug = 'rls-unused';

  -- B as app admin of rls-test: sees and manages everything in that app only.
  insert into hub.app_admins (app_slug, user_id) values ('rls-test', b);
  execute 'set local role authenticated';
  select count(*) into n from hub.app_records where app_slug = 'rls-test';
  assert n = 3, 'an app admin cannot see all of their app''s records';
  select count(*) into n from hub.contact_phones where user_id = a;
  assert n = 1, 'an app admin cannot see the phone number of someone who used their app';
  update hub.contact_phones set phone = '0500000009' where user_id = a;
  get diagnostics n = row_count;
  assert n = 0, 'an app admin can change someone''s phone number';
  update hub.app_records set data = '{"n": 0}' where app_slug = 'rls-test' and owner_id = a;
  get diagnostics n = row_count;
  assert n = 2, 'an app admin cannot moderate records in their app';
  assert hub_internal.is_app_admin('rls-test') and not hub_internal.is_app_admin('other-app'),
    'app admin rights leak to other apps';

  -- Admin-only collections (ADR 0019): B may write in their own app, and nowhere else.
  insert into hub.app_records (app_slug, collection, data)
    values ('rls-test', 'admin-things', '{"n": 1}'), ('rls-test', 'admin-things', '{"n": 2}');
  update hub.app_records set data = '{"n": 3}'
    where app_slug = 'rls-test' and collection = 'admin-things' and data = '{"n": 2}';
  get diagnostics n = row_count;
  assert n = 1, 'an app admin cannot change an admin-only record';
  delete from hub.app_records
    where app_slug = 'rls-test' and collection = 'admin-things' and data = '{"n": 3}';
  get diagnostics n = row_count;
  assert n = 1, 'an app admin cannot remove an admin-only record';
  begin
    insert into hub.app_records (app_slug, collection) values ('other-app', 'admin-things');
    failed := false;
  exception when insufficient_privilege then failed := true;
  end;
  assert failed, 'an app admin can add to another app''s admin-only collection';

  -- A owns one from when they were an admin: they can still read it, but no longer change it.
  execute 'reset role';
  insert into hub.app_records (app_slug, collection, owner_id, visibility)
    values ('rls-test', 'admin-things', a, 'private');
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  select count(*) into n from hub.app_records where app_slug = 'rls-test' and collection = 'admin-things';
  assert n = 2, 'admin-only collections changed who can read';
  update hub.app_records set data = '{"n": 9}' where app_slug = 'rls-test' and collection = 'admin-things';
  get diagnostics n = row_count;
  assert n = 0, 'someone who is no admin can change an admin-only record';
  delete from hub.app_records where app_slug = 'rls-test' and collection = 'admin-things';
  get diagnostics n = row_count;
  assert n = 0, 'someone who is no admin can remove an admin-only record';

  -- Back to A for the next section.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);

  -- 2c. Profile photos, as member A. The inner block ends with an error on purpose: that undoes
  -- the test photos, which a real project doesn't let SQL delete.
  begin
    insert into storage.objects (bucket_id, name) values ('avatars', a || '/photo.webp');
    begin
      insert into storage.objects (bucket_id, name) values ('avatars', b || '/photo.webp');
      failed := false;
    exception when insufficient_privilege then failed := true;
    end;
    assert failed, 'a member can add a photo to someone else''s folder';

    perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
    select count(*) into n from storage.objects where bucket_id = 'avatars' and name = a || '/photo.webp';
    assert n = 1, 'members cannot see each other''s photos';
    update storage.objects set name = b || '/stolen.webp' where bucket_id = 'avatars' and name = a || '/photo.webp';
    get diagnostics n = row_count;
    assert n = 0, 'a member can take over someone else''s photo';

    -- B becomes a child: no photos of minors (ADR 0007).
    execute 'reset role';
    update hub.profiles set kind = 'child' where id = b;
    execute 'set local role authenticated';
    begin
      insert into storage.objects (bucket_id, name) values ('avatars', b || '/photo.webp');
      failed := false;
    exception when insufficient_privilege then failed := true;
    end;
    assert failed, 'a child can upload a photo';
    begin
      update hub.profiles set avatar_path = b || '/photo.webp' where id = b;
      failed := false;
    exception when check_violation then failed := true;
    end;
    assert failed, 'a child can have a profile photo';

    -- Visitors who aren't signed in see no photos.
    execute 'reset role';
    execute 'set local role anon';
    select count(*) into n from storage.objects where bucket_id = 'avatars';
    assert n = 0, 'visitors can see profile photos';
    raise exception using errcode = 'ZK000', message = 'undo the photo test';
  exception when sqlstate 'ZK000' then null;
  end;

  -- 2d. Charge numbers (ADR 0018). A is approved. B administers an app but may not see numbers.
  execute 'reset role';
  update hub.allowed_identities set charge_approved = true, charge_number = '012'
    where email = 'rls-a@example.test';
  begin
    update hub.allowed_identities set charge_approved = true where email = 'rls-b@example.test';
    failed := false;
  exception when check_violation then failed := true;
  end;
  assert failed, 'someone can be approved for charges without a number';
  begin
    update hub.allowed_identities set charge_number = '12a' where email = 'rls-b@example.test';
    failed := false;
  exception when check_violation then failed := true;
  end;
  assert failed, 'a charge number can hold something other than digits';
  update hub.allowed_identities set charge_number = '012' where email = 'rls-b@example.test';

  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from hub.charge_settings where approved and not sees_numbers;
  assert n = 1, 'a person cannot see their own charge approval';
  select count(*) into n from hub.charge_numbers;
  assert n = 0, 'someone without permission can see their own charge number';

  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  select count(*) into n from hub.charge_settings where user_id = a;
  assert n = 0, 'a member can see whether someone else is approved for charges';
  select count(*) into n from hub.charge_numbers;
  assert n = 0, 'an app admin without permission can see charge numbers';
  begin
    update hub.charge_settings set sees_numbers = true where user_id = b;
    failed := false;
  exception when insufficient_privilege then failed := true;
  end;
  assert failed, 'a member can let themselves see charge numbers';
  begin
    update hub.charge_numbers set charge_number = '1' where user_id = a;
    failed := false;
  exception when insufficient_privilege then failed := true;
  end;
  assert failed, 'a member can change a charge number';
  update hub.allowed_identities set sees_charge_numbers = true;
  get diagnostics n = row_count;
  assert n = 0, 'a member can give charge permissions through the allowlist';

  -- B is allowed to see numbers: those of approved people only, and still no emails.
  execute 'reset role';
  update hub.allowed_identities set sees_charge_numbers = true where email = 'rls-b@example.test';
  execute 'set local role authenticated';
  select count(*) into n from hub.charge_numbers where user_id = a and charge_number = '012';
  assert n = 1, 'a permitted person cannot see charge numbers';
  select count(*) into n from hub.charge_numbers where user_id = b;
  assert n = 0, 'the number of someone without charge approval is visible';
  select count(*) into n from hub.allowed_identities;
  assert n = 0, 'seeing charge numbers also shows emails';

  -- Both are taken back at once.
  execute 'reset role';
  update hub.allowed_identities set sees_charge_numbers = false where email = 'rls-b@example.test';
  execute 'set local role authenticated';
  select count(*) into n from hub.charge_numbers;
  assert n = 0, 'charge numbers stay visible after the permission is removed';
  execute 'reset role';
  update hub.allowed_identities set charge_approved = false where email = 'rls-a@example.test';
  select count(*) into n from hub.charge_numbers where user_id = a;
  assert n = 0, 'a number stays available after the approval is removed';

  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';

  -- 3. As an owner (granted directly, as the migration owner would).
  execute 'reset role';
  insert into hub.hub_admins (user_id, level) values (a, 'owner');
  execute 'set local role authenticated';

  assert hub_internal.is_hub_owner(), 'owner not recognised';
  select count(*) into n from hub.allowed_identities where email like 'rls-%@example.test';
  assert n = 2, 'an owner cannot read the allowlist';
  insert into hub.hub_admins (user_id, level, granted_by) values (b, 'admin', a);
  begin
    update hub.hub_admins set level = 'owner' where user_id = b;
    failed := false;
  exception when insufficient_privilege then failed := true;
  end;
  assert failed, 'an owner can promote someone to owner through the API';
  insert into hub.app_admins (app_slug, user_id, granted_by) values ('sdk-tour', b, a);

  -- 3b. People admin (ADR 0016), as the owner A; B is now a hub admin.
  update hub.allowed_identities set display_name = 'Tester B2', is_developer = true
    where email = 'rls-b@example.test';
  select count(*) into n from hub.profiles
    where id = b and display_name = 'Tester B2' and is_developer;
  assert n = 1, 'editing a person does not reach their profile';
  update hub.allowed_identities set charge_approved = true, charge_number = '34'
    where email = 'rls-b@example.test';
  select count(*) into n from hub.charge_numbers where user_id = b and charge_number = '34';
  assert n = 1, 'a hub admin cannot set or see charge numbers';

  -- Phone numbers: hub admins see them all; children can't add one; they go with the profile.
  insert into hub.contact_phones (user_id, phone) values (b, '0500000002')
    on conflict (user_id) do update set phone = excluded.phone;
  insert into hub.contact_phones (user_id, phone) values (b, '0500000003')
    on conflict (user_id) do update set user_id = excluded.user_id, phone = excluded.phone;
  select count(*) into n from hub.contact_phones where user_id = b and phone = '0500000003';
  assert n = 1, 'a hub admin cannot set or see someone''s phone number';
  delete from hub.contact_phones where user_id = a;
  get diagnostics n = row_count;
  assert n = 1, 'a person cannot remove their own phone number';
  execute 'reset role';
  update hub.profiles set avatar_path = null, kind = 'child' where id = a;
  execute 'set local role authenticated';
  begin
    insert into hub.contact_phones (phone) values ('0500000001');
    failed := false;
  exception when insufficient_privilege then failed := true;
  end;
  assert failed, 'a child can add a phone number';
  execute 'reset role';
  update hub.profiles set kind = 'member' where id = a;
  delete from hub.contact_phones where user_id = b;
  update hub.profiles set avatar_path = null, kind = 'child' where id = b;
  execute 'set local role authenticated';
  begin
    insert into hub.contact_phones (user_id, phone) values (b, '0500000002');
    failed := false;
  exception when insufficient_privilege then failed := true;
  end;
  assert failed, 'a hub admin can add a phone number for a child';
  execute 'reset role';
  update hub.profiles set kind = 'member' where id = b;
  execute 'set local role authenticated';
  insert into hub.contact_phones (user_id, phone) values (b, '0500000002');
  delete from hub.contact_phones where user_id = b;
  get diagnostics n = row_count;
  assert n = 1, 'a hub admin cannot remove someone''s phone number';
  insert into hub.contact_phones (user_id, phone) values (b, '0500000002');
  execute 'reset role';
  update hub.profiles set kind = 'member' where id = a;
  execute 'set local role authenticated';
  begin
    update hub.allowed_identities set email = 'rls-z@example.test' where email = 'rls-b@example.test';
    failed := false;
  exception when insufficient_privilege then failed := true;
  end;
  assert failed, 'an admin can change the email an account is linked to';
  begin
    delete from hub.allowed_identities where email = 'rls-a@example.test';
    failed := false;
  exception when insufficient_privilege then failed := true;
  end;
  assert failed, 'an owner can remove themselves';

  -- As B (an admin, not an owner).
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  begin
    delete from hub.allowed_identities where email = 'rls-a@example.test';
    failed := false;
  exception when insufficient_privilege then failed := true;
  end;
  assert failed, 'an admin can remove an owner';
  insert into hub.allowed_identities (email, display_name, is_developer)
    values ('rls-c@example.test', 'Tester C', true);
  select count(*) into n from hub.allowed_identities where email = 'rls-c@example.test' and added_by = b;
  assert n = 1, 'added_by does not record who added the person';
  begin
    insert into hub.hub_admins (user_id, level) values (a, 'admin');
    failed := false;
  exception when insufficient_privilege or unique_violation then failed := true;
  end;
  assert failed, 'an admin can grant hub admin';

  -- Back to the owner: removing B deletes B's account.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  delete from hub.allowed_identities where email = 'rls-b@example.test';
  select count(*) into n from hub.profiles where id = b;
  assert n = 0, 'removing a person leaves their account behind';
  select count(*) into n from hub.contact_phones where user_id = b;
  assert n = 0, 'removing a person leaves their phone number behind';

  -- 4. As visitor who isn't signed in.
  execute 'reset role';
  execute 'set local role anon';
  begin
    perform 1 from hub.profiles limit 1;
    failed := false;
  exception when insufficient_privilege then failed := true;
  end;
  assert failed, 'anonymous visitors can read profiles';
  -- The free-plan reading is open to visitors, so it must hold two totals and nothing else.
  select count(*) into n from jsonb_each(public.hub_usage())
    where key in ('database_bytes', 'files_bytes') and jsonb_typeof(value) = 'number';
  assert n = 2 and (select count(*) from jsonb_object_keys(public.hub_usage())) = 2,
    'the usage reading contains something other than the two totals';

  -- Cleanup.
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  delete from hub.app_records where app_slug = 'rls-test';
  delete from hub.app_admins where app_slug = 'rls-test';
  delete from auth.users where id in (a, b);
  delete from hub.allowed_identities where email like 'rls-%@example.test';
  raise notice 'All hub RLS checks passed.';
end;
$$;
