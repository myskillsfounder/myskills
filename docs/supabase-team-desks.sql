-- The team's desks (Paul, 9 Dec 2026): the internal team works in four desks
-- (Internships, Study abroad, Study in India, Mentoring), plus the Agents
-- manager. See the Team Playbook. This gives each desk a one-click role in
-- Admin > Team & roles.
--
-- What this does:
--   1. A new staff section, 'study-abroad': Study abroad only. Until now Study
--      abroad came with 'leads', which also opens the Global Leadership leads.
--      'leads' still opens Study abroad, so nobody loses access.
--   2. Every Study abroad function accepts either section.
--   3. Five roles: Internships desk, Study abroad desk, Study in India desk,
--      Mentoring desk, Agents manager. Existing roles are not touched, except
--      that "Everything" gets the new section.
--
-- Run BEFORE deploying the site version with the desks. Safe to run again.
-- Depends on docs/supabase-team-and-roles.sql, docs/supabase-study-abroad*.sql
-- and docs/supabase-agent-partners.sql.

-- ---------------------------------------------------------------------------
-- 1. The 'study-abroad' staff section
-- ---------------------------------------------------------------------------
alter table public.staff_permissions drop constraint if exists staff_permissions_section_check;
alter table public.staff_permissions add constraint staff_permissions_section_check
  check (section in (
    'users', 'assessment', 'certificates', 'feedback',
    'mentors', 'institution-partners', 'demo-requests', 'blog', 'ads', 'wellness',
    'verification', 'mentor-reviews',
    'overview', 'portal-access', 'partner-leads', 'leads', 'programmes', 'agents', 'agent-listings',
    'study-abroad'
  ));

create or replace function public.staff_sections_all()
returns text[]
language sql
immutable
as $$
  select array[
    'overview', 'users', 'verification', 'mentor-reviews', 'certificates', 'assessment', 'programmes',
    'partner-leads', 'portal-access', 'mentors', 'wellness', 'institution-partners',
    'demo-requests', 'leads', 'study-abroad', 'agents', 'agent-listings', 'blog', 'ads', 'feedback'
  ]::text[];
$$;

-- The functions that list the sections themselves: the new one added, each
-- otherwise exactly as it is live (the way 'agents' was added).
do $$
declare
  f record;
  d text;
  n text;
begin
  for f in
    select p.oid from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
     where ns.nspname = 'public' and p.proname in ('my_staff_sections', 'admin_set_staff_access')
  loop
    d := pg_get_functiondef(f.oid);
    if d not like '%''study-abroad''%' then
      n := replace(d, '''agents'', ''agent-listings''', '''agents'', ''agent-listings'', ''study-abroad''');
      if n <> d then
        execute n;
      end if;
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 2. Study abroad opens with either section
-- ---------------------------------------------------------------------------
do $$
declare
  f record;
  d text;
  n text;
begin
  for f in
    select p.oid from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
     where ns.nspname = 'public' and p.proname like '%study_abroad%'
  loop
    d := pg_get_functiondef(f.oid);
    if d like '%has_section_access(''leads'')%' and d not like '%''study-abroad''%' then
      n := replace(d, 'public.has_section_access(''leads'')',
        '(public.has_section_access(''leads'') or public.has_section_access(''study-abroad''))');
      if n <> d then
        execute n;
      end if;
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 3. One role per desk
-- ---------------------------------------------------------------------------
insert into public.staff_roles (name, description, sections) values
  ('Internships desk', 'Companies, internship roles, applications, offers and completions',
   array['partner-leads']),
  ('Study abroad desk', 'Programmes abroad by country, and the students applying',
   array['study-abroad']),
  ('Study in India desk', 'Colleges, universities and training institutes in India, and their leads',
   array['institution-partners', 'demo-requests']),
  ('Mentoring desk', 'Mentors, students'' requests for them, and their sessions',
   array['mentors']),
  ('Agents manager', 'Every agent, their listings and enquiries; adding agents and linking their logins',
   array['agents'])
on conflict (name) do nothing;

update public.staff_roles set sections = public.staff_sections_all(), updated_at = now()
 where name = 'Everything' and not ('study-abroad' = any (sections));

-- ---------------------------------------------------------------------------
-- Check: every row should say true.
-- ---------------------------------------------------------------------------
select
  'study-abroad' = any (public.staff_sections_all()) as section_ready,
  (select count(*) from public.staff_roles
    where name in ('Internships desk', 'Study abroad desk', 'Study in India desk', 'Mentoring desk', 'Agents manager')) = 5
    as desk_roles_ready,
  not exists (
    select 1 from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
     where ns.nspname = 'public' and p.proname like '%study_abroad%'
       and pg_get_functiondef(p.oid) like '%has_section_access(''leads'')%'
       and pg_get_functiondef(p.oid) not like '%''study-abroad''%'
  ) as study_abroad_opens;
