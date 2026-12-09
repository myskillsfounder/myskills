-- Headquarters step 2: every application waits in its desk's queue.
--
-- Three kinds of item are added to admin_inbox(), so a new application shows
-- on its desk home and in the Inbox, with "I'm on it" (admin_inbox_claims), the
-- holder's name and how long it has waited:
--   india-application       a student applied to a course at an Indian college
--                           (Study in India desk)
--   abroad-application      a student applied to a programme abroad
--                           (Study abroad desk)
--   internship-application  a student applied to an internship role and the
--                           team hasn't screened it yet (Internships desk)
-- Each stays until the desk moves the application on from "applied" on its own
-- page. Who sees each follows the page that deals with it.
--
-- It rewrites the LIVE admin_inbox() in place, adding only what is missing, so
-- whatever else is in it now stays as it is. It changes no data.
--
-- Run once, BEFORE OR AFTER the deploy: the Headquarters pages leave out kinds
-- they don't know, and without it the queues just don't show applications.
-- Safe to re-run. Depends on docs/supabase-admin-inbox.sql,
-- docs/supabase-study-in-india.sql, docs/supabase-study-abroad.sql,
-- docs/supabase-internships.sql, docs/supabase-team-internship-tools.sql and
-- docs/supabase-enquiry-routing.sql (works_enquiry_desk).

do $$
declare
  d text := pg_get_functiondef('public.admin_inbox()'::regprocedure);
  extra text := '';
begin
  if position('order by 5 asc;' in d) = 0 then
    raise exception 'admin_inbox() has a different shape than expected; nothing was changed.';
  end if;

  if position('india-application' in d) = 0 then
    extra := extra || $i$union all
  -- Students who applied to a course at an Indian college.
  select 'india-application', sia.id, coalesce(nullif(btrim(sp.full_name), ''), su.email::text, 'A student'),
         sic.title || ' · ' || sic.college,
         sia.created_at
    from public.study_india_applications sia
    join public.study_india_courses sic on sic.id = sia.course_id
    left join public.profiles sp on sp.id = sia.student_id
    left join auth.users su on su.id = sia.student_id
   where sia.status = 'applied' and public.works_enquiry_desk('study-india')

  $i$;
  end if;

  if position('abroad-application' in d) = 0 then
    extra := extra || $a$union all
  -- Students who applied to a programme abroad.
  select 'abroad-application', saa.id, coalesce(nullif(btrim(sp.full_name), ''), su.email::text, 'A student'),
         sap.title || ' · ' || sap.country,
         saa.created_at
    from public.study_abroad_applications saa
    join public.study_abroad_programmes sap on sap.id = saa.programme_id
    left join public.profiles sp on sp.id = saa.student_id
    left join auth.users su on su.id = saa.student_id
   where saa.status = 'applied' and public.works_enquiry_desk('study-abroad')

  $a$;
  end if;

  if position('internship-application' in d) = 0 then
    extra := extra || $n$union all
  -- Internship applications the team hasn't screened yet.
  select 'internship-application', ia.id, coalesce(nullif(btrim(sp.full_name), ''), su.email::text, 'A student'),
         ir.title || ' · ' || coalesce(nullif(btrim(ir.company), ''), nullif(btrim(ca.organisation), ''), 'A partner company'),
         ia.created_at
    from public.internship_applications ia
    join public.internship_roles ir on ir.id = ia.role_id
    left join public.community_access ca on ca.user_id = ir.provider_id and ca.resource = 'internships'
    left join public.profiles sp on sp.id = ia.student_id
    left join auth.users su on su.id = ia.student_id
   where ia.status = 'applied' and public.has_section_access('partner-leads')

  $n$;
  end if;

  if extra = '' then
    return;
  end if;
  d := replace(d, 'order by 5 asc;', extra || 'order by 5 asc;');
  execute d;
end $$;

-- What the Inbox now draws from: three rows of true.
select k as inbox_includes,
       position(k in pg_get_functiondef('public.admin_inbox()'::regprocedure)) > 0 as added
  from unnest(array['india-application', 'abroad-application', 'internship-application']) k;
