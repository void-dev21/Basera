-- Run AFTER 005_group_codes.sql (once, in the Supabase SQL editor).
-- Lets an owner block a student from one of their hostels, and unblock them later.
-- Blocking declines the student's open requests/holds at that hostel and frees the beds.
-- A blocked student cannot send new requests to that hostel. Nothing is deleted.

begin;

create table if not exists public.blocked_students (
  hostel_id uuid not null references public.hostels(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (hostel_id, student_id)
);
alter table public.blocked_students enable row level security;
-- No policies and no grants: the table is only reached through the functions below.

-- Owner blocks the student behind a request.
create or replace function public.owner_block_student(p_hold uuid) returns void
language plpgsql security definer set search_path = public as
$$
declare
  v_hold holds;
  v_host uuid;
  v_open uuid[];
begin
  select * into v_hold from holds where id = p_hold;
  if not found or not owns_room(v_hold.room_id) then raise exception 'not_found'; end if;
  select hostel_id into v_host from rooms where id = v_hold.room_id;

  insert into blocked_students (hostel_id, student_id) values (v_host, v_hold.student_id)
  on conflict do nothing;

  -- Decline every open request/hold this student has at this hostel and free its beds.
  select array_agg(d.id) into v_open
  from holds d join rooms r on r.id = d.room_id
  where d.student_id = v_hold.student_id and r.hostel_id = v_host and d.status in ('requested', 'accepted');

  if v_open is not null then
    update holds set status = 'declined' where id = any (v_open);
    update beds set status = 'free'
      where status = 'held' and id in (select bed_id from hold_beds where hold_id = any (v_open));
    perform notify(v_hold.student_id, 'request_result', 'Request declined',
                   'The owner could not hold those beds. Nothing was charged.');
  end if;
end
$$;

-- Owner's list of blocked students (across all hostels they own).
create or replace function public.owner_blocked_list()
returns table (hostel_id uuid, hostel_name text, student_id uuid, who text)
language sql security definer set search_path = public stable as
$$
  select b.hostel_id, h.name, b.student_id,
         coalesce(nullif(concat_ws(' · ', p.full_name, p.roll_no), ''), p.email)
  from blocked_students b
  join hostels h on h.id = b.hostel_id
  join profiles p on p.id = b.student_id
  where h.owner_email = lower(coalesce(auth.jwt() ->> 'email', ''))
  order by b.created_at desc
$$;

create or replace function public.owner_unblock_student(p_hostel uuid, p_student uuid) returns void
language plpgsql security definer set search_path = public as
$$
begin
  if not exists (select 1 from hostels where id = p_hostel
                 and owner_email = lower(coalesce(auth.jwt() ->> 'email', ''))) then
    raise exception 'not_found';
  end if;
  delete from blocked_students where hostel_id = p_hostel and student_id = p_student;
end
$$;

-- Same as the current request_beds, plus the blocked check.
create or replace function public.request_beds(p_room uuid, p_count int, p_group text[] default '{}')
returns uuid language plpgsql security definer set search_path = public as
$$
declare
  v_uid uuid := auth.uid();
  v_beds uuid[];
  v_price int;
  v_number text;
  v_hostel text;
  v_hostel_id uuid;
  v_owner_email text;
  v_owner uuid;
  v_hold uuid;
  v_active int;
begin
  if v_uid is null or my_role() is distinct from 'student' then raise exception 'students_only'; end if;
  if p_count < 1 or p_count > 6 then raise exception 'invalid_count'; end if;

  select r.price_per_bed, r.number, h.name, h.owner_email, h.id
    into v_price, v_number, v_hostel, v_owner_email, v_hostel_id
  from rooms r join hostels h on h.id = r.hostel_id
  where r.id = p_room and r.active and h.verified;
  if not found then raise exception 'not_found'; end if;

  if exists (select 1 from blocked_students where hostel_id = v_hostel_id and student_id = v_uid) then
    raise exception 'blocked';
  end if;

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

grant execute on function public.owner_block_student(uuid) to authenticated;
grant execute on function public.owner_blocked_list() to authenticated;
grant execute on function public.owner_unblock_student(uuid, uuid) to authenticated;
grant execute on function public.request_beds(uuid, int, text[]) to authenticated;

commit;
