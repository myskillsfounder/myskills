-- Study abroad: Albania's country card and page (Paul, 16 Dec 2026: "dont
-- forget to include albania").
--
-- Albania's country row was made from its nursing course, with a name only,
-- so its card had no tagline and sat last. This gives it the same intro as
-- the others, from what docs/supabase-study-abroad-v2.sql says about the
-- partner university, and puts it after Azerbaijan.
--
-- Skipped if the team has already edited Albania in HQ. Safe to re-run.
-- Run AFTER docs/supabase-study-abroad-countries.sql. No deploy needed.

update public.study_abroad_countries
   set tagline = 'Capital Tirana · an Italian nursing degree in Europe',
       intro = 'Albania is on the Adriatic coast of southern Europe, across the sea from Italy. Our partner, Our Lady of Good Counsel University in Tirana, teaches nursing in Italian, and its graduates get a joint degree with the University of Rome Tor Vergata, recognised in Albania and Italy.',
       facts = array['Nursing is taught in Italian',
                     'A joint degree with the University of Rome Tor Vergata',
                     'The degree is recognised in Albania and Italy',
                     'The university’s nursing school has trained nurses since 1994'],
       sort = 50,
       updated_at = now()
 where code = 'al' and updated_by is null;

-- Check: the countries in the order students see them.
select code, name, tagline, sort from public.study_abroad_countries order by sort, name;
