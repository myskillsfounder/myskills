-- Study abroad for visitors who haven't signed in (Paul, 16 Dec 2026: "change
-- the study abroad page based on all the updates we have made").
--
-- The full catalogue stays behind sign-in. A visitor sees a summary: the
-- countries with courses, and each visible course's title, subject, country,
-- university and yearly fee, so the page can show the trending subjects and
-- the fees in dollars and rupees. Since 17 Dec 2026 ("this should have all
-- the trending programmes, countries and information about the programmes")
-- also each course's summary, language, intake and whole-course fee. No
-- full details, applications or team fields. Safe to re-run. Needs docs/supabase-study-abroad-countries.sql.

create or replace function public.study_abroad_glimpse()
returns jsonb
language sql security definer set search_path = public stable as $$
  with vis as (
    select p.* from public.study_abroad_programmes p where public.study_abroad_visible(p)
  )
  select jsonb_build_object(
    'countries', coalesce((
      select jsonb_agg(jsonb_build_object('code', c.code, 'name', c.name, 'tagline', c.tagline) order by c.sort, c.name)
        from public.study_abroad_countries c
       where exists (select 1 from vis where vis.country_code = c.code)), '[]'::jsonb),
    'programmes', coalesce((
      select jsonb_agg(jsonb_build_object(
               'slug', vis.slug, 'title', vis.title, 'country', vis.country, 'country_code', vis.country_code,
               'university', coalesce((select u.name from public.study_abroad_universities u where u.id = vis.university_id), vis.university),
               'summary', vis.summary, 'highlight', vis.highlight, 'language', vis.language, 'intake', vis.intake,
               'category', vis.category, 'degree', vis.degree, 'duration', vis.duration,
               'fee_usd_year', vis.fee_usd_year, 'fee_usd_total', vis.fee_usd_total,
               'status', vis.status, 'featured', vis.featured)
             order by vis.featured desc, vis.country, vis.title)
        from vis), '[]'::jsonb),
    'usd_inr', (select usd_inr from public.study_abroad_settings),
    'rate_date', (select rate_date from public.study_abroad_settings))
$$;
revoke execute on function public.study_abroad_glimpse() from public;
grant execute on function public.study_abroad_glimpse() to anon, authenticated;

-- Check: the countries and how many courses a visitor sees.
select jsonb_array_length(g -> 'countries') as countries, jsonb_array_length(g -> 'programmes') as courses, g -> 'usd_inr' as usd_inr
  from (select public.study_abroad_glimpse() as g) s;
