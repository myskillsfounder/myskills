-- Agents' academies go to the Academies & institutions desk (audit, 11 Dec 2026).
--
-- An agent's institution was either "In India" (Study in India desk) or
-- "Abroad" (Study abroad desk), so a student asking about an academy or
-- training institute landed on Study in India, not on the desk that handles
-- academies. Now a listing can also be "Academy in India", and enquiries about
-- it go to the Academies & institutions desk: its Leads, its Inbox and the
-- alert email.
--
-- Existing listings aren't guessed: change an academy to "Academy in India"
-- under Agents, then run this again, and its open enquiries move to the
-- academies desk too. Check 2 at the end lists the institutions in India.
--
-- RUN THIS BEFORE THE DEPLOY: the new choice is refused until it is. Safe to
-- re-run. Depends on: supabase-enquiry-routing.sql, supabase-desk-crm.sql,
-- supabase-institutions-desk.sql, supabase-inbox-follows-leads.sql.

-- 1. The new destination and desk.
alter table public.agent_listings drop constraint if exists agent_listings_destination_check;
alter table public.agent_listings add constraint agent_listings_destination_check
  check (destination is null or destination in ('india', 'abroad', 'academy'));

alter table public.agent_enquiries drop constraint if exists agent_enquiries_desk_check;
alter table public.agent_enquiries add constraint agent_enquiries_desk_check
  check (desk in ('agents', 'study-india', 'study-abroad', 'institutions'));

create or replace function public.enquiry_desk_of(p_destination text)
returns text
language sql
immutable
as $$
  select case p_destination when 'india' then 'study-india' when 'abroad' then 'study-abroad'
                            when 'academy' then 'institutions' else 'agents' end;
$$;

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
           when 'institutions' then public.has_section_access('institution-partners') or public.has_section_access('demo-requests')
           else false
         end;
$$;
revoke execute on function public.works_enquiry_desk(text) from public, anon;
grant execute on function public.works_enquiry_desk(text) to authenticated;

-- 2. Open enquiries about academies move to the academies desk.
update public.agent_enquiries e
   set desk = 'institutions'
  from public.agent_listings l
 where l.id = e.listing_id and l.kind = 'institution' and l.destination = 'academy'
   and e.desk = 'study-india' and e.status in ('new', 'contacted');

-- 3. Functions that name the desks: patched in place.
do $do$
declare
  d text;
  n text;
begin
  perform set_config('check_function_bodies', 'off', true);

  -- Saving a listing accepts "academy".
  d := pg_get_functiondef('public.admin_save_agent_listing(uuid, uuid, text, text, text, text, text, text, text, text[], text, text, text, boolean, text)'::regprocedure);
  if position($q$('india', 'abroad', 'academy')$q$ in d) = 0 then
    n := replace(replace(d,
           $q$not in ('india', 'abroad')$q$, $q$not in ('india', 'abroad', 'academy')$q$),
           'Choose whether the institution is in India or abroad.',
           'Choose whether the institution is in India, abroad, or an academy in India.');
    if n = d then
      raise exception 'admin_save_agent_listing: not the expected version; run supabase-enquiry-routing.sql first. Nothing was changed.';
    end if;
    execute n;
  end if;

  -- The alert email names the desk and links to Leads.
  d := pg_get_functiondef('public.submit_agent_enquiry(uuid, text, text)'::regprocedure);
  if position('Academies & institutions desk' in d) = 0 then
    n := replace(replace(d,
           $q$when 'study-abroad' then 'Study abroad desk'$q$,
           $q$when 'study-abroad' then 'Study abroad desk'
                                                when 'institutions' then 'Academies & institutions desk'$q$),
           $q$when 'study-abroad' then 'https://myskills.org.in/hq/study-abroad'$q$,
           $q$when 'study-abroad' then 'https://myskills.org.in/hq/study-abroad'
                    when 'institutions' then 'https://myskills.org.in/hq/crm'$q$);
    if position('Academies & institutions desk' in n) = 0 or position('/hq/crm' in n) = 0 then
      raise exception 'submit_agent_enquiry: not the expected version; nothing was changed.';
    end if;
    execute n;
  end if;

  -- The academies desk can read and update its enquiries.
  d := pg_get_functiondef('public.admin_agent_enquiries()'::regprocedure);
  if position($q$works_enquiry_desk('institutions')$q$ in d) = 0 then
    n := replace(d, $q$or public.works_enquiry_desk('study-abroad')) then$q$,
                    $q$or public.works_enquiry_desk('study-abroad')
          or public.works_enquiry_desk('institutions')) then$q$);
    if n = d then
      raise exception 'admin_agent_enquiries: not the expected version; nothing was changed.';
    end if;
    execute n;
  end if;

  -- The Inbox: a new academy enquiry is its own kind, for the academies desk.
  d := pg_get_functiondef('public.admin_inbox()'::regprocedure);
  if position('academy-enquiry' in d) = 0 then
    n := regexp_replace(d, $r$(when 'study-abroad' then 'abroad-enquiry')$r$,
                        E'\\1\n                    when ''institutions'' then ''academy-enquiry''');
    if n = d then
      raise exception 'admin_inbox: couldn''t find the enquiry kinds; nothing was changed.';
    end if;
    execute n;
  end if;
end
$do$;

-- 4. A worked academy enquiry leaves the Inbox, like the others.
create or replace function public.crm_inbox_worked(p_kind text, p_ref uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.crm_leads c
     where c.ref = p_ref
       and c.kind = case p_kind
                      when 'india-enquiry' then 'agent-enquiry'
                      when 'abroad-enquiry' then 'agent-enquiry'
                      when 'academy-enquiry' then 'agent-enquiry'
                      else p_kind end
       and c.stage <> 'new');
$$;
revoke execute on function public.crm_inbox_worked(text, uuid) from public, anon, authenticated;

notify pgrst, 'reload schema';

-- Check 1: true everywhere means it's all in.
select position('academy-enquiry' in pg_get_functiondef('public.admin_inbox()'::regprocedure)) > 0 as inbox,
       position('Academies & institutions desk' in pg_get_functiondef('public.submit_agent_enquiry(uuid, text, text)'::regprocedure)) > 0 as alert_email,
       public.enquiry_desk_of('academy') = 'institutions' as routing;

-- Check 2: agents' institutions in India. Any that is an academy or training
-- institute: open it under Agents, choose "Academy in India", and run this again.
select l.title, l.category, l.location, l.destination,
       (select count(*) from public.agent_enquiries e where e.listing_id = l.id and e.status in ('new', 'contacted')) as open_enquiries
  from public.agent_listings l
 where l.kind = 'institution' and l.destination in ('india', 'academy')
 order by l.destination, l.title;
