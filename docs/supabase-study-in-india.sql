-- Study in India (Paul, 9 Dec 2026): courses at colleges and universities in
-- India, added by the Study in India desk, and students' applications to them.
-- It works like Study abroad: each listing is one course at one college
-- ("B.Com (Honours) at St. Joseph's, Bengaluru"); students browse the open
-- ones, apply with a few details and follow their application; the desk moves
-- each application from Applied to Enrolled or Not selected.
--
-- Decided with Paul:
--   * Students see it, like Study abroad, at /study-in-india.
--   * A listing is a course at a college, with fees, duration, intake and the
--     entrance exams it accepts.
--   * Agents' listings of Indian colleges stay separate for now.
--
-- What this does:
--   1. A staff section, 'study-india', added to the "Study in India desk" role.
--   2. study_india_courses and study_india_applications. No table access for
--      anyone: only the functions below.
--   3. Functions for students and for the desk.
--
-- Run BEFORE deploying the site version with Study in India. Safe to run again.
-- Depends on docs/supabase-team-desks.sql.

-- ---------------------------------------------------------------------------
-- 1. The 'study-india' staff section
-- ---------------------------------------------------------------------------
alter table public.staff_permissions drop constraint if exists staff_permissions_section_check;
alter table public.staff_permissions add constraint staff_permissions_section_check
  check (section in (
    'users', 'assessment', 'certificates', 'feedback',
    'mentors', 'institution-partners', 'demo-requests', 'blog', 'ads', 'wellness',
    'verification', 'mentor-reviews',
    'overview', 'portal-access', 'partner-leads', 'leads', 'programmes', 'agents', 'agent-listings',
    'study-abroad', 'study-india'
  ));

create or replace function public.staff_sections_all()
returns text[]
language sql
immutable
as $$
  select array[
    'overview', 'users', 'verification', 'mentor-reviews', 'certificates', 'assessment', 'programmes',
    'partner-leads', 'portal-access', 'mentors', 'wellness', 'institution-partners',
    'demo-requests', 'study-india', 'leads', 'study-abroad', 'agents', 'agent-listings', 'blog', 'ads', 'feedback'
  ]::text[];
$$;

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
    if d not like '%''study-india''%' then
      n := replace(d, '''agent-listings'', ''study-abroad''', '''agent-listings'', ''study-abroad'', ''study-india''');
      if n <> d then
        execute n;
      end if;
    end if;
  end loop;
end $$;

-- The desk's role, and "Everything", get the new section; everyone with them follows.
do $$
declare
  r record;
  m record;
begin
  for r in
    select id from public.staff_roles
     where name in ('Study in India desk', 'Everything') and not ('study-india' = any (sections))
  loop
    update public.staff_roles set sections = sections || 'study-india'::text, updated_at = now() where id = r.id;
    for m in select email from public.staff_members where role_id = r.id loop
      perform public.sync_staff_member(m.email);
    end loop;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 2. Courses and applications
-- ---------------------------------------------------------------------------
create table if not exists public.study_india_courses (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 3 and 60),
  -- The course, e.g. "B.Com (Honours)"; the college or university that runs it.
  title       text not null check (length(btrim(title)) between 3 and 100),
  college     text not null check (length(btrim(college)) between 3 and 150),
  city        text check (length(city) <= 60),
  state       text not null check (length(btrim(state)) between 2 and 60),
  -- The subject area, e.g. Commerce; the level, e.g. Undergraduate degree.
  field       text check (length(field) <= 80),
  level       text check (length(level) <= 80),
  summary     text check (length(summary) <= 600),
  -- The full page, in simple Markdown.
  details     text check (length(details) <= 30000),
  duration    text check (length(duration) <= 80),
  -- The entrance exams or route in, e.g. "CUET-UG, or Class 12 marks".
  entrance    text check (length(entrance) <= 200),
  intake      text check (length(intake) <= 120),
  fees        text check (length(fees) <= 200),
  apply_by    date,
  tags        text[] not null default '{}',
  badge       text check (length(badge) <= 30),
  highlight   text check (length(highlight) <= 60),
  featured    boolean not null default false,
  theme       text not null default 'teal' check (theme in ('violet', 'orange', 'teal', 'pink', 'blue', 'amber')),
  -- draft: only the desk sees it; open: students can apply; closed: shown,
  -- no new applications.
  status      text not null default 'draft' check (status in ('draft', 'open', 'closed')),
  created_by  uuid references auth.users (id) on delete set null,
  updated_by  uuid references auth.users (id) on delete set null
);
alter table public.study_india_courses enable row level security;

create table if not exists public.study_india_applications (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  course_id   uuid not null references public.study_india_courses (id) on delete cascade,
  student_id  uuid not null references auth.users (id) on delete cascade,
  status      text not null default 'applied' check (status in (
                'applied', 'in_review', 'shortlisted', 'offered', 'enrolled', 'not_selected', 'withdrawn')),
  phone       text check (length(phone) <= 30),
  education   text check (length(education) <= 300),
  marks       text check (length(marks) <= 120),
  entrance    text check (length(entrance) <= 200),
  note        text check (length(note) <= 2000),
  -- For the desk only.
  team_note   text check (length(team_note) <= 2000),
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  unique (course_id, student_id)
);
create index if not exists study_india_applications_course on public.study_india_applications (course_id, created_at desc);
alter table public.study_india_applications enable row level security;
-- No policies on either: everything goes through the functions below.

-- ---------------------------------------------------------------------------
-- 3. Students
-- ---------------------------------------------------------------------------
-- Open and closed courses, with my application on each.
create or replace function public.study_india_courses()
returns jsonb
language sql security definer set search_path = public stable as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', c.id, 'slug', c.slug, 'title', c.title, 'college', c.college, 'city', c.city, 'state', c.state,
           'field', c.field, 'level', c.level, 'summary', c.summary, 'duration', c.duration,
           'entrance', c.entrance, 'intake', c.intake, 'fees', c.fees, 'apply_by', c.apply_by,
           'status', c.status, 'tags', c.tags, 'badge', c.badge, 'highlight', c.highlight,
           'featured', c.featured, 'theme', c.theme,
           'my_status', a.status) order by c.featured desc, c.college, c.title), '[]'::jsonb)
    from public.study_india_courses c
    left join public.study_india_applications a on a.course_id = c.id and a.student_id = auth.uid()
   where c.status in ('open', 'closed')
$$;

-- One course in full, with my application. The desk can also open a draft.
create or replace function public.study_india_course(p_slug text)
returns jsonb
language sql security definer set search_path = public stable as $$
  select jsonb_build_object(
           'id', c.id, 'slug', c.slug, 'title', c.title, 'college', c.college, 'city', c.city, 'state', c.state,
           'field', c.field, 'level', c.level, 'summary', c.summary, 'details', c.details,
           'duration', c.duration, 'entrance', c.entrance, 'intake', c.intake, 'fees', c.fees,
           'apply_by', c.apply_by, 'status', c.status, 'tags', c.tags, 'badge', c.badge,
           'highlight', c.highlight, 'featured', c.featured, 'theme', c.theme,
           'my_application', (select jsonb_build_object('id', a.id, 'status', a.status, 'created_at', a.created_at,
                                                        'phone', a.phone, 'education', a.education, 'marks', a.marks,
                                                        'entrance', a.entrance, 'note', a.note)
                                from public.study_india_applications a
                               where a.course_id = c.id and a.student_id = auth.uid()))
    from public.study_india_courses c
   where c.slug = p_slug and (c.status in ('open', 'closed') or public.has_section_access('study-india'))
$$;

-- Apply (or apply again after withdrawing).
create or replace function public.apply_study_india(
  p_course uuid, p_phone text, p_education text, p_marks text, p_entrance text, p_note text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  c public.study_india_courses;
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in to apply.';
  end if;
  select * into c from public.study_india_courses where id = p_course;
  if c.id is null or c.status <> 'open' then
    raise exception 'This course isn’t taking applications right now.';
  end if;
  if c.apply_by is not null and c.apply_by < current_date then
    raise exception 'Applications for this course closed on %.', to_char(c.apply_by, 'DD Mon YYYY');
  end if;
  if length(btrim(coalesce(p_phone, ''))) < 7 or length(btrim(coalesce(p_education, ''))) < 3 then
    raise exception 'Add a phone number and your current education.';
  end if;
  insert into public.study_india_applications (course_id, student_id, phone, education, marks, entrance, note)
  values (c.id, auth.uid(), btrim(left(p_phone, 30)), btrim(left(p_education, 300)),
          nullif(btrim(left(p_marks, 120)), ''), nullif(btrim(left(p_entrance, 200)), ''), nullif(btrim(left(p_note, 2000)), ''))
  on conflict (course_id, student_id) do update
     set status = 'applied', phone = excluded.phone, education = excluded.education,
         marks = excluded.marks, entrance = excluded.entrance, note = excluded.note,
         updated_at = now(), reviewed_by = null, reviewed_at = null
   where public.study_india_applications.status = 'withdrawn'
  returning id into v_id;
  if v_id is null then
    raise exception 'You have already applied to this course.';
  end if;
  return v_id;
end $$;

create or replace function public.withdraw_study_india(p_course uuid)
returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.study_india_applications
     set status = 'withdrawn', updated_at = now()
   where course_id = p_course and student_id = auth.uid()
     and status in ('applied', 'in_review', 'shortlisted', 'offered');
end $$;

revoke execute on function public.study_india_courses() from public, anon;
revoke execute on function public.study_india_course(text) from public, anon;
revoke execute on function public.apply_study_india(uuid, text, text, text, text, text) from public, anon;
revoke execute on function public.withdraw_study_india(uuid) from public, anon;
grant execute on function public.study_india_courses() to authenticated;
grant execute on function public.study_india_course(text) to authenticated;
grant execute on function public.apply_study_india(uuid, text, text, text, text, text) to authenticated;
grant execute on function public.withdraw_study_india(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. The desk (the 'study-india' section)
-- ---------------------------------------------------------------------------
create or replace function public.admin_study_india()
returns jsonb
language plpgsql security definer set search_path = public stable as $$
begin
  if not public.has_section_access('study-india') then
    raise exception 'Not authorised.';
  end if;
  return jsonb_build_object(
    'courses', coalesce((
      select jsonb_agg(to_jsonb(c) - 'created_by' - 'updated_by' || jsonb_build_object(
               'applications', (select count(*) from public.study_india_applications a where a.course_id = c.id and a.status <> 'withdrawn'),
               'new', (select count(*) from public.study_india_applications a where a.course_id = c.id and a.status = 'applied'))
             order by c.status = 'closed', c.college, c.title)
        from public.study_india_courses c), '[]'::jsonb),
    'applications', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', a.id, 'created_at', a.created_at, 'updated_at', a.updated_at, 'status', a.status,
               'course_id', a.course_id, 'course', c.title, 'college', c.college, 'state', c.state,
               'student_id', a.student_id,
               'name', coalesce(nullif(btrim(pr.full_name), ''), split_part(u.email::text, '@', 1)),
               'email', u.email, 'phone', a.phone, 'education', a.education, 'marks', a.marks,
               'entrance', a.entrance, 'note', a.note, 'team_note', a.team_note, 'reviewed_at', a.reviewed_at)
             order by a.status = 'applied' desc, a.created_at desc)
        from public.study_india_applications a
        join public.study_india_courses c on c.id = a.course_id
        join auth.users u on u.id = a.student_id
        left join public.profiles pr on pr.id = a.student_id), '[]'::jsonb));
end $$;

-- Add a course (no id) or change one. Returns its id.
create or replace function public.admin_save_study_india_course(p jsonb)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_slug text := lower(btrim(coalesce(p ->> 'slug', '')));
begin
  if not public.has_section_access('study-india') then
    raise exception 'Not authorised.';
  end if;
  if v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(v_slug) not between 3 and 60 then
    raise exception 'Use 3 to 60 lowercase letters, numbers and dashes for the web address, like bcom-st-josephs-bengaluru.';
  end if;
  if length(btrim(coalesce(p ->> 'title', ''))) < 3 or length(btrim(coalesce(p ->> 'college', ''))) < 3
     or length(btrim(coalesce(p ->> 'state', ''))) < 2 then
    raise exception 'Every course needs a name, a college and a state.';
  end if;
  if coalesce(p ->> 'status', 'draft') not in ('draft', 'open', 'closed') then
    raise exception 'Unknown status.';
  end if;
  if coalesce(p ->> 'theme', 'teal') not in ('violet', 'orange', 'teal', 'pink', 'blue', 'amber') then
    raise exception 'Unknown colour.';
  end if;
  if exists (select 1 from public.study_india_courses where slug = v_slug and id is distinct from v_id) then
    raise exception 'Another course already uses that web address.';
  end if;
  if v_id is null then
    insert into public.study_india_courses (slug, title, college, state, created_by)
    values (v_slug, btrim(p ->> 'title'), btrim(p ->> 'college'), btrim(p ->> 'state'), auth.uid())
    returning id into v_id;
  end if;
  update public.study_india_courses
     set slug = v_slug, title = btrim(p ->> 'title'), college = btrim(p ->> 'college'),
         city = nullif(btrim(p ->> 'city'), ''), state = btrim(p ->> 'state'),
         field = nullif(btrim(p ->> 'field'), ''), level = nullif(btrim(p ->> 'level'), ''),
         summary = nullif(btrim(p ->> 'summary'), ''), details = nullif(btrim(p ->> 'details'), ''),
         duration = nullif(btrim(p ->> 'duration'), ''), entrance = nullif(btrim(p ->> 'entrance'), ''),
         intake = nullif(btrim(p ->> 'intake'), ''), fees = nullif(btrim(p ->> 'fees'), ''),
         apply_by = nullif(p ->> 'apply_by', '')::date, status = coalesce(p ->> 'status', 'draft'),
         tags = coalesce((select array_agg(btrim(t)) from jsonb_array_elements_text(coalesce(p -> 'tags', '[]'::jsonb)) t
                           where btrim(t) <> ''), '{}'),
         badge = nullif(btrim(p ->> 'badge'), ''), highlight = nullif(btrim(p ->> 'highlight'), ''),
         featured = coalesce((p ->> 'featured')::boolean, false), theme = coalesce(p ->> 'theme', 'teal'),
         updated_at = now(), updated_by = auth.uid()
   where id = v_id;
  return v_id;
end $$;

create or replace function public.admin_set_study_india_application(p_id uuid, p_status text, p_note text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_section_access('study-india') then
    raise exception 'Not authorised.';
  end if;
  if p_status not in ('applied', 'in_review', 'shortlisted', 'offered', 'enrolled', 'not_selected') then
    raise exception 'Unknown status.';
  end if;
  update public.study_india_applications
     set status = p_status, team_note = nullif(btrim(left(p_note, 2000)), ''),
         reviewed_by = auth.uid(), reviewed_at = now(), updated_at = now()
   where id = p_id and status <> 'withdrawn';
end $$;

revoke execute on function public.admin_study_india() from public, anon;
revoke execute on function public.admin_save_study_india_course(jsonb) from public, anon;
revoke execute on function public.admin_set_study_india_application(uuid, text, text) from public, anon;
grant execute on function public.admin_study_india() to authenticated;
grant execute on function public.admin_save_study_india_course(jsonb) to authenticated;
grant execute on function public.admin_set_study_india_application(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Check: every column should say true.
-- ---------------------------------------------------------------------------
select
  'study-india' = any (public.staff_sections_all()) as section_ready,
  exists (select 1 from public.staff_roles where name = 'Study in India desk' and 'study-india' = any (sections)) as desk_role_ready,
  to_regclass('public.study_india_courses') is not null as courses_ready;
