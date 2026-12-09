-- Partner logins: partners sign in to their own desk in Headquarters
-- (Paul, 9 Dec 2026: "delete everything from the old flow … the logins are
-- given to partners and they can login to their desk").
--
-- The Community portal is gone. Mentors, counsellors, companies and colleges
-- sign in at myskills.org.in/hq/login and land on their partner desk, where
-- they see only their own students (the same server functions as before decide
-- that, so nothing a partner could see changes).
--
-- Nobody signs themselves up. The team adds a partner in Headquarters >
-- Team & access > Partner logins: their email, what they are, and their
-- company or college (or, for a mentor, which mentor listing). Then:
--   * If that email already has an account, the access is given at once.
--   * If not, it waits here. The partner is emailed a link to set up their
--     login (myskills.org.in/hq/setup). Once their email is confirmed and they
--     sign in, claim_partner_invites() gives them the access waiting for them.
--
-- Existing Community portal accounts move across with nothing to do: their
-- access (community_access, or a linked mentor listing) is what the partner
-- desk reads. The last select below lists them.
--
-- Run once, in the Supabase SQL editor. Safe to re-run. Before or after the
-- deploy: until it is run, "Partner logins" says to run it, and partners who
-- already have access still get in.

-- ---------------------------------------------------------------------------
-- What the team has added and is waiting for the partner to claim
-- ---------------------------------------------------------------------------
create table if not exists public.partner_invites (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null,
  email        text not null check (email = lower(btrim(email)) and email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'),
  kind         text not null check (kind in ('mentor', 'wellness', 'guidance', 'internships', 'institutions')),
  organisation text check (length(organisation) <= 160),
  mentor_id    uuid references public.mentors (id) on delete cascade,
  claimed_at   timestamptz,
  claimed_by   uuid references auth.users (id) on delete set null
);

create unique index if not exists partner_invites_open_idx
  on public.partner_invites (email, kind) where claimed_at is null;

-- Nobody reads it directly: everything goes through the functions below.
alter table public.partner_invites enable row level security;

-- ---------------------------------------------------------------------------
-- Give one account its access (used by both functions below; not callable)
-- ---------------------------------------------------------------------------
create or replace function public.partner_apply_access(
  p_user uuid, p_kind text, p_organisation text, p_mentor uuid, p_by uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_current uuid;
  v_other   text;
  v_name    text;
begin
  -- A profile row: a mentor link needs one, and the desk shows the name.
  select coalesce(u.raw_user_meta_data ->> 'name', split_part(u.email, '@', 1)) into v_name
    from auth.users u where u.id = p_user;
  insert into public.profiles (id, full_name) values (p_user, v_name) on conflict (id) do nothing;

  if p_kind = 'mentor' then
    select m.profile_id into v_current from public.mentors m where m.id = p_mentor;
    if not found then
      raise exception 'That mentor listing no longer exists.';
    end if;
    select m.full_name into v_other from public.mentors m where m.profile_id = p_user and m.id <> p_mentor;
    if found then
      raise exception 'That account is already the mentor %.', v_other;
    end if;
    if v_current is not null and v_current <> p_user and exists (
      select 1 from public.mentor_matches mm where mm.mentor_id = p_mentor and mm.status in ('requested', 'active')
    ) then
      raise exception 'This mentor listing has open students on another login. They need to finish or end those first.';
    end if;
    update public.mentors set profile_id = p_user where id = p_mentor;
  else
    insert into public.community_access (user_id, resource, organisation, granted_by)
    values (p_user, p_kind, nullif(btrim(p_organisation), ''), p_by)
    on conflict (user_id, resource) do update
      set organisation = excluded.organisation, sees_all = false;
  end if;
end;
$$;
revoke execute on function public.partner_apply_access(uuid, text, text, uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- The team adds a partner login
-- Returns 'active' (they had an account, and can sign in now) or 'waiting'.
-- ---------------------------------------------------------------------------
create or replace function public.admin_add_partner_login(
  p_email text, p_kind text, p_organisation text default null, p_mentor uuid default null
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_org   text := nullif(btrim(coalesce(p_organisation, '')), '');
  v_user  uuid;
  v_conf  timestamptz;
  v_what  text;
  v_desk  text;
begin
  if not public.has_section_access('portal-access') then
    raise exception 'Not authorised.';
  end if;
  if v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    raise exception 'Enter the partner''s email address.';
  end if;
  if v_email like '%@myskills.org.in' then
    raise exception 'That is a team address. Team members get their access in Team & roles.';
  end if;
  if p_kind not in ('mentor', 'wellness', 'guidance', 'internships', 'institutions') then
    raise exception 'Choose what kind of partner this is.';
  end if;
  if p_kind = 'mentor' and p_mentor is null then
    raise exception 'Choose which mentor listing this is. Add the listing first (Mentoring desk > Mentors) if they are not listed yet.';
  end if;
  if p_kind in ('internships', 'institutions') and v_org is null then
    raise exception 'Say which company or college this login is for.';
  end if;
  if p_kind = 'mentor' and exists (
    select 1 from public.partner_invites i where i.mentor_id = p_mentor and i.claimed_at is null and i.email <> v_email
  ) then
    raise exception 'That mentor listing is already waiting for another email to set up its login. Remove that one first.';
  end if;

  v_what := case p_kind when 'mentor' then 'a mentor' when 'wellness' then 'a counsellor' when 'guidance' then 'a career guide'
                        when 'internships' then 'an internship partner' else 'a partner college' end;
  v_desk := case p_kind when 'mentor' then 'Mentoring' when 'wellness' then 'Wellness' when 'guidance' then 'Career guidance'
                        when 'internships' then 'Internships' else 'Colleges & institutes' end;

  select u.id, u.email_confirmed_at into v_user, v_conf from auth.users u where lower(u.email) = v_email;

  if v_user is not null and v_conf is not null then
    perform public.partner_apply_access(v_user, p_kind, v_org, p_mentor, auth.uid());
    insert into public.partner_invites (created_by, email, kind, organisation, mentor_id, claimed_at, claimed_by)
    values (auth.uid(), v_email, p_kind, v_org, p_mentor, now(), v_user);
    perform public.notify_email_address(
      v_email,
      'Your MySkills partner desk is ready',
      public.notify_layout(
        'Your partner desk is ready',
        public.notify_row('You are', v_what || coalesce(' for ' || v_org, ''))
        || public.notify_row('Your desk', v_desk)
        || public.notify_row('How to sign in', 'Use this email and your existing MySkills password.'),
        'Sign in to your desk',
        'https://myskills.org.in/hq/login'
      )
    );
    return 'active';
  end if;

  insert into public.partner_invites (created_by, email, kind, organisation, mentor_id)
  values (auth.uid(), v_email, p_kind, v_org, p_mentor)
  on conflict (email, kind) where claimed_at is null do update
    set organisation = excluded.organisation, mentor_id = excluded.mentor_id, created_by = excluded.created_by;

  perform public.notify_email_address(
    v_email,
    'Set up your MySkills partner login',
    public.notify_layout(
      'Set up your partner login',
      public.notify_row('You are', v_what || coalesce(' for ' || v_org, ''))
      || public.notify_row('Your desk', v_desk)
      || public.notify_row('Next step', 'Set up your login with this email address. It takes a minute: choose a password, then type the code we email you.'),
      'Set up my login',
      'https://myskills.org.in/hq/setup'
    )
  );
  return 'waiting';
end;
$$;
revoke execute on function public.admin_add_partner_login(text, text, text, uuid) from public, anon;
grant execute on function public.admin_add_partner_login(text, text, text, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- The partner, once signed in: take what the team added for this email.
-- Only for a confirmed email, so nobody can claim an address they don't own.
-- Returns how many were claimed.
-- ---------------------------------------------------------------------------
create or replace function public.claim_partner_invites()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text;
  v_n     int := 0;
  i       public.partner_invites;
begin
  select lower(u.email) into v_email from auth.users u
   where u.id = auth.uid() and u.email_confirmed_at is not null;
  if v_email is null then
    return 0;
  end if;
  for i in select * from public.partner_invites where email = v_email and claimed_at is null loop
    perform public.partner_apply_access(auth.uid(), i.kind, i.organisation, i.mentor_id, i.created_by);
    update public.partner_invites set claimed_at = now(), claimed_by = auth.uid() where id = i.id;
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$$;
revoke execute on function public.claim_partner_invites() from public, anon;
grant execute on function public.claim_partner_invites() to authenticated;

-- ---------------------------------------------------------------------------
-- Every partner login, for the team: active ones and ones still waiting.
-- (Team overview grants from the old portal are left out: the team has desks.)
-- ---------------------------------------------------------------------------
drop function if exists public.admin_partner_logins();
create function public.admin_partner_logins()
returns table (
  kind         text,
  status       text,
  email        text,
  full_name    text,
  organisation text,
  user_id      uuid,
  mentor_id    uuid,
  invite_id    uuid,
  added_at     timestamptz,
  active       int,
  sessions     int
)
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  if not public.has_section_access('portal-access') then
    raise exception 'Not authorised.';
  end if;
  return query
  -- Mentors: a listing with a login.
  select 'mentor'::text, 'active'::text, u.email::text, coalesce(p.full_name, m.full_name), m.full_name,
         m.profile_id, m.id, null::uuid, m.created_at,
         (select count(*)::int from public.mentor_matches mm where mm.mentor_id = m.id and mm.status = 'active'),
         0
    from public.mentors m
    join auth.users u on u.id = m.profile_id
    left join public.profiles p on p.id = m.profile_id
  union all
  -- Counsellors, career guides, companies and colleges.
  select a.resource, 'active', u.email::text, p.full_name, a.organisation,
         a.user_id, null::uuid, null::uuid, a.created_at,
         (select count(*)::int from public.community_engagements e
           where e.provider_id = a.user_id and e.resource = a.resource and e.status = 'active'),
         (select count(*)::int from public.community_sessions s
            join public.community_engagements e on e.id = s.engagement_id
           where e.provider_id = a.user_id and e.resource = a.resource)
    from public.community_access a
    left join auth.users u on u.id = a.user_id
    left join public.profiles p on p.id = a.user_id
   where not coalesce(a.sees_all, false) and a.resource <> 'mentors'
  union all
  -- Added by the team, login not set up yet.
  select i.kind, 'waiting', i.email, null::text,
         coalesce(i.organisation, (select m.full_name from public.mentors m where m.id = i.mentor_id)),
         null::uuid, i.mentor_id, i.id, i.created_at, 0, 0
    from public.partner_invites i
   where i.claimed_at is null
   order by 9 desc;
end;
$$;
revoke execute on function public.admin_partner_logins() from public, anon;
grant execute on function public.admin_partner_logins() to authenticated;

-- ---------------------------------------------------------------------------
-- The team takes a partner login away (or withdraws one still waiting).
-- A mentor with open students keeps their login until those are finished.
-- ---------------------------------------------------------------------------
create or replace function public.admin_remove_partner_login(
  p_kind text, p_user uuid default null, p_mentor uuid default null, p_invite uuid default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_section_access('portal-access') then
    raise exception 'Not authorised.';
  end if;
  if p_invite is not null then
    delete from public.partner_invites where id = p_invite and claimed_at is null;
    return;
  end if;
  if p_kind = 'mentor' then
    if exists (
      select 1 from public.mentor_matches mm where mm.mentor_id = p_mentor and mm.status in ('requested', 'active')
    ) then
      raise exception 'This mentor has open students. They need to finish or end those first.';
    end if;
    update public.mentors set profile_id = null where id = p_mentor;
  else
    delete from public.community_access where user_id = p_user and resource = p_kind and not coalesce(sees_all, false);
  end if;
end;
$$;
revoke execute on function public.admin_remove_partner_login(text, uuid, uuid, uuid) from public, anon;
grant execute on function public.admin_remove_partner_login(text, uuid, uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Not students: partner logins stay out of the Admin students list, like the
-- old portal sign-ups (admin_students() already asks is_portal_account).
-- ---------------------------------------------------------------------------
create or replace function public.is_portal_account(p_user uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (select 1 from public.portal_requests r where r.user_id = p_user)
      or exists (select 1 from public.partner_invites i where i.claimed_by = p_user)
      or exists (select 1 from public.community_access a where a.user_id = p_user and not coalesce(a.sees_all, false));
$$;
revoke execute on function public.is_portal_account(uuid) from public, anon;
grant execute on function public.is_portal_account(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Check: the partners who move across to their desk (nothing to do for them).
-- ---------------------------------------------------------------------------
select 'mentor' as kind, u.email, m.full_name as listing_or_organisation
  from public.mentors m join auth.users u on u.id = m.profile_id
union all
select a.resource, u.email, a.organisation
  from public.community_access a join auth.users u on u.id = a.user_id
 where not coalesce(a.sees_all, false) and a.resource <> 'mentors'
 order by 1, 2;
