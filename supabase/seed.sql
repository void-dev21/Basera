-- Sample hostels so the app has something to show. Run AFTER 001_schema.sql.
-- Replace the owner emails with real ones: owners sign in with that email.

insert into public.owner_allowlist (email) values
  ('mukhtiar.197a@gmail.com'),
  ('munawar.a1i.00021@gmail.com')
on conflict do nothing;

do $$
declare
  v_alnoor uuid;
  v_city uuid;
  v_room uuid;
  r record;
  i int;
begin
  insert into hostels (owner_email, name, walk_minutes)
    values ('mukhtiar.197a@gmail.com', 'Al-Noor Hostel', 8) returning id into v_alnoor;
  insert into hostels (owner_email, name, walk_minutes)
    values ('munawar.a1i.00021@gmail.com', 'City Boys Hostel', 14) returning id into v_city;

  for r in
    select * from (values
      (v_alnoor, '12', 1, 10500, array['Hot water','Internet','Security'],         4),
      (v_alnoor, '21', 2, 11200, array['Hot water','Internet','Security','Mess'],  2),
      (v_alnoor, '22', 2, 11200, array['Hot water','Internet','Security','Mess'],  2),
      (v_city,   '4',  1,  9800, array['Hot water','Internet','Security','AC'],    2),
      (v_city,   '5',  1,  9800, array['Hot water','Internet','Security','AC'],    2)
    ) as t(hostel_id, num, floor, price, facs, nbeds)
  loop
    insert into rooms (hostel_id, number, floor, price_per_bed, facilities, vacancy_confirmed_at)
      values (r.hostel_id, r.num, r.floor, r.price, r.facs, now() - interval '2 days')
      returning id into v_room;
    for i in 1..r.nbeds loop
      insert into beds (room_id, label) values (v_room, 'Bed ' || i);
    end loop;
  end loop;
end $$;
