-- Tighten what the Supabase Security Advisor pointed out.

-- push_records now runs with the caller's own rights, so the row rule
-- ("only your own rows") is checked by the database itself on every save.
grant insert, update on public.records to authenticated;
alter function public.push_records (jsonb) security invoker;

-- Supabase's helper that switches on row security for new tables is only meant
-- to run by itself when a table is created, never to be called through the API.
revoke execute on function public.rls_auto_enable () from public, anon, authenticated;

-- delete_my_account stays SECURITY DEFINER on purpose: removing a sign-in from
-- auth.users needs those rights. It only ever deletes the caller's own account.
