-- Study abroad: put Nursing in Albania back under Albania (Paul, 16 Dec 2026:
-- "its dosnt show albania, and nursing in albania as a top programme").
--
-- Why it was missing: the course had been edited in HQ before the move to
-- countries and universities, so the earlier SQL (which never overwrites a
-- team edit) left it with the country "Albania" but no country code, no
-- university and no Albania country row. Without those, Albania gets no
-- country card, the hero shows a globe instead of its flag, and the course
-- is not a top pick.
--
-- This fixes only those links on the Albania nursing course, and marks it
-- Featured so it is the Nursing top pick. Its title, text and fees are left
-- as the team wrote them. Safe to re-run. No deploy needed.

-- 1. Albania, the country.
insert into public.study_abroad_countries (code, name, tagline, intro, facts, sort)
values ('al', 'Albania',
  'Capital Tirana · an Italian nursing degree in Europe',
  'Albania is on the Adriatic coast of southern Europe, across the sea from Italy. Our partner, Our Lady of Good Counsel University in Tirana, teaches nursing in Italian, and its graduates get a joint degree with the University of Rome Tor Vergata, recognised in Albania and Italy.',
  array['Nursing is taught in Italian',
        'A joint degree with the University of Rome Tor Vergata',
        'The degree is recognised in Albania and Italy',
        'The university’s nursing school has trained nurses since 1994'],
  50)
on conflict (code) do nothing;

update public.study_abroad_countries
   set tagline = coalesce(tagline, 'Capital Tirana · an Italian nursing degree in Europe'),
       intro = coalesce(intro, 'Albania is on the Adriatic coast of southern Europe, across the sea from Italy. Our partner, Our Lady of Good Counsel University in Tirana, teaches nursing in Italian, and its graduates get a joint degree with the University of Rome Tor Vergata, recognised in Albania and Italy.'),
       facts = case when coalesce(cardinality(facts), 0) = 0
                    then array['Nursing is taught in Italian',
                               'A joint degree with the University of Rome Tor Vergata',
                               'The degree is recognised in Albania and Italy',
                               'The university’s nursing school has trained nurses since 1994']
                    else facts end,
       sort = case when sort = 100 then 50 else sort end
 where code = 'al';

-- 2. The partner university, open.
insert into public.study_abroad_universities (slug, country_code, name, short_name, city, kind, about, status, sort)
select 'our-lady-of-good-counsel-university', 'al', 'Our Lady of Good Counsel University', 'UNIZKM', 'Tirana', 'private',
       'A private Catholic university in Tirana and Elbasan. Its courses are taught in Italian, and its nursing school has trained nurses since 1994.',
       'open', 10
 where not exists (select 1 from public.study_abroad_universities where name ilike '%good counsel%');

update public.study_abroad_universities
   set country_code = 'al', status = 'open'
 where name ilike '%good counsel%' and (country_code <> 'al' or status <> 'open');

-- 3. The course: under Albania, at that university, nursing, featured.
update public.study_abroad_programmes p
   set country_code = 'al',
       country = 'Albania',
       university_id = u.id,
       university = coalesce(p.university, u.name || ', Tirana'),
       category = coalesce(p.category, 'nursing'),
       degree = coalesce(p.degree, 'bachelor'),
       featured = true,
       updated_at = now()
  from (select id, name from public.study_abroad_universities where name ilike '%good counsel%' order by created_at nulls last limit 1) u
 where (p.country ilike 'albania%' or p.title ilike '%albania%' or p.university ilike '%good counsel%' or p.slug = 'nursing-italy')
   and (p.title ~* 'nurs' or p.field ~* 'nurs' or p.category = 'nursing');

-- Check: the Albania course, and whether students see it.
select p.slug, p.title, p.country, p.country_code, u.name as university, p.category, p.status, p.featured,
       public.study_abroad_visible(p) as students_see_it
  from public.study_abroad_programmes p
  left join public.study_abroad_universities u on u.id = p.university_id
 where p.country_code = 'al' or p.country ilike 'albania%';
