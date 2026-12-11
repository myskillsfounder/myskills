-- The Inbox follows Leads. (Paul, 11 Dec 2026; finding 6 of the lead audit.)
--
-- 1. A lead someone is working in Leads leaves the Inbox. The Inbox reads each
--    source's own status (application 'applied', enquiry 'new', ...), which Leads
--    never changes, so a lead already called, in progress, won or lost stayed in
--    the Inbox as if nobody had touched it. Now any Inbox item whose lead has a
--    Leads stage other than New is left out.
-- 2. Follow-ups set in Leads come to the Inbox. A lead whose follow-up date in
--    Leads is today or past (and isn't won or lost) shows as "Follow-up due",
--    for the people on that lead's desk, and opens Leads.
--    (Institution leads keep their own "Lead follow-up" from the institution
--    leads page; one with a date there isn't listed twice.)
--
-- Patches the live admin_inbox() in place: everything it lists is wrapped in a
-- filter, and the follow-ups are added at the end. Later scripts that add an
-- Inbox item by replacing its last line ('order by 5 asc;') still work.
-- Safe to run more than once. Run BEFORE the deploy (the deploy adds the
-- "Follow-up due" label; without this SQL nothing new appears).

-- Is this Inbox item's lead being worked in Leads?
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
                      else p_kind end
       and c.stage <> 'new');
$$;
revoke execute on function public.crm_inbox_worked(text, uuid) from public, anon, authenticated;

do $do$
declare
  f record;
  d text;
  n text;
begin
  for f in
    select p.oid from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
     where ns.nspname = 'public' and p.proname = 'admin_inbox'
  loop
    d := pg_get_functiondef(f.oid);
    if position('crm_inbox_worked' in d) > 0 then
      raise notice 'The Inbox already follows Leads';
      continue;
    end if;

    -- Wrap everything it lists...
    n := regexp_replace(d, 'return\s+query', 'return query select * from (', 'i');
    -- ...filter out what Leads is working, then add Leads follow-ups.
    n := regexp_replace(n, 'order by 5 asc;(\s*end;\s*\$function\$\s*)$',
$r$) q (q_kind, q_ref, q_title, q_detail, q_at)
   where not public.crm_inbox_worked(q.q_kind, q.q_ref)

  union all
  -- Follow-ups set in Leads that are due (finding 6).
  select 'crm-follow-up'::text, fl.ref, fl.name,
         'Due ' || to_char(fl.next_follow_up, 'DD Mon') || coalesce(' · ' || nullif(fl.about, ''), ''),
         fl.next_follow_up::timestamptz
    from public.crm_desk_leads(null) fl
    join public.crm_leads fc on fc.kind = fl.kind and fc.ref = fl.ref
   where fc.next_follow_up is not null
     and fl.next_follow_up <= current_date
     and fl.stage not in ('won', 'lost')
     and not (fl.kind = 'institution-lead'
              and exists (select 1 from public.institution_leads il
                           where il.id = fl.ref and il.follow_up_on is not null))

  order by 5 asc;\1$r$);

    if n = d or position('q_kind' in n) = 0 or position('crm-follow-up' in n) = 0 then
      raise exception 'admin_inbox: couldn''t find where to change it; nothing was changed';
    end if;
    execute n;
    raise notice 'The Inbox now follows Leads';
  end loop;
end
$do$;

notify pgrst, 'reload schema';

-- Check. (admin_inbox() itself only answers a signed-in team member, so the
-- SQL editor can't call it; these read the tables instead.)
select position('crm_inbox_worked' in pg_get_functiondef('public.admin_inbox()'::regprocedure)) > 0 as inbox_follows_leads,
       (select count(*) from public.crm_leads where stage <> 'new') as worked_leads_leaving_inbox,
       (select count(*) from public.crm_leads
         where next_follow_up <= current_date and stage not in ('won', 'lost')) as follow_ups_due_now;
