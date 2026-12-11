-- Programme leads in the Inbox go to the same people who see them in Leads.
--
-- Leads (/hq/crm) shows programme leads (Global Leadership, Entrepreneurship,
-- Data Analytics) to everyone working the Study abroad desk: the
-- 'study-abroad' or 'leads' section, or a full admin. The Inbox still asked
-- for one section only ('partner-leads', the Internships section, or 'leads'
-- if supabase-admin-tidy.sql ran). So an Internships person could see new
-- programme leads in the Inbox but not open them in Leads, and a Study abroad
-- person could work them in Leads but never heard about new ones.
--
-- This changes the Inbox's check for programme leads to the desk check Leads
-- uses, crm_works_desk('study-abroad'). Nothing else in the Inbox changes,
-- and nothing students or partners see.
--
-- Safe to re-run. No deploy needed. Depends on: supabase-admin-inbox.sql,
-- supabase-desk-crm.sql.

do $do$
declare
  f record;
  d text;
  n text;
begin
  perform set_config('check_function_bodies', 'off', true);
  for f in
    select p.oid from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
     where ns.nspname = 'public' and p.proname = 'admin_inbox'
  loop
    d := pg_get_functiondef(f.oid);
    n := regexp_replace(
      d,
      $r$(career_readiness_leads l\s+where not l\.contacted and )public\.has_section_access\('(partner-leads|leads)'\)$r$,
      '\1public.crm_works_desk(''study-abroad'')');
    if n <> d then
      execute n;
      raise notice 'Programme leads in the Inbox now follow the Study abroad desk';
    elsif position('crm_works_desk(''study-abroad'')' in d) > 0 then
      raise notice 'Already done';
    else
      raise exception 'admin_inbox: couldn''t find the programme-leads check; nothing was changed';
    end if;
  end loop;
end
$do$;

notify pgrst, 'reload schema';

-- Check 1: true means the change is in.
select position('crm_works_desk(''study-abroad'')' in pg_get_functiondef('public.admin_inbox()'::regprocedure)) > 0
       as programme_leads_follow_desk;

-- Check 2: team members (not full admins) who now get programme leads in the
-- Inbox, the same people who see them in Leads.
select u.email, array_agg(sp.section order by sp.section) as sections
  from public.staff_permissions sp join auth.users u on u.id = sp.user_id
 where sp.section in ('study-abroad', 'leads')
 group by u.email order by 1;
