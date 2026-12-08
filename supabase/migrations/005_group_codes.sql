-- Run AFTER 004_multiple_hostels.sql.
-- Group codes are 6 digits instead of 4, so a code is much harder to guess.
-- Existing 4-digit groups (the demo code 4821) still join: join_group matches the exact string.
-- shortcut: join attempts are not rate-limited yet; add a counter if abuse appears.

begin;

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
    v_code := lpad((floor(random() * 900000) + 100000)::int::text, 6, '0');
    exit when not exists (select 1 from groups g where g.code = v_code);
  end loop;

  -- Alias the table: the function's OUT column is also called "id".
  insert into public.groups as g (code, size, creator_id)
  values (v_code, p_size, v_uid)
  returning g.id into v_id;

  select coalesce(p.full_name, p.roll_no, p.email) into v_name
  from public.profiles p where p.id = v_uid;
  insert into group_members (group_id, student_id, name) values (v_id, v_uid, coalesce(v_name, 'You'));
  return query select v_id, v_code;
end
$$;

commit;
