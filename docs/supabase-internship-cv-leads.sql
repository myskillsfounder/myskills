-- Internship applications with a CV go to Leads (Paul, 11 Dec 2026: "lets fix
-- this first").
--
-- Students apply with a CV from the internship cards on Home, the phone home
-- screen and the marketplace (public.internship_interest). Until now those were
-- only a list on the Internships page: not in Leads, not in the Inbox, and the
-- email linked to /admin, which no longer exists. This:
--   1. lets the CRM hold them (kind 'internship-interest')
--   2. adds them to crm_source_leads(), on the Internships desk
--   3. puts a new one in the Internships desk's Inbox until someone works it
--      (in Leads or on the Internships page)
--   4. gives Leads the CV's path, for "Open CV" (Internships desk only)
--   5. points the email at Leads
--
-- Run BEFORE the deploy. Safe to re-run. Changes no application.
-- Depends on docs/supabase-desk-crm.sql, docs/supabase-institutions-desk.sql,
-- docs/supabase-internship-interest.sql and docs/supabase-admin-inbox.sql.

-- ---------------------------------------------------------------------------
-- 1. The CRM can hold the new kind
-- ---------------------------------------------------------------------------
alter table public.crm_leads drop constraint if exists crm_leads_kind_check;
alter table public.crm_leads add constraint crm_leads_kind_check check (kind in (
  'india-application', 'abroad-application', 'institution-lead', 'agent-enquiry',
  'cr-lead', 'internship-application', 'mentor-request', 'support-request', 'internship-interest'));

-- ---------------------------------------------------------------------------
-- 2. Every CV application is a lead on the Internships desk
-- ---------------------------------------------------------------------------
do $$
declare
  d    text := pg_get_functiondef('public.crm_source_leads()'::regprocedure);
  tail text := 'from public.wellness_requests w;';
begin
  if position('internship-interest' in d) > 0 then
    return;
  end if;
  if position(tail in d) = 0 then
    raise exception 'crm_source_leads() has a different shape than expected; nothing was changed.';
  end if;
  d := replace(d, tail, $n$from public.wellness_requests w
  union all
  -- A student's application, with a CV, to a kind of internship (from Home).
  select 'internship-interest', i.id, 'internships',
         coalesce(nullif(btrim(p.full_name), ''), u.email::text, 'A student'), u.email::text,
         to_jsonb(p)->>'phone', i.track_title, i.note,
         i.status, i.updated_at, i.created_at,
         case i.status when 'new' then 'new' when 'contacted' then 'contacted'
                       when 'shared' then 'in_progress' else 'lost' end,
         null::uuid, null::date, i.student_id
    from public.internship_interest i
    left join public.profiles p on p.id = i.student_id
    left join auth.users u on u.id = i.student_id;$n$);
  execute d;
end $$;
revoke execute on function public.crm_source_leads() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. A new one waits in the Internships desk's Inbox until someone works it
-- ---------------------------------------------------------------------------
do $$
declare
  d text := pg_get_functiondef('public.admin_inbox()'::regprocedure);
begin
  if position('internship-interest' in d) > 0 then
    return;
  end if;
  if position('order by 5 asc;' in d) = 0 then
    raise exception 'admin_inbox() has a different shape than expected; nothing was changed.';
  end if;
  d := replace(d, 'order by 5 asc;', $i$union all
  -- Internship applications with a CV that nobody has worked yet.
  select 'internship-interest', ii.id, coalesce(nullif(btrim(ip.full_name), ''), iu.email::text, 'A student'),
         ii.track_title, ii.created_at
    from public.internship_interest ii
    left join public.profiles ip on ip.id = ii.student_id
    left join auth.users iu on iu.id = ii.student_id
   where ii.status = 'new' and public.has_section_access('partner-leads')
     and not exists (select 1 from public.crm_leads cl
                      where cl.kind = 'internship-interest' and cl.ref = ii.id and cl.stage <> 'new')

  order by 5 asc;$i$);
  execute d;
end $$;

-- ---------------------------------------------------------------------------
-- 4. The CV's path, for "Open CV" in Leads (the file itself stays private)
-- ---------------------------------------------------------------------------
create or replace function public.admin_internship_interest_cv(p_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare v_path text;
begin
  if not public.has_section_access('partner-leads') then
    raise exception 'Not authorised.';
  end if;
  select cv_path into v_path from public.internship_interest where id = p_id;
  return v_path;
end;
$$;
revoke execute on function public.admin_internship_interest_cv(uuid) from public, anon;
grant execute on function public.admin_internship_interest_cv(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. The email opens Leads, not the old /admin page
-- ---------------------------------------------------------------------------
do $$
declare d text;
begin
  if to_regprocedure('public.notify_new_internship_interest()') is null then
    return;
  end if;
  d := pg_get_functiondef('public.notify_new_internship_interest()'::regprocedure);
  if position('https://myskills.org.in/admin/internships' in d) > 0 then
    d := replace(d, 'https://myskills.org.in/admin/internships', 'https://myskills.org.in/hq/crm');
    d := replace(d, '''Open in admin''', '''Open in Leads''');
    execute d;
  end if;
end $$;
revoke execute on function public.notify_new_internship_interest() from public, anon, authenticated;

notify pgrst, 'reload schema';

-- Check: CV applications now in Leads, by stage (one row per stage).
select derived_stage as stage, count(*) as cv_applications
  from public.crm_source_leads()
 where kind = 'internship-interest'
 group by 1 order by 1;
