-- Feature pack: gender filter, photos, favourites, reviews, reports, groups, roommate
-- matching, address/phone, saved move-in checklist, and the room re-add fix.
-- Run AFTER 001_schema.sql and 002_owner_system.sql (once, in the Supabase SQL editor).

-- ---------------------------------------------------------------- columns

alter table public.profiles add column if not exists gender text
  check (gender in ('male', 'female'));
alter table public.hostels add column if not exists gender text not null default 'mixed'
  check (gender in ('boys', 'girls', 'mixed'));

alter table public.rooms add column if not exists photos text[] not null default '{}';

alter table public.holds add column if not exists move_in_checks text[] not null default '{}';
alter table public.holds add column if not exists move_in_notes text;

-- A removed room only keeps its number while inactive, so the same number can be added again.
alter table public.rooms drop constraint if exists rooms_hostel_id_number_key;
create unique index if not exists rooms_active_number on public.rooms (hostel_id, number) where active;

grant update (gender) on public.profiles to authenticated;

-- ---------------------------------------------------------------- favourites

create table if not exists public.favourites (
  student_id uuid not null references public.profiles(id) on delete cascade,
  hostel_id uuid not null references public.hostels(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (student_id, hostel_id)
);
alter table public.favourites enable row level security;
drop policy if exists favourites_own on public.favourites;
create policy favourites_own on public.favourites
  for all to authenticated using (student_id = auth.uid()) with check (student_id = auth.uid());
grant select, insert, delete on public.favourites to authenticated;

-- ---------------------------------------------------------------- reviews

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  hostel_id uuid not null references public.hostels(id) on delete cascade,
  stars int not null check (stars between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  unique (student_id, hostel_id)
);
alter table public.reviews enable row level security;
drop policy if exists reviews_read on public.reviews;
create policy reviews_read on public.reviews for select to authenticated using (true);
drop policy if exists reviews_insert on public.reviews;
create policy reviews_insert on public.reviews for insert to authenticated with check (
  student_id = auth.uid()
  and exists (
    select 1 from public.holds h join public.rooms r on r.id = h.room_id
    where h.student_id = auth.uid() and h.status = 'moved_in' and r.hostel_id = reviews.hostel_id
  )
);
grant select, insert on public.reviews to authenticated;

-- ---------------------------------------------------------------- reports

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  hostel_id uuid not null references public.hostels(id) on delete cascade,
  room_id uuid references public.rooms(id) on delete set null,
  reason text not null check (length(trim(reason)) > 0),
  created_at timestamptz not null default now()
);
alter table public.reports enable row level security;
drop policy if exists reports_own on public.reports;
create policy reports_own on public.reports
  for all to authenticated using (reporter_id = auth.uid()) with check (reporter_id = auth.uid());
grant select, insert on public.reports to authenticated;

-- ---------------------------------------------------------------- groups (join by code)

create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  size int not null check (size between 2 and 6),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.group_members (
  group_id uuid not null references public.groups(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  joined_at timestamptz not null default now(),
  primary key (group_id, student_id)
);
-- No direct table access: groups are read/written through the RPCs below.
alter table public.groups enable row level security;
alter table public.group_members enable row level security;

create or replace function public.create_group(p_size int) returns table(id uuid, code text)
language plpgsql security definer set search_path = public as
$$
declare
  v_uid uuid := auth.uid();
  v_code text;
  v_id uuid;
  v_name text;
begin
  if v_uid is null then raise exception 'not_found'; end if;
  p_size := greatest(2, least(6, coalesce(p_size, 4)));

  loop
    v_code := lpad((floor(random() * 9000) + 1000)::int::text, 4, '0');
    exit when not exists (select 1 from groups g where g.code = v_code);
  end loop;

  insert into groups (code, size, creator_id) values (v_code, p_size, v_uid) returning groups.id into v_id;
  select coalesce(full_name, roll_no, email) into v_name from profiles where id = v_uid;
  insert into group_members (group_id, student_id, name) values (v_id, v_uid, coalesce(v_name, 'You'));
  return query select v_id, v_code;
end
$$;

create or replace function public.join_group(p_code text) returns uuid
language plpgsql security definer set search_path = public as
$$
declare
  v_uid uuid := auth.uid();
  v_g groups;
  v_count int;
  v_name text;
begin
  if v_uid is null then raise exception 'not_found'; end if;
  select * into v_g from groups where code = trim(coalesce(p_code, ''));
  if not found then raise exception 'invalid_code'; end if;
  if exists (select 1 from group_members where group_id = v_g.id and student_id = v_uid) then
    return v_g.id;
  end if;
  select count(*) into v_count from group_members where group_id = v_g.id;
  if v_count >= v_g.size then raise exception 'group_full'; end if;

  select coalesce(full_name, roll_no, email) into v_name from profiles where id = v_uid;
  insert into group_members (group_id, student_id, name)
  values (v_g.id, v_uid, coalesce(v_name, 'Friend'));
  return v_g.id;
end
$$;

create or replace function public.group_members_of(p_group uuid)
returns table (student_id uuid, name text, is_you boolean)
language sql stable security definer set search_path = public as
$$
  select m.student_id, m.name, m.student_id = auth.uid()
  from group_members m
  where m.group_id = p_group
    and exists (select 1 from group_members me where me.group_id = p_group and me.student_id = auth.uid())
  order by m.joined_at
$$;

grant execute on function public.create_group(int) to authenticated;
grant execute on function public.join_group(text) to authenticated;
grant execute on function public.group_members_of(uuid) to authenticated;

-- ---------------------------------------------------------------- roommate lifestyle

create or replace function public.room_lifestyle(p_room uuid)
returns table (residents int, avg_sleeps real, social int, smoking int)
language sql stable security definer set search_path = public as
$$
  select count(*)::int,
         avg(p.sleeps)::real,
         count(*) filter (where p.study = 'Social')::int,
         count(*) filter (where p.smoking = 'Yes')::int
  from holds h join profiles p on p.id = h.student_id
  where h.room_id = p_room and h.status = 'moved_in'
$$;
grant execute on function public.room_lifestyle(uuid) to authenticated;

-- ---------------------------------------------------------------- availability view

create or replace view public.room_availability with (security_invoker = true) as
select r.id as room_id, r.hostel_id, h.name as hostel_name, h.walk_minutes,
       r.number, r.floor, r.price_per_bed, r.facilities, r.vacancy_confirmed_at,
       count(b.id) filter (where b.status = 'free')::int as free_beds,
       count(b.id)::int as total_beds,
       h.gender as hostel_gender,
       h.address as hostel_address,
       r.photos,
       coalesce(lf.residents, 0) as residents,
       lf.avg_sleeps,
       coalesce(lf.social, 0) as social_count,
       coalesce(lf.smoking, 0) as smoking_count,
       (select avg(rv.stars)::real from public.reviews rv where rv.hostel_id = h.id) as rating_avg,
       (select count(*)::int from public.reviews rv where rv.hostel_id = h.id) as rating_count
from rooms r
join hostels h on h.id = r.hostel_id
left join beds b on b.room_id = r.id
cross join lateral public.room_lifestyle(r.id) lf
where r.active
group by r.id, h.id, lf.residents, lf.avg_sleeps, lf.social, lf.smoking;

-- ---------------------------------------------------------------- owner: gender + re-approval

drop function if exists public.owner_save_hostel(text, int, text, text);
create or replace function public.owner_save_hostel(
  p_name text, p_walk int, p_phone text, p_address text, p_gender text default 'mixed')
returns uuid language plpgsql security definer set search_path = public as
$$
declare
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_new_phone text := nullif(trim(coalesce(p_phone, '')), '');
  v_new_address text := nullif(trim(coalesce(p_address, '')), '');
  v_gender text := case when p_gender in ('boys', 'girls', 'mixed') then p_gender else 'mixed' end;
  v_h hostels;
  v_allow boolean;
  v_id uuid;
begin
  if my_role() is distinct from 'owner' then raise exception 'owners_only'; end if;
  if length(trim(coalesce(p_name, ''))) < 2 or p_walk < 1 or p_walk > 120 then raise exception 'invalid_input'; end if;

  v_allow := exists (select 1 from owner_allowlist where lower(email) = v_email);
  select * into v_h from hostels where owner_email = v_email;

  if not found then
    insert into hostels (owner_email, name, walk_minutes, phone, address, gender, verified)
    values (v_email, trim(p_name), p_walk, v_new_phone, v_new_address, v_gender, v_allow)
    returning id into v_id;
  else
    -- Key details changed: send an approved hostel back for review (pre-approved emails stay live).
    update hostels set
      name = trim(p_name),
      walk_minutes = p_walk,
      phone = v_new_phone,
      address = v_new_address,
      gender = v_gender,
      verified = case
        when v_allow then true
        when v_h.name <> trim(p_name) or v_h.walk_minutes <> p_walk
          or coalesce(v_h.phone, '') <> coalesce(v_new_phone, '')
          or coalesce(v_h.address, '') <> coalesce(v_new_address, '')
          or v_h.gender <> v_gender then false
        else v_h.verified
      end
    where id = v_h.id;
    v_id := v_h.id;
  end if;
  return v_id;
end
$$;

-- ---------------------------------------------------------------- owner: room photos

drop function if exists public.owner_save_room(uuid, uuid, text, int, int, text[], int);
create or replace function public.owner_save_room(
  p_hostel uuid, p_room uuid, p_number text, p_floor int, p_price int,
  p_facilities text[], p_beds int, p_photos text[] default '{}')
returns uuid language plpgsql security definer set search_path = public as
$$
declare
  v_id uuid := p_room;
  v_cur int;
  v_free int;
  v_remove int;
  v_next int;
  v_i int;
  v_facs text[];
  v_photos text[];
begin
  if my_role() is distinct from 'owner' then raise exception 'owners_only'; end if;
  if not exists (select 1 from hostels where id = p_hostel
                 and owner_email = lower(coalesce(auth.jwt() ->> 'email', ''))) then
    raise exception 'not_found';
  end if;
  if length(trim(coalesce(p_number, ''))) < 1 or p_floor < 0 or p_floor > 20
     or p_price < 500 or p_price > 100000 or p_beds < 1 or p_beds > 12 then
    raise exception 'invalid_input';
  end if;

  v_facs := coalesce((select array_agg(f) from unnest(p_facilities) f
                      where f in ('Hot water', 'Internet', 'Security', 'Mess', 'AC')), '{}');
  v_photos := coalesce(p_photos, '{}');
  if array_length(v_photos, 1) > 6 then v_photos := v_photos[1:6]; end if;

  if v_id is null then
    insert into rooms (hostel_id, number, floor, price_per_bed, facilities, photos, vacancy_confirmed_at)
    values (p_hostel, trim(p_number), p_floor, p_price, v_facs, v_photos, now())
    returning id into v_id;
    for v_i in 1..p_beds loop
      insert into beds (room_id, label) values (v_id, 'Bed ' || v_i);
    end loop;
  else
    if not exists (select 1 from rooms where id = v_id and hostel_id = p_hostel and active) then
      raise exception 'not_found';
    end if;
    update rooms set number = trim(p_number), floor = p_floor, price_per_bed = p_price,
                     facilities = v_facs, photos = v_photos
    where id = v_id;

    select count(*) into v_cur from beds where room_id = v_id;
    if p_beds > v_cur then
      select coalesce(max(nullif(regexp_replace(label, '\D', '', 'g'), '')::int), 0) into v_next
      from beds where room_id = v_id;
      for v_i in 1..(p_beds - v_cur) loop
        insert into beds (room_id, label) values (v_id, 'Bed ' || (v_next + v_i));
      end loop;
    elsif p_beds < v_cur then
      v_remove := v_cur - p_beds;
      select count(*) into v_free from beds where room_id = v_id and status = 'free';
      if v_free < v_remove then raise exception 'cannot_remove_beds'; end if;
      delete from beds where id in (
        select id from beds where room_id = v_id and status = 'free' order by label desc limit v_remove);
    end if;
  end if;
  return v_id;
end
$$;

-- ---------------------------------------------------------------- move-in checklist + notes

drop function if exists public.confirm_move_in(uuid);
create or replace function public.confirm_move_in(
  p_hold uuid, p_checks text[] default '{}', p_notes text default null)
returns void language plpgsql security definer set search_path = public as
$$
declare v_hold holds; v_owner uuid;
begin
  select * into v_hold from holds where id = p_hold and student_id = auth.uid() for update;
  if not found then raise exception 'not_found'; end if;
  if v_hold.status <> 'accepted' or v_hold.expires_at <= now() then raise exception 'not_active'; end if;

  update holds set status = 'moved_in', expires_at = null,
                   move_in_checks = coalesce(p_checks, '{}'),
                   move_in_notes = nullif(trim(coalesce(p_notes, '')), '')
  where id = p_hold;
  update beds set status = 'occupied' where id in (select bed_id from hold_beds where hold_id = p_hold);

  select p.id into v_owner from rooms r join hostels h on h.id = r.hostel_id
    join profiles p on lower(p.email) = lower(h.owner_email) where r.id = v_hold.room_id;
  if v_owner is not null then
    perform notify(v_owner, 'move_in', 'Move-in confirmed', v_hold.bed_count || ' bed(s) confirmed for move-in');
  end if;
end
$$;

-- ---------------------------------------------------------------- owner phone after acceptance

create or replace function public.hold_owner_phone(p_hold uuid) returns text
language sql stable security definer set search_path = public as
$$
  select h.phone
  from holds ho
  join rooms r on r.id = ho.room_id
  join hostels h on h.id = r.hostel_id
  where ho.id = p_hold and ho.student_id = auth.uid()
    and ho.status in ('accepted', 'moved_in')
$$;

-- ---------------------------------------------------------------- grants

grant execute on function public.owner_save_hostel(text, int, text, text, text) to authenticated;
grant execute on function public.owner_save_room(uuid, uuid, text, int, int, text[], int, text[]) to authenticated;
grant execute on function public.confirm_move_in(uuid, text[], text) to authenticated;
grant execute on function public.hold_owner_phone(uuid) to authenticated;

-- ---------------------------------------------------------------- storage: room photos

insert into storage.buckets (id, name, public) values ('room-photos', 'room-photos', true)
on conflict (id) do update set public = true;

drop policy if exists "room photos read" on storage.objects;
create policy "room photos read" on storage.objects
  for select using (bucket_id = 'room-photos');

drop policy if exists "room photos write" on storage.objects;
create policy "room photos write" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'room-photos'
    and exists (select 1 from public.hostels h
                where h.id::text = (storage.foldername(name))[1]
                  and lower(h.owner_email) = lower(coalesce(auth.jwt() ->> 'email', '')))
  );

drop policy if exists "room photos update" on storage.objects;
create policy "room photos update" on storage.objects
  for update to authenticated using (
    bucket_id = 'room-photos'
    and exists (select 1 from public.hostels h
                where h.id::text = (storage.foldername(name))[1]
                  and lower(h.owner_email) = lower(coalesce(auth.jwt() ->> 'email', '')))
  );

drop policy if exists "room photos delete" on storage.objects;
create policy "room photos delete" on storage.objects
  for delete to authenticated using (
    bucket_id = 'room-photos'
    and exists (select 1 from public.hostels h
                where h.id::text = (storage.foldername(name))[1]
                  and lower(h.owner_email) = lower(coalesce(auth.jwt() ->> 'email', '')))
  );
