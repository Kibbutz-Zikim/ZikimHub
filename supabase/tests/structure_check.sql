-- General safety rules that every table, view and function must follow, including future ones.
-- Changes nothing. Runs in `pnpm check:db`, and can be run against a real project:
--   npx supabase db query --linked -f supabase/tests/structure_check.sql
do $$
declare
  -- Schemas that belong to Postgres or Supabase, not to us.
  not_ours text[] := array['information_schema', 'auth', 'storage', 'extensions', 'realtime',
    'vault', 'graphql', 'graphql_public', 'net', 'cron', 'pgbouncer', 'supabase_functions',
    'supabase_migrations'];
  -- Functions visitors may call on purpose. Each one takes no input and returns nothing personal.
  open_on_purpose text[] := array['public.hub_usage()'];
  problems text;
begin
  with our_schemas as (
    select oid, nspname from pg_namespace
    where nspname <> all (not_ours) and nspname !~ '^(pg_|_)'
  ),
  relations as (
    select c.oid, c.relkind, c.relrowsecurity, c.reloptions, s.nspname,
      format('%I.%I', s.nspname, c.relname) as name
    from pg_class c join our_schemas s on s.oid = c.relnamespace
    where c.relkind in ('r', 'p', 'v', 'm', 'f')
      -- Objects that came with an extension aren't ours.
      and not exists (select 1 from pg_depend d
        where d.classid = 'pg_class'::regclass and d.objid = c.oid and d.deptype = 'e')
  ),
  functions as (
    select p.oid, p.proconfig, s.nspname,
      format('%I.%I(%s)', s.nspname, p.proname, pg_get_function_identity_arguments(p.oid)) as name
    from pg_proc p join our_schemas s on s.oid = p.pronamespace
    where p.prosecdef
      and not exists (select 1 from pg_depend d
        where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e')
  ),
  found (problem) as (
    select format('%s: row-level security is off. Add "alter table %s enable row level security;"', name, name)
    from relations where relkind in ('r', 'p') and not relrowsecurity

    union all
    select format('%s: tables belong in "hub" or "app_<slug>" (ADR 0010)', name)
    from relations where nspname <> 'hub' and nspname !~ '^app_'

    union all
    select format('%s: visitors who aren''t signed in (anon) have access', name)
    from relations
    where has_table_privilege('anon', oid, 'select, insert, update, delete, truncate, references, trigger')
      or (relkind <> 'm' and has_any_column_privilege('anon', oid, 'select, insert, update, references'))

    union all
    select format('%s: signed-in users have TRUNCATE, REFERENCES or TRIGGER, which ignore row-level security. Grant only select, insert, update or delete', name)
    from relations where has_table_privilege('authenticated', oid, 'truncate, references, trigger')

    union all
    select format('%s: a view skips row-level security unless created "with (security_invoker = true)"', name)
    from relations
    where relkind = 'v'
      and not coalesce(reloptions && array['security_invoker=true', 'security_invoker=on', 'security_invoker=1'], false)

    union all
    select format('%s: row-level security doesn''t work here, so signed-in users can''t be given access', name)
    from relations
    where relkind in ('m', 'f') and has_table_privilege('authenticated', oid, 'select, insert, update, delete')

    union all
    select format('%s.%I: contact details may only be kept in hub.allowed_identities and hub.contact_phones (ADR 0007, 0020)', r.name, a.attname)
    from relations r join pg_attribute a on a.attrelid = r.oid and a.attnum > 0 and not a.attisdropped
    where a.attname ~* '(e_?mail|phone|whatsapp)' and r.name not in ('hub.allowed_identities', 'hub.contact_phones')

    union all
    select format('policy "%s" on %s applies to visitors who aren''t signed in. Add "to authenticated"', p.polname, p.polrelid::regclass)
    from pg_policy p join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace
    where (n.nspname = 'storage' or n.oid in (select oid from our_schemas))
      and (0 = any (p.polroles) or 'anon'::regrole = any (p.polroles))

    union all
    select format('storage bucket "%s" is public: anyone with a link can open its files', id)
    from storage.buckets where public

    union all
    select format('function %s: runs with full rights but has no fixed search_path. Add "set search_path = ''''"', name)
    from functions
    where not exists (select 1 from unnest(proconfig) setting where setting like 'search_path=%')

    union all
    select format('function %s: runs with full rights and can be called without signing in. Revoke it from public and anon', name)
    from functions
    where has_function_privilege('anon', oid, 'execute') and name <> all (open_on_purpose)

    union all
    select format('function %s: runs with full rights and can be called from the app. Move it to "hub_internal"', name)
    from functions
    where nspname <> 'hub_internal' and has_function_privilege('authenticated', oid, 'execute')
      and name <> all (open_on_purpose)
  )
  select string_agg('  - ' || problem, E'\n' order by problem) into problems from found;

  if problems is not null then
    raise exception E'The database breaks these safety rules:\n%', problems;
  end if;
end;
$$;
