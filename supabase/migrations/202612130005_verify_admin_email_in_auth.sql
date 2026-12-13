-- Use the canonical Auth user record to verify the administrator email.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.is_tabarru_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users as u
    where u.id = (select auth.uid())
      and lower(coalesce(u.email, '')) = 'm.m.farae7@gmail.com'
      and u.email_confirmed_at is not null
  );
$$;

revoke all on function private.is_tabarru_admin() from public, anon;
grant execute on function private.is_tabarru_admin() to authenticated;

drop policy if exists "Only verified Tabarru admin can read recovery requests" on public.donor_recovery_requests;
create policy "Only verified Tabarru admin can read recovery requests"
on public.donor_recovery_requests
for select
to authenticated
using ((select private.is_tabarru_admin()));

drop policy if exists "Only verified Tabarru admin can review recovery requests" on public.donor_recovery_requests;
create policy "Only verified Tabarru admin can review recovery requests"
on public.donor_recovery_requests
for update
to authenticated
using ((select private.is_tabarru_admin()))
with check ((select private.is_tabarru_admin()));
