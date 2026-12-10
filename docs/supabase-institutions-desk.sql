-- Academies & institutions desk (Paul, 10 Dec 2026).
--
-- Academies and training institutes get their own desk, apart from Study in
-- India (colleges and universities). Students' institution leads move to it
-- in the Leads CRM. Run after docs/supabase-desk-crm.sql. Safe to run again.
--
-- Nobody's access changes: whoever had the institution sections still has
-- them, and is now on this desk as well as (if they have 'study-india')
-- Study in India.

-- 1. Who works which desk (the same sections as src/lib/desks.ts).
create or replace function public.crm_desk_sections(p_desk text)
returns text[]
language sql
immutable
as $$
  select case p_desk
    when 'study-india'  then array['study-india']
    when 'institutions' then array['institution-partners', 'demo-requests']
    when 'study-abroad' then array['study-abroad', 'leads']
    when 'internships'  then array['partner-leads']
    when 'mentoring'    then array['mentors']
    when 'agents'       then array['agents']
    when 'wellness'     then array['wellness']
    else array[]::text[]
  end;
$$;

-- 2. Institution leads are on the new desk.
do $$
declare
  d text := pg_get_functiondef('public.crm_source_leads()'::regprocedure);
  v_old constant text := $q$select 'institution-lead', l.id, 'study-india'$q$;
  v_new constant text := $q$select 'institution-lead', l.id, 'institutions'$q$;
begin
  if position(v_new in d) > 0 then
    raise notice 'Institution leads are already on the Academies & institutions desk.';
  elsif position(v_old in d) = 0 then
    raise exception 'crm_source_leads() is not the expected version: run docs/supabase-desk-crm.sql first.';
  else
    execute replace(d, v_old, v_new);
  end if;
end $$;
revoke execute on function public.crm_source_leads() from public, anon, authenticated;

-- 3. Check: institution leads by desk (every row should say 'institutions').
select desk, count(*) as leads
  from public.crm_source_leads()
 where kind = 'institution-lead'
 group by desk;
