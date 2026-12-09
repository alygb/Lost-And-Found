-- Nobody can be made an admin from the app any more (the "Make admin" button was removed).
-- New admins can only be created here in the Supabase SQL Editor, e.g.:
--   update public.profiles set role = 'admin' where email = 'person@example.com';
-- Removing admin access (admin -> regular user) from the admin panel still works.
-- Run once in Supabase: SQL Editor -> New query -> paste everything -> Run. Safe to run more than once.

create or replace function public.profiles_block_admin_promotion()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- auth.uid() is null in the SQL Editor and for the server's secret key: those may still do it
  if auth.uid() is not null
     and new.role = 'admin'
     and (tg_op = 'INSERT' or old.role is distinct from 'admin') then
    raise exception 'Admins can only be added by the database owner';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_block_admin_promotion on public.profiles;
create trigger profiles_block_admin_promotion
  before insert or update on public.profiles
  for each row execute function public.profiles_block_admin_promotion();
