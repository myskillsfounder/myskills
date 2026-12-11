-- Alert emails: point every link at Headquarters (/hq) instead of the old /admin.
-- (Paul, 11 Dec 2026.) The admin moved to /hq, but the alert emails kept their
-- https://myskills.org.in/admin/... links, so every "Open in admin" button
-- landed on "page not found".
--
-- Rather than patching each alert function by name, this finds every function
-- in the live database that still has an /admin link and rewrites it in place
-- (the same pg_get_functiondef + replace() pattern as the other scripts), so
-- none is missed, including ones an older script changed since.
-- Safe to run more than once: the second run finds nothing to change.

do $do$
declare
  r record;
  v_old text;
  v_new text;
  -- old link -> HQ page. Leads go to Leads (/hq/crm), as in the Inbox.
  v_map text[][] := array[
    ['/admin/wellness',             '/hq/wellness'],
    ['/admin/mentors',              '/hq/mentors'],
    ['/admin/mentor-reviews',       '/hq/mentor-reviews'],
    ['/admin/mentor-sessions',      '/hq/mentor-sessions'],
    ['/admin/institution-partners', '/hq/institution-partners'],
    ['/admin/institution-leads',    '/hq/crm'],
    ['/admin/demo-requests',        '/hq/crm'],
    ['/admin/cr-leads',             '/hq/crm'],
    ['/admin/feedback',             '/hq/feedback'],
    ['/admin/agents',               '/hq/agents'],
    ['/admin/study-in-india',       '/hq/study-in-india'],
    ['/admin/study-abroad',         '/hq/study-abroad'],
    ['/admin/internships',          '/hq/internships'],
    ['/admin/partner-verification', '/hq/partner-verification'],
    ['/admin/verification',         '/hq/verification'],
    ['/admin/community-portal',     '/hq/partner-verification']
  ];
  i int;
begin
  -- Don't re-check each function's body while rewriting its link: a leftover that
  -- uses a dropped table (claim_mentor_invite) would otherwise stop the run.
  -- Only for this transaction.
  perform set_config('check_function_bodies', 'off', true);
  for r in
    select p.oid
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prokind = 'f'
      and p.prosrc like '%myskills.org.in/admin%'
  loop
    v_old := pg_get_functiondef(r.oid);
    v_new := v_old;
    -- Whole quoted literals, so /admin/mentors never eats /admin/mentor-reviews.
    for i in 1 .. array_length(v_map, 1) loop
      v_new := replace(v_new,
        '''https://myskills.org.in' || v_map[i][1] || '''',
        '''https://myskills.org.in' || v_map[i][2] || '''');
    end loop;
    -- Anything left: an /admin page we don't know goes to the Inbox, bare /admin to HQ.
    -- Only whole literals; a link built with || is left alone and shows in the check below.
    v_new := regexp_replace(v_new, '''https://myskills\.org\.in/admin/[A-Za-z0-9_-]+''', '''https://myskills.org.in/hq/inbox''', 'g');
    v_new := replace(v_new, '''https://myskills.org.in/admin''', '''https://myskills.org.in/hq''');
    -- The button text.
    v_new := replace(v_new, '''Open in admin''', '''Open in HQ''');
    v_new := replace(v_new, '''Open admin''', '''Open HQ''');
    if v_new <> v_old then
      -- A leftover function that uses a table since dropped (e.g. claim_mentor_invite,
      -- whose mentor_invites table went in docs/supabase-mentors-verified-only.sql)
      -- can't be recreated. Nobody can call it, so skip it rather than stop.
      begin
        execute v_new;
        raise notice 'Updated %', r.oid::regprocedure;
      exception when others then
        raise notice 'Skipped % (no longer used: %)', r.oid::regprocedure, sqlerrm;
      end;
    end if;
  end loop;
end
$do$;

notify pgrst, 'reload schema';

-- Check: the first query should list only functions the Messages tab said were skipped
-- (dead leftovers like claim_mentor_invite); the second lists every alert link now in use.
select p.oid::regprocedure as still_on_admin
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosrc like '%myskills.org.in/admin%';

select p.oid::regprocedure as function,
       array_agg(distinct m[1]) as links
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
cross join lateral regexp_matches(p.prosrc, '(https://myskills\.org\.in/hq[A-Za-z0-9/_-]*)', 'g') as m
where n.nspname = 'public'
group by 1
order by 1;
