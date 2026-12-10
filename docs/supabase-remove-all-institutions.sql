-- ONE-TIME: remove every institution listed today (Paul, 10 Dec 2026).
--
-- Removes every row in institution_partners (SkillX by Interval, Zoople,
-- Areva Digital, OneTeam, Sizcom, Dotin and the rest), so the Institutions
-- page and the student-facing listings start empty.
--
-- What goes with them (by the tables' own rules):
--   * their courses (institution_partner_courses)  - deleted
--   * their student ratings (institution_partner_ratings) - deleted
-- What stays:
--   * institution leads: each keeps the institution's name, only the link
--     to the listing is cleared
--   * institution applications (history), and every account
--
-- Everything is copied first to the "backups" schema (the app and the
-- public can't read it), so it can be put back. All one step: if any part
-- fails, nothing changes. Do NOT re-run later: it would remove institutions
-- added since. No deploy needed.

begin;

create schema if not exists backups;
revoke all on schema backups from public, anon, authenticated;

drop table if exists backups.institution_partners_before_removal;
create table backups.institution_partners_before_removal as select * from public.institution_partners;
drop table if exists backups.institution_partner_courses_before_removal;
create table backups.institution_partner_courses_before_removal as select * from public.institution_partner_courses;
drop table if exists backups.institution_partner_ratings_before_removal;
create table backups.institution_partner_ratings_before_removal as select * from public.institution_partner_ratings;

delete from public.institution_partners;

commit;

-- Check: listed now 0; how many were backed up.
select (select count(*) from public.institution_partners)                     as listed_now,
       (select count(*) from backups.institution_partners_before_removal)    as institutions_backed_up,
       (select count(*) from backups.institution_partner_courses_before_removal) as courses_backed_up,
       (select count(*) from backups.institution_partner_ratings_before_removal) as ratings_backed_up;
