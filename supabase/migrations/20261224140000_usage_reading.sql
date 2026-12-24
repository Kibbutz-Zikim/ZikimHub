-- How full the free plan is (docs/cost-watch.md), for the scheduled job that also keeps the
-- project awake (.github/workflows/database-watch.yml).
--
-- The one function visitors may call without signing in, on purpose: the job then needs no secret
-- key. It takes no input and returns two totals, never anything about a person.
create function public.hub_usage()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'database_bytes', pg_catalog.pg_database_size(pg_catalog.current_database()),
    'files_bytes', (select coalesce(sum((metadata ->> 'size')::bigint), 0) from storage.objects)
  );
$$;
comment on function public.hub_usage() is
  'Total database and file size, for the free-plan watch. Open to visitors on purpose; nothing personal.';
revoke all on function public.hub_usage() from public;
grant execute on function public.hub_usage() to anon, authenticated, service_role;
