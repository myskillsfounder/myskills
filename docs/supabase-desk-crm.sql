-- Desk CRM (Paul, 10 Dec 2026): "super admin has a proper CRM with all the
-- desks, and desks see their particular leads".
--
-- Every student lead already lives in its own table (applications,
-- enquiries, institution leads, mentor and support requests...). This does
-- NOT move them. It adds, on top of them:
--   * crm_leads       one row per lead the team has worked: stage, owner,
--                     next follow-up, lost reason
--   * crm_activities  the timeline: calls, WhatsApp, emails, notes, and every
--                     stage / owner / follow-up change, with who and when
--   * crm_desk_leads()  every lead in one shape, with its desk; the super
--                     admin gets all desks, everyone else only their desks'
--   * crm_lead_timeline(), crm_update_lead(), crm_log_activity(),
--     crm_desk_people()
--
-- The pipeline is the same on every desk:
--   new -> contacted -> interested -> in_progress -> won | lost
-- A lead nobody has touched in the CRM takes its stage from its own status
-- (an application "shortlisted" is "interested", "enrolled" is "won"...).
-- If its own status changes later (say the desk marks an application
-- enrolled on its page), that newer status wins again.
--
-- Partner requests are NOT here: partners go through onboarding instead.
-- What students see is unchanged: the CRM never changes an application's
-- status; the lead's page links to where that is done.
--
-- Safe to re-run. Run BEFORE the deploy.

-- ---------------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------------
create table if not exists public.crm_leads (
  kind           text not null check (kind in (
                   'india-application', 'abroad-application', 'institution-lead', 'agent-enquiry',
                   'cr-lead', 'internship-application', 'mentor-request', 'support-request')),
  ref            uuid not null,
  stage          text not null default 'new'
                   check (stage in ('new', 'contacted', 'interested', 'in_progress', 'won', 'lost')),
  owner_id       uuid references auth.users (id) on delete set null,
  next_follow_up date,
  lost_reason    text check (length(lost_reason) <= 300),
  updated_at     timestamptz not null default now(),
  updated_by     uuid references auth.users (id) on delete set null,
  primary key (kind, ref)
);

create table if not exists public.crm_activities (
  id     uuid primary key default gen_random_uuid(),
  kind   text not null,
  ref    uuid not null,
  at     timestamptz not null default now(),
  by     uuid references auth.users (id) on delete set null,
  type   text not null check (type in ('call', 'whatsapp', 'email', 'meeting', 'note', 'stage', 'owner', 'follow_up')),
  body   text check (length(body) <= 2000)
);
create index if not exists crm_activities_lead_idx on public.crm_activities (kind, ref, at desc);

-- Only through the functions below.
alter table public.crm_leads enable row level security;
alter table public.crm_activities enable row level security;
revoke all on public.crm_leads, public.crm_activities from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Who works which desk (the same sections as src/lib/desks.ts)
-- ---------------------------------------------------------------------------
create or replace function public.crm_desk_sections(p_desk text)
returns text[]
language sql
immutable
as $$
  select case p_desk
    when 'study-india'  then array['study-india', 'institution-partners', 'demo-requests']
    when 'study-abroad' then array['study-abroad', 'leads']
    when 'internships'  then array['partner-leads']
    when 'mentoring'    then array['mentors']
    when 'agents'       then array['agents']
    when 'wellness'     then array['wellness']
    else array[]::text[]
  end;
$$;

create or replace function public.crm_works_desk(p_desk text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin()
      or exists (select 1 from unnest(public.crm_desk_sections(p_desk)) s where public.has_section_access(s));
$$;

-- ---------------------------------------------------------------------------
-- 3. Every lead, in one shape
-- ---------------------------------------------------------------------------
-- Columns that were added by later scripts are read through to_jsonb(), so
-- this still works if one of those was never run.
create or replace function public.crm_source_leads()
returns table (
  kind text, ref uuid, desk text, name text, email text, phone text, about text, message text,
  source_status text, source_changed_at timestamptz, created_at timestamptz, derived_stage text,
  source_owner uuid, source_follow_up date, student_id uuid
)
language sql
stable
security definer
set search_path = public
as $$
  -- Applications to a college in India.
  select 'india-application', a.id, 'study-india',
         coalesce(nullif(btrim(p.full_name), ''), u.email::text, 'A student'), u.email::text,
         coalesce(a.phone, to_jsonb(p)->>'phone'), c.title || ' · ' || c.college, a.note,
         a.status, a.updated_at, a.created_at,
         case a.status when 'applied' then 'new' when 'in_review' then 'contacted'
                       when 'shortlisted' then 'interested' when 'offered' then 'in_progress'
                       when 'enrolled' then 'won' else 'lost' end,
         null::uuid, null::date, a.student_id
    from public.study_india_applications a
    join public.study_india_courses c on c.id = a.course_id
    left join public.profiles p on p.id = a.student_id
    left join auth.users u on u.id = a.student_id
  union all
  -- Applications to a programme abroad.
  select 'abroad-application', a.id, 'study-abroad',
         coalesce(nullif(btrim(p.full_name), ''), u.email::text, 'A student'), u.email::text,
         coalesce(a.phone, to_jsonb(p)->>'phone'), g.title || ' · ' || g.country, a.note,
         a.status, a.updated_at, a.created_at,
         case a.status when 'applied' then 'new' when 'in_review' then 'contacted'
                       when 'shortlisted' then 'interested' when 'offered' then 'in_progress'
                       when 'enrolled' then 'won' else 'lost' end,
         null::uuid, null::date, a.student_id
    from public.study_abroad_applications a
    join public.study_abroad_programmes g on g.id = a.programme_id
    left join public.profiles p on p.id = a.student_id
    left join auth.users u on u.id = a.student_id
  union all
  -- Students interested in an institute.
  select 'institution-lead', l.id, 'study-india', l.full_name, l.email, l.phone,
         l.institution_name || coalesce(' · ' || nullif(btrim(l.course), ''), ''), l.message,
         l.stage, l.stage_changed_at, l.created_at,
         case l.stage when 'new' then 'new' when 'contacted' then 'contacted'
                      when 'visit' then 'in_progress' when 'enrolled' then 'won' else 'lost' end,
         l.owner_id, l.follow_up_on, l.student_id
    from public.institution_leads l
  union all
  -- Enquiries about an agent's institution or product: on the desk it was routed to.
  select 'agent-enquiry', e.id, coalesce(to_jsonb(e)->>'desk', 'agents'), e.name, e.email, e.phone,
         e.listing_title, e.message,
         e.status, e.updated_at, e.created_at,
         case e.status when 'new' then 'new' when 'contacted' then 'contacted' else 'won' end,
         null::uuid, null::date, e.student_id
    from public.agent_enquiries e
  union all
  -- Programme leads (on the Study abroad desk), named by the programme they asked about.
  select 'cr-lead', l.id, 'study-abroad', l.full_name, to_jsonb(l)->>'email', l.phone,
         case to_jsonb(l)->>'programme' when 'entrepreneurship' then 'Entrepreneurship'
              when 'data-analytics' then 'Data Analytics'
              else 'Global Leadership' end
           || coalesce(' · ' || nullif(btrim(l.city), ''), ''), null::text,
         case when l.contacted then 'contacted' else 'new' end, coalesce(l.contacted_at, l.created_at), l.created_at,
         case when l.contacted then 'contacted' else 'new' end,
         null::uuid, null::date, l.user_id
    from public.career_readiness_leads l
  union all
  -- Internship applications.
  select 'internship-application', a.id, 'internships',
         coalesce(nullif(btrim(p.full_name), ''), u.email::text, 'A student'), u.email::text,
         to_jsonb(p)->>'phone',
         r.title || coalesce(' · ' || nullif(btrim(r.company), ''), ''), a.note,
         a.status, a.updated_at, a.created_at,
         case a.status when 'applied' then 'new' when 'shortlisted' then 'interested'
                       when 'offered' then 'in_progress' when 'accepted' then 'in_progress'
                       when 'signoff_pending' then 'in_progress' when 'completed' then 'won' else 'lost' end,
         null::uuid, null::date, a.student_id
    from public.internship_applications a
    join public.internship_roles r on r.id = a.role_id
    left join public.profiles p on p.id = a.student_id
    left join auth.users u on u.id = a.student_id
  union all
  -- A student asking for a mentor.
  select 'mentor-request', m.id, 'mentoring',
         coalesce(nullif(btrim(p.full_name), ''), u.email::text, 'A student'), u.email::text,
         to_jsonb(p)->>'phone', 'Mentor: ' || coalesce(n.full_name, 'a mentor'), m.student_note,
         m.status::text, coalesce(m.ended_at, m.decided_at, m.created_at), m.created_at,
         case m.status::text when 'requested' then 'new' when 'active' then 'won' when 'ended' then 'won' else 'lost' end,
         null::uuid, null::date, m.student_id
    from public.mentor_matches m
    left join public.mentors n on n.id = m.mentor_id
    left join public.profiles p on p.id = m.student_id
    left join auth.users u on u.id = m.student_id
  union all
  -- A student's private request for counselling or career guidance.
  select 'support-request', w.id, 'wellness', w.full_name, w.email, w.phone,
         case w.type when 'psychologist' then 'Counselling' else 'Career guidance' end, w.message,
         w.status::text, coalesce(w.contacted_at, w.created_at), w.created_at,
         case w.status::text when 'pending' then 'new' when 'contacted' then 'contacted' else 'won' end,
         null::uuid, null::date, w.requested_by
    from public.wellness_requests w;
$$;
revoke execute on function public.crm_source_leads() from public, anon, authenticated;

-- What the CRM page reads. p_desk null = every desk this person works.
create or replace function public.crm_desk_leads(p_desk text default null)
returns table (
  kind text, ref uuid, desk text, name text, email text, phone text, about text, message text,
  source_status text, created_at timestamptz, stage text, owner_id uuid, owner_name text,
  next_follow_up date, lost_reason text, last_activity_at timestamptz, activities int, student_id uuid
)
language sql
stable
security definer
set search_path = public
as $$
  select s.kind, s.ref, s.desk, s.name, s.email, s.phone, s.about, s.message,
         s.source_status, s.created_at,
         -- The CRM's stage, unless the lead's own status changed after it.
         case when c.kind is not null and c.updated_at >= coalesce(s.source_changed_at, s.created_at)
              then c.stage else s.derived_stage end,
         coalesce(c.owner_id, s.source_owner),
         coalesce(nullif(btrim(op.full_name), ''), ou.email::text),
         coalesce(c.next_follow_up, s.source_follow_up),
         c.lost_reason,
         act.last_at, coalesce(act.n, 0)::int, s.student_id
    from public.crm_source_leads() s
    left join public.crm_leads c on c.kind = s.kind and c.ref = s.ref
    left join auth.users ou on ou.id = coalesce(c.owner_id, s.source_owner)
    left join public.profiles op on op.id = ou.id
    left join lateral (
      select max(a.at) as last_at, count(*) as n
        from public.crm_activities a where a.kind = s.kind and a.ref = s.ref
    ) act on true
   where (p_desk is null or s.desk = p_desk)
     and public.crm_works_desk(s.desk)
   order by s.created_at desc;
$$;

-- ---------------------------------------------------------------------------
-- 4. One lead: its timeline, changing it, logging what was done
-- ---------------------------------------------------------------------------
create or replace function public.crm_lead_desk(p_kind text, p_ref uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select desk from public.crm_source_leads() where kind = p_kind and ref = p_ref limit 1;
$$;
revoke execute on function public.crm_lead_desk(text, uuid) from public, anon, authenticated;

create or replace function public.crm_lead_timeline(p_kind text, p_ref uuid)
returns table (id uuid, at timestamptz, by_name text, type text, body text)
language plpgsql
stable
security definer
set search_path = public
as $$
declare v_desk text := public.crm_lead_desk(p_kind, p_ref);
begin
  if v_desk is null or not public.crm_works_desk(v_desk) then
    raise exception 'You can''t open this lead.';
  end if;
  return query
    select a.id, a.at, coalesce(nullif(btrim(p.full_name), ''), u.email::text, 'Someone'), a.type, a.body
      from public.crm_activities a
      left join auth.users u on u.id = a.by
      left join public.profiles p on p.id = a.by
     where a.kind = p_kind and a.ref = p_ref
     order by a.at desc;
end;
$$;

-- Change a lead's stage, owner, next follow-up or lost reason. Pass only
-- what changes; p_clear_follow_up / p_clear_owner empty those. Every change
-- goes on the timeline.
create or replace function public.crm_update_lead(
  p_kind text, p_ref uuid,
  p_stage text default null, p_owner uuid default null, p_clear_owner boolean default false,
  p_follow_up date default null, p_clear_follow_up boolean default false, p_lost_reason text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_desk text := public.crm_lead_desk(p_kind, p_ref);
  v_now  record;
  v_name text;
begin
  if v_desk is null or not public.crm_works_desk(v_desk) then
    raise exception 'You can''t change this lead.';
  end if;
  if p_stage = 'lost' and coalesce(btrim(p_lost_reason), '') = '' then
    raise exception 'Say why the lead was lost.';
  end if;
  if p_owner is not null and not (
       exists (select 1 from public.admins where user_id = p_owner)
       or exists (select 1 from public.staff_permissions sp
                   where sp.user_id = p_owner and sp.section = any (public.crm_desk_sections(v_desk)))) then
    raise exception 'That person isn''t on this desk.';
  end if;

  -- Start from what the page shows now, so the first change keeps the rest.
  select l.stage, l.owner_id, l.next_follow_up into v_now
    from public.crm_desk_leads(v_desk) l where l.kind = p_kind and l.ref = p_ref;

  insert into public.crm_leads (kind, ref, stage, owner_id, next_follow_up, lost_reason, updated_at, updated_by)
  values (p_kind, p_ref,
          coalesce(p_stage, v_now.stage, 'new'),
          case when p_clear_owner then null else coalesce(p_owner, v_now.owner_id) end,
          case when p_clear_follow_up then null else coalesce(p_follow_up, v_now.next_follow_up) end,
          case when coalesce(p_stage, v_now.stage) = 'lost' then nullif(btrim(p_lost_reason), '') end,
          now(), auth.uid())
  on conflict (kind, ref) do update set
    stage          = excluded.stage,
    owner_id       = excluded.owner_id,
    next_follow_up = excluded.next_follow_up,
    lost_reason    = case when excluded.stage = 'lost' then coalesce(excluded.lost_reason, crm_leads.lost_reason) end,
    updated_at     = now(),
    updated_by     = auth.uid();

  if p_stage is not null and p_stage is distinct from v_now.stage then
    insert into public.crm_activities (kind, ref, by, type, body)
    values (p_kind, p_ref, auth.uid(), 'stage',
            p_stage || case when p_stage = 'lost' then ': ' || btrim(p_lost_reason) else '' end);
  end if;
  if (p_owner is not null and p_owner is distinct from v_now.owner_id) or (p_clear_owner and v_now.owner_id is not null) then
    select coalesce(nullif(btrim(p.full_name), ''), u.email::text) into v_name
      from auth.users u left join public.profiles p on p.id = u.id where u.id = p_owner;
    insert into public.crm_activities (kind, ref, by, type, body)
    values (p_kind, p_ref, auth.uid(), 'owner', coalesce(v_name, 'Nobody'));
  end if;
  if (p_follow_up is not null and p_follow_up is distinct from v_now.next_follow_up) or (p_clear_follow_up and v_now.next_follow_up is not null) then
    insert into public.crm_activities (kind, ref, by, type, body)
    values (p_kind, p_ref, auth.uid(), 'follow_up', coalesce(to_char(p_follow_up, 'YYYY-MM-DD'), 'none'));
  end if;
end;
$$;

-- A call, WhatsApp, email, meeting or note.
create or replace function public.crm_log_activity(p_kind text, p_ref uuid, p_type text, p_body text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_desk text := public.crm_lead_desk(p_kind, p_ref);
begin
  if v_desk is null or not public.crm_works_desk(v_desk) then
    raise exception 'You can''t change this lead.';
  end if;
  if p_type not in ('call', 'whatsapp', 'email', 'meeting', 'note') then
    raise exception 'Unknown kind of activity.';
  end if;
  if coalesce(btrim(p_body), '') = '' then
    raise exception 'Write what happened.';
  end if;
  insert into public.crm_activities (kind, ref, by, type, body)
  values (p_kind, p_ref, auth.uid(), p_type, btrim(p_body));
  -- A first call or message moves a new lead to contacted.
  if p_type in ('call', 'whatsapp', 'email', 'meeting')
     and (select l.stage from public.crm_desk_leads(v_desk) l where l.kind = p_kind and l.ref = p_ref) = 'new' then
    perform public.crm_update_lead(p_kind, p_ref, p_stage => 'contacted');
  end if;
end;
$$;

-- Who a desk's leads can be given to: its people, and the super admin.
create or replace function public.crm_desk_people(p_desk text)
returns table (user_id uuid, name text)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.crm_works_desk(p_desk) then
    raise exception 'You can''t open this desk.';
  end if;
  return query
    select distinct u.id, coalesce(nullif(btrim(p.full_name), ''), u.email::text)
      from auth.users u
      left join public.profiles p on p.id = u.id
     where exists (select 1 from public.admins a where a.user_id = u.id)
        or exists (select 1 from public.staff_permissions sp
                    where sp.user_id = u.id and sp.section = any (public.crm_desk_sections(p_desk)))
     order by 2;
end;
$$;

revoke execute on function public.crm_desk_leads(text), public.crm_lead_timeline(text, uuid),
  public.crm_update_lead(text, uuid, text, uuid, boolean, date, boolean, text),
  public.crm_log_activity(text, uuid, text, text), public.crm_desk_people(text),
  public.crm_works_desk(text) from public, anon;
grant execute on function public.crm_desk_leads(text), public.crm_lead_timeline(text, uuid),
  public.crm_update_lead(text, uuid, text, uuid, boolean, date, boolean, text),
  public.crm_log_activity(text, uuid, text, text), public.crm_desk_people(text),
  public.crm_works_desk(text) to authenticated;

-- Check: leads per desk and stage (as the person running this, usually all).
select desk, derived_stage as stage, count(*) as leads
  from public.crm_source_leads()
 group by 1, 2 order by 1, 2;
