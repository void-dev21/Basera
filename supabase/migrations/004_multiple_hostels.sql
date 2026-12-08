-- Run AFTER 003_features.sql.
-- 1. Fixes group-code creation (the OUT parameter "id" made RETURNING id ambiguous).
-- 2. Lets one owner account have more than one hostel.

begin;

-- ---------------------------------------------------------------- multiple hostels
drop index if exists public.hostels_one_per_owner;
create index if not exists hostels_owner_email_idx on public.hostels (owner_email);

-- ---------------------------------------------------------------- group code fix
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

-- ---------------------------------------------------------------- save hostel (create or update one)
drop function if exists public.owner_save_hostel(text, int, text, text, text);
create or replace function public.owner_save_hostel(
  p_name text, p_walk int, p_phone text, p_address text,
  p_gender text default 'mixed', p_hostel uuid default null)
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
  if length(trim(coalesce(p_name, ''))) < 2 or p_walk < 1 or p_walk > 120 then
    raise exception 'invalid_input';
  end if;

  v_allow := exists (select 1 from owner_allowlist where lower(email) = v_email);

  if p_hostel is null then
    -- No id: create another hostel for this owner.
    insert into hostels (owner_email, name, walk_minutes, phone, address, gender, verified)
    values (v_email, trim(p_name), p_walk, v_new_phone, v_new_address, v_gender, v_allow)
    returning id into v_id;
  else
    select * into v_h from hostels where id = p_hostel and owner_email = v_email;
    if not found then raise exception 'not_found'; end if;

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
    where id = p_hostel;
    v_id := p_hostel;
  end if;

  return v_id;
end
$$;

grant execute on function public.owner_save_hostel(text, int, text, text, text, uuid) to authenticated;

commit;
