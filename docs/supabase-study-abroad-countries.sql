-- Study abroad by country, university and course.
--
-- Paul (16 Dec 2026), from the Study Abroad Course & University Guide
-- (Azerbaijan, Georgia, Kyrgyzstan, Uzbekistan): "We have countries, courses
-- and universities". Until now a course carried its country and university
-- as plain text; now each has its own row:
--
--   study_abroad_countries     one per country: an intro, quick facts, who can apply
--   study_abroad_universities  one per university: about, official site, fees
--                              year by year, scholarships; draft until opened
--   study_abroad_programmes    the courses, as before, now linked to their
--                              university, with a category (for the filters),
--                              the degree, the next level (the master's after
--                              it) and fees in US dollars
--   study_abroad_settings      the dollar-to-rupee rate, so every fee shows
--                              in USD and about how much in rupees
--
-- A course is shown to students only when it is open or closed AND its
-- university is open: drafts stay hidden (Paul: "keep drafts hidden"). A
-- country is shown when it has a course to show. No agency names anywhere
-- (Paul: "hide agency names").
--
-- The existing courses (Albania's UNIZKM) move under a university and
-- country made from their text, so nothing changes for students.
--
-- Run once, BEFORE the deploy. Safe to re-run. Depends on
-- docs/supabase-study-abroad.sql, -v2.sql and docs/supabase-desk-crm.sql
-- (crm_works_desk). The guide's universities and courses come in a second
-- file.

-- ---------------------------------------------------------------------------
-- 1. Countries, universities, the rate
-- ---------------------------------------------------------------------------
create table if not exists public.study_abroad_countries (
  code        text primary key check (code ~ '^[a-z]{2}$'),
  name        text not null check (length(btrim(name)) between 2 and 60),
  -- One line under the name: "Capital Baku · 5 hours from India".
  tagline     text check (length(tagline) <= 160),
  intro       text check (length(intro) <= 2000),
  -- Short bullets: "Bachelor 4 years", "English-taught".
  facts       text[] not null default '{}',
  -- Who can apply, in a sentence or two: "50% in PCB in Class 12, NEET".
  eligibility text check (length(eligibility) <= 600),
  sort        int not null default 100,
  updated_at  timestamptz not null default now(),
  updated_by  uuid references auth.users (id) on delete set null
);
alter table public.study_abroad_countries enable row level security;

create table if not exists public.study_abroad_universities (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 2 and 60),
  country_code text not null references public.study_abroad_countries (code) on update cascade,
  name         text not null check (length(btrim(name)) between 2 and 150),
  -- "UG", "TSMU".
  short_name   text check (length(short_name) <= 20),
  city         text check (length(city) <= 60),
  kind         text check (kind in ('public', 'private')),
  founded      int check (founded between 1000 and 2100),
  students     text check (length(students) <= 80),
  ranking      text check (length(ranking) <= 120),
  about        text check (length(about) <= 1500),
  website      text check (length(website) <= 200),
  scholarships text check (length(scholarships) <= 600),
  -- Fees year by year: [{ "label": "Year 1", "usd": 8000, "note": "tuition 5,000 + hostel 800 …" }].
  fee_rows     jsonb not null default '[]'::jsonb check (jsonb_typeof(fee_rows) = 'array'),
  fee_note     text check (length(fee_note) <= 600),
  -- draft: only the team sees it (and its courses); open: shown.
  status       text not null default 'draft' check (status in ('draft', 'open')),
  sort         int not null default 100,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  updated_by   uuid references auth.users (id) on delete set null
);
create index if not exists study_abroad_universities_country on public.study_abroad_universities (country_code);
alter table public.study_abroad_universities enable row level security;

create table if not exists public.study_abroad_settings (
  id         boolean primary key default true check (id),
  usd_inr    numeric(8, 2) not null default 92 check (usd_inr > 0),
  rate_date  date not null default current_date,
  updated_by uuid references auth.users (id) on delete set null
);
alter table public.study_abroad_settings enable row level security;
-- 1 USD = ₹92 on 16 Dec 2026 (mid-market). The team changes it in HQ.
insert into public.study_abroad_settings (id, usd_inr, rate_date) values (true, 92, date '2026-12-16')
on conflict (id) do nothing;

alter table public.study_abroad_programmes
  add column if not exists university_id uuid references public.study_abroad_universities (id) on delete set null,
  -- For the filters on Study abroad.
  add column if not exists category      text check (category in (
                             'medicine', 'dentistry', 'nursing', 'engineering', 'computing', 'business',
                             'architecture', 'design', 'science', 'other')),
  add column if not exists degree        text check (degree in ('bachelor', 'master', 'integrated', 'doctoral', 'diploma')),
  -- What a student can study after it: "MBA, 2 years".
  add column if not exists next_level    text check (length(next_level) <= 200),
  -- Tuition a year, and the whole course with the extras, in US dollars.
  add column if not exists fee_usd_year  numeric(10, 2) check (fee_usd_year >= 0),
  add column if not exists fee_usd_total numeric(10, 2) check (fee_usd_total >= 0);
create index if not exists study_abroad_programmes_university on public.study_abroad_programmes (university_id);

-- ---------------------------------------------------------------------------
-- 2. The courses already there move under a country and a university
-- ---------------------------------------------------------------------------
insert into public.study_abroad_countries (code, name)
select distinct on (p.country_code) p.country_code, btrim(p.country)
  from public.study_abroad_programmes p
 where p.country_code is not null
 order by p.country_code, p.updated_at desc
on conflict (code) do nothing;

-- "Our Lady of Good Counsel University (UNIZKM), Tirana" → the name and the city.
insert into public.study_abroad_universities (slug, country_code, name, short_name, city, status)
select distinct on (u.slug) u.slug, u.code, u.name, u.short_name, u.city, 'open'
  from (
    select p.country_code as code,
           btrim(regexp_replace(split_part_name, '\s*\(([^)]*)\)\s*$', '')) as name,
           substring(split_part_name from '\(([^)]*)\)\s*$') as short_name,
           city,
           trim(both '-' from left(regexp_replace(lower(btrim(regexp_replace(split_part_name, '\s*\(([^)]*)\)\s*$', ''))), '[^a-z0-9]+', '-', 'g'), 60)) as slug
      from public.study_abroad_programmes p,
           lateral (select case when position(', ' in p.university) > 0
                                then left(p.university, length(p.university) - position(' ,' in reverse(p.university)) - 1)
                                else p.university end as split_part_name,
                           case when position(', ' in p.university) > 0
                                then right(p.university, position(' ,' in reverse(p.university)) - 1)
                                end as city) s
     where p.university is not null and p.country_code is not null and p.university_id is null
  ) u
 where length(u.slug) >= 2
on conflict (slug) do nothing;

update public.study_abroad_programmes p
   set university_id = u.id
  from public.study_abroad_universities u
 where p.university_id is null and p.university is not null and u.country_code = p.country_code
   and p.university like u.name || '%';

-- Their category and degree, from the text they already have.
update public.study_abroad_programmes
   set category = case when coalesce(field, title) ~* 'nurs' then 'nursing'
                       when coalesce(field, title) ~* 'mbbs|medicine|medical' then 'medicine' end
 where category is null;
update public.study_abroad_programmes
   set degree = case when level ~* 'master' then 'master' when level ~* 'bachelor' then 'bachelor' end
 where degree is null and level is not null;

-- ---------------------------------------------------------------------------
-- 3. Students
-- ---------------------------------------------------------------------------
-- A course a student may see: open or closed, at an open university (or one
-- with no university yet).
create or replace function public.study_abroad_visible(p public.study_abroad_programmes)
returns boolean
language sql security definer set search_path = public stable as $$
  select p.status in ('open', 'closed')
     and (p.university_id is null
          or exists (select 1 from public.study_abroad_universities u where u.id = p.university_id and u.status = 'open'))
$$;
revoke execute on function public.study_abroad_visible(public.study_abroad_programmes) from public, anon;

create or replace function public.study_abroad_programme_json(p public.study_abroad_programmes)
returns jsonb
language sql security definer set search_path = public stable as $$
  select jsonb_build_object(
           'id', p.id, 'slug', p.slug, 'title', p.title, 'country', p.country, 'country_code', p.country_code,
           'university', coalesce(u.name, p.university), 'university_id', p.university_id,
           'field', p.field, 'level', p.level, 'summary', p.summary, 'duration', p.duration,
           'language', p.language, 'intake', p.intake, 'fees', p.fees, 'apply_by', p.apply_by,
           'status', p.status, 'tags', p.tags, 'badge', p.badge, 'highlight', p.highlight,
           'featured', p.featured, 'theme', p.theme, 'category', p.category, 'degree', p.degree,
           'next_level', p.next_level, 'fee_usd_year', p.fee_usd_year, 'fee_usd_total', p.fee_usd_total)
    from (select 1) x
    left join public.study_abroad_universities u on u.id = p.university_id
$$;
revoke execute on function public.study_abroad_programme_json(public.study_abroad_programmes) from public, anon;

create or replace function public.study_abroad_university_json(u public.study_abroad_universities)
returns jsonb
language sql security definer set search_path = public stable as $$
  select jsonb_build_object(
           'id', u.id, 'slug', u.slug, 'country_code', u.country_code, 'name', u.name, 'short_name', u.short_name,
           'city', u.city, 'kind', u.kind, 'founded', u.founded, 'students', u.students, 'ranking', u.ranking,
           'about', u.about, 'website', u.website, 'scholarships', u.scholarships, 'fee_rows', u.fee_rows,
           'fee_note', u.fee_note, 'status', u.status, 'sort', u.sort)
$$;
revoke execute on function public.study_abroad_university_json(public.study_abroad_universities) from public, anon;

-- Everything on Study abroad in one call: the countries with something to
-- show, their open universities, the courses, my application step on each,
-- and the rate.
create or replace function public.study_abroad_catalogue()
returns jsonb
language sql security definer set search_path = public stable as $$
  with vis as (
    select p.* from public.study_abroad_programmes p where public.study_abroad_visible(p)
  )
  select jsonb_build_object(
    'countries', coalesce((
      select jsonb_agg(to_jsonb(c) - 'updated_by' - 'updated_at' order by c.sort, c.name)
        from public.study_abroad_countries c
       where exists (select 1 from vis where vis.country_code = c.code)), '[]'::jsonb),
    'universities', coalesce((
      select jsonb_agg(public.study_abroad_university_json(u) order by u.sort, u.name)
        from public.study_abroad_universities u
       where u.status = 'open' and exists (select 1 from vis where vis.university_id = u.id)), '[]'::jsonb),
    'programmes', coalesce((
      select jsonb_agg(public.study_abroad_programme_json(vis) || jsonb_build_object('my_status', a.status)
                       order by vis.featured desc, vis.country, vis.title)
        from vis
        left join public.study_abroad_applications a on a.programme_id = vis.id and a.student_id = auth.uid()), '[]'::jsonb),
    'usd_inr', (select usd_inr from public.study_abroad_settings),
    'rate_date', (select rate_date from public.study_abroad_settings))
$$;
revoke execute on function public.study_abroad_catalogue() from public, anon;
grant execute on function public.study_abroad_catalogue() to authenticated;

-- One course in full, with its university and country, my application and
-- the rate. The Study abroad desk can also open a draft (to preview it).
create or replace function public.study_abroad_programme(p_slug text)
returns jsonb
language sql security definer set search_path = public stable as $$
  select public.study_abroad_programme_json(p) || jsonb_build_object(
           'details', p.details,
           'university_info', (select public.study_abroad_university_json(u) from public.study_abroad_universities u where u.id = p.university_id),
           'country_info', (select to_jsonb(c) - 'updated_by' - 'updated_at' from public.study_abroad_countries c where c.code = p.country_code),
           'usd_inr', (select usd_inr from public.study_abroad_settings),
           'rate_date', (select rate_date from public.study_abroad_settings),
           'my_application', (select jsonb_build_object('id', a.id, 'status', a.status, 'created_at', a.created_at,
                                                        'phone', a.phone, 'education', a.education,
                                                        'english_level', a.english_level, 'intake', a.intake, 'note', a.note)
                                from public.study_abroad_applications a
                               where a.programme_id = p.id and a.student_id = auth.uid()))
    from public.study_abroad_programmes p
   where p.slug = p_slug and (public.study_abroad_visible(p) or public.crm_works_desk('study-abroad'))
$$;
revoke execute on function public.study_abroad_programme(text) from public, anon;
grant execute on function public.study_abroad_programme(text) to authenticated;

-- Applying now also needs the course's university to be open.
do $$
declare
  d text;
begin
  perform set_config('check_function_bodies', 'off', true);
  d := pg_get_functiondef('public.apply_study_abroad(uuid, text, text, text, text, text)'::regprocedure);
  if position('study_abroad_visible' in d) = 0 then
    if position('if p.id is null or p.status <> ''open'' then' in d) = 0 then
      raise exception 'apply_study_abroad: anchor not found';
    end if;
    execute replace(d, 'if p.id is null or p.status <> ''open'' then',
                       'if p.id is null or p.status <> ''open'' or not public.study_abroad_visible(p) then');
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 4. The Study abroad desk
-- ---------------------------------------------------------------------------
create or replace function public.admin_study_abroad_places()
returns jsonb
language plpgsql security definer set search_path = public stable as $$
begin
  if not public.crm_works_desk('study-abroad') then
    raise exception 'Not authorised.';
  end if;
  return jsonb_build_object(
    'countries', coalesce((
      select jsonb_agg(to_jsonb(c) - 'updated_by' order by c.sort, c.name) from public.study_abroad_countries c), '[]'::jsonb),
    'universities', coalesce((
      select jsonb_agg(public.study_abroad_university_json(u) || jsonb_build_object(
               'courses', (select count(*) from public.study_abroad_programmes p where p.university_id = u.id),
               'open_courses', (select count(*) from public.study_abroad_programmes p where p.university_id = u.id and p.status = 'open'))
             order by u.country_code, u.sort, u.name)
        from public.study_abroad_universities u), '[]'::jsonb),
    'usd_inr', (select usd_inr from public.study_abroad_settings),
    'rate_date', (select rate_date from public.study_abroad_settings));
end $$;

create or replace function public.admin_save_study_abroad_country(p jsonb)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_code text := lower(btrim(coalesce(p ->> 'code', '')));
begin
  if not public.crm_works_desk('study-abroad') then
    raise exception 'Not authorised.';
  end if;
  if v_code !~ '^[a-z]{2}$' then
    raise exception 'The country code is two letters, like ge for Georgia.';
  end if;
  if length(btrim(coalesce(p ->> 'name', ''))) < 2 then
    raise exception 'Every country needs a name.';
  end if;
  insert into public.study_abroad_countries (code, name) values (v_code, btrim(p ->> 'name'))
  on conflict (code) do nothing;
  update public.study_abroad_countries
     set name = btrim(p ->> 'name'), tagline = nullif(btrim(p ->> 'tagline'), ''),
         intro = nullif(btrim(p ->> 'intro'), ''), eligibility = nullif(btrim(p ->> 'eligibility'), ''),
         facts = coalesce((select array_agg(btrim(t)) from jsonb_array_elements_text(coalesce(p -> 'facts', '[]'::jsonb)) t
                            where btrim(t) <> ''), '{}'),
         sort = coalesce(nullif(p ->> 'sort', '')::int, 100), updated_at = now(), updated_by = auth.uid()
   where code = v_code;
  -- Keep the courses' own copy of the name in step (applications and Leads show it).
  update public.study_abroad_programmes set country = btrim(p ->> 'name') where country_code = v_code and country <> btrim(p ->> 'name');
end $$;

-- Add a university (no id) or change one. Returns its id.
create or replace function public.admin_save_study_abroad_university(p jsonb)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_slug text := lower(btrim(coalesce(p ->> 'slug', '')));
  v_code text := lower(btrim(coalesce(p ->> 'country_code', '')));
  v_rows jsonb := coalesce(p -> 'fee_rows', '[]'::jsonb);
  v_name text;
begin
  if not public.crm_works_desk('study-abroad') then
    raise exception 'Not authorised.';
  end if;
  if v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(v_slug) not between 2 and 60 then
    raise exception 'Use 2 to 60 lowercase letters, numbers and dashes for the short name, like university-of-georgia.';
  end if;
  if not exists (select 1 from public.study_abroad_countries where code = v_code) then
    raise exception 'Add the country first.';
  end if;
  if length(btrim(coalesce(p ->> 'name', ''))) < 2 then
    raise exception 'Every university needs a name.';
  end if;
  if coalesce(p ->> 'status', 'draft') not in ('draft', 'open') then
    raise exception 'Unknown status.';
  end if;
  if coalesce(nullif(p ->> 'kind', ''), 'public') not in ('public', 'private') then
    raise exception 'A university is public or private.';
  end if;
  if jsonb_typeof(v_rows) <> 'array' then
    raise exception 'Fees must be a list.';
  end if;
  if exists (select 1 from public.study_abroad_universities where slug = v_slug and id is distinct from v_id) then
    raise exception 'Another university already uses that short name.';
  end if;
  v_name := btrim(p ->> 'name');
  if v_id is null then
    insert into public.study_abroad_universities (slug, country_code, name) values (v_slug, v_code, v_name)
    returning id into v_id;
  end if;
  update public.study_abroad_universities
     set slug = v_slug, country_code = v_code, name = v_name,
         short_name = nullif(btrim(p ->> 'short_name'), ''), city = nullif(btrim(p ->> 'city'), ''),
         kind = nullif(p ->> 'kind', ''), founded = nullif(p ->> 'founded', '')::int,
         students = nullif(btrim(p ->> 'students'), ''), ranking = nullif(btrim(p ->> 'ranking'), ''),
         about = nullif(btrim(p ->> 'about'), ''), website = nullif(btrim(p ->> 'website'), ''),
         scholarships = nullif(btrim(p ->> 'scholarships'), ''),
         fee_rows = coalesce((select jsonb_agg(jsonb_build_object(
                                       'label', left(btrim(r ->> 'label'), 40),
                                       'usd', nullif(r ->> 'usd', '')::numeric,
                                       'note', nullif(left(btrim(coalesce(r ->> 'note', '')), 200), '')))
                                from jsonb_array_elements(v_rows) r
                               where btrim(coalesce(r ->> 'label', '')) <> ''), '[]'::jsonb),
         fee_note = nullif(btrim(p ->> 'fee_note'), ''), status = coalesce(p ->> 'status', 'draft'),
         sort = coalesce(nullif(p ->> 'sort', '')::int, 100), updated_at = now(), updated_by = auth.uid()
   where id = v_id;
  -- Keep the courses' own copy of where they are in step.
  update public.study_abroad_programmes pr
     set university = v_name || coalesce(', ' || nullif(btrim(p ->> 'city'), ''), ''),
         country_code = v_code, country = (select name from public.study_abroad_countries where code = v_code)
   where pr.university_id = v_id;
  return v_id;
end $$;

create or replace function public.admin_set_study_abroad_rate(p_usd_inr numeric)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.crm_works_desk('study-abroad') then
    raise exception 'Not authorised.';
  end if;
  if p_usd_inr is null or p_usd_inr < 10 or p_usd_inr > 500 then
    raise exception 'That rate doesn’t look right.';
  end if;
  update public.study_abroad_settings set usd_inr = round(p_usd_inr, 2), rate_date = current_date, updated_by = auth.uid();
end $$;

-- Add or change a course, now with its university, category, degree, next
-- level and fees in dollars. The country comes from the university.
create or replace function public.admin_save_study_abroad_programme(p jsonb)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_slug text := lower(btrim(coalesce(p ->> 'slug', '')));
  v_code text := nullif(lower(btrim(coalesce(p ->> 'country_code', ''))), '');
  v_uni public.study_abroad_universities;
  v_country text := btrim(coalesce(p ->> 'country', ''));
  v_university text := nullif(btrim(p ->> 'university'), '');
begin
  if not public.crm_works_desk('study-abroad') then
    raise exception 'Not authorised.';
  end if;
  if nullif(p ->> 'university_id', '') is not null then
    select * into v_uni from public.study_abroad_universities where id = (p ->> 'university_id')::uuid;
    if v_uni.id is null then
      raise exception 'That university no longer exists.';
    end if;
    v_code := v_uni.country_code;
    v_country := (select name from public.study_abroad_countries where code = v_uni.country_code);
    v_university := v_uni.name || coalesce(', ' || v_uni.city, '');
  end if;
  if v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(v_slug) not between 3 and 60 then
    raise exception 'Use 3 to 60 lowercase letters, numbers and dashes for the web address, like mbbs-tashkent.';
  end if;
  if length(btrim(coalesce(p ->> 'title', ''))) < 3 or length(v_country) < 2 then
    raise exception 'Every course needs a name and a university (or a country).';
  end if;
  if v_code is not null and v_code !~ '^[a-z]{2}$' then
    raise exception 'The country code is two letters, like ge for Georgia.';
  end if;
  if coalesce(p ->> 'status', 'draft') not in ('draft', 'open', 'closed') then
    raise exception 'Unknown status.';
  end if;
  if coalesce(p ->> 'theme', 'violet') not in ('violet', 'orange', 'teal', 'pink', 'blue', 'amber') then
    raise exception 'Unknown colour.';
  end if;
  if nullif(p ->> 'category', '') is not null and p ->> 'category' not in (
       'medicine', 'dentistry', 'nursing', 'engineering', 'computing', 'business', 'architecture', 'design', 'science', 'other') then
    raise exception 'Unknown category.';
  end if;
  if nullif(p ->> 'degree', '') is not null and p ->> 'degree' not in ('bachelor', 'master', 'integrated', 'doctoral', 'diploma') then
    raise exception 'Unknown degree.';
  end if;
  if exists (select 1 from public.study_abroad_programmes where slug = v_slug and id is distinct from v_id) then
    raise exception 'Another course already uses that web address.';
  end if;
  if v_id is null then
    insert into public.study_abroad_programmes (slug, title, country, created_by)
    values (v_slug, btrim(p ->> 'title'), v_country, auth.uid())
    returning id into v_id;
  end if;
  update public.study_abroad_programmes
     set slug = v_slug, title = btrim(p ->> 'title'), country = v_country, country_code = v_code,
         university = v_university, university_id = v_uni.id,
         field = nullif(btrim(p ->> 'field'), ''), level = nullif(btrim(p ->> 'level'), ''),
         summary = nullif(btrim(p ->> 'summary'), ''), details = nullif(btrim(p ->> 'details'), ''),
         duration = nullif(btrim(p ->> 'duration'), ''), language = nullif(btrim(p ->> 'language'), ''),
         intake = nullif(btrim(p ->> 'intake'), ''), fees = nullif(btrim(p ->> 'fees'), ''),
         apply_by = nullif(p ->> 'apply_by', '')::date, status = coalesce(p ->> 'status', 'draft'),
         tags = coalesce((select array_agg(btrim(t)) from jsonb_array_elements_text(coalesce(p -> 'tags', '[]'::jsonb)) t
                           where btrim(t) <> ''), '{}'),
         badge = nullif(btrim(p ->> 'badge'), ''), highlight = nullif(btrim(p ->> 'highlight'), ''),
         featured = coalesce((p ->> 'featured')::boolean, false), theme = coalesce(p ->> 'theme', 'violet'),
         category = nullif(p ->> 'category', ''), degree = nullif(p ->> 'degree', ''),
         next_level = nullif(btrim(p ->> 'next_level'), ''),
         fee_usd_year = nullif(p ->> 'fee_usd_year', '')::numeric,
         fee_usd_total = nullif(p ->> 'fee_usd_total', '')::numeric,
         updated_at = now(), updated_by = auth.uid()
   where id = v_id;
  return v_id;
end $$;

revoke execute on function public.admin_study_abroad_places() from public, anon;
revoke execute on function public.admin_save_study_abroad_country(jsonb) from public, anon;
revoke execute on function public.admin_save_study_abroad_university(jsonb) from public, anon;
revoke execute on function public.admin_set_study_abroad_rate(numeric) from public, anon;
revoke execute on function public.admin_save_study_abroad_programme(jsonb) from public, anon;
grant execute on function public.admin_study_abroad_places() to authenticated;
grant execute on function public.admin_save_study_abroad_country(jsonb) to authenticated;
grant execute on function public.admin_save_study_abroad_university(jsonb) to authenticated;
grant execute on function public.admin_set_study_abroad_rate(numeric) to authenticated;
grant execute on function public.admin_save_study_abroad_programme(jsonb) to authenticated;

notify pgrst, 'reload schema';

-- Check: each country, its universities and courses, and what students see.
select c.code, c.name,
       (select count(*) from public.study_abroad_universities u where u.country_code = c.code) as universities,
       (select count(*) from public.study_abroad_programmes p where p.country_code = c.code) as courses,
       (select count(*) from public.study_abroad_programmes p where p.country_code = c.code and public.study_abroad_visible(p)) as students_see,
       (select count(*) from public.study_abroad_programmes p where p.country_code = c.code and p.university_id is null) as without_university
  from public.study_abroad_countries c
 order by c.name;
