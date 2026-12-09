-- Enquiry routing by destination (Paul, 9 Dec 2026).
--
-- An agent's institution listing is now either in India or abroad. A student's
-- enquiry about it goes to the desk that handles that destination:
--   institution in India  -> Study in India desk ('study-india')
--   institution abroad    -> Study abroad desk ('study-abroad', or 'leads')
--   product               -> the agent and the Agents manager, as before
-- The Agents manager still sees every enquiry, and an agent still sees the
-- enquiries about their own listings; the desk is who follows it up.
--
-- Run after docs/supabase-agent-partners.sql and docs/supabase-study-in-india.sql.
-- Safe to run again.

-- ---------------------------------------------------------------------------
-- 1. Where a listing is, and which desk an enquiry goes to
-- ---------------------------------------------------------------------------
alter table public.agent_listings add column if not exists destination text;
alter table public.agent_listings drop constraint if exists agent_listings_destination_check;
alter table public.agent_listings add constraint agent_listings_destination_check
  check (destination is null or destination in ('india', 'abroad'));

-- Existing institutions: a best guess from the location; the team can change it.
update public.agent_listings
   set destination = case
         when coalesce(location, '') ~* '(india|keralam|kerala|karnataka|tamil nadu|maharashtra|telangana|andhra|delhi|bengaluru|bangalore|mumbai|chennai|kochi|cochin|calicut|kozhikode|thiruvananthapuram|trivandrum|hyderabad|pune|kolkata|mangalore|mangaluru|coimbatore|mysuru|mysore)'
           then 'india'
         else 'abroad'
       end
 where kind = 'institution' and destination is null;
update public.agent_listings set destination = null where kind = 'product' and destination is not null;

alter table public.agent_enquiries add column if not exists desk text not null default 'agents';
alter table public.agent_enquiries drop constraint if exists agent_enquiries_desk_check;
alter table public.agent_enquiries add constraint agent_enquiries_desk_check
  check (desk in ('agents', 'study-india', 'study-abroad'));

-- Existing enquiries follow their listing.
update public.agent_enquiries e
   set desk = case l.destination when 'india' then 'study-india' when 'abroad' then 'study-abroad' else 'agents' end
  from public.agent_listings l
 where l.id = e.listing_id and e.desk = 'agents' and l.kind = 'institution';

create or replace function public.enquiry_desk_of(p_destination text)
returns text
language sql
immutable
as $$
  select case p_destination when 'india' then 'study-india' when 'abroad' then 'study-abroad' else 'agents' end;
$$;

-- Whether the signed-in person works the desk an enquiry was routed to.
create or replace function public.works_enquiry_desk(p_desk text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select case p_desk
           when 'study-india' then public.has_section_access('study-india')
           when 'study-abroad' then public.has_section_access('study-abroad') or public.has_section_access('leads')
           else false
         end;
$$;
revoke execute on function public.works_enquiry_desk(text) from public, anon;
grant execute on function public.works_enquiry_desk(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Saving a listing: an institution needs its destination
-- ---------------------------------------------------------------------------
drop function if exists public.admin_save_agent_listing(uuid, uuid, text, text, text, text, text, text, text, text[], text, text, text, boolean);

create or replace function public.admin_save_agent_listing(
  p_id uuid, p_agent uuid, p_kind text, p_title text, p_provider text, p_category text, p_location text,
  p_summary text, p_details text, p_highlights text[], p_price text, p_link text, p_image text, p_published boolean,
  p_destination text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id    uuid := p_id;
  v_link  text := nullif(btrim(coalesce(p_link, '')), '');
  v_img   text := nullif(btrim(coalesce(p_image, '')), '');
  v_hl    text[];
  v_agent uuid := p_agent;
  v_dest  text := case when p_kind = 'institution' then p_destination end;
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
  if p_kind = 'institution' and coalesce(v_dest, '') not in ('india', 'abroad') then
    raise exception 'Choose whether the institution is in India or abroad.';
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
    insert into public.agent_listings (agent_id, kind, destination, title, provider, category, location, summary, details,
                                       highlights, price, link, image_url, published)
    values (v_agent, p_kind, v_dest, btrim(p_title), nullif(btrim(coalesce(p_provider, '')), ''),
            nullif(btrim(coalesce(p_category, '')), ''), nullif(btrim(coalesce(p_location, '')), ''),
            btrim(p_summary), nullif(btrim(coalesce(p_details, '')), ''), v_hl,
            nullif(btrim(coalesce(p_price, '')), ''), v_link, v_img, coalesce(p_published, false))
    returning agent_listings.id into v_id;
  else
    update public.agent_listings
       set kind = p_kind, destination = v_dest, title = btrim(p_title), provider = nullif(btrim(coalesce(p_provider, '')), ''),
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
revoke execute on function public.admin_save_agent_listing(uuid, uuid, text, text, text, text, text, text, text, text[], text, text, text, boolean, text) from public, anon;
grant execute on function public.admin_save_agent_listing(uuid, uuid, text, text, text, text, text, text, text, text[], text, text, text, boolean, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. A student's enquiry goes to the listing's desk
-- ---------------------------------------------------------------------------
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
  v_desk  text;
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

  v_desk := case when v_l.kind = 'institution' then public.enquiry_desk_of(v_l.destination) else 'agents' end;
  select coalesce(nullif(btrim(p.full_name), ''), 'A student') into v_name from public.profiles p where p.id = v_uid;
  select u.email::text into v_email from auth.users u where u.id = v_uid;

  insert into public.agent_enquiries (listing_id, listing_title, listing_kind, agent_id, student_id, name, email, phone, message, desk)
  values (v_l.id, v_l.title, v_l.kind, v_agent.id, v_uid, coalesce(v_name, 'A student'), coalesce(v_email, ''),
          btrim(p_phone), nullif(btrim(coalesce(p_message, '')), ''), v_desk);

  begin
    perform public.notify_email(
      format('Enquiry: %s about %s', coalesce(v_name, 'A student'), v_l.title),
      public.notify_layout('A student is interested in a listing',
        public.notify_row('Student', v_name)
        || public.notify_row('Email', v_email)
        || public.notify_row('Phone', btrim(p_phone))
        || public.notify_row('About', v_l.title)
        || public.notify_row('For', case v_desk when 'study-india' then 'Study in India desk'
                                                when 'study-abroad' then 'Study abroad desk'
                                                else 'Agents' end)
        || public.notify_row('Agent', v_agent.name)
        || coalesce(public.notify_row('Message', nullif(btrim(coalesce(p_message, '')), '')), ''),
        'Open enquiries',
        case v_desk when 'study-india' then 'https://myskills.org.in/admin/study-in-india'
                    when 'study-abroad' then 'https://myskills.org.in/admin/study-abroad'
                    else 'https://myskills.org.in/admin/agents' end));
  exception when others then
    null;
  end;
end;
$$;
revoke execute on function public.submit_agent_enquiry(uuid, text, text) from public, anon;
grant execute on function public.submit_agent_enquiry(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. The team: the desks see and update their enquiries
-- ---------------------------------------------------------------------------
drop function if exists public.admin_agent_enquiries();
create or replace function public.admin_agent_enquiries()
returns table (
  id uuid, created_at timestamptz, updated_at timestamptz, listing_id uuid, listing_title text, listing_kind text,
  desk text, agent_id uuid, agent_name text, agent_phone text, agent_email text,
  student_id uuid, name text, email text, phone text, message text, status text, team_note text, handled_by_name text
)
language plpgsql
security definer
set search_path = public
stable
as $$
#variable_conflict use_column
begin
  if not (public.has_section_access('agents') or public.has_section_access('agent-listings')
          or public.works_enquiry_desk('study-india') or public.works_enquiry_desk('study-abroad')) then
    raise exception 'Not authorised.';
  end if;
  return query
  select e.id, e.created_at, e.updated_at, e.listing_id, e.listing_title, e.listing_kind,
         e.desk, e.agent_id, a.name, a.phone, a.email,
         e.student_id, e.name, e.email, e.phone, e.message, e.status, e.team_note,
         coalesce(hp.full_name, hu.email::text)
    from public.agent_enquiries e
    left join public.agents a on a.id = e.agent_id
    left join public.profiles hp on hp.id = e.handled_by
    left join auth.users hu on hu.id = e.handled_by
   where public.agents_manager() or a.user_id = auth.uid() or public.works_enquiry_desk(e.desk)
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
declare
  v_agent uuid;
  v_desk  text;
begin
  select e.agent_id, e.desk into v_agent, v_desk from public.agent_enquiries e where e.id = p_id;
  if not found then
    raise exception 'That enquiry no longer exists.';
  end if;
  if not (public.can_manage_agent(v_agent) or public.works_enquiry_desk(v_desk)) then
    raise exception 'Not authorised.';
  end if;
  if p_status not in ('new', 'contacted', 'closed') then
    raise exception 'Choose a stage.';
  end if;
  update public.agent_enquiries
     set status = p_status, team_note = nullif(btrim(coalesce(p_note, '')), ''),
         handled_by = auth.uid(), updated_at = now()
   where id = p_id;
end;
$$;
revoke execute on function public.admin_update_agent_enquiry(uuid, text, text) from public, anon;
grant execute on function public.admin_update_agent_enquiry(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. The Inbox: a new enquiry waits with the desk it was routed to
-- ---------------------------------------------------------------------------
do $$
declare
  d   text := pg_get_functiondef('public.admin_inbox()'::regprocedure);
  v_old text := $o$  select 'agent-enquiry', ae.id, ae.name, ae.listing_title, ae.created_at
    from public.agent_enquiries ae
   where ae.status = 'new'
     and (public.has_section_access('agents')
          or exists (select 1 from public.agents ag where ag.id = ae.agent_id and ag.user_id = auth.uid()))$o$;
begin
  if position('india-enquiry' in d) > 0 then
    return;
  end if;
  if position(v_old in d) = 0 then
    raise exception 'admin_inbox() has a different shape than expected; nothing was changed.';
  end if;
  d := replace(d, v_old, $n$  select case ae.desk when 'study-india' then 'india-enquiry'
                    when 'study-abroad' then 'abroad-enquiry'
                    else 'agent-enquiry' end,
         ae.id, ae.name, ae.listing_title, ae.created_at
    from public.agent_enquiries ae
   where ae.status = 'new'
     and (case ae.desk
            when 'agents' then public.has_section_access('agents')
                 or exists (select 1 from public.agents ag where ag.id = ae.agent_id and ag.user_id = auth.uid())
            else public.works_enquiry_desk(ae.desk)
          end)$n$);
  execute d;
end $$;

-- Check: the columns exist, institutions have a destination, and the Inbox routes.
select (select count(*) from public.agent_listings where kind = 'institution' and destination is null) = 0 as listings_ready,
       (select count(*) from public.agent_enquiries) as enquiries,
       position('india-enquiry' in pg_get_functiondef('public.admin_inbox()'::regprocedure)) > 0 as inbox_routes;
