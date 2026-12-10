-- FitLog cloud sync.
-- Every saved thing (a workout, a plan, a meal, one day's water/steps, a weigh-in, the settings...)
-- is one row, identified by a key such as 'workout:abc123'. The app keeps its own copy and
-- swaps changes with this table. The newest change (updated_at, set by the app) wins.

create table public.records (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  key        text        not null check (length(key) between 1 and 200),
  data       jsonb check (pg_column_size(data) < 262144), -- null when deleted; at most 256 KB per row
  updated_at bigint      not null,                   -- when the app changed it (ms since 1970)
  deleted    boolean     not null default false,     -- deleted things stay as "tombstones" so other devices delete them too
  server_at  timestamptz not null default now(),     -- when the server last stored it; devices fetch "everything newer than X"
  primary key (user_id, key)
);

create index records_user_server_at on public.records (user_id, server_at, key);

alter table public.records enable row level security;

-- Each person can only ever see and change their own rows.
create policy "records: own rows only" on public.records
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant select, delete on public.records to authenticated;

-- Save a batch of changes. A change only replaces what is stored when it is newer.
-- Returns the stored rows that were NOT replaced (the server already had something newer or equal),
-- so the app can take those instead.
create or replace function public.push_records (items jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  result jsonb;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if jsonb_typeof(items) <> 'array' or jsonb_array_length(items) > 500 then
    raise exception 'items must be an array of at most 500 changes' using errcode = '22023';
  end if;

  -- One statement: read what the server already has, then save only the newer changes.
  -- (A data-changing WITH part always runs; the final SELECT sees the rows as they were before it.)
  with incoming as (
    select distinct on (x.key) x.key, x.data, x.updated_at, coalesce(x.deleted, false) as deleted
      from jsonb_to_recordset(items) as x (key text, data jsonb, updated_at bigint, deleted boolean)
     where x.key is not null and x.updated_at is not null
     order by x.key, x.updated_at desc
  ),
  kept as (
    -- Rows the server already has at the same or a newer time: hand them back unchanged.
    select r.key, r.data, r.updated_at, r.deleted
      from public.records r
      join incoming i on i.key = r.key
     where r.user_id = me and r.updated_at >= i.updated_at
  ),
  saved as (
    insert into public.records as r (user_id, key, data, updated_at, deleted, server_at)
      select me, i.key, case when i.deleted then null else i.data end, i.updated_at, i.deleted, now()
        from incoming i
    on conflict (user_id, key) do update
      set data = excluded.data,
          updated_at = excluded.updated_at,
          deleted = excluded.deleted,
          server_at = now()
      where r.updated_at < excluded.updated_at
    returning 1
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'key', k.key, 'data', k.data, 'updated_at', k.updated_at, 'deleted', k.deleted)), '[]'::jsonb)
    into result
    from kept k;

  return result;
end;
$$;

revoke all on function public.push_records (jsonb) from public, anon;
grant execute on function public.push_records (jsonb) to authenticated;

-- Delete the signed-in person's account and everything they saved (required by the app stores).
create or replace function public.delete_my_account ()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  delete from public.records where user_id = me;
  delete from auth.users where id = me;
end;
$$;

revoke all on function public.delete_my_account () from public, anon;
grant execute on function public.delete_my_account () to authenticated;
