-- Team mentor tools (Paul, 8-9 Dec 2026): stage 2b of "partners work through
-- the team". MySkills has no external partners in the portal any more, so the
-- team does for a mentor what the mentor used to do themselves:
--
--   * Add a mentor: the team lists a mentor with no MySkills account (name,
--     title, bio, skills, LinkedIn, photo, phone). Before this a listing had
--     to belong to an account (docs/supabase-mentors-verified-only.sql); that
--     rule is lifted, because the team now vets every mentor in person.
--   * Students can ask any mentor whose profile is complete and who is taking
--     students, with an account or without. A request to a mentor without an
--     account is emailed to the team (the notification address).
--   * Admin > Mentors > Requests & sessions: the team accepts or declines a
--     request for the mentor, logs each session the mentor holds, and ends a
--     match. A logged session counts in the Global Readiness Score exactly as
--     one the mentor logs: 2 points each, up to 5 per programme (Paul, 8 Dec:
--     "keep it counting").
--   * Mentors who still have an account can keep doing this themselves in the
--     portal until stage 3.
--   * The Inbox lists mentor requests waiting for an answer, and no longer
--     lists "mentors to link".
--
-- Everything needs the staff 'mentors' section (a full admin has it).
-- Run BEFORE deploying the site version with Requests & sessions. Safe to run
-- again. Depends on docs/supabase-mentor-matches.sql, docs/supabase-mentor-portal.sql,
-- docs/supabase-admin-mentor-profiles.sql, docs/supabase-mentors-verified-only.sql,
-- docs/supabase-admin-inbox.sql and the notify_* email helpers.

-- ---------------------------------------------------------------------------
-- 1. A mentor no longer needs an account
-- ---------------------------------------------------------------------------
drop trigger if exists mentors_require_account on public.mentors;

-- A request to a mentor without an account has no mentor account on it.
alter table public.mentor_matches alter column mentor_user drop not null;

-- Which match a session the team logged belongs to (a mentor's own log is
-- found by recorded_by, as before).
alter table public.live_session_attendance
  add column if not exists match_id uuid references public.mentor_matches (id) on delete set null;
create index if not exists live_session_attendance_match_idx on public.live_session_attendance (match_id);

-- Sessions on one match: the team's (match_id) and the mentor's own (recorded_by).
create or replace function public.mentor_match_sessions(p_match uuid)
returns setof public.live_session_attendance
language sql
security definer
set search_path = public
stable
as $$
  select l.*
    from public.live_session_attendance l
    join public.mentor_matches mm on mm.id = p_match
   where l.match_id = mm.id
      or (l.match_id is null and mm.mentor_user is not null and l.recorded_by = mm.mentor_user
          and l.student_id = mm.student_id and l.programme = mm.programme);
$$;
revoke execute on function public.mentor_match_sessions(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Students: ask any ready mentor who is taking students
-- ---------------------------------------------------------------------------
create or replace function public.request_mentor(p_programme text, p_mentor_id uuid, p_note text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_mentor_user uuid;
  v_ready boolean;
  v_accepting boolean;
begin
  if v_uid is null then
    raise exception 'You are not signed in.';
  end if;
  if p_programme = 'digital-marketing' then
    if not exists (select 1 from public.dm_aptitude_results where profile_id = v_uid) then
      raise exception 'Take the Digital Marketing aptitude assessment first — your mentor starts from that report.';
    end if;
  elsif p_programme = 'career-readiness' then
    if not exists (select 1 from public.career_readiness_assessment_results where profile_id = v_uid) then
      raise exception 'Take the personal aptitude assessment first — your mentor starts from that report.';
    end if;
  else
    raise exception 'Unknown programme.';
  end if;

  select m.profile_id, m.ready, m.accepting into v_mentor_user, v_ready, v_accepting
    from public.mentors m where m.id = p_mentor_id;
  if not found then
    raise exception 'That mentor is no longer listed.';
  end if;
  if not v_ready then
    raise exception 'That mentor isn''t taking students yet.';
  end if;
  if not v_accepting then
    raise exception 'That mentor isn''t taking new students right now.';
  end if;
  if v_mentor_user = v_uid then
    raise exception 'You can''t be your own mentor.';
  end if;
  if exists (select 1 from public.mentor_matches
              where student_id = v_uid and programme = p_programme and status in ('requested', 'active')) then
    raise exception 'You already have a mentor, or a request waiting, for this programme.';
  end if;

  insert into public.mentor_matches (programme, student_id, mentor_id, mentor_user, student_note)
  values (p_programme, v_uid, p_mentor_id, v_mentor_user, nullif(btrim(p_note), ''));
end;
$$;
revoke execute on function public.request_mentor(text, uuid, text) from public, anon;
grant execute on function public.request_mentor(text, uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Email: a request goes to the mentor, or to the team when the mentor has
--    no account; the student hears about the answer as before.
-- ---------------------------------------------------------------------------
create or replace function public.notify_mentor_match()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_student text;
  v_student_email text;
  v_mentor text;
  v_mentor_email text;
  v_prog text;
begin
  select p.full_name into v_student from public.profiles p where p.id = new.student_id;
  select u.email into v_student_email from auth.users u where u.id = new.student_id;
  select m.full_name into v_mentor from public.mentors m where m.id = new.mentor_id;
  if new.mentor_user is not null then
    select u.email into v_mentor_email from auth.users u where u.id = new.mentor_user;
  end if;
  v_prog := case new.programme when 'digital-marketing' then 'Digital Marketing Programme'
                               else 'Global Leadership Programme' end;

  if tg_op = 'INSERT' then
    if v_mentor_email is not null then
      perform public.notify_email_address(
        v_mentor_email,
        format('%s would like you as their mentor', coalesce(v_student, 'A MySkills student')),
        public.notify_layout(
          'A student has asked you to mentor them',
          public.notify_row('Student', v_student)
          || public.notify_row('Programme', v_prog)
          || public.notify_row('Their note', new.student_note),
          'See the request and their aptitude report',
          'https://myskills.org.in/mentoring'
        )
      );
    else
      perform public.notify_email(
        format('Mentor request: %s for %s', coalesce(v_student, 'A student'), coalesce(v_mentor, 'a mentor')),
        public.notify_layout(
          'A student has asked for a mentor',
          public.notify_row('Student', v_student)
          || public.notify_row('Student email', v_student_email)
          || public.notify_row('Mentor', v_mentor)
          || public.notify_row('Programme', v_prog)
          || public.notify_row('Their note', new.student_note),
          'Answer it in Admin',
          'https://myskills.org.in/admin/mentor-sessions'
        )
      );
    end if;
  elsif old.status = 'requested' and new.status in ('active', 'declined') then
    perform public.notify_email_address(
      v_student_email,
      case new.status when 'active' then coalesce(v_mentor, 'Your mentor') || ' has agreed to mentor you'
                      else 'Your mentor request' end,
      public.notify_layout(
        case new.status when 'active' then 'You have a mentor' else 'Your request wasn''t accepted this time' end,
        public.notify_row('Mentor', v_mentor)
        || public.notify_row('Programme', v_prog)
        || public.notify_row('Their note', new.mentor_note)
        || public.notify_row('Next step', case new.status
             when 'active' then 'The MySkills team will be in touch to arrange your first session.'
             else 'You can ask another mentor from Practice.' end),
        'Open Practice',
        'https://myskills.org.in/practice'
      )
    );
  end if;
  return null;
exception when others then
  -- An email that can't be sent never stops the request or the answer.
  return null;
end;
$$;
revoke execute on function public.notify_mentor_match() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. The team: every open request and match
-- ---------------------------------------------------------------------------
create or replace function public.admin_mentor_matches()
returns table (
  id uuid, created_at timestamptz, decided_at timestamptz, programme text, status text,
  student_id uuid, student_name text, student_email text, student_note text, mentor_note text,
  mentor_id uuid, mentor_name text, mentor_has_account boolean, aptitude jsonb, sessions jsonb
)
language plpgsql
security definer
set search_path = public
stable
as $$
#variable_conflict use_column
begin
  if not public.has_section_access('mentors') then
    raise exception 'Not authorised.';
  end if;
  return query
  select mm.id, mm.created_at, mm.decided_at, mm.programme, mm.status::text,
         mm.student_id, p.full_name, u.email::text, mm.student_note, mm.mentor_note,
         mm.mentor_id, m.full_name, mm.mentor_user is not null,
         case mm.programme
           when 'digital-marketing' then
             (select jsonb_build_object('scores', a.scores, 'reflection', a.reflection, 'completed_at', a.completed_at)
                from public.dm_aptitude_results a where a.profile_id = mm.student_id)
           else
             (select jsonb_build_object('scores', a.scores, 'reflection', a.reflection, 'completed_at', a.completed_at)
                from public.career_readiness_assessment_results a where a.profile_id = mm.student_id)
         end,
         coalesce((select jsonb_agg(jsonb_build_object('title', s.title, 'held_on', s.held_on,
                                                       'by_team', s.match_id is not null)
                                    order by s.held_on desc)
                     from public.mentor_match_sessions(mm.id) s), '[]'::jsonb)
    from public.mentor_matches mm
    join public.profiles p on p.id = mm.student_id
    join auth.users u on u.id = mm.student_id
    left join public.mentors m on m.id = mm.mentor_id
   where mm.status in ('requested', 'active')
   order by (mm.status = 'requested') desc, mm.created_at;
end;
$$;
revoke execute on function public.admin_mentor_matches() from public, anon;
grant execute on function public.admin_mentor_matches() to authenticated;

create or replace function public.admin_decide_mentor_request(p_match uuid, p_accept boolean, p_note text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_section_access('mentors') then
    raise exception 'Not authorised.';
  end if;
  update public.mentor_matches
     set status = case when p_accept then 'active'::public.mentor_match_status
                       else 'declined'::public.mentor_match_status end,
         mentor_note = nullif(btrim(coalesce(p_note, '')), ''),
         decided_at = now()
   where id = p_match and status = 'requested';
  if not found then
    raise exception 'That request has already been answered.';
  end if;
end;
$$;
revoke execute on function public.admin_decide_mentor_request(uuid, boolean, text) from public, anon;
grant execute on function public.admin_decide_mentor_request(uuid, boolean, text) to authenticated;

create or replace function public.admin_log_mentor_session(p_match uuid, p_title text, p_held_on date)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_match public.mentor_matches%rowtype;
  v_mentor_name text;
begin
  if not public.has_section_access('mentors') then
    raise exception 'Not authorised.';
  end if;
  select * into v_match from public.mentor_matches where id = p_match and status = 'active';
  if not found then
    raise exception 'Sessions can only be logged for a student who is working with a mentor.';
  end if;
  if length(btrim(coalesce(p_title, ''))) < 2 then
    raise exception 'Say what the session was about.';
  end if;
  if p_held_on is null or p_held_on > current_date then
    raise exception 'That session hasn''t happened yet.';
  end if;
  if p_held_on < current_date - 180 then
    raise exception 'That session is more than 6 months old.';
  end if;

  select m.full_name into v_mentor_name from public.mentors m where m.id = v_match.mentor_id;

  insert into public.live_session_attendance (student_id, programme, host_kind, host_name, title, held_on, recorded_by, match_id)
  values (v_match.student_id, v_match.programme, 'mentor', coalesce(v_mentor_name, 'Mentor'), btrim(p_title),
          p_held_on, auth.uid(), v_match.id)
  on conflict do nothing;
  if not found then
    raise exception 'That session is already logged.';
  end if;
end;
$$;
revoke execute on function public.admin_log_mentor_session(uuid, text, date) from public, anon;
grant execute on function public.admin_log_mentor_session(uuid, text, date) to authenticated;

create or replace function public.admin_end_mentor_match(p_match uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_section_access('mentors') then
    raise exception 'Not authorised.';
  end if;
  update public.mentor_matches
     set status = case status when 'requested' then 'cancelled'::public.mentor_match_status
                              else 'ended'::public.mentor_match_status end,
         ended_at = now()
   where id = p_match and status in ('requested', 'active');
  if not found then
    raise exception 'That match has already ended.';
  end if;
end;
$$;
revoke execute on function public.admin_end_mentor_match(uuid) from public, anon;
grant execute on function public.admin_end_mentor_match(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. The Inbox: mentor requests waiting for an answer; no more "mentors to
--    link" (a mentor without an account is normal now). Rewrites the live
--    admin_inbox().
-- ---------------------------------------------------------------------------
do $$
declare
  d text := pg_get_functiondef('public.admin_inbox()'::regprocedure);
  changed boolean := false;
begin
  if position('m.profile_id is null and public.has_section_access(''mentors'')' in d) > 0 then
    d := replace(d, 'm.profile_id is null and public.has_section_access(''mentors'')',
                    'false and public.has_section_access(''mentors'')');
    changed := true;
  end if;
  if position('mentor-request' in d) = 0 then
    if position('order by 5 asc;' in d) = 0 then
      raise exception 'admin_inbox() has a different shape than expected; nothing was changed.';
    end if;
    d := replace(d, 'order by 5 asc;', $p$union all
  -- A student asking for a mentor, not yet answered.
  select 'mentor-request', mr.id, coalesce(sp.full_name, 'A student'),
         'For ' || coalesce(mn.full_name, 'a mentor'), mr.created_at
    from public.mentor_matches mr
    left join public.profiles sp on sp.id = mr.student_id
    left join public.mentors mn on mn.id = mr.mentor_id
   where mr.status = 'requested' and public.has_section_access('mentors')

  order by 5 asc;$p$);
    changed := true;
  end if;
  if changed then
    execute d;
  end if;
end $$;

-- Check: mentors with and without an account, open matches, and the Inbox.
select (profile_id is not null) as has_account, ready, accepting, count(*) from public.mentors group by 1, 2, 3 order by 1, 2, 3;
select status, (mentor_user is not null) as mentor_has_account, count(*) from public.mentor_matches group by 1, 2 order by 1, 2;
select position('mentor-request' in pg_get_functiondef('public.admin_inbox()'::regprocedure)) > 0 as inbox_has_mentor_requests;
