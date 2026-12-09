-- One super admin: founder@myskills.org.in (Paul, 10 Dec 2026).
--
-- A super admin is a row in public.admins (is_admin()): it opens every page,
-- the control centre and Team & roles. This makes founder@myskills.org.in the
-- only one, and stops anyone else being added later, even by hand.
--
-- Anyone removed keeps their account but loses all Headquarters access. The
-- first query lists them: give each a desk role in Team & roles afterwards.
--
-- Safe to re-run. Run BEFORE or AFTER the deploy.

-- 1. Who is a super admin now (before the change).
select u.email as super_admin_before
  from public.admins a join auth.users u on u.id = a.user_id
 order by 1;

-- 2. founder@myskills.org.in is one; nobody else is.
insert into public.admins (user_id)
select u.id from auth.users u where lower(u.email) = 'founder@myskills.org.in'
on conflict (user_id) do nothing;

delete from public.admins a
 using auth.users u
 where u.id = a.user_id and lower(u.email) <> 'founder@myskills.org.in';

-- 3. And it stays that way: adding anyone else is refused.
create or replace function public.admins_only_founder()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from auth.users u
                  where u.id = new.user_id and lower(u.email) = 'founder@myskills.org.in') then
    raise exception 'Only founder@myskills.org.in can be the super admin.';
  end if;
  return new;
end;
$$;

drop trigger if exists admins_only_founder on public.admins;
create trigger admins_only_founder
  before insert or update on public.admins
  for each row execute function public.admins_only_founder();

-- Check: one row, founder@myskills.org.in.
select u.email as super_admin
  from public.admins a join auth.users u on u.id = a.user_id;
