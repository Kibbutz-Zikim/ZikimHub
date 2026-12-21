-- Checks the hub tables' sign-up gate and row-level security against a real database.
-- Run against the dev project only:  npx supabase db query --linked -f supabase/tests/hub_rls_check.sql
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
  insert into auth.users (id, email, aud, role) values
    (a, 'rls-a@example.test', 'authenticated', 'authenticated'),
    (b, 'rls-b@example.test', 'authenticated', 'authenticated');

  -- 1. Sign-up gate: allowlisted users got a profile; unknown emails are refused.
  select count(*) into n from hub.profiles where id in (a, b);
  assert n = 2, 'profiles were not created for allowlisted users';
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

  -- B as app admin of rls-test: sees and manages everything in that app only.
  execute 'reset role';
  insert into hub.app_admins (app_slug, user_id) values ('rls-test', b);
  execute 'set local role authenticated';
  select count(*) into n from hub.app_records where app_slug = 'rls-test';
  assert n = 3, 'an app admin cannot see all of their app''s records';
  update hub.app_records set data = '{"n": 0}' where app_slug = 'rls-test' and owner_id = a;
  get diagnostics n = row_count;
  assert n = 2, 'an app admin cannot moderate records in their app';
  assert hub_internal.is_app_admin('rls-test') and not hub_internal.is_app_admin('other-app'),
    'app admin rights leak to other apps';

  -- Back to A for the next section.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);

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

  -- 4. As visitor who isn't signed in.
  execute 'reset role';
  execute 'set local role anon';
  begin
    perform 1 from hub.profiles limit 1;
    failed := false;
  exception when insufficient_privilege then failed := true;
  end;
  assert failed, 'anonymous visitors can read profiles';

  -- Cleanup.
  execute 'reset role';
  delete from hub.app_records where app_slug = 'rls-test';
  delete from hub.app_admins where app_slug = 'rls-test';
  delete from auth.users where id in (a, b);
  delete from hub.allowed_identities where email like 'rls-%@example.test';
  raise notice 'All hub RLS checks passed.';
end;
$$;
