-- Partner requests go to the desk that deals with them (Paul, 9 Dec 2026).
--
-- "Partner With Us" now also takes colleges and universities (in India or
-- abroad) and education consultants (agents). Every request is given a desk:
--   college in India, training institute      -> study-india
--   college abroad                            -> study-abroad
--   education consultant                      -> agents
--   company offering internships              -> internships
--   mentor                                    -> mentoring
--   counsellor, career guide                  -> wellness (a new desk)
-- A new request waits in its desk's queue (and the Inbox) with "I'm on it",
-- as kinds partner-india, partner-abroad, partner-agents, partner-internships,
-- partner-mentoring and partner-wellness. A desk person sees and updates only
-- their desk's requests; anyone with 'portal-access' (and every admin) sees all.
--
-- Run once, BEFORE the deploy: the new form sends the college's destination,
-- which the old submit_partner_request() doesn't take. Safe to re-run.
-- Depends on docs/supabase-partner-requests.sql, docs/supabase-admin-inbox.sql
-- and docs/supabase-enquiry-routing.sql (works_enquiry_desk). Changes no request
-- except to give each existing one its desk.

-- ---------------------------------------------------------------------------
-- 1. Two new kinds of partner, a destination, and a desk
-- ---------------------------------------------------------------------------
alter table public.partner_requests drop constraint if exists partner_requests_role_check;
alter table public.partner_requests add constraint partner_requests_role_check
  check (role in ('college', 'consultant', 'mentor', 'wellness', 'guidance', 'internships', 'institutions'));

alter table public.partner_requests add column if not exists destination text;
alter table public.partner_requests drop constraint if exists partner_requests_destination_check;
alter table public.partner_requests add constraint partner_requests_destination_check
  check (destination is null or destination in ('india', 'abroad'));

alter table public.partner_requests add column if not exists desk text;

-- Which desk a kind of partner belongs to.
create or replace function public.partner_desk(p_role text, p_destination text)
returns text
language sql
immutable
as $$
  select case p_role
           when 'college' then case when p_destination = 'abroad' then 'study-abroad' else 'study-india' end
           when 'institutions' then 'study-india'
           when 'consultant' then 'agents'
           when 'internships' then 'internships'
           when 'mentor' then 'mentoring'
           else 'wellness'
         end;
$$;

update public.partner_requests set desk = public.partner_desk(role, destination) where desk is null;
alter table public.partner_requests alter column desk set not null;
alter table public.partner_requests drop constraint if exists partner_requests_desk_check;
alter table public.partner_requests add constraint partner_requests_desk_check
  check (desk in ('study-india', 'study-abroad', 'agents', 'internships', 'mentoring', 'wellness'));
create index if not exists partner_requests_desk_idx on public.partner_requests (desk, status);

-- Who works a desk's partner requests: the desk's own section, or anyone who
-- sees every request ('portal-access'; has_section_access passes admins).
create or replace function public.works_partner_desk(p_desk text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select public.has_section_access('portal-access')
      or case p_desk
           when 'study-india' then public.has_section_access('study-india')
           when 'study-abroad' then public.works_enquiry_desk('study-abroad')
           when 'agents' then public.has_section_access('agents')
           when 'internships' then public.has_section_access('partner-leads')
           when 'mentoring' then public.has_section_access('mentors')
           when 'wellness' then public.has_section_access('wellness')
           else false
         end;
$$;
revoke execute on function public.works_partner_desk(text) from public, anon;
grant execute on function public.works_partner_desk(text) to authenticated;

-- What a partner is called, in the team's lists and emails.
create or replace function public.partner_role_label(p_role text, p_destination text)
returns text
language sql
immutable
as $$
  select case p_role
           when 'college' then case when p_destination = 'abroad' then 'College abroad' else 'College in India' end
           when 'consultant' then 'Education consultant'
           when 'mentor' then 'Mentor'
           when 'wellness' then 'Counsellor'
           when 'guidance' then 'Career guide'
           when 'internships' then 'Company'
           else 'Training institute'
         end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Sending one
-- ---------------------------------------------------------------------------
drop function if exists public.submit_partner_request(text, text, text, text, text, text);

create or replace function public.submit_partner_request(
  p_role text, p_name text, p_organisation text, p_email text, p_phone text, p_message text,
  p_destination text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_org   text := nullif(btrim(coalesce(p_organisation, '')), '');
  v_dest  text := case when p_role = 'college' then p_destination end;
  v_label text;
begin
  if p_role not in ('college', 'consultant', 'mentor', 'wellness', 'guidance', 'internships', 'institutions') then
    raise exception 'Choose how you would like to work with us.';
  end if;
  if p_role = 'college' and coalesce(v_dest, '') not in ('india', 'abroad') then
    raise exception 'Choose whether your college is in India or abroad.';
  end if;
  if length(btrim(coalesce(p_name, ''))) = 0 then
    raise exception 'Enter your name.';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Enter a valid email address.';
  end if;
  if p_role in ('college', 'consultant', 'internships', 'institutions') and v_org is null then
    raise exception 'Enter the name of your organisation.';
  end if;
  if length(btrim(coalesce(p_phone, ''))) < 7 then
    raise exception 'Enter a phone number, so the team can reach you.';
  end if;
  -- One open request per email and role: a second one just says it is with the team.
  if exists (select 1 from public.partner_requests r
              where lower(r.email) = v_email and r.role = p_role and r.status in ('new', 'contacted')) then
    raise exception 'We already have your request. The team will contact you soon.';
  end if;
  -- A light brake on repeated sending from one address.
  if (select count(*) from public.partner_requests r
       where lower(r.email) = v_email and r.created_at > now() - interval '1 day') >= 3 then
    raise exception 'We already have your requests. The team will contact you soon.';
  end if;

  insert into public.partner_requests (role, destination, desk, name, organisation, email, phone, message, user_id)
  values (p_role, v_dest, public.partner_desk(p_role, v_dest), btrim(p_name), v_org, v_email,
          nullif(btrim(p_phone), ''), nullif(btrim(coalesce(p_message, '')), ''), auth.uid());

  v_label := public.partner_role_label(p_role, v_dest);
  begin
    perform public.notify_email(
      format('New partner request: %s', coalesce(v_org, btrim(p_name))),
      public.notify_layout('Someone wants to partner with MySkills',
        public.notify_row('As', v_label)
        || public.notify_row('Desk', public.partner_desk(p_role, v_dest))
        || public.notify_row('Name', btrim(p_name))
        || coalesce(public.notify_row('Organisation', v_org), '')
        || public.notify_row('Email', v_email)
        || public.notify_row('Phone', btrim(p_phone))
        || coalesce(public.notify_row('Message', nullif(btrim(coalesce(p_message, '')), '')), ''),
        'Open partner requests', 'https://myskills.org.in/hq/partner-verification'));
  exception when others then
    null;
  end;
end;
$$;
revoke execute on function public.submit_partner_request(text, text, text, text, text, text, text) from public;
grant execute on function public.submit_partner_request(text, text, text, text, text, text, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. The team's list: each desk sees its own
-- ---------------------------------------------------------------------------
drop function if exists public.admin_partner_requests();

create or replace function public.admin_partner_requests()
returns table (
  id uuid, created_at timestamptz, updated_at timestamptz, role text, destination text, desk text,
  name text, organisation text, email text, phone text, message text, status text, team_note text,
  source text, handled_by_name text
)
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  if not (public.works_partner_desk('study-india') or public.works_partner_desk('study-abroad')
          or public.works_partner_desk('agents') or public.works_partner_desk('internships')
          or public.works_partner_desk('mentoring') or public.works_partner_desk('wellness')) then
    raise exception 'Not authorised.';
  end if;
  return query
  select r.id, r.created_at, r.updated_at, r.role, r.destination, r.desk, r.name, r.organisation, r.email,
         r.phone, r.message, r.status, r.team_note, r.source, coalesce(p.full_name, u.email::text)
    from public.partner_requests r
    left join public.profiles p on p.id = r.handled_by
    left join auth.users u on u.id = r.handled_by
   where public.works_partner_desk(r.desk)
   order by (r.status in ('new', 'contacted')) desc, r.created_at desc;
end;
$$;
revoke execute on function public.admin_partner_requests() from public, anon;
grant execute on function public.admin_partner_requests() to authenticated;

create or replace function public.admin_update_partner_request(p_id uuid, p_status text, p_note text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_desk text;
begin
  select desk into v_desk from public.partner_requests where id = p_id;
  if v_desk is null then
    raise exception 'That request no longer exists.';
  end if;
  if not public.works_partner_desk(v_desk) then
    raise exception 'Not authorised.';
  end if;
  if p_status not in ('new', 'contacted', 'partnered', 'declined') then
    raise exception 'Choose a stage.';
  end if;
  update public.partner_requests
     set status = p_status, team_note = nullif(btrim(coalesce(p_note, '')), ''),
         handled_by = auth.uid(), updated_at = now()
   where id = p_id;
end;
$$;
revoke execute on function public.admin_update_partner_request(uuid, text, text) from public, anon;
grant execute on function public.admin_update_partner_request(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. The Inbox: a new request waits in its desk's queue
--    (rewrites the live admin_inbox(): the old 'partner-request' branch, which
--    only 'portal-access' saw, becomes one kind per desk)
-- ---------------------------------------------------------------------------
do $$
declare
  d text := pg_get_functiondef('public.admin_inbox()'::regprocedure);
  branch text := $b$select case pq.desk when 'study-india' then 'partner-india' when 'study-abroad' then 'partner-abroad'
                      when 'agents' then 'partner-agents' when 'internships' then 'partner-internships'
                      when 'mentoring' then 'partner-mentoring' else 'partner-wellness' end,
         pq.id, coalesce(pq.organisation, pq.name),
         'Partner request · ' || public.partner_role_label(pq.role, pq.destination),
         pq.created_at
    from public.partner_requests pq
   where pq.status = 'new' and public.works_partner_desk(pq.desk)$b$;
begin
  if position('partner-wellness' in d) > 0 then
    return;
  end if;
  if position('select ''partner-request''' in d) > 0 then
    d := regexp_replace(d, $r$select 'partner-request'.*?has_section_access\('portal-access'\)$r$, branch);
  elsif position('order by 5 asc;' in d) > 0 then
    d := replace(d, 'order by 5 asc;', 'union all' || chr(10) || '  -- Someone asking to partner with MySkills, not yet contacted.' || chr(10)
                                       || '  ' || branch || chr(10) || chr(10) || '  order by 5 asc;');
  else
    raise exception 'admin_inbox() has a different shape than expected; nothing was changed.';
  end if;
  if position('partner-wellness' in d) = 0 then
    raise exception 'Could not add partner requests to admin_inbox(); nothing was changed.';
  end if;
  execute d;
end $$;

-- ---------------------------------------------------------------------------
-- 5. A role for the new Wellness & guidance desk, in Team & roles
-- ---------------------------------------------------------------------------
insert into public.staff_roles (name, description, sections) values
  ('Wellness & guidance desk', 'Counsellors, career guides and students'' private support requests', array['wellness'])
on conflict (name) do nothing;

-- Check: requests per desk; then inbox_routes_by_desk true and old_branch_left false.
select desk, status, count(*) from public.partner_requests group by 1, 2 order by 1, 2;
select position('partner-wellness' in pg_get_functiondef('public.admin_inbox()'::regprocedure)) > 0 as inbox_routes_by_desk,
       position('select ''partner-request''' in pg_get_functiondef('public.admin_inbox()'::regprocedure)) > 0 as old_branch_left;
