-- Undo docs/supabase-partner-logins.sql (PR #443), which was replaced the same
-- day: the Community portal and the partner desks are both removed, and Paul
-- will define the pages partners need (9 Dec 2026).
--
-- Only needed if supabase-partner-logins.sql was run. Safe to run either way,
-- and safe to re-run. It removes no student data.

drop function if exists public.admin_add_partner_login(text, text, text, uuid);
drop function if exists public.claim_partner_invites();
drop function if exists public.admin_partner_logins();
drop function if exists public.admin_remove_partner_login(text, uuid, uuid, uuid);
drop function if exists public.partner_apply_access(uuid, text, text, uuid, uuid);

-- Back to what it was before: an account from the old portal sign-up.
create or replace function public.is_portal_account(p_user uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (select 1 from public.portal_requests r where r.user_id = p_user);
$$;

drop table if exists public.partner_invites;
