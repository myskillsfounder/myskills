-- Partner requests (Paul, 8 Dec 2026): partners no longer create Community
-- portal accounts. Everything is handled by the MySkills team; a mentor,
-- counsellor, career guide, company or institution sends a request to partner,
-- and the team follows it up. Only the team signs in to the portal.
--
-- Stage 1 of 3:
--   1 (this)  the request form replaces self sign-up; requests come to the team.
--   2         the team's tools in Admin for the work partners did in the portal.
--   3         the portal is switched off for anyone outside the team.
-- Partner accounts already verified keep working until stage 3.
--
-- What this does:
--   * partner_requests: who asked, as what, how to reach them, and where the
--     team has got to (new, contacted, partnered, declined) with a team note.
--     Nobody reads it but the team: there is no table access, only the
--     functions below.
--   * submit_partner_request(): anyone, signed in or not, sends a request.
--     The team is emailed (the notification address).
--   * The Inbox lists new requests (for the portal-access section).
--   * Sign-ups still waiting for verification are copied into partner
--     requests, and their portal request is closed with a note saying the
--     team will contact them. No email is sent for that.
--   * An account with no portal access can no longer file a portal request.
--
-- Run BEFORE deploying the site version with the request form. Safe to run
-- again. Depends on docs/supabase-portal-signup.sql, docs/supabase-admin-inbox.sql,
-- docs/supabase-staff-permissions.sql (has_section_access) and the notify_*
-- email helpers.

-- ---------------------------------------------------------------------------
-- The requests
-- ---------------------------------------------------------------------------
create table if not exists public.partner_requests (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  role         text not null check (role in ('mentor', 'wellness', 'guidance', 'internships', 'institutions')),
  name         text not null check (length(btrim(name)) between 1 and 120),
  organisation text check (length(organisation) <= 160),
  email        text not null check (length(email) <= 320 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone        text check (length(phone) <= 32),
  message      text check (length(message) <= 1000),
  status       text not null default 'new' check (status in ('new', 'contacted', 'partnered', 'declined')),
  -- The team's own note. Never shown to the person.
  team_note    text check (length(team_note) <= 2000),
  handled_by   uuid references auth.users (id),
  -- 'form', or 'portal sign-up' for someone who signed up before this.
  source       text not null default 'form',
  -- Set when they already have an account (a portal sign-up, or signed in).
  user_id      uuid references auth.users (id) on delete set null
);

create index if not exists partner_requests_status_idx on public.partner_requests (status, created_at);
create unique index if not exists partner_requests_one_open
  on public.partner_requests (lower(email), role) where status in ('new', 'contacted');

alter table public.partner_requests enable row level security;
revoke all on public.partner_requests from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Sending one
-- ---------------------------------------------------------------------------
create or replace function public.submit_partner_request(
  p_role text, p_name text, p_organisation text, p_email text, p_phone text, p_message text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_org   text := nullif(btrim(coalesce(p_organisation, '')), '');
  v_label text;
begin
  if p_role not in ('mentor', 'wellness', 'guidance', 'internships', 'institutions') then
    raise exception 'Choose how you would like to work with us.';
  end if;
  if length(btrim(coalesce(p_name, ''))) = 0 then
    raise exception 'Enter your name.';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Enter a valid email address.';
  end if;
  if p_role in ('internships', 'institutions') and v_org is null then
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

  insert into public.partner_requests (role, name, organisation, email, phone, message, user_id)
  values (p_role, btrim(p_name), v_org, v_email, nullif(btrim(p_phone), ''),
          nullif(btrim(coalesce(p_message, '')), ''), auth.uid());

  v_label := case p_role when 'mentor' then 'Mentor' when 'wellness' then 'Counsellor' when 'guidance' then 'Career guide'
                         when 'internships' then 'Company' else 'Institution' end;
  begin
    perform public.notify_email(
      format('New partner request: %s', coalesce(v_org, btrim(p_name))),
      public.notify_layout('Someone wants to partner with MySkills',
        public.notify_row('As', v_label)
        || public.notify_row('Name', btrim(p_name))
        || coalesce(public.notify_row('Organisation', v_org), '')
        || public.notify_row('Email', v_email)
        || public.notify_row('Phone', btrim(p_phone))
        || coalesce(public.notify_row('Message', nullif(btrim(coalesce(p_message, '')), '')), ''),
        'Open partner requests', 'https://myskills.org.in/admin/partner-verification'));
  exception when others then
    null;
  end;
end;
$$;
revoke execute on function public.submit_partner_request(text, text, text, text, text, text) from public;
grant execute on function public.submit_partner_request(text, text, text, text, text, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- The team's list, and moving one on
-- ---------------------------------------------------------------------------
create or replace function public.admin_partner_requests()
returns table (
  id uuid, created_at timestamptz, updated_at timestamptz, role text, name text, organisation text,
  email text, phone text, message text, status text, team_note text, source text, handled_by_name text
)
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  if not public.has_section_access('portal-access') then
    raise exception 'Not authorised.';
  end if;
  return query
  select r.id, r.created_at, r.updated_at, r.role, r.name, r.organisation, r.email, r.phone, r.message,
         r.status, r.team_note, r.source, coalesce(p.full_name, u.email::text)
    from public.partner_requests r
    left join public.profiles p on p.id = r.handled_by
    left join auth.users u on u.id = r.handled_by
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
begin
  if not public.has_section_access('portal-access') then
    raise exception 'Not authorised.';
  end if;
  if p_status not in ('new', 'contacted', 'partnered', 'declined') then
    raise exception 'Choose a stage.';
  end if;
  update public.partner_requests
     set status = p_status, team_note = nullif(btrim(coalesce(p_note, '')), ''),
         handled_by = auth.uid(), updated_at = now()
   where id = p_id;
  if not found then
    raise exception 'That request no longer exists.';
  end if;
end;
$$;
revoke execute on function public.admin_update_partner_request(uuid, text, text) from public, anon;
grant execute on function public.admin_update_partner_request(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Portal sign-ups still waiting: they become partner requests
-- ---------------------------------------------------------------------------
insert into public.partner_requests (created_at, role, name, organisation, email, phone, message, source, user_id)
select pr.created_at, pr.role,
       coalesce(nullif(btrim(p.full_name), ''), split_part(u.email::text, '@', 1)),
       pr.organisation, lower(u.email::text),
       pr.phone, pr.message, 'portal sign-up', pr.user_id
  from public.portal_requests pr
  join auth.users u on u.id = pr.user_id
  left join public.profiles p on p.id = pr.user_id
 where pr.status = 'pending'
   and not exists (select 1 from public.partner_requests x where x.user_id = pr.user_id and x.role = pr.role);

-- Shown to them in the portal (the note on a closed request). No email.
update public.portal_requests
   set status = 'rejected', reviewed_at = now(),
       note = 'MySkills now works with partners directly. The team has your request and will contact you.'
 where status = 'pending';

-- No new portal requests: an account without access is told to send a partner request.
create or replace function public.submit_portal_request(
  p_role text default null, p_organisation text default null, p_phone text default null, p_message text default null
)
returns text
language plpgsql
security definer
set search_path = public
as $$
begin
  raise exception 'MySkills now works with partners directly. Send a partner request at myskills.org.in/community-portal/signup and the team will contact you.';
end;
$$;

-- ---------------------------------------------------------------------------
-- The Inbox: new partner requests (rewrites the live admin_inbox()).
-- ---------------------------------------------------------------------------
do $$
declare
  d text := pg_get_functiondef('public.admin_inbox()'::regprocedure);
begin
  if position('partner-request' in d) > 0 then
    return;
  end if;
  if position('order by 5 asc;' in d) = 0 then
    raise exception 'admin_inbox() has a different shape than expected; nothing was changed.';
  end if;
  d := replace(d, 'order by 5 asc;', $p$union all
  -- Someone asking to partner with MySkills, not yet contacted.
  select 'partner-request', pq.id, coalesce(pq.organisation, pq.name),
         case pq.role when 'mentor' then 'Mentor' when 'wellness' then 'Counsellor' when 'guidance' then 'Career guide'
                      when 'internships' then 'Company' else 'Institution' end,
         pq.created_at
    from public.partner_requests pq
   where pq.status = 'new' and public.has_section_access('portal-access')

  order by 5 asc;$p$);
  execute d;
end $$;

-- Check: the requests, and whether the Inbox has them.
select status, source, count(*) from public.partner_requests group by 1, 2 order by 1, 2;
select position('partner-request' in pg_get_functiondef('public.admin_inbox()'::regprocedure)) > 0 as inbox_has_partner_requests;
