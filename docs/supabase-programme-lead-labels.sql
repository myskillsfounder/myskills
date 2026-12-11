-- Programme leads: name the programme the lead actually asked about.
-- (Paul, 11 Dec 2026.) career_readiness_leads has had a `programme` column
-- since docs/supabase-programme-leads.sql (Global Leadership, Entrepreneurship,
-- Data Analytics), but Leads labelled every row "Global Leadership · <city>",
-- and showed only "Global Leadership · " when the city was blank (most phone
-- leads have no city). The Inbox showed no programme at all.
--
-- After this, Leads shows e.g. "Data Analytics · Kochi" or just "Data Analytics",
-- and the Inbox line names the programme. The desk doesn't change: programme
-- leads stay on the Study abroad desk (PR #464).
-- Safe to run more than once. Run after docs/supabase-desk-crm.sql.

do $do$
declare
  f record;
  d text;
  n text;
  v_label constant text :=
    $l$case l.programme when 'entrepreneurship' then 'Entrepreneurship'
            when 'data-analytics' then 'Data Analytics'
            else 'Global Leadership' end
       || coalesce(' · ' || nullif(btrim(l.city), ''), '')$l$;
begin
  -- Leads (crm_source_leads): the "about" column.
  for f in
    select p.oid from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
     where ns.nspname = 'public' and p.proname = 'crm_source_leads'
  loop
    d := pg_get_functiondef(f.oid);
    n := replace(d, $s$'Global Leadership · ' || l.city$s$, v_label);
    if n <> d then
      execute n;
      raise notice 'Leads now name the programme';
    elsif position('data-analytics' in d) > 0 then
      raise notice 'Leads already name the programme';
    else
      raise exception 'crm_source_leads: couldn''t find the Global Leadership label to replace';
    end if;
  end loop;

  -- Inbox (admin_inbox): the line under the name.
  for f in
    select p.oid from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
     where ns.nspname = 'public' and p.proname = 'admin_inbox'
  loop
    d := pg_get_functiondef(f.oid);
    n := regexp_replace(d, $r$('cr-lead',\s*l\.id,\s*l\.full_name,\s*)null::text$r$, '\1' || v_label);
    if n <> d then
      execute n;
      raise notice 'Inbox now names the programme';
    elsif position('data-analytics' in d) > 0 then
      raise notice 'Inbox already names the programme';
    else
      raise exception 'admin_inbox: couldn''t find the programme lead line to replace';
    end if;
  end loop;
end
$do$;

notify pgrst, 'reload schema';

-- Check: programme leads as Leads now shows them.
select l.programme, l.city, s.about
from public.career_readiness_leads l
join lateral (select about from public.crm_source_leads() x where x.kind = 'cr-lead' and x.ref = l.id) s on true
order by l.created_at desc
limit 20;
