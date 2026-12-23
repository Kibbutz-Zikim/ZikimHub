-- Gives one allowlisted person a one-time sign-in code on the DEV project, without an email.
-- Run through scripts/dev-sign-in-code.mjs, which fills in the email and the code's hash.
do $$
declare
  person text := '{{EMAIL}}';
  uid uuid;
begin
  select id into uid from auth.users where email = person;
  if uid is null then
    -- The same allowlist check as a normal first sign-in runs here (trigger on auth.users).
    uid := gen_random_uuid();
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change,
      email_change_token_current, phone_change, phone_change_token, reauthentication_token
    ) values (
      '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated',
      person, '', now(),
      '{"provider": "email", "providers": ["email"]}', '{}', now(), now(),
      '', '', '', '', '', '', '', ''
    );
    insert into auth.identities (
      id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(), uid, uid::text, 'email',
      jsonb_build_object('sub', uid::text, 'email', person, 'email_verified', true),
      now(), now(), now()
    );
  end if;

  update auth.users set recovery_token = '{{HASH}}', recovery_sent_at = now() where id = uid;
  delete from auth.one_time_tokens where user_id = uid and token_type = 'recovery_token';
  insert into auth.one_time_tokens (id, user_id, token_type, token_hash, relates_to)
  values (gen_random_uuid(), uid, 'recovery_token', '{{HASH}}', person);
end;
$$;
