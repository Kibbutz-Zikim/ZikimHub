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
  update hub.profiles set display_name = 'Tester A2' where id = a;
  get diagnostics n = row_count;
  assert n = 1, 'a member cannot edit their own profile';
  update hub.profiles set display_name = 'Hacked' where id = b;
  get diagnostics n = row_count;
  assert n = 0, 'a member can edit someone else''s profile';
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
  assert not hub.is_hub_admin(), 'a member is reported as hub admin';

  -- 3. As an owner (granted directly, as the migration owner would).
  execute 'reset role';
  insert into hub.hub_admins (user_id, level) values (a, 'owner');
  execute 'set local role authenticated';

  assert hub.is_hub_owner(), 'owner not recognised';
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
  delete from auth.users where id in (a, b);
  delete from hub.allowed_identities where email like 'rls-%@example.test';
  raise notice 'All hub RLS checks passed.';
end;
$$;
