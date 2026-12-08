-- The MySkills team reviews every internship application first (Paul, 8 Dec
-- 2026: "at first all applications will be viewed by us"). A company sees only
-- the students the team shortlists for its roles, then offers or declines.
--
--   applied      the team only. The company doesn't see the student or count them.
--   shortlisted  the team chose them for this role: the company sees them, with
--                email and phone, and is emailed. It can offer or decline.
--   offered on   as before.
--   rejected by the team before shortlisting: the company never sees them.
--
-- A new application is emailed to the team (the notification address) instead
-- of the company. The company can no longer shortlist; the team does that in
-- Admin > Internships > Roles & applications.
--
-- Run BEFORE deploying the site version with the company's new wording. Safe to
-- run again. Depends on docs/supabase-internships.sql,
-- docs/supabase-internships-portal.sql and
-- docs/supabase-admin-internship-decide.sql (run that first).

-- ---------------------------------------------------------------------------
-- 1. A role's applicants: only those the team shortlisted
-- ---------------------------------------------------------------------------
create or replace function public.internship_applicants(p_role uuid)
returns table (
  id uuid, status text, applied_on date, note text,
  student_id uuid, student_name text, headline text, location text,
  score int, certificates text[],
  email text, phone text,
  started_on date, ended_on date, supervisor_name text, signoff_note text
)
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  if not exists (select 1 from public.internship_roles r where r.id = p_role and r.provider_id = auth.uid()) then
    raise exception 'That isn''t one of your roles.';
  end if;
  return query
  select a.id, a.status, a.created_at::date, a.note,
         a.student_id, p.full_name, p.headline, p.location,
         (select s.score::int from public.career_readiness_scores s where s.user_id = a.student_id),
         coalesce((select array_agg(c.title order by c.issued_at desc)
                     from public.certificates c where c.profile_id = a.student_id), '{}'::text[]),
         case when a.status in ('shortlisted', 'offered', 'accepted', 'signoff_pending', 'completed') then u.email::text end,
         case when a.status in ('shortlisted', 'offered', 'accepted', 'signoff_pending', 'completed') then p.phone end,
         a.started_on, a.ended_on, a.supervisor_name, a.signoff_note
    from public.internship_applications a
    left join public.profiles p on p.id = a.student_id
    left join auth.users u on u.id = a.student_id
   where a.role_id = p_role and a.status in ('shortlisted', 'offered', 'accepted', 'signoff_pending', 'completed')
   order by case a.status when 'signoff_pending' then 0 when 'accepted' then 1 when 'offered' then 2
                          when 'shortlisted' then 3 when 'applied' then 4 when 'completed' then 5 else 6 end,
            a.created_at desc;
end;
$$;
revoke execute on function public.internship_applicants(uuid) from public, anon;
grant execute on function public.internship_applicants(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Every application across the company's roles: the same
-- ---------------------------------------------------------------------------
create or replace function public.my_internship_pipeline()
returns table (
  id uuid, role_id uuid, role_title text, duration_weeks int, status text,
  applied_on date, updated_at timestamptz, note text,
  student_id uuid, student_name text, headline text, location text,
  score int, certificates text[],
  email text, phone text,
  started_on date, ended_on date, supervisor_name text, signoff_note text
)
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  perform public.my_internship_company();
  return query
  select a.id, r.id, r.title, r.duration_weeks, a.status,
         a.created_at::date, a.updated_at, a.note,
         a.student_id, p.full_name, p.headline, p.location,
         (select s.score::int from public.career_readiness_scores s where s.user_id = a.student_id),
         coalesce((select array_agg(c.title order by c.issued_at desc)
                     from public.certificates c where c.profile_id = a.student_id), '{}'::text[]),
         case when a.status in ('shortlisted', 'offered', 'accepted', 'signoff_pending', 'completed') then u.email::text end,
         case when a.status in ('shortlisted', 'offered', 'accepted', 'signoff_pending', 'completed') then p.phone end,
         a.started_on, a.ended_on, a.supervisor_name, a.signoff_note
    from public.internship_applications a
    join public.internship_roles r on r.id = a.role_id
    left join public.profiles p on p.id = a.student_id
    left join auth.users u on u.id = a.student_id
   where r.provider_id = auth.uid() and a.status in ('shortlisted', 'offered', 'accepted', 'signoff_pending', 'completed')
   order by case a.status when 'signoff_pending' then 0 when 'accepted' then 1 when 'offered' then 2
                          when 'shortlisted' then 3 when 'applied' then 4 when 'completed' then 5 else 6 end,
            a.created_at desc;
end;
$$;
revoke execute on function public.my_internship_pipeline() from public, anon;
grant execute on function public.my_internship_pipeline() to authenticated;

-- ---------------------------------------------------------------------------
-- 3. A role's counts: shared with the company, and waiting for its decision
-- ---------------------------------------------------------------------------
create or replace function public.my_internship_roles()
returns table (
  id uuid, created_at timestamptz, title text, description text, skills text[], mode text, location text,
  duration_weeks int, stipend text, openings int, apply_by date, status text, review_note text,
  applicants int, waiting int, interning int
)
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  perform public.my_internship_company();
  return query
  select r.id, r.created_at, r.title, r.description, r.skills, r.mode, r.location,
         r.duration_weeks, r.stipend, r.openings, r.apply_by, r.status, r.review_note,
         -- applicants: the students shared with the company.
         (select count(*)::int from public.internship_applications a where a.role_id = r.id and a.status in ('shortlisted', 'offered', 'accepted', 'signoff_pending', 'completed')),
         -- waiting: shortlisted by the team, for the company to decide on.
         (select count(*)::int from public.internship_applications a where a.role_id = r.id and a.status = 'shortlisted'),
         (select count(*)::int from public.internship_applications a
           where a.role_id = r.id and a.status in ('accepted', 'signoff_pending'))
    from public.internship_roles r
   where r.provider_id = auth.uid()
   order by (r.status = 'closed'), r.created_at desc;
end;
$$;
revoke execute on function public.my_internship_roles() from public, anon;
grant execute on function public.my_internship_roles() to authenticated;

-- ---------------------------------------------------------------------------
-- 4. The company offers or declines a shortlisted student; it no longer shortlists
-- ---------------------------------------------------------------------------
create or replace function public.decide_internship_application(p_application uuid, p_action text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org text := public.my_internship_company();
  a public.internship_applications;
  v_title text;
  v_email text;
  v_new text;
begin
  select x.* into a from public.internship_applications x
    join public.internship_roles r on r.id = x.role_id
   where x.id = p_application and r.provider_id = auth.uid()
     for update of x;
  if a.id is null then
    raise exception 'That application isn''t for one of your roles.';
  end if;
  select r.title into v_title from public.internship_roles r where r.id = a.role_id;

  -- The team shortlists; the company decides on those it was given.
  if p_action = 'offer' and a.status = 'shortlisted' then
    v_new := 'offered';
  elsif p_action = 'reject' and a.status in ('shortlisted', 'offered') then
    v_new := 'rejected';
  else
    raise exception 'That can''t be done at this stage of the application.';
  end if;

  update public.internship_applications set status = v_new, updated_at = now() where id = a.id;

  select u.email::text into v_email from auth.users u where u.id = a.student_id;
  if v_new = 'shortlisted' then
    perform public.internship_notify(v_email, format('%s shortlisted you', v_org), 'You''ve been shortlisted',
      public.notify_row('Role', v_title) || public.notify_row('Company', v_org)
      || public.notify_row('What happens now', 'They can see your email and phone, and may contact you.'),
      'See your application', 'https://myskills.org.in/community?category=internships');
  elsif v_new = 'offered' then
    perform public.internship_notify(v_email, format('%s has offered you an internship', v_org), 'You have an internship offer',
      public.notify_row('Role', v_title) || public.notify_row('Company', v_org)
      || public.notify_row('Next step', 'Accept or decline the offer in MySkills.'),
      'Answer the offer', 'https://myskills.org.in/community?category=internships');
  else
    perform public.internship_notify(v_email, 'An update on your internship application', 'This one didn''t go through',
      public.notify_row('Role', v_title) || public.notify_row('Company', v_org)
      || public.notify_row('What now', 'Other roles are open, and your score keeps counting.'),
      'See open roles', 'https://myskills.org.in/community?category=internships');
  end if;
end;
$$;
revoke execute on function public.decide_internship_application(uuid, text) from public, anon;
grant execute on function public.decide_internship_application(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. A new application goes to the team, not the company
-- ---------------------------------------------------------------------------
create or replace function public.apply_for_internship(p_role uuid, p_note text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.internship_roles;
  v_id uuid;
  v_name text;
begin
  if auth.uid() is null then
    raise exception 'Sign in to apply.';
  end if;
  select * into r from public.internship_roles where id = p_role;
  if r.id is null or r.status <> 'live' or (r.apply_by is not null and r.apply_by < current_date) then
    raise exception 'This role is no longer taking applications.';
  end if;
  if r.provider_id = auth.uid() then
    raise exception 'This is your own role.';
  end if;
  if length(coalesce(p_note, '')) > 1000 then
    raise exception 'Keep your note under 1,000 characters.';
  end if;
  -- The same door as Practice: one aptitude assessment (or, for an older
  -- account, the Foundation assessment).
  if not (exists (select 1 from public.dm_aptitude_results x where x.profile_id = auth.uid())
       or exists (select 1 from public.career_readiness_assessment_results x where x.profile_id = auth.uid())
       or exists (select 1 from public.initial_assessment_results x where x.profile_id = auth.uid())) then
    raise exception 'Take an aptitude assessment first. It takes about five minutes.';
  end if;
  if exists (select 1 from public.internship_applications a where a.role_id = p_role and a.student_id = auth.uid()) then
    raise exception 'You have already applied for this role.';
  end if;

  insert into public.internship_applications (role_id, student_id, note)
  values (p_role, auth.uid(), nullif(btrim(coalesce(p_note, '')), ''))
  returning id into v_id;

  select p.full_name into v_name from public.profiles p where p.id = auth.uid();
  -- To the MySkills team, who review every application first. The company
  -- hears when the team shortlists the student for it.
  perform public.internship_notify(null, format('New internship application: %s', r.title), 'A student has applied',
    public.notify_row('Role', r.title)
    || public.notify_row('Company', coalesce((select nullif(btrim(c.organisation), '') from public.community_access c
                                               where c.user_id = r.provider_id and c.resource = 'internships'), 'A partner company'))
    || public.notify_row('Student', coalesce(v_name, 'A MySkills student')),
    'Review it', 'https://myskills.org.in/admin/internships');
  return v_id;
end;
$$;
revoke execute on function public.apply_for_internship(uuid, text) from public, anon;
grant execute on function public.apply_for_internship(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. When the team shortlists, the company is told; the student is told the company can see them
-- ---------------------------------------------------------------------------
create or replace function public.admin_decide_internship_application(p_application uuid, p_action text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  a public.internship_applications;
  v_title text;
  v_org text;
  v_email text;
  v_new text;
begin
  if not public.has_section_access('partner-leads') then
    raise exception 'Not authorised.';
  end if;
  select x.* into a from public.internship_applications x where x.id = p_application for update;
  if a.id is null then
    raise exception 'That application no longer exists.';
  end if;
  select r.title, coalesce(nullif(btrim(c.organisation), ''), 'A partner company')
    into v_title, v_org
    from public.internship_roles r
    left join public.community_access c on c.user_id = r.provider_id and c.resource = 'internships'
   where r.id = a.role_id;

  if p_action = 'shortlist' and a.status = 'applied' then
    v_new := 'shortlisted';
  elsif p_action = 'offer' and a.status in ('applied', 'shortlisted') then
    v_new := 'offered';
  elsif p_action = 'reject' and a.status in ('applied', 'shortlisted', 'offered') then
    v_new := 'rejected';
  else
    raise exception 'That can''t be done at this stage of the application.';
  end if;

  update public.internship_applications set status = v_new, updated_at = now() where id = a.id;

  select u.email::text into v_email from auth.users u where u.id = a.student_id;
  if v_new = 'shortlisted' then
    -- The company now sees this student, and is told.
    perform public.internship_notify(
      (select u.email::text from auth.users u join public.internship_roles r on r.provider_id = u.id where r.id = a.role_id),
      format('MySkills shortlisted a student for %s', v_title), 'A student for you to review',
      public.notify_row('Role', v_title) || public.notify_row('What to do', 'See their profile, then send the offer or decline.'),
      'See the shortlist', 'https://myskills.org.in/community-portal/internships');
    perform public.internship_notify(v_email, format('%s shortlisted you', v_org), 'You''ve been shortlisted',
      public.notify_row('Role', v_title) || public.notify_row('Company', v_org)
      || public.notify_row('What happens now', 'The company can now see your profile, email and phone, and may contact you.'),
      'See your application', 'https://myskills.org.in/community?category=internships');
  elsif v_new = 'offered' then
    perform public.internship_notify(v_email, format('%s has offered you an internship', v_org), 'You have an internship offer',
      public.notify_row('Role', v_title) || public.notify_row('Company', v_org)
      || public.notify_row('Next step', 'Accept or decline the offer in MySkills.'),
      'Answer the offer', 'https://myskills.org.in/community?category=internships');
  else
    perform public.internship_notify(v_email, 'An update on your internship application', 'This one didn''t go through',
      public.notify_row('Role', v_title) || public.notify_row('Company', v_org)
      || public.notify_row('What now', 'Other roles are open, and your score keeps counting.'),
      'See open roles', 'https://myskills.org.in/community?category=internships');
  end if;
end;
$$;
revoke execute on function public.admin_decide_internship_application(uuid, text) from public, anon;
grant execute on function public.admin_decide_internship_application(uuid, text) to authenticated;

-- Check: how many applications each company can see now, and how many only the team sees.
select coalesce(c.organisation, 'A partner company') as company,
       count(*) filter (where a.status in ('shortlisted', 'offered', 'accepted', 'signoff_pending', 'completed')) as shared_with_company,
       count(*) filter (where a.status = 'applied') as with_the_team
  from public.internship_applications a
  join public.internship_roles r on r.id = a.role_id
  left join public.community_access c on c.user_id = r.provider_id and c.resource = 'internships'
 group by 1 order by 1;
