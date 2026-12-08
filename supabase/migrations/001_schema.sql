-- Basera schema. Run once in the Supabase SQL editor (or `supabase db push`).

create extension if not exists pgcrypto;

create type user_role   as enum ('student', 'owner');
create type hold_status as enum ('requested', 'accepted', 'declined', 'expired', 'released', 'moved_in');
create type bed_status  as enum ('free', 'held', 'occupied');

-- Emails of approved hostel owners. Everyone else must be @nu.edu.pk.
create table public.owner_allowlist (email text primary key);
-- Extra non-FAST emails allowed to sign up as students (testing, pilots).
create table public.student_allowlist (email text primary key);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  role user_role not null default 'student',
  full_name text,
  roll_no text,
  sleeps real not null default 0.35,
  study text not null default 'Quiet' check (study in ('Quiet', 'Social')),
  smoking text not null default 'No' check (smoking in ('No', 'Yes')),
  push_token text,
  notify_hold_expiry boolean not null default true,
  notify_new_beds boolean not null default true,
  notify_group_invites boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.hostels (
  id uuid primary key default gen_random_uuid(),
  owner_email text not null,
  name text not null,
  walk_minutes int not null check (walk_minutes > 0),
  created_at timestamptz not null default now()
);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  hostel_id uuid not null references public.hostels(id) on delete cascade,
  number text not null,
  floor int not null default 1,
  price_per_bed int not null check (price_per_bed > 0),
  facilities text[] not null default '{}',
  vacancy_confirmed_at timestamptz,
  unique (hostel_id, number)
);

create table public.beds (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  label text not null,
  status bed_status not null default 'free',
  unique (room_id, label)
);
create index beds_room_status_idx on public.beds (room_id, status);

create table public.holds (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  room_id uuid not null references public.rooms(id),
  status hold_status not null default 'requested',
  bed_count int not null check (bed_count between 1 and 6),
  group_names text[] not null default '{}',
  price_per_bed int not null,
  expires_at timestamptz,
  visit_label text,
  reminded boolean not null default false,
  created_at timestamptz not null default now()
);
create index holds_student_idx on public.holds (student_id, status);
create index holds_room_idx on public.holds (room_id, status);
create index holds_expiry_idx on public.holds (expires_at) where status in ('requested', 'accepted');

create table public.hold_beds (
  hold_id uuid not null references public.holds(id) on delete cascade,
  bed_id uuid not null references public.beds(id),
  primary key (hold_id, bed_id)
);

create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,  -- request | request_result | hold_expiry | new_beds | move_in
  title text not null,
  body text not null,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  max_budget int not null,
  max_walk int not null,
  facilities text[] not null default '{}',
  created_at timestamptz not null default now(),
  triggered_at timestamptz
);

-- ---------------------------------------------------------------- helpers

create or replace function public.my_role() returns user_role
language sql stable security definer set search_path = public as
$$ select role from profiles where id = auth.uid() $$;

create or replace function public.owns_room(p_room uuid) returns boolean
language sql stable security definer set search_path = public as
$$
  select exists (
    select 1 from rooms r join hostels h on h.id = r.hostel_id
    where r.id = p_room
      and lower(h.owner_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  )
$$;

create or replace function public.notify(p_user uuid, p_kind text, p_title text, p_body text)
returns void language sql security definer set search_path = public as
$$ insert into notifications (user_id, kind, title, body) values (p_user, p_kind, p_title, p_body) $$;

-- ---------------------------------------------------------------- signup gate

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as
$$
declare
  v_email text := lower(new.email);
  v_role user_role;
begin
  if exists (select 1 from owner_allowlist where lower(email) = v_email) then
    v_role := 'owner';
  elsif v_email ~ '^[a-z0-9._+-]+@([a-z0-9-]+\.)?nu\.edu\.pk$'  -- nu.edu.pk and campus subdomains (pwr, isb, khi, lhr, cfd)
     or exists (select 1 from student_allowlist where lower(email) = v_email) then
    v_role := 'student';
  else
    raise exception 'Only FAST (@nu.edu.pk) students or approved hostel owners can sign up';
  end if;

  insert into profiles (id, email, role, roll_no)
  values (new.id, v_email, v_role,
          case when v_role = 'student' then upper(split_part(v_email, '@', 1)) end);
  return new;
end
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- availability view

create or replace view public.room_availability with (security_invoker = true) as
select r.id as room_id, r.hostel_id, h.name as hostel_name, h.walk_minutes,
       r.number, r.floor, r.price_per_bed, r.facilities, r.vacancy_confirmed_at,
       count(b.id) filter (where b.status = 'free')::int as free_beds,
       count(b.id)::int as total_beds
from rooms r
join hostels h on h.id = r.hostel_id
left join beds b on b.room_id = r.id
group by r.id, h.id;

-- ---------------------------------------------------------------- row level security

alter table public.owner_allowlist enable row level security;  -- no policies: admin only
alter table public.student_allowlist enable row level security;
alter table public.profiles       enable row level security;
alter table public.hostels        enable row level security;
alter table public.rooms          enable row level security;
alter table public.beds           enable row level security;
alter table public.holds          enable row level security;
alter table public.hold_beds      enable row level security;
alter table public.notifications  enable row level security;
alter table public.alerts         enable row level security;

create policy profiles_select_own on public.profiles
  for select to authenticated using (id = auth.uid());
create policy profiles_owner_sees_requesters on public.profiles
  for select to authenticated
  using (exists (select 1 from holds h where h.student_id = profiles.id and owns_room(h.room_id)));
create policy profiles_update_own on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
-- users may not change their own role/email
revoke update on public.profiles from authenticated;
grant update (full_name, sleeps, study, smoking, push_token,
              notify_hold_expiry, notify_new_beds, notify_group_invites)
  on public.profiles to authenticated;

create policy hostels_read on public.hostels for select to authenticated using (true);
create policy rooms_read   on public.rooms   for select to authenticated using (true);
create policy beds_read    on public.beds    for select to authenticated using (true);
-- hostels/rooms/beds are written only by admins or the RPCs below.

create policy holds_read on public.holds
  for select to authenticated using (student_id = auth.uid() or owns_room(room_id));
create policy hold_beds_read on public.hold_beds
  for select to authenticated using (exists (select 1 from holds h where h.id = hold_id));

create policy notifications_read on public.notifications
  for select to authenticated using (user_id = auth.uid());

create policy alerts_own on public.alerts
  for all to authenticated using (student_id = auth.uid()) with check (student_id = auth.uid());

-- ---------------------------------------------------------------- student actions

-- Atomically reserve p_count free beds. SKIP LOCKED means two students racing for the
-- same bed can never both get it: the loser sees 'beds_unavailable'.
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

  select count(*) into v_active from holds where student_id = v_uid and status in ('requested', 'accepted');
  if v_active >= 4 then raise exception 'too_many_holds'; end if;

  select array_agg(id) into v_beds from (
    select id from beds
    where room_id = p_room and status = 'free'
    order by label limit p_count
    for update skip locked
  ) s;

  if v_beds is null or array_length(v_beds, 1) < p_count then raise exception 'beds_unavailable'; end if;

  select r.price_per_bed, r.number, h.name, h.owner_email
    into v_price, v_number, v_hostel, v_owner_email
  from rooms r join hostels h on h.id = r.hostel_id where r.id = p_room;

  -- The owner has 12 hours to answer; after that the beds go back on the market.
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

create or replace function public.release_hold(p_hold uuid) returns void
language plpgsql security definer set search_path = public as
$$
declare v_hold holds;
begin
  select * into v_hold from holds where id = p_hold and student_id = auth.uid() for update;
  if not found then raise exception 'not_found'; end if;
  if v_hold.status not in ('requested', 'accepted') then raise exception 'not_active'; end if;
  update holds set status = 'released' where id = p_hold;
  update beds set status = 'free'
    where id in (select bed_id from hold_beds where hold_id = p_hold) and status = 'held';
end
$$;

create or replace function public.book_visit(p_hold uuid, p_label text) returns void
language plpgsql security definer set search_path = public as
$$
begin
  update holds set visit_label = left(p_label, 60)
  where id = p_hold and student_id = auth.uid() and status = 'accepted' and expires_at > now();
  if not found then raise exception 'not_active'; end if;
end
$$;

create or replace function public.confirm_move_in(p_hold uuid) returns void
language plpgsql security definer set search_path = public as
$$
declare v_hold holds; v_owner uuid;
begin
  select * into v_hold from holds where id = p_hold and student_id = auth.uid() for update;
  if not found then raise exception 'not_found'; end if;
  if v_hold.status <> 'accepted' or v_hold.expires_at <= now() then raise exception 'not_active'; end if;

  update holds set status = 'moved_in', expires_at = null where id = p_hold;
  update beds set status = 'occupied' where id in (select bed_id from hold_beds where hold_id = p_hold);

  select p.id into v_owner from rooms r join hostels h on h.id = r.hostel_id
    join profiles p on lower(p.email) = lower(h.owner_email) where r.id = v_hold.room_id;
  if v_owner is not null then
    perform notify(v_owner, 'move_in', 'Move-in confirmed', v_hold.bed_count || ' bed(s) confirmed for move-in');
  end if;
end
$$;

-- ---------------------------------------------------------------- owner actions

create or replace function public.respond_to_request(p_hold uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as
$$
declare v_hold holds;
begin
  select * into v_hold from holds where id = p_hold for update;
  if not found or not owns_room(v_hold.room_id) then raise exception 'not_found'; end if;
  if v_hold.status <> 'requested' or v_hold.expires_at <= now() then raise exception 'not_active'; end if;

  if p_accept then
    update holds set status = 'accepted', expires_at = now() + interval '48 hours' where id = p_hold;
    perform notify(v_hold.student_id, 'request_result', 'Beds held!',
                   'The owner accepted your request. You have 48 hours to visit.');
  else
    update holds set status = 'declined' where id = p_hold;
    update beds set status = 'free'
      where id in (select bed_id from hold_beds where hold_id = p_hold) and status = 'held';
    perform notify(v_hold.student_id, 'request_result', 'Request declined',
                   'The owner could not hold those beds. Nothing was charged.');
  end if;
end
$$;

-- Owner sets how many beds in a room are free right now (held beds are never touched).
create or replace function public.owner_set_free(p_room uuid, p_free int) returns void
language plpgsql security definer set search_path = public as
$$
declare v_total int; v_held int;
begin
  if not owns_room(p_room) then raise exception 'not_found'; end if;
  select count(*), count(*) filter (where status = 'held') into v_total, v_held from beds where room_id = p_room;
  if p_free < 0 or p_free > v_total - v_held then raise exception 'invalid_count'; end if;

  with ordered as (
    select id, row_number() over (order by label) as rn
    from beds where room_id = p_room and status <> 'held'
  )
  update beds b set status = case when o.rn <= p_free then 'free'::bed_status else 'occupied'::bed_status end
  from ordered o where b.id = o.id;

  update rooms set vacancy_confirmed_at = now() where id = p_room;
end
$$;

-- ---------------------------------------------------------------- alerts

create or replace function public.alerts_on_bed_free() returns trigger
language plpgsql security definer set search_path = public as
$$
begin
  if new.status = 'free' and old.status <> 'free' then
    with hit as (
      update alerts a set triggered_at = now()
      from rooms r join hostels h on h.id = r.hostel_id
      where r.id = new.room_id and a.triggered_at is null
        and r.price_per_bed <= a.max_budget and h.walk_minutes <= a.max_walk
        and a.facilities <@ r.facilities
      returning a.student_id, h.name as hname, r.number as rnum
    )
    insert into notifications (user_id, kind, title, body)
    select student_id, 'new_beds', 'A bed opened up', hname || ', Room ' || rnum || ' now has a free bed' from hit;
  end if;
  return new;
end
$$;

create trigger beds_alerts after update of status on public.beds
  for each row execute function public.alerts_on_bed_free();

-- ---------------------------------------------------------------- expiry (run every minute)

create or replace function public.expire_holds() returns int
language plpgsql security definer set search_path = public as
$$
declare r record; n int := 0;
begin
  for r in
    select id, student_id from holds
    where status in ('requested', 'accepted') and expires_at < now()
    for update skip locked
  loop
    update holds set status = 'expired' where id = r.id;
    update beds set status = 'free'
      where id in (select bed_id from hold_beds where hold_id = r.id) and status = 'held';
    perform notify(r.student_id, 'hold_expiry', 'Hold expired', 'Your bed hold expired and the beds were released.');
    n := n + 1;
  end loop;

  insert into notifications (user_id, kind, title, body)
  select student_id, 'hold_expiry', 'Hold ending soon', 'Your bed hold ends in under 6 hours.'
  from holds
  where status = 'accepted' and not reminded and expires_at > now() and expires_at < now() + interval '6 hours';

  update holds set reminded = true
  where status = 'accepted' and not reminded and expires_at > now() and expires_at < now() + interval '6 hours';

  return n;
end
$$;

revoke execute on function public.expire_holds() from public, anon, authenticated;
revoke execute on function public.notify(uuid, text, text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------- grants
-- Newer Supabase projects do not auto-grant new tables to the API roles, so do it explicitly.
-- Row level security (above) still decides which rows each user can see.

grant usage on schema public to anon, authenticated;

grant select on public.profiles, public.hostels, public.rooms, public.beds,
                public.holds, public.hold_beds, public.notifications,
                public.room_availability to authenticated;
grant select, insert, update, delete on public.alerts to authenticated;
grant update (full_name, sleeps, study, smoking, push_token,
              notify_hold_expiry, notify_new_beds, notify_group_invites)
  on public.profiles to authenticated;

grant execute on function public.my_role() to authenticated;
grant execute on function public.owns_room(uuid) to authenticated;
grant execute on function public.request_beds(uuid, int, text[]) to authenticated;
grant execute on function public.release_hold(uuid) to authenticated;
grant execute on function public.book_visit(uuid, text) to authenticated;
grant execute on function public.confirm_move_in(uuid) to authenticated;
grant execute on function public.respond_to_request(uuid, boolean) to authenticated;
grant execute on function public.owner_set_free(uuid, int) to authenticated;

-- ---------------------------------------------------------------- realtime + schedule

alter publication supabase_realtime add table public.holds;
alter publication supabase_realtime add table public.notifications;

-- Enable the pg_cron extension (Database > Extensions), then run:
-- select cron.schedule('basera-expire-holds', '* * * * *', 'select public.expire_holds()');
