/**
 * Partner desks (Paul, 9 Dec 2026): the Community portal is gone. A mentor,
 * counsellor, company or college signs in at /hq/login with a login the team
 * gave them (docs/supabase-partner-logins.sql) and lands on their own desk at
 * /hq/partner, which shows only their own students. The team's desks
 * (lib/desks.ts) see everything; a partner's desk is the same colour as the
 * team desk it belongs to, so both sides recognise it.
 */
import { Briefcase, Compass, GraduationCap, HeartHandshake, Landmark } from 'lucide-react'
import { supabase } from './supabase'
import { fetchMyCommunityAccess, type CommunityAccess } from './communityPortal'
import { fetchMyMentorProfile, type MyMentorProfile } from './mentorPortal'

export type PartnerKind = 'mentor' | 'wellness' | 'guidance' | 'internships' | 'institutions'

export interface PartnerDeskLook {
  /** "Mentoring desk", "Internships desk"… */
  name: string
  /** What the partner is, in a sentence: "a mentor", "an internship partner". */
  what: string
  icon: typeof Briefcase
  bar: string
  tint: string
}

export const PARTNER_DESK: Record<PartnerKind, PartnerDeskLook> = {
  mentor: { name: 'Mentoring', what: 'Mentor', icon: GraduationCap, bar: 'bg-[#1d4ed8]', tint: 'bg-blue-50 text-blue-800' },
  internships: { name: 'Internships', what: 'Internship partner', icon: Briefcase, bar: 'bg-[#0f766e]', tint: 'bg-teal-50 text-teal-800' },
  institutions: { name: 'Colleges & institutes', what: 'Partner college', icon: Landmark, bar: 'bg-[#9a3412]', tint: 'bg-orange-50 text-orange-800' },
  wellness: { name: 'Wellness', what: 'Counsellor', icon: HeartHandshake, bar: 'bg-[#be185d]', tint: 'bg-pink-50 text-pink-800' },
  guidance: { name: 'Career guidance', what: 'Career guide', icon: Compass, bar: 'bg-[#a16207]', tint: 'bg-amber-50 text-amber-800' },
}

/** The kinds the team can give a login to from Partner logins. (Career guides
 *  who already have one keep it; new ones aren't offered.) */
export const ADDABLE_KINDS: PartnerKind[] = ['mentor', 'internships', 'institutions', 'wellness']

export interface PartnerDeskAccess {
  /** Their mentor listing, if they are a mentor. */
  mentor: MyMentorProfile | null
  /** Every other section they were given. Old "team overview" grants are left out. */
  access: CommunityAccess[]
}

/** What the partner works as, mentor first: decides the desk's colour. */
export function partnerKinds(a: PartnerDeskAccess): PartnerKind[] {
  return [...(a.mentor ? (['mentor'] as const) : []), ...a.access.map((x) => (x.resource === 'mentors' ? 'mentor' : x.resource))]
}

export const isPartner = (a: PartnerDeskAccess | null) => Boolean(a && (a.mentor || a.access.length > 0))

/**
 * Takes any login the team added for this email (once the email is confirmed),
 * then reads what the account may use. Claiming quietly does nothing before
 * the SQL is run, so partners who already had access still get in.
 */
export async function loadPartnerDesk(): Promise<PartnerDeskAccess> {
  const { error } = await supabase.rpc('claim_partner_invites')
  if (error && error.code !== 'PGRST202') throw new Error(error.message || 'Couldn’t check your login.')
  const [mentor, granted] = await Promise.all([fetchMyMentorProfile(), fetchMyCommunityAccess()])
  return { mentor, access: (granted ?? []).filter((a) => !a.sees_all && a.resource !== 'mentors') }
}

/* -- the team's side: Partner logins ------------------------------------- */

export interface PartnerLogin {
  kind: PartnerKind
  /** 'waiting': added by the team, the partner hasn't set up their login yet. */
  status: 'active' | 'waiting'
  email: string | null
  full_name: string | null
  /** The company or college, or a mentor's listing name. */
  organisation: string | null
  user_id: string | null
  mentor_id: string | null
  invite_id: string | null
  added_at: string
  active: number
  sessions: number
}

const NOT_SET_UP = 'Partner logins aren’t set up yet: run docs/supabase-partner-logins.sql in Supabase.'

export async function fetchPartnerLogins(): Promise<PartnerLogin[]> {
  const { data, error } = await supabase.rpc('admin_partner_logins')
  if (error) throw new Error(error.code === 'PGRST202' ? NOT_SET_UP : error.message)
  return (data ?? []) as PartnerLogin[]
}

/** Returns 'active' if the email already had an account (they can sign in now), else 'waiting'. */
export async function addPartnerLogin(p: {
  email: string
  kind: PartnerKind
  organisation?: string
  mentorId?: string
}): Promise<'active' | 'waiting'> {
  const { data, error } = await supabase.rpc('admin_add_partner_login', {
    p_email: p.email,
    p_kind: p.kind,
    p_organisation: p.organisation ?? null,
    p_mentor: p.mentorId ?? null,
  })
  if (error) throw new Error(error.code === 'PGRST202' ? NOT_SET_UP : error.message)
  return data as 'active' | 'waiting'
}

export async function removePartnerLogin(l: PartnerLogin): Promise<void> {
  const { error } = await supabase.rpc('admin_remove_partner_login', {
    p_kind: l.kind,
    p_user: l.user_id,
    p_mentor: l.mentor_id,
    p_invite: l.invite_id,
  })
  if (error) throw new Error(error.code === 'PGRST202' ? NOT_SET_UP : error.message)
}
