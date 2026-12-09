-- QR handover verification
-- The owner of an APPROVED claim shows a one-time QR code at the Admin Office.
-- An admin scans it, checks the owner's ID, and confirms: the claim is marked
-- handed over and both items become "recovered".
-- Run once in Supabase: SQL Editor -> New query -> paste everything -> Run.
-- Needs public.is_admin() from 20261120000000_user_admin_messages.sql (already run).
-- Safe to run more than once.

alter table public.matches add column if not exists handed_over_at timestamptz;
alter table public.matches add column if not exists handed_over_by uuid references public.profiles(id) on delete set null;

-- Secret codes live in their own table that nobody can read directly:
-- only the functions below (security definer) touch it. So the finder, who can
-- read the claim row, can never see the owner's code.
create table if not exists public.handover_codes (
  match_id   uuid primary key references public.matches(id) on delete cascade,
  code       text not null unique,
  created_at timestamptz not null default now()
);
alter table public.handover_codes enable row level security;
revoke all on public.handover_codes from anon, authenticated;

-- 1. Owner: get (or create) the handover code for their approved claim
create or replace function public.get_handover_code(p_match_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  m public.matches%rowtype;
  c text;
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; -- no 0/O/1/I/L, easy to read aloud
begin
  select * into m from public.matches where id = p_match_id;
  if not found or m.lost_user_id is distinct from auth.uid() then
    raise exception 'This is not your claim';
  end if;
  if m.status <> 'approved' then
    raise exception 'This claim has not been approved yet';
  end if;
  if m.handed_over_at is not null then
    raise exception 'This item was already handed over';
  end if;

  select code into c from public.handover_codes where match_id = p_match_id;
  if c is null then
    c := '';
    for i in 1..8 loop
      c := c || substr(alphabet, 1 + (get_byte(uuid_send(gen_random_uuid()), 0) % length(alphabet)), 1);
    end loop;
    insert into public.handover_codes (match_id, code) values (p_match_id, c);
  end if;
  return c;
end;
$$;

-- 2. Admin: look up a code before confirming (shows who should be standing in front of them)
create or replace function public.preview_handover(p_code text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  result json;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can verify a handover';
  end if;

  select json_build_object(
    'match_id',       m.id,
    'status',         m.status,
    'handed_over_at', m.handed_over_at,
    'match_score',    m.match_score,
    'lost_item',      json_build_object('id', l.id, 'item_name', l.item_name, 'category', l.category, 'location', l.location,
                                        'image', coalesce(l.image_urls[1], l.image_url)),
    'found_item',     json_build_object('id', f.id, 'item_name', f.item_name, 'category', f.category, 'location', f.location,
                                        'image', coalesce(f.image_urls[1], f.image_url)),
    'owner',          json_build_object('full_name', po.full_name, 'email', po.email),
    'finder',         json_build_object('full_name', pf.full_name, 'email', pf.email)
  )
  into result
  from public.handover_codes h
  join public.matches m on m.id = h.match_id
  left join public.lost_items l on l.id = m.lost_item_id
  left join public.found_items f on f.id = m.found_item_id
  left join public.profiles po on po.id = m.lost_user_id
  left join public.profiles pf on pf.id = m.found_user_id
  where h.code = upper(trim(p_code));

  return result; -- null when the code does not exist
end;
$$;

-- 3. Admin: confirm the handover
create or replace function public.confirm_handover(p_code text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  m public.matches%rowtype;
  item_name text;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can confirm a handover';
  end if;

  select mt.* into m
  from public.handover_codes h
  join public.matches mt on mt.id = h.match_id
  where h.code = upper(trim(p_code))
  for update of mt;

  if not found then
    raise exception 'Invalid handover code';
  end if;
  if m.status <> 'approved' then
    raise exception 'This claim is not approved';
  end if;
  if m.handed_over_at is not null then
    raise exception 'This item was already handed over';
  end if;

  update public.matches
     set handed_over_at = now(), handed_over_by = auth.uid()
   where id = m.id;
  update public.lost_items  set status = 'recovered' where id = m.lost_item_id;
  update public.found_items set status = 'recovered' where id = m.found_item_id;

  select l.item_name into item_name from public.lost_items l where l.id = m.lost_item_id;

  insert into public.notifications (user_id, title, message, type, link)
  values (m.lost_user_id, 'Item returned 🎉',
          format('Your "%s" was handed over to you. Thank you for using AJK Lost & Found!', coalesce(item_name, 'item')),
          'handover_done', '/dashboard#claim-' || m.id);

  if m.found_user_id is not null then
    insert into public.notifications (user_id, title, message, type, link)
    values (m.found_user_id, 'Item reunited with its owner 🎉',
            format('The "%s" you found is back with its owner. Thank you for your honesty!', coalesce(item_name, 'item')),
            'handover_done', '/dashboard');
  end if;
end;
$$;

revoke all on function public.get_handover_code(uuid) from public, anon;
revoke all on function public.preview_handover(text) from public, anon;
revoke all on function public.confirm_handover(text) from public, anon;
grant execute on function public.get_handover_code(uuid) to authenticated;
grant execute on function public.preview_handover(text) to authenticated;
grant execute on function public.confirm_handover(text) to authenticated;

notify pgrst, 'reload schema';
