-- Restrict donor recovery requests to the verified Tabarru administrator.
revoke all on table public.donor_recovery_requests from anon, authenticated;
grant select on table public.donor_recovery_requests to authenticated;
grant update (status, admin_notes, reviewed_at) on table public.donor_recovery_requests to authenticated;

drop policy if exists "Only verified Tabarru admin can read recovery requests" on public.donor_recovery_requests;
create policy "Only verified Tabarru admin can read recovery requests"
on public.donor_recovery_requests
for select
to authenticated
using (
  lower(coalesce(auth.jwt() ->> 'email', '')) = 'm.m.farae7@gmail.com'
  and coalesce(auth.jwt() ->> 'email_verified', 'false') = 'true'
);

drop policy if exists "Only verified Tabarru admin can review recovery requests" on public.donor_recovery_requests;
create policy "Only verified Tabarru admin can review recovery requests"
on public.donor_recovery_requests
for update
to authenticated
using (
  lower(coalesce(auth.jwt() ->> 'email', '')) = 'm.m.farae7@gmail.com'
  and coalesce(auth.jwt() ->> 'email_verified', 'false') = 'true'
)
with check (
  lower(coalesce(auth.jwt() ->> 'email', '')) = 'm.m.farae7@gmail.com'
  and coalesce(auth.jwt() ->> 'email_verified', 'false') = 'true'
);
