-- Stage 2a: the MySkills team runs internships for companies (Paul, 8 Dec
-- 2026: "Everything is handled by us"; "yes keep it counting, go with stage 2").
--
-- Partners no longer use the Community portal, so the team does in Admin what a
-- company did there:
--   * Post a role FOR a company, by name. The company needs no account. The
--     role goes live at once (the team wrote it), and students see the
--     company's name on it.
--   * Edit or close a role the team posted. Closing tells anyone still waiting.
--   * Offer the internship (already in Admin since docs/supabase-admin-internship-decide.sql).
--   * Mark an internship complete, with the supervisor's name and the end
--     date. This confirms it at once: it is written to internship_signoffs,
--     and the student's first one adds 20 points to their Global Readiness
--     Score, exactly as a company's sign-off confirmed by the team did.
--
-- Every place a role's company is shown now reads the role's own company name
-- first, then the company account's name (roles posted by a company before this
-- keep working as they are).
--
-- Run BEFORE deploying the site version with the team's buttons. Safe to run
-- again. Depends on docs/supabase-internships.sql, -internships-portal.sql,
-- -admin-internships.sql, -public-internship-roles.sql,
-- -admin-internship-decide.sql and -internships-team-screens.sql.

alter table public.internship_roles add column if not exists company text
  check (company is null or length(btrim(company)) between 1 and 160);
-- Posted by the team for a company: no company account behind it.
alter table public.internship_roles add column if not exists posted_by_team boolean not null default false;

-- ---------------------------------------------------------------------------
-- Students see roles the team posted too
-- ---------------------------------------------------------------------------
create or replace function public.open_internship_roles()
returns table (
  id uuid, posted_on date, organisation text, title text, description text, skills text[], mode text,
  location text, duration_weeks int, stipend text, openings int, apply_by date,
  my_application uuid, my_status text
)
language sql
security definer
set search_path = public
stable
as $$
  select r.id, coalesce(r.reviewed_at, r.created_at)::date,
         coalesce(nullif(btrim(r.company), ''), nullif(btrim(c.organisation), ''), 'A partner company'),
         r.title, r.description, r.skills, r.mode, r.location, r.duration_weeks, r.stipend, r.openings, r.apply_by,
         a.id, a.status
    from public.internship_roles r
    -- A role the team posted, or one from a company still in the portal.
    left join public.community_access c on c.user_id = r.provider_id and c.resource = 'internships'
    left join public.internship_applications a on a.role_id = r.id and a.student_id = auth.uid()
   where r.status = 'live' and (r.apply_by is null or r.apply_by >= current_date)
     and (r.posted_by_team or c.user_id is not null)
   order by coalesce(r.reviewed_at, r.created_at) desc;
$$;
revoke execute on function public.open_internship_roles() from public, anon;
grant execute on function public.open_internship_roles() to authenticated;

-- ---------------------------------------------------------------------------
-- The public internships page too
-- ---------------------------------------------------------------------------
create or replace function public.public_internship_roles()
returns table (
  id uuid, posted_on date, organisation text, title text, summary text, skills text[], mode text,
  location text, duration_weeks int, stipend text, openings int, apply_by date
)
language sql
security definer
set search_path = public
stable
as $$
  select r.id, coalesce(r.reviewed_at, r.created_at)::date,
         coalesce(nullif(btrim(r.company), ''), nullif(btrim(c.organisation), ''), 'A partner company'),
         r.title,
         -- The first lines of the description, for the card.
         case when length(r.description) > 220 then left(r.description, 217) || '…' else r.description end,
         r.skills, r.mode, r.location, r.duration_weeks, r.stipend, r.openings, r.apply_by
    from public.internship_roles r
    left join public.community_access c on c.user_id = r.provider_id and c.resource = 'internships'
   where r.status = 'live' and (r.apply_by is null or r.apply_by >= current_date)
     and (r.posted_by_team or c.user_id is not null)
   order by coalesce(r.reviewed_at, r.created_at) desc
   limit 12;
$$;
revoke execute on function public.public_internship_roles() from public;
grant execute on function public.public_internship_roles() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- A student's applications name the company
-- ---------------------------------------------------------------------------
create or replace function public.my_internship_applications()
returns table (
  id uuid, role_id uuid, title text, organisation text, status text, applied_on date,
  started_on date, ended_on date, mode text, location text, duration_weeks int, stipend text
)
language sql
security definer
set search_path = public
stable
as $$
  select a.id, r.id, r.title,
         coalesce(nullif(btrim(r.company), ''), nullif(btrim(c.organisation), ''), 'A partner company'),
         a.status, a.created_at::date, a.started_on, a.ended_on, r.mode, r.location, r.duration_weeks, r.stipend
    from public.internship_applications a
    join public.internship_roles r on r.id = a.role_id
    left join public.community_access c on c.user_id = r.provider_id and c.resource = 'internships'
   where a.student_id = auth.uid() and a.status <> 'withdrawn'
   order by case a.status when 'offered' then 0 when 'accepted' then 1 when 'signoff_pending' then 1
                          when 'shortlisted' then 2 when 'applied' then 3 when 'completed' then 4 else 5 end,
            a.created_at desc;
$$;
revoke execute on function public.my_internship_applications() from public, anon;
grant execute on function public.my_internship_applications() to authenticated;

-- ---------------------------------------------------------------------------
-- The team's applications list names the company
-- ---------------------------------------------------------------------------
create or replace function public.admin_internship_pipeline(p_student uuid default null)
returns table (
  id uuid, role_id uuid, role_title text, organisation text, duration_weeks int, status text,
  applied_on date, updated_at timestamptz, started_on date, ended_on date, supervisor_name text,
  student_id uuid, student_name text, student_email text, score int
)
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  -- Whoever handles internships sees all of them; whoever can open a student's
  -- page sees that student's.
  if not (public.has_section_access('partner-leads')
          or (p_student is not null and public.has_section_access('users'))) then
    raise exception 'Not authorised.';
  end if;
  return query
  select a.id, r.id, r.title, coalesce(nullif(btrim(r.company), ''), nullif(btrim(c.organisation), ''), 'A partner company'), r.duration_weeks,
         a.status, a.created_at::date, a.updated_at, a.started_on, a.ended_on, a.supervisor_name,
         a.student_id, p.full_name, u.email::text,
         (select s.score::int from public.career_readiness_scores s where s.user_id = a.student_id)
    from public.internship_applications a
    join public.internship_roles r on r.id = a.role_id
    left join public.community_access c on c.user_id = r.provider_id and c.resource = 'internships'
    left join public.profiles p on p.id = a.student_id
    left join auth.users u on u.id = a.student_id
   where p_student is null or a.student_id = p_student
   order by a.updated_at desc;
end;
$$;
revoke execute on function public.admin_internship_pipeline(uuid) from public, anon;
grant execute on function public.admin_internship_pipeline(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Sign-offs name the company
-- ---------------------------------------------------------------------------
create or replace function public.admin_internship_signoffs()
returns table (
  id uuid, status text, organisation text, title text, student_id uuid, student_name text, student_email text,
  supervisor_name text, started_on date, ended_on date, requested_at timestamptz,
  -- True when this would be the student's first signed-off internship: the one worth points.
  first_internship boolean
)
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  if not public.has_section_access('partner-leads') then
    raise exception 'Not authorised.';
  end if;
  return query
  select a.id, a.status, coalesce(nullif(btrim(r.company), ''), nullif(btrim(c.organisation), ''), 'A partner company'), r.title,
         a.student_id, p.full_name, u.email::text, a.supervisor_name, a.started_on, a.ended_on, a.updated_at,
         not exists (select 1 from public.internship_signoffs s
                      where s.student_id = a.student_id and s.id is distinct from a.signoff_id)
    from public.internship_applications a
    join public.internship_roles r on r.id = a.role_id
    left join public.community_access c on c.user_id = r.provider_id and c.resource = 'internships'
    left join public.profiles p on p.id = a.student_id
    left join auth.users u on u.id = a.student_id
   where a.status in ('signoff_pending', 'completed')
   order by (a.status = 'signoff_pending') desc, a.updated_at desc;
end;
$$;
revoke execute on function public.admin_internship_signoffs() from public, anon;
grant execute on function public.admin_internship_signoffs() to authenticated;

-- ---------------------------------------------------------------------------
-- Shortlisting for a team-posted role doesn't email a company account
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
  select r.title, coalesce(nullif(btrim(r.company), ''), nullif(btrim(c.organisation), ''), 'A partner company')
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
    -- The company now sees this student, and is told. A role the team posted
    -- has no company account: the team introduces the student itself.
    if exists (select 1 from public.internship_roles r where r.id = a.role_id and not r.posted_by_team) then
      perform public.internship_notify(
        (select u.email::text from auth.users u join public.internship_roles r on r.provider_id = u.id where r.id = a.role_id),
        format('MySkills shortlisted a student for %s', v_title), 'A student for you to review',
        public.notify_row('Role', v_title) || public.notify_row('What to do', 'See their profile, then send the offer or decline.'),
        'See the shortlist', 'https://myskills.org.in/community-portal/internships');
    end if;
    perform public.internship_notify(v_email, format('%s shortlisted you', v_org), 'You''ve been shortlisted',
      public.notify_row('Role', v_title) || public.notify_row('Company', v_org)
      || public.notify_row('What happens now', 'The company or the MySkills team may now contact you about the next step.'),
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

-- ---------------------------------------------------------------------------
-- Accepting a team-posted role's offer
-- ---------------------------------------------------------------------------
create or replace function public.respond_internship_offer(p_application uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  a public.internship_applications;
  r public.internship_roles;
  v_name text;
  v_company_email text;
begin
  select * into a from public.internship_applications
   where id = p_application and student_id = auth.uid() for update;
  if a.id is null or a.status <> 'offered' then
    raise exception 'There is no offer waiting on that application.';
  end if;
  select * into r from public.internship_roles where id = a.role_id;
  select p.full_name into v_name from public.profiles p where p.id = auth.uid();
  select u.email::text into v_company_email from auth.users u where u.id = r.provider_id;

  if not coalesce(p_accept, false) then
    update public.internship_applications set status = 'withdrawn', updated_at = now() where id = a.id;
    perform public.internship_notify(v_company_email, format('Offer declined: %s', r.title), 'A student declined your offer',
      public.notify_row('Role', r.title) || public.notify_row('Student', coalesce(v_name, 'A MySkills student')),
      'Open your roles', 'https://myskills.org.in/community-portal/internships');
    return;
  end if;

  update public.internship_applications
     set status = 'accepted', started_on = current_date, updated_at = now()
   where id = a.id;
  -- On the company's "Interning now" list. The student applied and accepted,
  -- so this is theirs by their own doing; they can stop sharing at any time.
  -- (Not for a role the team posted: there is no company account to share with.)
  if not r.posted_by_team and not exists (select 1 from public.community_engagements e
                  where e.resource = 'internships' and e.student_id = auth.uid()
                    and e.provider_id = r.provider_id and e.status = 'active') then
    insert into public.community_engagements (resource, student_id, provider_id, status, created_by, responded_at)
    values ('internships', auth.uid(), r.provider_id, 'active', auth.uid(), now());
  end if;

  perform public.internship_notify(v_company_email, format('Offer accepted: %s', r.title), 'Your intern has accepted',
    public.notify_row('Role', r.title) || public.notify_row('Student', coalesce(v_name, 'A MySkills student'))
    || public.notify_row('When it ends', 'Mark the internship complete when it ends, so it counts for them.'),
    'Open your roles', 'https://myskills.org.in/community-portal/internships');
end;
$$;
revoke execute on function public.respond_internship_offer(uuid, boolean) from public, anon;
grant execute on function public.respond_internship_offer(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- Confirming a sign-off names the company
-- ---------------------------------------------------------------------------
create or replace function public.admin_confirm_internship_signoff(
  p_application uuid, p_confirm boolean, p_note text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  a public.internship_applications;
  r public.internship_roles;
  v_org text;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_signoff uuid;
  v_first boolean;
  v_student_email text;
  v_company_email text;
begin
  if not public.has_section_access('partner-leads') then
    raise exception 'Not authorised.';
  end if;
  select * into a from public.internship_applications where id = p_application for update;
  if a.id is null or a.status <> 'signoff_pending' then
    raise exception 'That sign-off is no longer waiting.';
  end if;
  select * into r from public.internship_roles where id = a.role_id;
  select nullif(btrim(c.organisation), '') into v_org
    from public.community_access c where c.user_id = r.provider_id and c.resource = 'internships';
  v_org := coalesce(nullif(btrim(r.company), ''), v_org, 'A partner company');
  select u.email::text into v_company_email from auth.users u where u.id = r.provider_id;

  if not coalesce(p_confirm, false) then
    if v_note is null then
      raise exception 'Say why, so the company knows what to correct.';
    end if;
    update public.internship_applications
       set status = 'accepted', signoff_note = v_note, updated_at = now()
     where id = a.id;
    perform public.internship_notify(v_company_email, format('About your sign-off: %s', r.title), 'We couldn''t confirm this sign-off yet',
      public.notify_row('Role', r.title) || public.notify_row('From the team', v_note),
      'Open your roles', 'https://myskills.org.in/community-portal/internships');
    return;
  end if;

  v_first := not exists (select 1 from public.internship_signoffs s where s.student_id = a.student_id);
  insert into public.internship_signoffs
    (student_id, organisation, supervisor_name, role_title, started_on, ended_on, recorded_by)
  values
    (a.student_id, v_org, a.supervisor_name, r.title, a.started_on, a.ended_on, auth.uid())
  returning id into v_signoff;

  update public.internship_applications
     set status = 'completed', signoff_id = v_signoff, signoff_note = null, updated_at = now()
   where id = a.id;
  -- The internship is over: the company's view of the student closes with it.
  update public.community_engagements
     set status = 'ended', ended_on = coalesce(a.ended_on, current_date)
   where resource = 'internships' and student_id = a.student_id
     and provider_id = r.provider_id and status = 'active';

  select u.email::text into v_student_email from auth.users u where u.id = a.student_id;
  perform public.internship_notify(v_student_email, 'Your internship is confirmed', 'Your internship is on your record',
    public.notify_row('Role', r.title) || public.notify_row('Company', v_org)
    || public.notify_row('Your score', case when v_first
         then 'Your first signed-off internship adds 20 points to your Global Readiness Score.'
         else 'It is added to your record. The score counts your first internship.' end),
    'Open your LaunchPad', 'https://myskills.org.in/dashboard');
end;
$$;
revoke execute on function public.admin_confirm_internship_signoff(uuid, boolean, text) from public, anon;
grant execute on function public.admin_confirm_internship_signoff(uuid, boolean, text) to authenticated;

-- ---------------------------------------------------------------------------
-- The team's list of roles: which ones it posted (the shape changes, so it is dropped first)
-- ---------------------------------------------------------------------------
drop function if exists public.admin_internship_roles();
create or replace function public.admin_internship_roles()
returns table (
  id uuid, created_at timestamptz, organisation text, company_email text, title text, description text,
  skills text[], mode text, location text, duration_weeks int, stipend text, openings int, apply_by date,
  status text, review_note text, applicants int, interning int,
  -- Posted by the team for a company (company_email is then the team member's).
  by_team boolean
)
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  if not public.has_section_access('partner-leads') then
    raise exception 'Not authorised.';
  end if;
  return query
  select r.id, r.created_at, coalesce(nullif(btrim(r.company), ''), nullif(btrim(c.organisation), ''), 'A partner company'), u.email::text,
         r.title, r.description, r.skills, r.mode, r.location, r.duration_weeks, r.stipend, r.openings, r.apply_by,
         r.status, r.review_note,
         (select count(*)::int from public.internship_applications a where a.role_id = r.id and a.status <> 'withdrawn'),
         (select count(*)::int from public.internship_applications a
           where a.role_id = r.id and a.status in ('accepted', 'signoff_pending')),
         r.posted_by_team
    from public.internship_roles r
    left join public.community_access c on c.user_id = r.provider_id and c.resource = 'internships'
    left join auth.users u on u.id = r.provider_id
   order by (r.status = 'pending') desc, r.created_at desc;
end;
$$;
revoke execute on function public.admin_internship_roles() from public, anon;
grant execute on function public.admin_internship_roles() to authenticated;

-- ---------------------------------------------------------------------------
-- The team posts a role for a company, or edits one it posted
-- ---------------------------------------------------------------------------
create or replace function public.admin_save_internship_role(
  p_id uuid, p_company text, p_title text, p_description text, p_skills text[], p_mode text,
  p_location text, p_duration_weeks int, p_stipend text, p_openings int, p_apply_by date
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid := p_id;
  v_skills text[] := coalesce((select array_agg(btrim(x)) from unnest(coalesce(p_skills, '{}')) x where btrim(x) <> ''), '{}');
begin
  if not public.has_section_access('partner-leads') then
    raise exception 'Not authorised.';
  end if;
  if length(btrim(coalesce(p_company, ''))) not between 1 and 160 then
    raise exception 'Enter the company''s name.';
  end if;
  if length(btrim(coalesce(p_title, ''))) not between 4 and 120 then
    raise exception 'Give the role a title (4 to 120 characters).';
  end if;
  if length(btrim(coalesce(p_description, ''))) not between 40 and 3000 then
    raise exception 'Describe the role in at least 40 characters.';
  end if;
  if cardinality(v_skills) > 8 then
    raise exception 'List up to 8 skills.';
  end if;
  if p_mode not in ('remote', 'onsite', 'hybrid') then
    raise exception 'Choose remote, on-site or hybrid.';
  end if;
  if p_duration_weeks is null or p_duration_weeks not between 1 and 52 then
    raise exception 'The internship lasts 1 to 52 weeks.';
  end if;
  if p_openings is null or p_openings not between 1 and 50 then
    raise exception 'Openings must be 1 to 50.';
  end if;
  if p_apply_by is not null and p_apply_by < current_date then
    raise exception 'The apply-by date has passed.';
  end if;

  if v_id is null then
    insert into public.internship_roles
      (provider_id, company, posted_by_team, title, description, skills, mode, location, duration_weeks,
       stipend, openings, apply_by, status, reviewed_by, reviewed_at)
    values
      (auth.uid(), btrim(p_company), true, btrim(p_title), btrim(p_description), v_skills, p_mode,
       nullif(btrim(coalesce(p_location, '')), ''), p_duration_weeks, nullif(btrim(coalesce(p_stipend, '')), ''),
       p_openings, p_apply_by, 'live', auth.uid(), now())
    returning id into v_id;
  else
    update public.internship_roles
       set company = btrim(p_company), title = btrim(p_title), description = btrim(p_description), skills = v_skills,
           mode = p_mode, location = nullif(btrim(coalesce(p_location, '')), ''), duration_weeks = p_duration_weeks,
           stipend = nullif(btrim(coalesce(p_stipend, '')), ''), openings = p_openings, apply_by = p_apply_by,
           updated_at = now()
     where id = v_id and posted_by_team and status <> 'closed';
    if not found then
      raise exception 'Only an open role the team posted can be edited here.';
    end if;
  end if;
  return v_id;
end;
$$;
revoke execute on function public.admin_save_internship_role(uuid, text, text, text, text[], text, text, int, text, int, date) from public, anon;
grant execute on function public.admin_save_internship_role(uuid, text, text, text, text[], text, text, int, text, int, date) to authenticated;

-- ---------------------------------------------------------------------------
-- The team closes a role; anyone still waiting hears it didn't go through
-- ---------------------------------------------------------------------------
create or replace function public.admin_close_internship_role(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.internship_roles;
  v_org text;
  w record;
begin
  if not public.has_section_access('partner-leads') then
    raise exception 'Not authorised.';
  end if;
  update public.internship_roles set status = 'closed', updated_at = now()
   where id = p_id and status <> 'closed'
  returning * into r;
  if r.id is null then
    raise exception 'That role is already closed.';
  end if;
  select coalesce(nullif(btrim(r.company), ''), nullif(btrim(c.organisation), ''), 'A partner company') into v_org
    from (select 1) x left join public.community_access c on c.user_id = r.provider_id and c.resource = 'internships';

  for w in
    update public.internship_applications a
       set status = 'rejected', updated_at = now()
     where a.role_id = p_id and a.status in ('applied', 'shortlisted')
    returning a.student_id
  loop
    perform public.internship_notify(
      (select u.email::text from auth.users u where u.id = w.student_id),
      'An update on your internship application', 'This role has closed',
      public.notify_row('Role', r.title) || public.notify_row('Company', v_org)
      || public.notify_row('What now', 'Other roles are open, and your score keeps counting.'),
      'See open roles', 'https://myskills.org.in/community?category=internships');
  end loop;
end;
$$;
revoke execute on function public.admin_close_internship_role(uuid) from public, anon;
grant execute on function public.admin_close_internship_role(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- The team marks an internship complete, and that confirms it
-- ---------------------------------------------------------------------------
-- For any intern (a role the team posted, or a company's): the supervisor's
-- name and the end date, then the same confirmation a company's sign-off got.
-- The student's first confirmed internship adds 20 points to their score.
create or replace function public.admin_complete_internship(p_application uuid, p_supervisor text, p_ended_on date)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  a public.internship_applications;
  v_supervisor text := btrim(coalesce(p_supervisor, ''));
  v_ended date := coalesce(p_ended_on, current_date);
begin
  if not public.has_section_access('partner-leads') then
    raise exception 'Not authorised.';
  end if;
  select * into a from public.internship_applications where id = p_application for update;
  if a.id is null or a.status not in ('accepted', 'signoff_pending') then
    raise exception 'Only an internship under way can be marked complete.';
  end if;
  if length(v_supervisor) < 2 or length(v_supervisor) > 120 then
    raise exception 'Give the name of the person who supervised the intern.';
  end if;
  if v_ended > current_date then
    raise exception 'An internship can be marked complete once it has ended.';
  end if;
  if a.started_on is not null and v_ended < a.started_on then
    raise exception 'The end date is before the internship started.';
  end if;
  update public.internship_applications
     set status = 'signoff_pending', supervisor_name = v_supervisor, ended_on = v_ended,
         signoff_note = null, updated_at = now()
   where id = a.id;
  perform public.admin_confirm_internship_signoff(p_application, true, null);
end;
$$;
revoke execute on function public.admin_complete_internship(uuid, text, date) from public, anon;
grant execute on function public.admin_complete_internship(uuid, text, date) to authenticated;

-- Check: roles by who posted them, and the new functions are in.
select posted_by_team, status, count(*) from public.internship_roles group by 1, 2 order by 1, 2;
select proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public'
   and proname in ('admin_save_internship_role', 'admin_close_internship_role', 'admin_complete_internship')
 order by 1;
