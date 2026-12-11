-- Agents removed; every desk has an owner who owns its leads (Paul, 11 Dec 2026).
--
-- 1. Agents are gone from HQ and the student site: the Agents desk, agents'
--    logins, their listings, the students' Listings page, and enquiries about
--    listings (in Leads and the Inbox). Their data is KEPT in the database
--    (agents, agent_listings, agent_enquiries); nothing reads it any more.
--    Team members lose the 'agents' and 'agent-listings' sections.
--
-- 2. Every lead already has a desk. Now every desk has an owner, one team
--    member the super admin picks in Leads, and that person owns every lead
--    on the desk, old and new. Changing a desk's owner moves all its leads to
--    the new owner. A lead's owner can't be changed on its own any more.
--
-- RUN THIS BEFORE THE DEPLOY: the new Leads page asks for desk owners. Safe
-- to re-run. Depends on: supabase-desk-crm.sql, supabase-agent-partners.sql,
-- supabase-enquiry-routing.sql.

-- ---------------------------------------------------------------------------
-- 1. Agents
-- ---------------------------------------------------------------------------
do $do$
declare
  f record;
  d text;
  n text;
begin
  perform set_config('check_function_bodies', 'off', true);

  -- Leads: enquiries about listings no longer come in.
  d := pg_get_functiondef('public.crm_source_leads()'::regprocedure);
  if position('agent_enquiries e where false' in d) = 0 and position('agent_enquiries e' in d) > 0 then
    n := regexp_replace(d, $r$from public\.agent_enquiries e(\s)$r$, 'from public.agent_enquiries e where false\1');
    if n = d then
      raise exception 'crm_source_leads: couldn''t find the agent enquiries; nothing was changed.';
    end if;
    execute n;
  end if;

  -- The Inbox: nor here.
  d := pg_get_functiondef('public.admin_inbox()'::regprocedure);
  if position('agent_enquiries ae' in d) > 0 and position('where false and ae.status' in d) = 0 then
    n := regexp_replace(d, $r$(from public\.agent_enquiries ae\s+)where ae\.status = 'new'$r$, '\1where false and ae.status = ''new''');
    if n = d then
      raise exception 'admin_inbox: couldn''t find the agent enquiries; nothing was changed.';
    end if;
    execute n;
  end if;

  -- Nobody can call the agents' functions any more (students or team).
  for f in
    select p.oid::regprocedure as fn from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
     where ns.nspname = 'public'
       and p.proname in ('admin_agent_enquiries', 'admin_agent_listings', 'admin_agents', 'admin_delete_agent_listing',
                         'admin_save_agent', 'admin_save_agent_listing', 'admin_update_agent_enquiry',
                         'my_agent_enquiries', 'public_agent_listings', 'submit_agent_enquiry')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.fn);
  end loop;
end
$do$;

delete from public.staff_permissions where section in ('agents', 'agent-listings');

-- ---------------------------------------------------------------------------
-- 2. Desk owners
-- ---------------------------------------------------------------------------
create table if not exists public.crm_desk_owners (
  desk       text primary key
               check (desk in ('study-india', 'institutions', 'study-abroad', 'internships', 'mentoring', 'wellness')),
  user_id    uuid not null references auth.users (id) on delete cascade,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
alter table public.crm_desk_owners enable row level security;

-- The owner of each desk (super admin only).
create or replace function public.crm_desk_owners_list()
returns table (desk text, user_id uuid, name text)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Only the super admin sets desk owners.';
  end if;
  return query
    select o.desk, o.user_id, coalesce(nullif(btrim(p.full_name), ''), u.email::text)
      from public.crm_desk_owners o
      join auth.users u on u.id = o.user_id
      left join public.profiles p on p.id = o.user_id;
end;
$$;

-- Set (or clear, with null) a desk's owner. They must be on the desk.
create or replace function public.crm_set_desk_owner(p_desk text, p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Only the super admin sets desk owners.';
  end if;
  if p_desk not in ('study-india', 'institutions', 'study-abroad', 'internships', 'mentoring', 'wellness') then
    raise exception 'That desk doesn''t exist.';
  end if;
  if p_user is null then
    delete from public.crm_desk_owners where desk = p_desk;
    return;
  end if;
  if not (exists (select 1 from public.admins where user_id = p_user)
          or exists (select 1 from public.staff_permissions sp
                      where sp.user_id = p_user and sp.section = any (public.crm_desk_sections(p_desk)))) then
    raise exception 'That person isn''t on this desk. Give them the desk under Team & roles first.';
  end if;
  insert into public.crm_desk_owners (desk, user_id, updated_at, updated_by)
  values (p_desk, p_user, now(), auth.uid())
  on conflict (desk) do update set user_id = excluded.user_id, updated_at = now(), updated_by = auth.uid();
end;
$$;

revoke execute on function public.crm_desk_owners_list(), public.crm_set_desk_owner(text, uuid) from public, anon;
grant execute on function public.crm_desk_owners_list(), public.crm_set_desk_owner(text, uuid) to authenticated;

-- Every lead's owner is its desk's owner.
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
         o.user_id,
         coalesce(nullif(btrim(op.full_name), ''), ou.email::text),
         coalesce(c.next_follow_up, s.source_follow_up),
         c.lost_reason,
         act.last_at, coalesce(act.n, 0)::int, s.student_id
    from public.crm_source_leads() s
    left join public.crm_leads c on c.kind = s.kind and c.ref = s.ref
    left join public.crm_desk_owners o on o.desk = s.desk
    left join auth.users ou on ou.id = o.user_id
    left join public.profiles op on op.id = o.user_id
    left join lateral (
      select max(a.at) as last_at, count(*) as n
        from public.crm_activities a where a.kind = s.kind and a.ref = s.ref
    ) act on true
   where (p_desk is null or s.desk = p_desk)
     and public.crm_works_desk(s.desk)
   order by s.created_at desc;
$$;

-- A lead's owner can't be changed on its own.
do $do$
declare
  d text := pg_get_functiondef('public.crm_update_lead(text, uuid, text, uuid, boolean, date, boolean, text)'::regprocedure);
  n text;
begin
  if position('owned by the desk owner' in d) > 0 then
    return;
  end if;
  n := replace(d, $q$  if p_stage = 'lost' and coalesce(btrim(p_lost_reason), '') = '' then$q$,
               $q$  if p_owner is not null or p_clear_owner then
    raise exception 'Every lead on a desk is owned by the desk owner.';
  end if;
  if p_stage = 'lost' and coalesce(btrim(p_lost_reason), '') = '' then$q$);
  if n = d then
    raise exception 'crm_update_lead: not the expected version; nothing was changed.';
  end if;
  execute n;
end
$do$;

notify pgrst, 'reload schema';

-- Check: open leads on each desk, and who owns them (empty until you pick
-- owners in Leads after the deploy). Agent enquiries no longer appear.
select s.desk, count(*) filter (where s.derived_stage not in ('won', 'lost')) as open_leads,
       coalesce(nullif(btrim(p.full_name), ''), u.email::text, 'no owner yet') as owner
  from public.crm_source_leads() s
  left join public.crm_desk_owners o on o.desk = s.desk
  left join auth.users u on u.id = o.user_id
  left join public.profiles p on p.id = o.user_id
 group by s.desk, 3
 order by 1;
