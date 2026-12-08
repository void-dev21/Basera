-- ============================================================================
-- Basera DEMO DATA  (test only)
-- Run AFTER 001_schema.sql, 002_owner_system.sql and 003_features.sql,
-- in the Supabase SQL editor.
--
-- Creates 7 hostels, 16 rooms, 12 holds (every status), reviews, ratings,
-- favourites, a join-by-code group, reports and notifications.
-- Safe to re-run: it first deletes only the data it created
-- (demo owner emails start with "seed.").
--
-- Password for every demo account:  BaseraDemo123!
--
--   Students (main test account first)
--     seed.student1@nu.edu.pk   Ali Raza      (male, quiet)
--     seed.student2@nu.edu.pk   Bilal Ahmed   (male, social, smoker)
--     seed.student3@nu.edu.pk   Hamza Ali     (male, quiet)
--     seed.student4@nu.edu.pk   Ayesha Khan   (female)
--     seed.student5@nu.edu.pk   Fatima Noor   (female, social)
--     seed.student6@nu.edu.pk   Usman Tariq   (male, social)
--     seed.student7@nu.edu.pk   Zara Sheikh   (female, social, smoker)
--     seed.student8@nu.edu.pk   Noor Fatima   (no gender set, no stays)
--
--   Owners
--     seed.owner1@basera.test   Al-Noor Boys Hostel
--     seed.owner2@basera.test   City Boys Hostel
--     seed.owner3@basera.test   Gulberg Girls Hostel
--     seed.owner4@basera.test   Model Town Mixed Hostel
--     seed.owner5@basera.test   Raiwind Road Hostel (too far for default search)
--     seed.owner6@basera.test   New Town Hostel (not approved, students cannot see it)
--     seed.owner7@basera.test   Owner with no rooms yet
--
-- Remove everything afterwards with supabase/seed_demo_cleanup.sql.
-- ============================================================================

begin;

-- ---------------------------------------------------------------- clean slate

-- Holds on demo rooms (any student) so hostels can be deleted.
delete from public.holds
where room_id in (
  select r.id from public.rooms r
  join public.hostels h on h.id = r.hostel_id
  where h.owner_email like 'seed.%@basera.test'
);

delete from auth.identities
where user_id in (
  select id from auth.users
  where email like 'seed.%@basera.test' or email like 'seed.%@nu.edu.pk'
);
delete from auth.users
where email like 'seed.%@basera.test' or email like 'seed.%@nu.edu.pk';

delete from public.hostels where owner_email like 'seed.%@basera.test';

-- Throwaway account created while checking the public API (no longer needed).
delete from public.hostels where owner_email = 'owner.alnoor@example.com';
delete from auth.users where email = 'owner.alnoor@example.com';

-- ---------------------------------------------------------------- demo accounts

-- Inserts into auth.users directly, then the normal sign-up trigger creates the
-- profile. Password is the same for every account.
do $$
declare
  u record;
begin
  for u in
    select * from (values
      ('c1000000-0000-4000-8000-000000000001'::uuid, 'seed.student1@nu.edu.pk', false),
      ('c1000000-0000-4000-8000-000000000002'::uuid, 'seed.student2@nu.edu.pk', false),
      ('c1000000-0000-4000-8000-000000000003'::uuid, 'seed.student3@nu.edu.pk', false),
      ('c1000000-0000-4000-8000-000000000004'::uuid, 'seed.student4@nu.edu.pk', false),
      ('c1000000-0000-4000-8000-000000000005'::uuid, 'seed.student5@nu.edu.pk', false),
      ('c1000000-0000-4000-8000-000000000006'::uuid, 'seed.student6@nu.edu.pk', false),
      ('c1000000-0000-4000-8000-000000000007'::uuid, 'seed.student7@nu.edu.pk', false),
      ('c1000000-0000-4000-8000-000000000008'::uuid, 'seed.student8@nu.edu.pk', false),
      ('b1000000-0000-4000-8000-000000000001'::uuid, 'seed.owner1@basera.test', true),
      ('b1000000-0000-4000-8000-000000000002'::uuid, 'seed.owner2@basera.test', true),
      ('b1000000-0000-4000-8000-000000000003'::uuid, 'seed.owner3@basera.test', true),
      ('b1000000-0000-4000-8000-000000000004'::uuid, 'seed.owner4@basera.test', true),
      ('b1000000-0000-4000-8000-000000000005'::uuid, 'seed.owner5@basera.test', true),
      ('b1000000-0000-4000-8000-000000000006'::uuid, 'seed.owner6@basera.test', true),
      ('b1000000-0000-4000-8000-000000000007'::uuid, 'seed.owner7@basera.test', true)
    ) as t(id, email, is_owner)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000',
      u.id,
      'authenticated',
      'authenticated',
      u.email,
      crypt('BaseraDemo123!', gen_salt('bf')),
      now(),
      jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
      case when u.is_owner then jsonb_build_object('account_type', 'owner') else '{}'::jsonb end,
      now(), now(), null, null, null, null
    );

    -- Identity rows make the accounts visible as email accounts in Supabase Auth.
    -- Ignore a schema mismatch so the rest of the seed still runs.
    begin
      insert into auth.identities
        (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
      values (
        gen_random_uuid(),
        u.id,
        u.id::text,
        jsonb_build_object('sub', u.id::text, 'email', u.email),
        'email', now(), now(), now()
      );
    exception when others then
      raise notice 'Skipped auth identity for %: %', u.email, sqlerrm;
    end;
  end loop;
end $$;

-- Student habits drive roommate matching; gender drives the boys/girls filter.
update public.profiles set full_name = 'Ali Raza',    sleeps = 0.25, study = 'Quiet',  smoking = 'No',  gender = 'male'   where id = 'c1000000-0000-4000-8000-000000000001';
update public.profiles set full_name = 'Bilal Ahmed', sleeps = 0.90, study = 'Social', smoking = 'Yes', gender = 'male'   where id = 'c1000000-0000-4000-8000-000000000002';
update public.profiles set full_name = 'Hamza Ali',   sleeps = 0.30, study = 'Quiet',  smoking = 'No',  gender = 'male'   where id = 'c1000000-0000-4000-8000-000000000003';
update public.profiles set full_name = 'Ayesha Khan', sleeps = 0.30, study = 'Quiet',  smoking = 'No',  gender = 'female' where id = 'c1000000-0000-4000-8000-000000000004';
update public.profiles set full_name = 'Fatima Noor', sleeps = 0.80, study = 'Social', smoking = 'No',  gender = 'female' where id = 'c1000000-0000-4000-8000-000000000005';
update public.profiles set full_name = 'Usman Tariq', sleeps = 0.40, study = 'Social', smoking = 'No',  gender = 'male'   where id = 'c1000000-0000-4000-8000-000000000006';
update public.profiles set full_name = 'Zara Sheikh', sleeps = 0.60, study = 'Social', smoking = 'Yes', gender = 'female' where id = 'c1000000-0000-4000-8000-000000000007';
update public.profiles set full_name = 'Noor Fatima', sleeps = 0.50, study = 'Quiet',  smoking = 'No',  gender = null     where id = 'c1000000-0000-4000-8000-000000000008';

update public.profiles set full_name = 'Seed Owner 1' where id = 'b1000000-0000-4000-8000-000000000001';
update public.profiles set full_name = 'Seed Owner 2' where id = 'b1000000-0000-4000-8000-000000000002';
update public.profiles set full_name = 'Seed Owner 3' where id = 'b1000000-0000-4000-8000-000000000003';
update public.profiles set full_name = 'Seed Owner 4' where id = 'b1000000-0000-4000-8000-000000000004';
update public.profiles set full_name = 'Seed Owner 5' where id = 'b1000000-0000-4000-8000-000000000005';
update public.profiles set full_name = 'Seed Owner 6' where id = 'b1000000-0000-4000-8000-000000000006';
update public.profiles set full_name = 'Seed Owner 7' where id = 'b1000000-0000-4000-8000-000000000007';

-- ---------------------------------------------------------------- hostels
-- H1 boys, H2 boys, H3 girls, H4 mixed, H5 too far, H6 not approved, H7 empty.

insert into public.hostels (id, owner_email, name, walk_minutes, phone, address, gender, verified) values
  ('a1000000-0000-4000-8000-000000000001', 'seed.owner1@basera.test', 'Al-Noor Boys Hostel',              8,  '0300-1234567', 'House 12, Street 4, Gulberg III, Lahore',        'boys',  true),
  ('a1000000-0000-4000-8000-000000000002', 'seed.owner2@basera.test', 'City Boys Hostel',                 14, '0301-7654321', '18-C, Ferozepur Road, Lahore',                    'boys',  true),
  ('a1000000-0000-4000-8000-000000000003', 'seed.owner3@basera.test', 'Gulberg Girls Hostel',             5,  '0302-1112233', '45-B, Main Boulevard, Gulberg II, Lahore',        'girls', true),
  ('a1000000-0000-4000-8000-000000000004', 'seed.owner4@basera.test', 'Model Town Mixed Hostel',          12, '0303-4445566', '7, Block C, Model Town, Lahore',                  'mixed', true),
  ('a1000000-0000-4000-8000-000000000005', 'seed.owner5@basera.test', 'Raiwind Road Hostel',              25, '0304-9998877', 'KM 12, Raiwind Road, Lahore',                     'boys',  true),
  ('a1000000-0000-4000-8000-000000000006', 'seed.owner6@basera.test', 'New Town Hostel (pending review)', 6,  '0305-2223344', 'Street 9, Johar Town, Lahore',                    'boys',  false),
  ('a1000000-0000-4000-8000-000000000007', 'seed.owner7@basera.test', 'Owner Empty Hostel',               9,  null,           null,                                              'mixed', true);

-- ---------------------------------------------------------------- rooms

insert into public.rooms
  (id, hostel_id, number, floor, price_per_bed, facilities, photos, vacancy_confirmed_at, active)
values
  -- Al-Noor Boys Hostel
  ('d1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', '101', 1,  9500,
   array['Hot water','Internet','Security'],
   array['https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=900&q=60',
         'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=900&q=60',
         'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=900&q=60'],
   now() - interval '2 hours', true),
  ('d1000000-0000-4000-8000-000000000002', 'a1000000-0000-4000-8000-000000000001', '102', 1,  9500,
   array['Hot water','Internet','Security'], '{}', now() - interval '3 days', true),
  ('d1000000-0000-4000-8000-000000000003', 'a1000000-0000-4000-8000-000000000001', '201', 2, 12500,
   array['Hot water','Internet','Security','Mess','AC'],
   array['https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=900&q=60',
         'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=900&q=60'],
   now() - interval '1 day', true),
  ('d1000000-0000-4000-8000-000000000004', 'a1000000-0000-4000-8000-000000000001', '202', 2,  7000,
   array['Internet','Security'], '{}', null, true),
  ('d1000000-0000-4000-8000-000000000005', 'a1000000-0000-4000-8000-000000000001', '203', 2, 22000,
   array['Hot water','Internet','Security','Mess','AC'],
   array['https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=900&q=60'],
   now() - interval '1 day', true),
  ('d1000000-0000-4000-8000-000000000006', 'a1000000-0000-4000-8000-000000000001', '204', 2,  9000,
   array['Hot water','Internet','Security'], '{}', null, false),   -- removed room

  -- City Boys Hostel
  ('d1000000-0000-4000-8000-000000000007', 'a1000000-0000-4000-8000-000000000002', '4', 1, 9800,
   array['Hot water','Internet','Security'],
   array['https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=900&q=60',
         'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=900&q=60'],
   now() - interval '5 hours', true),
  ('d1000000-0000-4000-8000-000000000008', 'a1000000-0000-4000-8000-000000000002', '5', 1, 8800,
   array['Hot water','Internet','Security','Mess'],
   array['https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=900&q=60'],
   now() - interval '1 day', true),
  ('d1000000-0000-4000-8000-000000000009', 'a1000000-0000-4000-8000-000000000002', '6', 1, 15000,
   array['Hot water','Internet','Security','Mess','AC'], '{}', now() - interval '10 days', true),

  -- Gulberg Girls Hostel
  ('d1000000-0000-4000-8000-00000000000a', 'a1000000-0000-4000-8000-000000000003', 'G-1', 1, 11000,
   array['Hot water','Internet','Security','Mess'],
   array['https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=900&q=60',
         'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=900&q=60'],
   now() - interval '2 days', true),
  ('d1000000-0000-4000-8000-00000000000b', 'a1000000-0000-4000-8000-000000000003', 'G-2', 1, 13500,
   array['Hot water','Internet','Mess','AC'],
   array['https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=900&q=60'],
   now() - interval '4 hours', true),
  ('d1000000-0000-4000-8000-00000000000c', 'a1000000-0000-4000-8000-000000000003', 'G-3', 2,  6500,
   array['Internet'], '{}', now() - interval '6 days', true),

  -- Model Town Mixed Hostel
  ('d1000000-0000-4000-8000-00000000000d', 'a1000000-0000-4000-8000-000000000004', 'M-1', 1,  8000,
   array['Hot water','Internet','Security'],
   array['https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=900&q=60',
         'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=900&q=60'],
   now() - interval '30 hours', true),
  ('d1000000-0000-4000-8000-00000000000e', 'a1000000-0000-4000-8000-000000000004', 'M-2', 2, 16000,
   array['Hot water','Internet','Security','Mess','AC'], '{}', null, true),

  -- Raiwind Road Hostel
  ('d1000000-0000-4000-8000-00000000000f', 'a1000000-0000-4000-8000-000000000005', '1', 1, 5500,
   array['Internet','Security'], '{}', now() - interval '8 days', true),

  -- New Town Hostel (not approved)
  ('d1000000-0000-4000-8000-000000000010', 'a1000000-0000-4000-8000-000000000006', '1', 1, 6000,
   array['Internet'],
   array['https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=900&q=60'],
   now() - interval '1 day', true);

-- ---------------------------------------------------------------- beds
-- held = reserved by a pending/accepted request, occupied = filled.

insert into public.beds (room_id, label, status)
select v.room_id, 'Bed ' || s.i, v.statuses[s.i]::bed_status
from (values
  ('d1000000-0000-4000-8000-000000000001'::uuid, array['occupied','occupied','held','free']),
  ('d1000000-0000-4000-8000-000000000002'::uuid, array['free','free']),
  ('d1000000-0000-4000-8000-000000000003'::uuid, array['occupied','free','free','free']),
  ('d1000000-0000-4000-8000-000000000004'::uuid, array['free']),
  ('d1000000-0000-4000-8000-000000000005'::uuid, array['occupied']),
  ('d1000000-0000-4000-8000-000000000006'::uuid, array['free','free']),
  ('d1000000-0000-4000-8000-000000000007'::uuid, array['occupied','occupied','occupied','free','free','free']),
  ('d1000000-0000-4000-8000-000000000008'::uuid, array['held','held','free','free','free','free']),
  ('d1000000-0000-4000-8000-000000000009'::uuid, array['occupied','occupied']),
  ('d1000000-0000-4000-8000-00000000000a'::uuid, array['occupied','occupied','free','free']),
  ('d1000000-0000-4000-8000-00000000000b'::uuid, array['free','free']),
  ('d1000000-0000-4000-8000-00000000000c'::uuid, array['free','free','free']),
  ('d1000000-0000-4000-8000-00000000000d'::uuid, array['occupied','occupied','free','free','free','free']),
  ('d1000000-0000-4000-8000-00000000000e'::uuid, array['occupied','free']),
  ('d1000000-0000-4000-8000-00000000000f'::uuid, array['free','free','free']),
  ('d1000000-0000-4000-8000-000000000010'::uuid, array['free','free','free','free'])
) as v(room_id, statuses)
cross join lateral generate_subscripts(v.statuses, 1) as s(i);

-- ---------------------------------------------------------------- holds
-- Student 1 has one hold in every state, so the Holds and Profile screens
-- show pending, active, moved-in and past items at the same time.

insert into public.holds
  (id, student_id, room_id, status, bed_count, group_names, price_per_bed,
   expires_at, visit_label, reminded, move_in_checks, move_in_notes, created_at)
values
  ('f1000000-0000-4000-8000-000000000001', 'c1000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000001',
   'accepted', 1, array['Ali Raza'], 9500, now() + interval '40 hours', 'Sat 4:00 PM', false,
   '{}', null, now() - interval '1 day'),
  ('f1000000-0000-4000-8000-000000000002', 'c1000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000008',
   'requested', 2, array['Ali Raza','Bilal Ahmed'], 8800, now() + interval '9 hours', null, false,
   '{}', null, now() - interval '2 hours'),
  ('f1000000-0000-4000-8000-000000000003', 'c1000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000007',
   'moved_in', 1, array['Ali Raza'], 9800, null, null, false,
   array['Met the owner','Paid the deposit','Got room keys','Checked WiFi and hot water'],
   'Lived here since June. The second floor is quieter.', now() - interval '95 days'),
  ('f1000000-0000-4000-8000-000000000004', 'c1000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-00000000000e',
   'declined', 1, array['Ali Raza'], 16000, null, null, false,
   '{}', null, now() - interval '21 days'),
  ('f1000000-0000-4000-8000-000000000005', 'c1000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-00000000000f',
   'released', 1, array['Ali Raza'], 5500, null, null, false,
   '{}', null, now() - interval '16 days'),
  ('f1000000-0000-4000-8000-000000000006', 'c1000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-00000000000d',
   'expired', 2, array['Ali Raza','Usman Tariq'], 8000, now() - interval '2 days', null, true,
   '{}', null, now() - interval '5 days'),

  -- Residents (make roommate matching and ratings meaningful).
  ('f1000000-0000-4000-8000-000000000007', 'c1000000-0000-4000-8000-000000000002', 'd1000000-0000-4000-8000-000000000001',
   'moved_in', 1, array['Bilal Ahmed'], 9500, null, null, false,
   array['Paid the deposit','Got room keys'], null, now() - interval '70 days'),
  ('f1000000-0000-4000-8000-000000000008', 'c1000000-0000-4000-8000-000000000003', 'd1000000-0000-4000-8000-000000000001',
   'moved_in', 1, array['Hamza Ali'], 9500, null, null, false,
   array['Paid the deposit'], null, now() - interval '70 days'),
  ('f1000000-0000-4000-8000-000000000009', 'c1000000-0000-4000-8000-000000000004', 'd1000000-0000-4000-8000-00000000000a',
   'moved_in', 1, array['Ayesha Khan'], 11000, null, null, false,
   array['Paid the deposit','Got room keys'], 'Near the university gate.', now() - interval '60 days'),
  ('f1000000-0000-4000-8000-00000000000a', 'c1000000-0000-4000-8000-000000000005', 'd1000000-0000-4000-8000-00000000000a',
   'moved_in', 1, array['Fatima Noor'], 11000, null, null, false,
   array['Paid the deposit'], null, now() - interval '60 days'),
  ('f1000000-0000-4000-8000-00000000000b', 'c1000000-0000-4000-8000-000000000006', 'd1000000-0000-4000-8000-00000000000d',
   'moved_in', 1, array['Usman Tariq'], 8000, null, null, false,
   array['Paid the deposit','Got room keys'], null, now() - interval '45 days'),
  ('f1000000-0000-4000-8000-00000000000c', 'c1000000-0000-4000-8000-000000000007', 'd1000000-0000-4000-8000-00000000000d',
   'moved_in', 1, array['Zara Sheikh'], 8000, null, null, false,
   array['Paid the deposit'], 'WiFi is fast, mess food is average.', now() - interval '45 days');

-- Which bed each hold reserved (join by label because bed ids are generated).
insert into public.hold_beds (hold_id, bed_id)
select v.hold_id, b.id
from (values
  ('f1000000-0000-4000-8000-000000000001'::uuid, 'd1000000-0000-4000-8000-000000000001'::uuid, 'Bed 3'),
  ('f1000000-0000-4000-8000-000000000002'::uuid, 'd1000000-0000-4000-8000-000000000008'::uuid, 'Bed 1'),
  ('f1000000-0000-4000-8000-000000000002'::uuid, 'd1000000-0000-4000-8000-000000000008'::uuid, 'Bed 2'),
  ('f1000000-0000-4000-8000-000000000003'::uuid, 'd1000000-0000-4000-8000-000000000007'::uuid, 'Bed 1'),
  ('f1000000-0000-4000-8000-000000000004'::uuid, 'd1000000-0000-4000-8000-00000000000e'::uuid, 'Bed 2'),
  ('f1000000-0000-4000-8000-000000000005'::uuid, 'd1000000-0000-4000-8000-00000000000f'::uuid, 'Bed 1'),
  ('f1000000-0000-4000-8000-000000000006'::uuid, 'd1000000-0000-4000-8000-00000000000d'::uuid, 'Bed 3'),
  ('f1000000-0000-4000-8000-000000000006'::uuid, 'd1000000-0000-4000-8000-00000000000d'::uuid, 'Bed 4'),
  ('f1000000-0000-4000-8000-000000000007'::uuid, 'd1000000-0000-4000-8000-000000000001'::uuid, 'Bed 1'),
  ('f1000000-0000-4000-8000-000000000008'::uuid, 'd1000000-0000-4000-8000-000000000001'::uuid, 'Bed 2'),
  ('f1000000-0000-4000-8000-000000000009'::uuid, 'd1000000-0000-4000-8000-00000000000a'::uuid, 'Bed 1'),
  ('f1000000-0000-4000-8000-00000000000a'::uuid, 'd1000000-0000-4000-8000-00000000000a'::uuid, 'Bed 2'),
  ('f1000000-0000-4000-8000-00000000000b'::uuid, 'd1000000-0000-4000-8000-00000000000d'::uuid, 'Bed 1'),
  ('f1000000-0000-4000-8000-00000000000c'::uuid, 'd1000000-0000-4000-8000-00000000000d'::uuid, 'Bed 2')
) as v(hold_id, room_id, label)
join public.beds b on b.room_id = v.room_id and b.label = v.label;

-- ---------------------------------------------------------------- reviews / ratings

insert into public.reviews (student_id, hostel_id, stars, comment, created_at) values
  ('c1000000-0000-4000-8000-000000000002', 'a1000000-0000-4000-8000-000000000001', 5,
   'Clean rooms and the owner fixes things fast. Mess food is actually good.', now() - interval '40 days'),
  ('c1000000-0000-4000-8000-000000000003', 'a1000000-0000-4000-8000-000000000001', 4,
   'Good value for the walk. Water pressure is weak on the second floor.', now() - interval '35 days'),
  ('c1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000002', 2,
   'Great location, but the owner asked for extra cash for AC after the visit.', now() - interval '80 days'),
  ('c1000000-0000-4000-8000-000000000004', 'a1000000-0000-4000-8000-000000000003', 5,
   'Safe building, friendly warden, and the mess is clean.', now() - interval '20 days'),
  ('c1000000-0000-4000-8000-000000000005', 'a1000000-0000-4000-8000-000000000003', 4,
   'WiFi can be slow at night. Otherwise very comfortable.', now() - interval '18 days'),
  ('c1000000-0000-4000-8000-000000000006', 'a1000000-0000-4000-8000-000000000004', 4,
   'Mixed hostel, everyone gets along. Rooms are big.', now() - interval '12 days'),
  ('c1000000-0000-4000-8000-000000000007', 'a1000000-0000-4000-8000-000000000004', 3,
   'Cheap and central. The kitchen needs more utensils.', now() - interval '10 days');

-- ---------------------------------------------------------------- favourites / reports

insert into public.favourites (student_id, hostel_id) values
  ('c1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001'),
  ('c1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000004'),
  ('c1000000-0000-4000-8000-000000000004', 'a1000000-0000-4000-8000-000000000003');

insert into public.reports (reporter_id, hostel_id, room_id, reason, created_at) values
  ('c1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000002', 'd1000000-0000-4000-8000-000000000007',
   'Owner asked for extra cash for the AC after the visit. The listed price did not match.', now() - interval '6 days'),
  ('c1000000-0000-4000-8000-000000000004', 'a1000000-0000-4000-8000-000000000006', 'd1000000-0000-4000-8000-000000000010',
   'This listing has no approved owner yet and no photos. Please check it.', now() - interval '2 days');

-- ---------------------------------------------------------------- group join code 4821
-- Student 1 can share code 4821; two friends have already joined (3 of 4 seats).

insert into public.groups (id, code, size, creator_id, created_at) values
  ('e1000000-0000-4000-8000-000000000001', '4821', 4, 'c1000000-0000-4000-8000-000000000001', now() - interval '1 day');

insert into public.group_members (group_id, student_id, name, joined_at) values
  ('e1000000-0000-4000-8000-000000000001', 'c1000000-0000-4000-8000-000000000001', 'Ali Raza',     now() - interval '1 day'),
  ('e1000000-0000-4000-8000-000000000001', 'c1000000-0000-4000-8000-000000000002', 'Bilal Ahmed',  now() - interval '20 hours'),
  ('e1000000-0000-4000-8000-000000000001', 'c1000000-0000-4000-8000-000000000004', 'Ayesha Khan',  now() - interval '18 hours');

-- ---------------------------------------------------------------- notifications / alerts

insert into public.notifications (user_id, kind, title, body, created_at) values
  ('c1000000-0000-4000-8000-000000000001', 'request_result', 'Beds held!',
   'The owner accepted your request. You have 48 hours to visit.', now() - interval '1 day'),
  ('c1000000-0000-4000-8000-000000000001', 'hold_expiry', 'Hold expired',
   'Your bed hold expired and the beds were released.', now() - interval '2 days'),
  ('c1000000-0000-4000-8000-000000000001', 'new_beds', 'A bed opened up',
   'Model Town Mixed Hostel, Room M-1 now has a free bed.', now() - interval '3 hours'),
  ('c1000000-0000-4000-8000-000000000001', 'move_in', 'Move-in confirmed',
   '1 bed confirmed for move-in.', now() - interval '95 days');

insert into public.alerts (student_id, max_budget, max_walk, facilities, created_at) values
  ('c1000000-0000-4000-8000-000000000001', 9000, 10, array['Internet'], now() - interval '7 days');

commit;
