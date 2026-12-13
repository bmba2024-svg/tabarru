create table if not exists public.donor_recovery_requests (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(trim(full_name)) between 3 and 120),
  registered_phone text not null check (char_length(trim(registered_phone)) between 7 and 25),
  contact_phone text not null check (char_length(trim(contact_phone)) between 7 and 25),
  reason text not null check (char_length(trim(reason)) between 20 and 1000),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  admin_notes text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

alter table public.donor_recovery_requests enable row level security;
revoke all on public.donor_recovery_requests from anon, authenticated;

create unique index if not exists donor_recovery_one_pending_per_phone
on public.donor_recovery_requests (regexp_replace(registered_phone, '[^0-9]', '', 'g'))
where status = 'pending';

create or replace function public.submit_donor_recovery_request(
  p_full_name text,
  p_registered_phone text,
  p_contact_phone text,
  p_reason text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  new_request_id uuid;
begin
  if char_length(trim(coalesce(p_full_name, ''))) not between 3 and 120 then
    raise exception 'invalid full name';
  end if;
  if char_length(trim(coalesce(p_registered_phone, ''))) not between 7 and 25 then
    raise exception 'invalid registered phone';
  end if;
  if char_length(trim(coalesce(p_contact_phone, ''))) not between 7 and 25 then
    raise exception 'invalid contact phone';
  end if;
  if char_length(trim(coalesce(p_reason, ''))) not between 20 and 1000 then
    raise exception 'invalid recovery details';
  end if;

  insert into public.donor_recovery_requests (full_name, registered_phone, contact_phone, reason)
  values (trim(p_full_name), trim(p_registered_phone), trim(p_contact_phone), trim(p_reason))
  returning id into new_request_id;

  return new_request_id;
exception
  when unique_violation then
    raise exception 'pending recovery request already exists';
end;
$$;

revoke all on function public.submit_donor_recovery_request(text,text,text,text) from public;
grant execute on function public.submit_donor_recovery_request(text,text,text,text) to anon, authenticated;
