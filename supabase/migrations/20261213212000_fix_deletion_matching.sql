-- Normalize both Arabic and Western phone digits and match whitespace safely.
drop index if exists public.donor_deletion_one_pending_per_phone;
create unique index donor_deletion_one_pending_per_phone
on public.donor_deletion_requests (
  translate(
    regexp_replace(registered_phone, '[^0-9٠-٩۰-۹]', '', 'g'),
    '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹',
    '01234567890123456789'
  )
)
where status = 'pending';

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

  if not found then raise exception 'deletion request not found'; end if;
  if v_request.status <> 'pending' then raise exception 'deletion request already reviewed'; end if;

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
  where lower(regexp_replace(trim(d.full_name), '[[:space:]]+', ' ', 'g')) =
        lower(regexp_replace(trim(v_request.full_name), '[[:space:]]+', ' ', 'g'))
    and translate(regexp_replace(d.phone, '[^0-9٠-٩۰-۹]', '', 'g'),
          '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789') =
        translate(regexp_replace(v_request.registered_phone, '[^0-9٠-٩۰-۹]', '', 'g'),
          '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789');

  if v_match_count <> 1 then
    update public.donor_deletion_requests
    set status = 'needs_review',
        admin_notes = concat_ws(E'\n', nullif(trim(coalesce(p_admin_notes, '')), ''),
          case when v_match_count = 0 then 'لم يتم العثور على سجل مطابق بالاسم ورقم الهاتف.'
               else 'عُثر على أكثر من سجل مطابق؛ لم يتم حذف أي سجل.' end),
        reviewed_at = now()
    where id = p_request_id;
    return case when v_match_count = 0 then 'not_found' else 'multiple_matches' end;
  end if;

  select d.id into v_donor_id
  from public.donors d
  where lower(regexp_replace(trim(d.full_name), '[[:space:]]+', ' ', 'g')) =
        lower(regexp_replace(trim(v_request.full_name), '[[:space:]]+', ' ', 'g'))
    and translate(regexp_replace(d.phone, '[^0-9٠-٩۰-۹]', '', 'g'),
          '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789') =
        translate(regexp_replace(v_request.registered_phone, '[^0-9٠-٩۰-۹]', '', 'g'),
          '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789')
  for update;

  delete from public.donors where id = v_donor_id;

  update public.donor_deletion_requests
  set status = 'deleted', deleted_donor_id = v_donor_id,
      admin_notes = nullif(trim(coalesce(p_admin_notes, '')), ''),
      reviewed_at = now()
  where id = p_request_id;

  return 'deleted';
end;
$$;

revoke all on function public.review_donor_deletion_request(uuid,text,text) from public, anon;
grant execute on function public.review_donor_deletion_request(uuid,text,text) to authenticated;
