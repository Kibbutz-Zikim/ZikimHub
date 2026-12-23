-- Fake test accounts for the DEV project only (ADR 0005): they sign in with a password, so testing
-- and the hackathon don't use up the email quota. Run through scripts/seed-dev-test-users.mjs,
-- which fills in the password placeholder from a local file that is never committed.
-- Safe to run again: existing test accounts get the current password.
do $$
declare
  pw text := '{{PASSWORD}}';
  person record;
  uid uuid;
begin
  if pw = '{{' || 'PASSWORD}}' or length(pw) < 12 then
    raise exception 'Run this through scripts/seed-dev-test-users.mjs';
  end if;

  for person in
    select * from (values
      ('tester1@example.test', 'Tester 1', 'member', true),
      ('tester2@example.test', 'Tester 2', 'member', true),
      ('tester3@example.test', 'Tester 3', 'member', true),
      ('testchild@example.test', 'Test Child', 'child', false)
    ) as t(email, display_name, kind, developer)
  loop
    insert into hub.allowed_identities (email, display_name, is_developer)
    values (person.email, person.display_name, person.developer)
    on conflict (email) do update set is_developer = excluded.is_developer;

    select id into uid from auth.users where email = person.email;
    if uid is null then
      uid := gen_random_uuid();
      insert into auth.users (
        instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
        confirmation_token, recovery_token, email_change_token_new, email_change,
        email_change_token_current, phone_change, phone_change_token, reauthentication_token
      ) values (
        '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated',
        person.email, extensions.crypt(pw, extensions.gen_salt('bf')), now(),
        '{"provider": "email", "providers": ["email"]}', '{}', now(), now(),
        '', '', '', '', '', '', '', ''
      );
      insert into auth.identities (
        id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
      ) values (
        gen_random_uuid(), uid, uid::text, 'email',
        jsonb_build_object('sub', uid::text, 'email', person.email, 'email_verified', true),
        now(), now(), now()
      );
    else
      update auth.users
      set encrypted_password = extensions.crypt(pw, extensions.gen_salt('bf')), updated_at = now()
      where id = uid;
    end if;

    update hub.profiles set kind = person.kind where id = uid;
    -- Never a hub admin: the password is shared, and hub admins can read real emails (ADR 0016).
    delete from hub.hub_admins where user_id = uid;
  end loop;
end;
$$;
