-- Removes everything created by supabase/seed_demo.sql.
-- Run in the Supabase SQL editor when you are done testing.

begin;

-- Holds on demo rooms (covers any account, not only the demo students).
delete from public.holds
where room_id in (
  select r.id from public.rooms r
  join public.hostels h on h.id = r.hostel_id
  where h.owner_email like 'seed.%@basera.test'
);

-- Demo hostels (rooms, beds, reviews, favourites and reports cascade).
delete from public.hostels where owner_email like 'seed.%@basera.test';

-- Demo accounts (their profiles, holds, reviews, groups and notifications cascade).
delete from auth.identities
where user_id in (
  select id from auth.users
  where email like 'seed.%@basera.test' or email like 'seed.%@nu.edu.pk'
);
delete from auth.users
where email like 'seed.%@basera.test' or email like 'seed.%@nu.edu.pk';

commit;
