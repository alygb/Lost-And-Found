-- Create a profile for EVERY new account, including "Continue with Google".
-- Before this, only the email Register form created the profile row, so Google users
-- had no profile: no name, claims failed (matches link to profiles), admins could not see them.
-- Run once in Supabase: SQL Editor -> New query -> paste everything -> Run.
-- Safe to run more than once.

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture')
  )
  on conflict (id) do nothing;
  return new;
exception when others then
  -- Never block sign-up because of the profile; the app can still fill it in later
  raise warning 'create_profile_for_new_user failed for %: %', new.id, sqlerrm;
  return new;
end;
$$;

-- "zz_" so it runs after any older profile trigger that may already exist
drop trigger if exists zz_create_profile_for_new_user on auth.users;
create trigger zz_create_profile_for_new_user
  after insert on auth.users
  for each row execute function public.create_profile_for_new_user();

-- Fix accounts that already signed in with Google and have no profile yet
insert into public.profiles (id, email, full_name, avatar_url)
select
  u.id,
  u.email,
  coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', split_part(u.email, '@', 1)),
  coalesce(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture')
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id)
on conflict (id) do nothing;

notify pgrst, 'reload schema';
