-- Agents (Paul, 9 Dec 2026): a new kind of partner who represents several
-- institutions (colleges, universities, in India or abroad) and products
-- (courses, test prep, software, devices and so on).
--
-- Decided with Paul:
--   * An agent is part of the internal team (9 Dec 2026): they sign in to
--     Admin with their own @myskills.org.in account and manage their own
--     listings and the enquiries about them. They see nothing else.
--   * Whoever has the 'agents' section (the managers) adds each agent, links
--     their login, and sees every agent, listing and enquiry.
--   * Students see the listings on Community > Institutions & products, as
--     MySkills offers: the agent's name and contact details are never shown.
--   * A student taps Enquire: the enquiry comes to the agent and the managers
--     (Inbox), and the team is emailed.
--
-- What this does:
--   1. Two staff sections: 'agents' (the managers: every agent) and
--      'agent-listings' (an agent: only the agents linked to their login).
--      Linking an agent's login grants them 'agent-listings'; unlinking takes
--      it away again.
--   2. agents, agent_listings, agent_enquiries. No table access for anyone:
--      only the functions below. Students read published listings of active
--      agents through public_agent_listings(), which leaves the agent out.
--   3. The Inbox lists new enquiries, to the managers and to the agent.
--
-- Run BEFORE deploying the site version with Agents. Safe to run again.
-- Depends on docs/supabase-staff-permissions.sql, docs/supabase-course-engine.sql
-- (staff_sections_all),
-- docs/supabase-admin-inbox.sql and the notify_* email helpers.

-- ---------------------------------------------------------------------------
-- 1. The 'agents' and 'agent-listings' staff sections
-- ---------------------------------------------------------------------------
alter table public.staff_permissions drop constraint if exists staff_permissions_section_check;
alter table public.staff_permissions add constraint staff_permissions_section_check
  check (section in (
    'users', 'assessment', 'certificates', 'feedback',
    'mentors', 'institution-partners', 'demo-requests', 'blog', 'ads', 'wellness',
    'verification', 'mentor-reviews',
    'overview', 'portal-access', 'partner-leads', 'leads', 'programmes', 'agents', 'agent-listings'
  ));

create or replace function public.staff_sections_all()
returns text[]
language sql
immutable
as $$
  select array[
    'overview', 'users', 'verification', 'mentor-reviews', 'certificates', 'assessment', 'programmes',
    'partner-leads', 'portal-access', 'mentors', 'wellness', 'institution-partners',
    'demo-requests', 'leads', 'agents', 'agent-listings', 'blog', 'ads', 'feedback'
  ]::text[];
$$;

-- The functions that list the sections themselves: both added, each
-- otherwise exactly as it is live (the way 'programmes' was added).
do $$
declare
  f record;
  d text;
  n text;
begin
  for f in
    select p.oid from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
     where ns.nspname = 'public' and p.proname in ('my_staff_sections', 'admin_set_staff_access')
  loop
    d := pg_get_functiondef(f.oid);
    if d not like '%''programmes'', ''agents''%' then
      n := replace(d, '''leads'', ''programmes''', '''leads'', ''programmes'', ''agents'', ''agent-listings''');
      if n <> d then
        execute n;
      end if;
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 2. Agents, their listings, and students' enquiries
-- ---------------------------------------------------------------------------
create table if not exists public.agents (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  name         text not null check (length(btrim(name)) between 2 and 120),
  organisation text check (length(organisation) <= 160),
  email        text check (length(email) <= 320),
  phone        text check (length(phone) <= 32),
  city         text check (length(city) <= 80),
  -- The team's own notes: terms, commission, who to call. Never shown to students.
  team_note    text check (length(team_note) <= 2000),
  -- paused: their listings are hidden from students.
  status       text not null default 'active' check (status in ('active', 'paused')),
  created_by   uuid references auth.users (id) on delete set null,
  -- The agent's own team login (@myskills.org.in), if they manage their listings.
  user_id      uuid references auth.users (id) on delete set null
);
alter table public.agents add column if not exists user_id uuid references auth.users (id) on delete set null;
create index if not exists agents_user_idx on public.agents (user_id);

create table if not exists public.agent_listings (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  agent_id    uuid not null references public.agents (id) on delete cascade,
  kind        text not null check (kind in ('institution', 'product')),
  -- The institution's name, or the product's.
  title       text not null check (length(btrim(title)) between 2 and 140),
  -- Who makes the product, or the university an institution belongs to.
  provider    text check (length(provider) <= 140),
  -- "University", "Engineering college", "Test prep", "Laptop"...
  category    text check (length(category) <= 60),
  -- A city and/or country.
  location    text check (length(location) <= 100),
  summary     text not null check (length(btrim(summary)) between 10 and 240),
  details     text check (length(details) <= 3000),
  highlights  text[] not null default '{}',
  -- As the team writes it: "From ₹45,000 a year", "₹1,999".
  price       text check (length(price) <= 80),
  link        text check (link is null or link ~* '^https://'),
  image_url   text check (image_url is null or image_url ~* '^https://'),
  published   boolean not null default false,
  sort_order  int not null default 0
);
create index if not exists agent_listings_agent_idx on public.agent_listings (agent_id);

create table if not exists public.agent_enquiries (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  listing_id    uuid references public.agent_listings (id) on delete set null,
  -- Kept in case the listing is removed later.
  listing_title text not null,
  listing_kind  text not null,
  agent_id      uuid references public.agents (id) on delete set null,
  student_id    uuid references public.profiles (id) on delete set null,
  name          text not null,
  email         text not null,
  phone         text check (length(phone) <= 32),
  message       text check (length(message) <= 1000),
  status        text not null default 'new' check (status in ('new', 'contacted', 'closed')),
  team_note     text check (length(team_note) <= 2000),
  handled_by    uuid references auth.users (id) on delete set null
);
create index if not exists agent_enquiries_status_idx on public.agent_enquiries (status, created_at);

alter table public.agents enable row level security;
alter table public.agent_listings enable row level security;
alter table public.agent_enquiries enable row level security;
revoke all on public.agents, public.agent_listings, public.agent_enquiries from anon, authenticated;

-- A manager (every agent), or the agent themselves (only their own).
create or replace function public.agents_manager()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select public.has_section_access('agents');
$$;

create or replace function public.can_manage_agent(p_agent uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select public.has_section_access('agents')
      or (public.has_section_access('agent-listings')
          and exists (select 1 from public.agents a where a.id = p_agent and a.user_id = auth.uid()));
$$;
revoke execute on function public.agents_manager() from public, anon;
revoke execute on function public.can_manage_agent(uuid) from public, anon;
grant execute on function public.agents_manager() to authenticated;
grant execute on function public.can_manage_agent(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Students: the listings, and enquiring
-- ---------------------------------------------------------------------------
create or replace function public.public_agent_listings()
returns table (
  id uuid, kind text, title text, provider text, category text, location text, summary text,
  details text, highlights text[], price text, link text, image_url text
)
language sql
security definer
set search_path = public
stable
as $$
  select l.id, l.kind, l.title, l.provider, l.category, l.location, l.summary,
         l.details, l.highlights, l.price, l.link, l.image_url
    from public.agent_listings l
    join public.agents a on a.id = l.agent_id
   where l.published and a.status = 'active'
   order by l.sort_order, l.created_at desc;
$$;
revoke execute on function public.public_agent_listings() from public;
grant execute on function public.public_agent_listings() to anon, authenticated;

-- The listings this student has an open enquiry on, so the page can say so.
create or replace function public.my_agent_enquiries()
returns setof uuid
language sql
security definer
set search_path = public
stable
as $$
  select e.listing_id from public.agent_enquiries e
   where e.student_id = auth.uid() and e.status in ('new', 'contacted') and e.listing_id is not null;
$$;
revoke execute on function public.my_agent_enquiries() from public, anon;
grant execute on function public.my_agent_enquiries() to authenticated;

create or replace function public.submit_agent_enquiry(p_listing uuid, p_phone text, p_message text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid   uuid := auth.uid();
  v_l     public.agent_listings%rowtype;
  v_agent public.agents%rowtype;
  v_name  text;
  v_email text;
begin
  if v_uid is null then
    raise exception 'Sign in to send an enquiry.';
  end if;
  select * into v_l from public.agent_listings where id = p_listing and published;
  if not found then
    raise exception 'That listing is no longer available.';
  end if;
  select * into v_agent from public.agents where id = v_l.agent_id and status = 'active';
  if not found then
    raise exception 'That listing is no longer available.';
  end if;
  if length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) < 7 then
    raise exception 'Enter a phone number, so the team can call you.';
  end if;
  if length(coalesce(p_message, '')) > 1000 then
    raise exception 'Keep the message under 1000 characters.';
  end if;
  if exists (select 1 from public.agent_enquiries e
              where e.student_id = v_uid and e.listing_id = p_listing and e.status in ('new', 'contacted')) then
    raise exception 'You have already asked about this. The team will contact you soon.';
  end if;
  if (select count(*) from public.agent_enquiries e
       where e.student_id = v_uid and e.created_at > now() - interval '1 day') >= 10 then
    raise exception 'You have sent a lot of enquiries today. The team will contact you about those first.';
  end if;

  select coalesce(nullif(btrim(p.full_name), ''), 'A student') into v_name from public.profiles p where p.id = v_uid;
  select u.email::text into v_email from auth.users u where u.id = v_uid;

  insert into public.agent_enquiries (listing_id, listing_title, listing_kind, agent_id, student_id, name, email, phone, message)
  values (v_l.id, v_l.title, v_l.kind, v_agent.id, v_uid, coalesce(v_name, 'A student'), coalesce(v_email, ''),
          btrim(p_phone), nullif(btrim(coalesce(p_message, '')), ''));

  begin
    perform public.notify_email(
      format('Enquiry: %s about %s', coalesce(v_name, 'A student'), v_l.title),
      public.notify_layout('A student is interested in a listing',
        public.notify_row('Student', v_name)
        || public.notify_row('Email', v_email)
        || public.notify_row('Phone', btrim(p_phone))
        || public.notify_row('About', v_l.title)
        || public.notify_row('Agent', v_agent.name)
        || coalesce(public.notify_row('Message', nullif(btrim(coalesce(p_message, '')), '')), ''),
        'Open enquiries', 'https://myskills.org.in/admin/agents'));
  exception when others then
    null;
  end;
end;
$$;
revoke execute on function public.submit_agent_enquiry(uuid, text, text) from public, anon;
grant execute on function public.submit_agent_enquiry(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- The team
-- ---------------------------------------------------------------------------
drop function if exists public.admin_agents();
create or replace function public.admin_agents()
returns table (
  id uuid, created_at timestamptz, name text, organisation text, email text, phone text, city text,
  team_note text, status text, listings int, published int, open_enquiries int, login_email text
)
language plpgsql
security definer
set search_path = public
stable
as $$
#variable_conflict use_column
begin
  if not (public.has_section_access('agents') or public.has_section_access('agent-listings')) then
    raise exception 'Not authorised.';
  end if;
  return query
  select a.id, a.created_at, a.name, a.organisation, a.email, a.phone, a.city,
         -- The managers' note (terms, commission) is theirs alone.
         case when public.agents_manager() then a.team_note end,
         a.status,
         (select count(*)::int from public.agent_listings l where l.agent_id = a.id),
         (select count(*)::int from public.agent_listings l where l.agent_id = a.id and l.published),
         (select count(*)::int from public.agent_enquiries e where e.agent_id = a.id and e.status in ('new', 'contacted')),
         u.email::text
    from public.agents a
    left join auth.users u on u.id = a.user_id
   where public.agents_manager() or a.user_id = auth.uid()
   order by (a.status = 'active') desc, a.name;
end;
$$;
revoke execute on function public.admin_agents() from public, anon;
grant execute on function public.admin_agents() to authenticated;

drop function if exists public.admin_save_agent(uuid, text, text, text, text, text, text, text);
create or replace function public.admin_save_agent(
  p_id uuid, p_name text, p_organisation text, p_email text, p_phone text, p_city text, p_note text, p_status text,
  p_login text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id    uuid := p_id;
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_login text := nullif(lower(btrim(coalesce(p_login, ''))), '');
  v_user  uuid;
  v_old   uuid;
begin
  if not public.has_section_access('agents') then
    raise exception 'Not authorised.';
  end if;
  if length(btrim(coalesce(p_name, ''))) < 2 then
    raise exception 'Enter the agent''s name.';
  end if;
  if v_email is not null and v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Enter a valid email address, or leave it empty.';
  end if;
  if coalesce(p_status, 'active') not in ('active', 'paused') then
    raise exception 'Choose active or paused.';
  end if;
  if v_login is not null then
    if v_login not like '%@myskills.org.in' then
      raise exception 'The agent''s login must be their @myskills.org.in email.';
    end if;
    select u.id into v_user from auth.users u where lower(u.email) = v_login;
    if v_user is null then
      raise exception 'Nobody has signed in with % yet. Ask them to sign in once with Google, then try again.', v_login;
    end if;
  end if;

  if v_id is not null then
    select a.user_id into v_old from public.agents a where a.id = v_id;
  end if;

  if v_id is null then
    insert into public.agents (name, organisation, email, phone, city, team_note, status, created_by)
    values (btrim(p_name), nullif(btrim(coalesce(p_organisation, '')), ''), v_email,
            nullif(btrim(coalesce(p_phone, '')), ''), nullif(btrim(coalesce(p_city, '')), ''),
            nullif(btrim(coalesce(p_note, '')), ''), coalesce(p_status, 'active'), auth.uid())
    returning agents.id into v_id;
    update public.agents set user_id = v_user where id = v_id;
  else
    update public.agents
       set name = btrim(p_name), organisation = nullif(btrim(coalesce(p_organisation, '')), ''), email = v_email,
           phone = nullif(btrim(coalesce(p_phone, '')), ''), city = nullif(btrim(coalesce(p_city, '')), ''),
           team_note = nullif(btrim(coalesce(p_note, '')), ''), status = coalesce(p_status, 'active'),
           user_id = v_user, updated_at = now()
     where id = v_id;
    if not found then
      raise exception 'That agent no longer exists.';
    end if;
  end if;

  -- Their own access follows the link: given when linked, taken away when
  -- they no longer manage any agent.
  if v_user is not null then
    insert into public.staff_permissions (user_id, section) values (v_user, 'agent-listings')
    on conflict (user_id, section) do nothing;
  end if;
  if v_old is not null and v_old is distinct from v_user
     and not exists (select 1 from public.agents a where a.user_id = v_old) then
    delete from public.staff_permissions where user_id = v_old and section = 'agent-listings';
  end if;
  return v_id;
end;
$$;
revoke execute on function public.admin_save_agent(uuid, text, text, text, text, text, text, text, text) from public, anon;
grant execute on function public.admin_save_agent(uuid, text, text, text, text, text, text, text, text) to authenticated;

create or replace function public.admin_agent_listings(p_agent uuid)
returns setof public.agent_listings
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  if not public.can_manage_agent(p_agent) then
    raise exception 'Not authorised.';
  end if;
  return query select * from public.agent_listings l where l.agent_id = p_agent order by l.sort_order, l.created_at desc;
end;
$$;
revoke execute on function public.admin_agent_listings(uuid) from public, anon;
grant execute on function public.admin_agent_listings(uuid) to authenticated;

create or replace function public.admin_save_agent_listing(
  p_id uuid, p_agent uuid, p_kind text, p_title text, p_provider text, p_category text, p_location text,
  p_summary text, p_details text, p_highlights text[], p_price text, p_link text, p_image text, p_published boolean
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id   uuid := p_id;
  v_link text := nullif(btrim(coalesce(p_link, '')), '');
  v_img  text := nullif(btrim(coalesce(p_image, '')), '');
  v_hl   text[];
  v_agent uuid := p_agent;
begin
  -- An existing listing stays with its agent, whatever is passed.
  if v_id is not null then
    select l.agent_id into v_agent from public.agent_listings l where l.id = v_id;
    if not found then
      raise exception 'That listing no longer exists.';
    end if;
  end if;
  if not public.can_manage_agent(v_agent) then
    raise exception 'Not authorised.';
  end if;
  if p_kind not in ('institution', 'product') then
    raise exception 'Choose institution or product.';
  end if;
  if length(btrim(coalesce(p_title, ''))) < 2 then
    raise exception 'Enter the name.';
  end if;
  if length(btrim(coalesce(p_summary, ''))) not between 10 and 240 then
    raise exception 'The short description should be 10 to 240 characters.';
  end if;
  if v_link is not null and v_link !~* '^https://' then
    raise exception 'The website link should start with https://';
  end if;
  if v_img is not null and v_img !~* '^https://' then
    raise exception 'The image link should start with https://';
  end if;
  select coalesce(array_agg(btrim(h) order by o), '{}') into v_hl
    from unnest(coalesce(p_highlights, '{}')) with ordinality as t(h, o)
   where btrim(h) <> '';
  v_hl := v_hl[1:6];

  if v_id is null then
    if not exists (select 1 from public.agents where id = v_agent) then
      raise exception 'That agent no longer exists.';
    end if;
    insert into public.agent_listings (agent_id, kind, title, provider, category, location, summary, details,
                                       highlights, price, link, image_url, published)
    values (v_agent, p_kind, btrim(p_title), nullif(btrim(coalesce(p_provider, '')), ''),
            nullif(btrim(coalesce(p_category, '')), ''), nullif(btrim(coalesce(p_location, '')), ''),
            btrim(p_summary), nullif(btrim(coalesce(p_details, '')), ''), v_hl,
            nullif(btrim(coalesce(p_price, '')), ''), v_link, v_img, coalesce(p_published, false))
    returning agent_listings.id into v_id;
  else
    update public.agent_listings
       set kind = p_kind, title = btrim(p_title), provider = nullif(btrim(coalesce(p_provider, '')), ''),
           category = nullif(btrim(coalesce(p_category, '')), ''), location = nullif(btrim(coalesce(p_location, '')), ''),
           summary = btrim(p_summary), details = nullif(btrim(coalesce(p_details, '')), ''), highlights = v_hl,
           price = nullif(btrim(coalesce(p_price, '')), ''), link = v_link, image_url = v_img,
           published = coalesce(p_published, false), updated_at = now()
     where id = v_id;
    if not found then
      raise exception 'That listing no longer exists.';
    end if;
  end if;
  return v_id;
end;
$$;
revoke execute on function public.admin_save_agent_listing(uuid, uuid, text, text, text, text, text, text, text, text[], text, text, text, boolean) from public, anon;
grant execute on function public.admin_save_agent_listing(uuid, uuid, text, text, text, text, text, text, text, text[], text, text, text, boolean) to authenticated;

create or replace function public.admin_delete_agent_listing(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.can_manage_agent((select l.agent_id from public.agent_listings l where l.id = p_id)) then
    raise exception 'Not authorised.';
  end if;
  delete from public.agent_listings where id = p_id;
end;
$$;
revoke execute on function public.admin_delete_agent_listing(uuid) from public, anon;
grant execute on function public.admin_delete_agent_listing(uuid) to authenticated;

create or replace function public.admin_agent_enquiries()
returns table (
  id uuid, created_at timestamptz, updated_at timestamptz, listing_id uuid, listing_title text, listing_kind text,
  agent_id uuid, agent_name text, agent_phone text, agent_email text,
  student_id uuid, name text, email text, phone text, message text, status text, team_note text, handled_by_name text
)
language plpgsql
security definer
set search_path = public
stable
as $$
#variable_conflict use_column
begin
  if not (public.has_section_access('agents') or public.has_section_access('agent-listings')) then
    raise exception 'Not authorised.';
  end if;
  return query
  select e.id, e.created_at, e.updated_at, e.listing_id, e.listing_title, e.listing_kind,
         e.agent_id, a.name, a.phone, a.email,
         e.student_id, e.name, e.email, e.phone, e.message, e.status, e.team_note,
         coalesce(hp.full_name, hu.email::text)
    from public.agent_enquiries e
    left join public.agents a on a.id = e.agent_id
    left join public.profiles hp on hp.id = e.handled_by
    left join auth.users hu on hu.id = e.handled_by
   where public.agents_manager() or a.user_id = auth.uid()
   order by (e.status in ('new', 'contacted')) desc, e.created_at desc;
end;
$$;
revoke execute on function public.admin_agent_enquiries() from public, anon;
grant execute on function public.admin_agent_enquiries() to authenticated;

create or replace function public.admin_update_agent_enquiry(p_id uuid, p_status text, p_note text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.can_manage_agent((select e.agent_id from public.agent_enquiries e where e.id = p_id)) then
    raise exception 'Not authorised.';
  end if;
  if p_status not in ('new', 'contacted', 'closed') then
    raise exception 'Choose a stage.';
  end if;
  update public.agent_enquiries
     set status = p_status, team_note = nullif(btrim(coalesce(p_note, '')), ''),
         handled_by = auth.uid(), updated_at = now()
   where id = p_id;
  if not found then
    raise exception 'That enquiry no longer exists.';
  end if;
end;
$$;
revoke execute on function public.admin_update_agent_enquiry(uuid, text, text) from public, anon;
grant execute on function public.admin_update_agent_enquiry(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. The Inbox: new enquiries, to the managers and to the agent
-- ---------------------------------------------------------------------------
do $$
declare
  d text := pg_get_functiondef('public.admin_inbox()'::regprocedure);
  changed boolean := false;
begin
  if position('agent-enquiry' in d) = 0 then
    if position('order by 5 asc;' in d) = 0 then
      raise exception 'admin_inbox() has a different shape than expected; nothing was changed.';
    end if;
    d := replace(d, 'order by 5 asc;', $p$union all
  -- A student asking about an agent's institution or product, not yet contacted.
  select 'agent-enquiry', ae.id, ae.name, ae.listing_title, ae.created_at
    from public.agent_enquiries ae
   where ae.status = 'new'
     and (public.has_section_access('agents')
          or exists (select 1 from public.agents ag where ag.id = ae.agent_id and ag.user_id = auth.uid()))

  order by 5 asc;$p$);
    changed := true;
  end if;
  if changed then
    execute d;
  end if;
end $$;

-- Check: the section is grantable, the tables exist, and the Inbox has enquiries.
select 'agent-listings' = any (public.staff_sections_all()) as sections_ready,
       (select count(*) from public.agents) as agents,
       (select count(*) from public.agent_listings) as listings,
       position('agent-enquiry' in pg_get_functiondef('public.admin_inbox()'::regprocedure)) > 0 as inbox_has_enquiries;
