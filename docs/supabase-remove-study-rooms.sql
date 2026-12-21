-- Remove Study rooms (Paul, 21 Dec 2026).
--
-- Run in the Supabase SQL editor AFTER the site without Study rooms is
-- deployed, so nobody's open page is still calling these functions.
--
-- THIS PERMANENTLY DELETES every study room topic, doubt, reply, vote, report
-- and study-time log. It cannot be undone. Export the tables first if you
-- might want the data later.
--
-- It removes everything the old Study rooms SQL created (focus-rooms,
-- study-rooms-open, study-rooms-topics, study-rooms-engage): the two realtime
-- policies, every focus_* function, and the five focus_* tables.

begin;

-- 1. Realtime: who could join a room's live channel.
drop policy if exists "focus room members receive" on realtime.messages;
drop policy if exists "focus room members send" on realtime.messages;

-- 2. Every Study rooms function, whatever its arguments.
do $rm$
declare
  f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in (
        'focus_room_member', 'my_focus_rooms', 'focus_room_topics', 'focus_add_topic',
        'focus_vote_topic', 'focus_remove_topic', 'focus_report', 'admin_focus_reports',
        'focus_topic_replies', 'focus_add_reply', 'focus_remove_reply', 'focus_accept_reply',
        'focus_today', 'focus_log_minutes', 'focus_my_study', 'focus_room_leaders'
      )
  loop
    execute format('drop function %s cascade', f.sig);
  end loop;
end
$rm$;

-- 3. The tables, with their rows, policies and indexes.
drop table if exists public.focus_replies cascade;
drop table if exists public.focus_topic_votes cascade;
drop table if exists public.focus_reports cascade;
drop table if exists public.focus_study_log cascade;
drop table if exists public.focus_topics cascade;

commit;

-- Check: both should return no rows.
select proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and (proname like 'focus\_%' or proname in ('my_focus_rooms', 'admin_focus_reports'));

select table_name from information_schema.tables
where table_schema = 'public' and table_name like 'focus\_%';
