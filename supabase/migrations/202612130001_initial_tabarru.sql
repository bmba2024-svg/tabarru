create extension if not exists pgcrypto;

create table if not exists public.governorates (
  id uuid primary key default gen_random_uuid(),
  name_ar text not null unique,
  sort_order integer not null default 100,
  created_at timestamptz not null default now()
);

create table if not exists public.districts (
  id uuid primary key default gen_random_uuid(),
  governorate_id uuid not null references public.governorates(id) on delete cascade,
  name_ar text not null,
  created_at timestamptz not null default now(),
  unique (governorate_id, name_ar)
);

create table if not exists public.donors (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(trim(full_name)) between 3 and 120),
  phone text not null check (char_length(trim(phone)) between 7 and 25),
  whatsapp text,
  blood_type text not null check (blood_type in ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
  governorate_id uuid not null references public.governorates(id),
  district_id uuid references public.districts(id),
  last_donation_date date,
  health_notes text,
  consent_to_publish boolean not null default false,
  publish_phone boolean not null default false,
  publish_whatsapp boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint donor_publication_consent check (consent_to_publish = true)
);

create index if not exists donors_search_idx on public.donors (governorate_id, district_id, blood_type) where is_active = true;
create index if not exists donors_created_idx on public.donors (created_at desc);

alter table public.governorates enable row level security;
alter table public.districts enable row level security;
alter table public.donors enable row level security;

drop policy if exists "Public can read governorates" on public.governorates;
create policy "Public can read governorates" on public.governorates for select to anon, authenticated using (true);
drop policy if exists "Public can read districts" on public.districts;
create policy "Public can read districts" on public.districts for select to anon, authenticated using (true);

revoke all on public.donors from anon, authenticated;
grant select on public.governorates, public.districts to anon, authenticated;

create or replace function public.search_donors(
  p_governorate_id uuid default null,
  p_district_id uuid default null,
  p_blood_type text default null
)
returns table (
  id uuid, full_name text, blood_type text, governorate_name text,
  district_name text, last_donation_date date, phone text, whatsapp text
)
language sql stable security definer
set search_path = public
as $$
  select d.id, d.full_name, d.blood_type, g.name_ar,
         coalesce(di.name_ar, ''), d.last_donation_date,
         case when d.publish_phone then d.phone else null end,
         case when d.publish_whatsapp then d.whatsapp else null end
  from public.donors d
  join public.governorates g on g.id = d.governorate_id
  left join public.districts di on di.id = d.district_id
  where d.is_active = true and d.consent_to_publish = true
    and (p_governorate_id is null or d.governorate_id = p_governorate_id)
    and (p_district_id is null or d.district_id = p_district_id)
    and (p_blood_type is null or d.blood_type = p_blood_type)
  order by d.created_at desc
  limit 100;
$$;

create or replace function public.register_donor(
  p_full_name text,
  p_phone text,
  p_whatsapp text,
  p_blood_type text,
  p_governorate_id uuid,
  p_district_id uuid,
  p_last_donation_date date,
  p_health_notes text,
  p_consent_to_publish boolean,
  p_publish_phone boolean,
  p_publish_whatsapp boolean
)
returns uuid
language plpgsql security definer
set search_path = public
as $$
declare new_id uuid;
begin
  if not coalesce(p_consent_to_publish, false) then
    raise exception 'consent is required';
  end if;
  if char_length(trim(coalesce(p_full_name,''))) < 3 then
    raise exception 'name is required';
  end if;
  if char_length(trim(coalesce(p_phone,''))) < 7 then
    raise exception 'valid phone is required';
  end if;
  if p_blood_type not in ('A+','A-','B+','B-','AB+','AB-','O+','O-') then
    raise exception 'invalid blood type';
  end if;
  if p_district_id is not null and not exists (
    select 1 from public.districts where id = p_district_id and governorate_id = p_governorate_id
  ) then
    raise exception 'district does not belong to governorate';
  end if;
  insert into public.donors (
    full_name, phone, whatsapp, blood_type, governorate_id, district_id,
    last_donation_date, health_notes, consent_to_publish, publish_phone, publish_whatsapp
  ) values (
    trim(p_full_name), trim(p_phone), nullif(trim(coalesce(p_whatsapp,'')), ''),
    p_blood_type, p_governorate_id, p_district_id, p_last_donation_date,
    nullif(trim(coalesce(p_health_notes,'')), ''), true,
    coalesce(p_publish_phone,false), coalesce(p_publish_whatsapp,false)
  ) returning id into new_id;
  return new_id;
end;
$$;

revoke all on function public.search_donors(uuid,uuid,text) from public;
revoke all on function public.register_donor(text,text,text,text,uuid,uuid,date,text,boolean,boolean,boolean) from public;
grant execute on function public.search_donors(uuid,uuid,text) to anon, authenticated;
grant execute on function public.register_donor(text,text,text,text,uuid,uuid,date,text,boolean,boolean,boolean) to anon, authenticated;

insert into public.governorates (name_ar, sort_order) values
('أبين',1),('عدن',2),('البيضاء',3),('الحديدة',4),('الجوف',5),('المحويت',6),
('أمانة العاصمة',7),('إب',8),('ذمار',9),('شبوة',10),('صعدة',11),('صنعاء',12),
('تعز',13),('لحج',14),('مأرب',15),('حضرموت',16),('حجة',17),('ريمة',18),
('الضالع',19),('عمران',20),('المهرة',21),('سقطرى',22)
on conflict (name_ar) do update set sort_order = excluded.sort_order;
