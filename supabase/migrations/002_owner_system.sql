-- Owner system. Run AFTER 001_schema.sql (safe to run once on an existing database).
--
-- Owners can now sign up themselves ("I'm a hostel owner" in the app), create their hostel,
-- and add/edit/remove rooms and beds. A new hostel stays hidden from students until YOU verify it:
--   update public.hostels set verified = true where name = 'Al-Noor Hostel';

alter table public.hostels add column if not exists verified boolean not null default false;
alter table public.hostels add column if not exists phone text;
alter table public.hostels add column if not exists address text;
alter table public.rooms   add column if not exists active boolean not null default true;

-- Hostels that already exist (your seed data) were added by you, so they are trusted.
update public.hostels set verified = true where not verified;

-- One hostel per owner account (v1).
update public.hostels set owner_email = lower(owner_email);
create unique index if not exists hostels_one_per_owner on public.hostels (owner_email);

-- Deleting a bed (owner reduces bed count) must not be blocked by old hold history.
alter table public.hold_beds drop constraint if exists hold_beds_bed_id_fkey;
alter table public.hold_beds
  add constraint hold_beds_bed_id_fkey foreign key (bed_id) references public.beds(id) on delete cascade;

-- ---------------------------------------------------------------- signup: owners may self-register

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as
$$
declare
  v_email text := lower(new.email);
  v_role user_role;
  v_wants_owner boolean := coalesce(new.raw_user_meta_data ->> 'account_type', '') = 'owner';
begin
  if v_wants_owner or exists (select 1 from owner_allowlist where lower(email) = v_email) then
    v_role := 'owner';
  elsif v_email ~ '^[a-z0-9._+-]+@([a-z0-9-]+\.)?nu\.edu\.pk$'
     or exists (select 1 from student_allowlist where lower(email) = v_email) then
    v_role := 'student';
  else
    raise exception 'Only FAST (@nu.edu.pk) students or hostel owners can sign up';
  end if;

  insert into profiles (id, email, role, roll_no)
  values (new.id, v_email, v_role,
          case when v_role = 'student' then upper(split_part(v_email, '@', 1)) end);
  return new;
end
$$;

-- ---------------------------------------------------------------- visibility: students see verified hostels only

drop policy if exists hostels_read on public.hostels;
create policy hostels_read on public.hostels for select to authenticated
  using (verified or lower(owner_email) = lower(coalesce(auth.jwt() ->> 'email', '')));

drop policy if exists rooms_read on public.rooms;
create policy rooms_read on public.rooms for select to authenticated
  using (exists (select 1 from public.hostels h where h.id = rooms.hostel_id));  -- hostel RLS applies

drop policy if exists beds_read on public.beds;
create policy beds_read on public.beds for select to authenticated
  using (exists (select 1 from public.rooms r where r.id = beds.room_id));

create or replace view public.room_availability with (security_invoker = true) as
select r.id as room_id, r.hostel_id, h.name as hostel_name, h.walk_minutes,
       r.number, r.floor, r.price_per_bed, r.facilities, r.vacancy_confirmed_at,
       count(b.id) filter (where b.status = 'free')::int as free_beds,
       count(b.id)::int as total_beds
from rooms r
join hostels h on h.id = r.hostel_id
left join beds b on b.room_id = r.id
where r.active
group by r.id, h.id;

-- Students can only request beds in active rooms of verified hostels.
create or replace function public.request_beds(p_room uuid, p_count int, p_group text[] default '{}')
returns uuid language plpgsql security definer set search_path = public as
$$
declare
  v_uid uuid := auth.uid();
  v_beds uuid[];
  v_price int;
  v_number text;
  v_hostel text;
  v_owner_email text;
  v_owner uuid;
  v_hold uuid;
  v_active int;
begin
  if v_uid is null or my_role() is distinct from 'student' then raise exception 'students_only'; end if;
  if p_count < 1 or p_count > 6 then raise exception 'invalid_count'; end if;

  select r.price_per_bed, r.number, h.name, h.owner_email
    into v_price, v_number, v_hostel, v_owner_email
  from rooms r join hostels h on h.id = r.hostel_id
  where r.id = p_room and r.active and h.verified;
  if not found then raise exception 'not_found'; end if;

  select count(*) into v_active from holds where student_id = v_uid and status in ('requested', 'accepted');
  if v_active >= 4 then raise exception 'too_many_holds'; end if;

  select array_agg(id) into v_beds from (
    select id from beds
    where room_id = p_room and status = 'free'
    order by label limit p_count
    for update skip locked
  ) s;
  if v_beds is null or array_length(v_beds, 1) < p_count then raise exception 'beds_unavailable'; end if;

  insert into holds (student_id, room_id, bed_count, group_names, price_per_bed, expires_at)
  values (v_uid, p_room, p_count, coalesce(p_group, '{}'), v_price, now() + interval '12 hours')
  returning id into v_hold;

  insert into hold_beds (hold_id, bed_id) select v_hold, unnest(v_beds);
  update beds set status = 'held' where id = any (v_beds);

  select id into v_owner from profiles where lower(email) = lower(v_owner_email);
  if v_owner is not null then
    perform notify(v_owner, 'request', 'New bed request',
                   p_count || ' bed(s) requested in ' || v_hostel || ', Room ' || v_number);
  end if;
  return v_hold;
end
$$;

-- ---------------------------------------------------------------- owner actions

-- Create or update the caller's hostel. New hostels need your verification, unless the owner's
-- email is already in owner_allowlist (pre-approved).
create or replace function public.owner_save_hostel(p_name text, p_walk int, p_phone text, p_address text)
returns uuid language plpgsql security definer set search_path = public as
$$
declare
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_id uuid;
begin
  if my_role() is distinct from 'owner' then raise exception 'owners_only'; end if;
  if length(trim(coalesce(p_name, ''))) < 2 or p_walk < 1 or p_walk > 120 then raise exception 'invalid_input'; end if;

  select id into v_id from hostels where owner_email = v_email;
  if v_id is null then
    insert into hostels (owner_email, name, walk_minutes, phone, address, verified)
    values (v_email, trim(p_name), p_walk, nullif(trim(coalesce(p_phone, '')), ''), nullif(trim(coalesce(p_address, '')), ''),
            exists (select 1 from owner_allowlist where lower(email) = v_email))
    returning id into v_id;
  else
    update hostels set name = trim(p_name), walk_minutes = p_walk,
           phone = nullif(trim(coalesce(p_phone, '')), ''), address = nullif(trim(coalesce(p_address, '')), '')
    where id = v_id;
  end if;
  return v_id;
end
$$;

-- Create (p_room null) or edit a room, including its number of beds.
create or replace function public.owner_save_room(
  p_hostel uuid, p_room uuid, p_number text, p_floor int, p_price int, p_facilities text[], p_beds int)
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

  if v_id is null then
    insert into rooms (hostel_id, number, floor, price_per_bed, facilities, vacancy_confirmed_at)
    values (p_hostel, trim(p_number), p_floor, p_price, v_facs, now())
    returning id into v_id;
    for v_i in 1..p_beds loop
      insert into beds (room_id, label) values (v_id, 'Bed ' || v_i);
    end loop;
  else
    if not exists (select 1 from rooms where id = v_id and hostel_id = p_hostel and active) then
      raise exception 'not_found';
    end if;
    update rooms set number = trim(p_number), floor = p_floor, price_per_bed = p_price, facilities = v_facs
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

-- Remove a room from listings (kept in the database so past holds still make sense).
create or replace function public.owner_remove_room(p_room uuid) returns void
language plpgsql security definer set search_path = public as
$$
begin
  if not owns_room(p_room) then raise exception 'not_found'; end if;
  if exists (select 1 from holds where room_id = p_room and status in ('requested', 'accepted')) then
    raise exception 'room_has_holds';
  end if;
  update rooms set active = false where id = p_room;
end
$$;

grant execute on function public.owner_save_hostel(text, int, text, text) to authenticated;
grant execute on function public.owner_save_room(uuid, uuid, text, int, int, text[], int) to authenticated;
grant execute on function public.owner_remove_room(uuid) to authenticated;
grant execute on function public.request_beds(uuid, int, text[]) to authenticated;
grant select on public.room_availability to authenticated;
