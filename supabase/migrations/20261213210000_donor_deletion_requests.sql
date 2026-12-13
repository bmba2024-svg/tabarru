-- Private donor deletion requests. Public users can submit only; only the verified administrator can review.
create table if not exists public.donor_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(trim(full_name)) between 3 and 120),
  registered_phone text not null check (char_length(trim(registered_phone)) between 7 and 25),
  contact_phone text not null check (char_length(trim(contact_phone)) between 7 and 25),
  reason text not null check (char_length(trim(reason)) between 20 and 1000),
  status text not null default 'pending'
    check (status in ('pending', 'deleted', 'rejected', 'needs_review')),
  admin_notes text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  deleted_donor_id uuid
);

alter table public.donor_deletion_requests enable row level security;
revoke all on public.donor_deletion_requests from public, anon, authenticated;
grant select on public.donor_deletion_requests to authenticated;

drop policy if exists "Only verified Tabarru admin can read deletion requests" on public.donor_deletion_requests;
create policy "Only verified Tabarru admin can read deletion requests"
on public.donor_deletion_requests
for select to authenticated
using ((select private.is_tabarru_admin()));

create unique index if not exists donor_deletion_one_pending_per_phone
on public.donor_deletion_requests (regexp_replace(registered_phone, '[^0-9]', '', 'g'))
where status = 'pending';

create or replace function public.submit_donor_deletion_request(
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
  v_id uuid;
begin
  if char_length(trim(coalesce(p_full_name, ''))) not between 3 and 120
     or char_length(trim(coalesce(p_registered_phone, ''))) not between 7 and 25
     or char_length(trim(coalesce(p_contact_phone, ''))) not between 7 and 25
     or char_length(trim(coalesce(p_reason, ''))) not between 20 and 1000 then
    raise exception 'invalid deletion request details';
  end if;

  insert into public.donor_deletion_requests(full_name, registered_phone, contact_phone, reason)
  values (trim(p_full_name), trim(p_registered_phone), trim(p_contact_phone), trim(p_reason))
  returning id into v_id;
  return v_id;
exception
  when unique_violation then
    raise exception 'pending deletion request already exists';
end;
$$;

revoke all on function public.submit_donor_deletion_request(text,text,text,text) from public;
grant execute on function public.submit_donor_deletion_request(text,text,text,text) to anon, authenticated;

-- The deletion and audit status update happen atomically in one transaction.
create or replace function public.review_donor_deletion_request(
  p_request_id uuid,
  p_decision text,
  p_admin_notes text default null
)
returns text
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare
  v_request public.donor_deletion_requests%rowtype;
  v_donor_id uuid;
  v_match_count integer;
begin
  if not private.is_tabarru_admin() then
    raise exception 'admin access required';
  end if;
  if p_decision not in ('delete', 'reject') then
    raise exception 'invalid decision';
  end if;

  select * into v_request
  from public.donor_deletion_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'deletion request not found';
  end if;
  if v_request.status <> 'pending' then
    raise exception 'deletion request already reviewed';
  end if;

  if p_decision = 'reject' then
    update public.donor_deletion_requests
    set status = 'rejected',
        admin_notes = nullif(trim(coalesce(p_admin_notes, '')), ''),
        reviewed_at = now()
    where id = p_request_id;
    return 'rejected';
  end if;

  select count(*) into v_match_count
  from public.donors d
  where lower(regexp_replace(trim(d.full_name), '\\s+', ' ', 'g')) =
        lower(regexp_replace(trim(v_request.full_name), '\\s+', ' ', 'g'))
    and regexp_replace(d.phone, '[^0-9]', '', 'g') =
        regexp_replace(v_request.registered_phone, '[^0-9]', '', 'g');

  if v_match_count <> 1 then
    update public.donor_deletion_requests
    set status = 'needs_review',
        admin_notes = concat_ws(E'\\n', nullif(trim(coalesce(p_admin_notes, '')), ''),
          case when v_match_count = 0 then 'لم يتم العثور على سجل مطابق بالاسم ورقم الهاتف.'
               else 'عُثر على أكثر من سجل مطابق؛ لم يتم حذف أي سجل.' end),
        reviewed_at = now()
    where id = p_request_id;
    return case when v_match_count = 0 then 'not_found' else 'multiple_matches' end;
  end if;

  select d.id into v_donor_id
  from public.donors d
  where lower(regexp_replace(trim(d.full_name), '\\s+', ' ', 'g')) =
        lower(regexp_replace(trim(v_request.full_name), '\\s+', ' ', 'g'))
    and regexp_replace(d.phone, '[^0-9]', '', 'g') =
        regexp_replace(v_request.registered_phone, '[^0-9]', '', 'g')
  for update;

  delete from public.donors where id = v_donor_id;

  update public.donor_deletion_requests
  set status = 'deleted',
      deleted_donor_id = v_donor_id,
      admin_notes = nullif(trim(coalesce(p_admin_notes, '')), ''),
      reviewed_at = now()
  where id = p_request_id;

  return 'deleted';
end;
$$;

revoke all on function public.review_donor_deletion_request(uuid,text,text) from public, anon;
grant execute on function public.review_donor_deletion_request(uuid,text,text) to authenticated;
