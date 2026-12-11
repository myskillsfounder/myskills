/**
 * The desks (Paul, 9 Dec 2026): each desk is its own portal inside the admin.
 * Everyone signs in with their own @myskills.org.in email; their role in
 * Team & roles gives them sections, and the sections decide which desk(s)
 * they are on. A desk person lands on their desk's home and sees only its
 * pages; a super admin lands on the control centre and can open any desk.
 *
 * A desk is a set of existing admin pages: nothing here grants access (RLS
 * and <RequireSection> still do that), it only decides what is shown together.
 */
import { Briefcase, GraduationCap, HeartHandshake, Landmark, Plane, Store, UserCheck } from 'lucide-react'
import { ADMIN_GROUPS, visibleGroups, type NavItem } from './adminNav'
import { PARTNER_KINDS, type InboxKind } from './adminInbox'
import type { StaffSection } from './staffAccess'

export type DeskId = 'internships' | 'study-abroad' | 'study-india' | 'institutions' | 'mentoring' | 'agents' | 'wellness'

export interface Desk {
  id: DeskId
  name: string
  /** One line on the desk's home: what the desk is for. */
  purpose: string
  icon: typeof Plane
  /** The desk's colour: the portal's top bar, and its card on the control centre. */
  bar: string
  tint: string
  /** The admin pages that make up the desk, in order. */
  pages: string[]
  /** Pages that belong to the desk but aren't in its menu (a lead's own record). */
  hidden?: string[]
  /** Inbox kinds that arrive as leads, so they have no page of their own on the desk. */
  leadKinds?: InboxKind[]
  /** The access a person on this desk gets (Team & roles). */
  sections: StaffSection[]
  /** The enquiries and applications the desk handles, in plain words. */
  handles: string
}

// Partner requests are the super admin's, not a desk's (Paul, 10 Dec 2026):
// no partner is added without onboarding.
const PARTNERS = '/hq/partner-verification'
// The Leads CRM is on every desk, first: a desk's leads are handled there and
// nowhere else (Paul, 10 Dec 2026). On a desk it shows only that desk's leads.
const CRM = '/hq/crm'

export const DESKS: Desk[] = [
  {
    id: 'study-india',
    name: 'Study in India',
    purpose: 'Colleges and universities in India, and every student who wants to join one.',
    icon: Landmark,
    bar: 'bg-[#9a3412]',
    tint: 'bg-orange-50 text-orange-800',
    pages: [CRM, '/hq/study-in-india'],
    sections: ['study-india'],
    handles: 'Students’ enquiries and applications to colleges and universities in India.',
  },
  // Academies and training institutes, apart from colleges (Paul, 10 Dec 2026).
  {
    id: 'institutions',
    name: 'Academies & institutions',
    purpose: 'Academies and training institutes, and the students interested in joining one.',
    icon: GraduationCap,
    bar: 'bg-[#a16207]',
    tint: 'bg-amber-50 text-amber-800',
    pages: [CRM, '/hq/institution-partners'],
    hidden: ['/hq/institution-leads'],
    leadKinds: ['institution-lead', 'lead-follow-up', 'academy-enquiry'],
    sections: ['institution-partners', 'demo-requests'],
    handles: 'Students interested in an academy or training institute: calls, visits and enrolment.',
  },
  {
    id: 'study-abroad',
    name: 'Study abroad',
    purpose: 'Programmes to study in another country, the students applying, enquiries about colleges abroad, and programme leads.',
    icon: Plane,
    bar: 'bg-[#86198f]',
    tint: 'bg-fuchsia-50 text-fuchsia-800',
    pages: [CRM, '/hq/study-abroad'],
    // Programme leads are handled in Leads (Paul, 11 Dec 2026).
    hidden: ['/hq/cr-leads'],
    leadKinds: ['cr-lead'],
    sections: ['study-abroad', 'leads'],
    handles: 'Students’ enquiries and applications to study abroad, programme leads.',
  },
  {
    id: 'internships',
    name: 'Internships',
    purpose: 'Companies, the internship roles they offer, students’ applications and confirmed internships.',
    icon: Briefcase,
    bar: 'bg-[#0f766e]',
    tint: 'bg-teal-50 text-teal-800',
    pages: [CRM, '/hq/internship-partners', '/hq/internships'],
    leadKinds: ['internship-interest'],
    sections: ['partner-leads'],
    handles: 'Students’ internship applications, companies’ roles to approve, internships to confirm.',
  },
  {
    id: 'mentoring',
    name: 'Mentoring',
    purpose: 'Mentors, students’ requests for a mentor, and the sessions that follow.',
    icon: UserCheck,
    bar: 'bg-[#1d4ed8]',
    tint: 'bg-blue-50 text-blue-800',
    pages: [CRM, '/hq/mentors', '/hq/mentor-sessions'],
    sections: ['mentors'],
    handles: 'Students’ requests for a mentor, mentor applications.',
  },
  {
    id: 'agents',
    name: 'Agents',
    purpose: 'Agents, the institutions and products they list, and students’ enquiries about products.',
    icon: Store,
    bar: 'bg-[#4338ca]',
    tint: 'bg-indigo-50 text-indigo-800',
    pages: [CRM, '/hq/agents'],
    sections: ['agents'],
    handles: 'Students’ enquiries about agents’ products.',
  },
  {
    id: 'wellness',
    name: 'Wellness & guidance',
    purpose: 'Counsellors and career guides, and students’ private requests for support.',
    icon: HeartHandshake,
    bar: 'bg-[#be123c]',
    tint: 'bg-rose-50 text-rose-800',
    pages: [CRM, '/hq/wellness'],
    sections: ['wellness'],
    handles: 'Students’ private requests for support.',
  },
]

export const deskPaths = (d: Desk) => [...d.pages, ...(d.hidden ?? [])]

export const deskById = (id: string | undefined): Desk | undefined => DESKS.find((d) => d.id === id)

export const deskHome = (d: Desk) => `/hq/desk/${d.id}`

/** The desk's pages this person can open, in the desk's order. */
export function deskItems(d: Desk, isAdmin: boolean, sections: StaffSection[]): NavItem[] {
  const visible = visibleGroups(isAdmin, sections).flatMap((g) => g.items)
  return d.pages.flatMap((to) => visible.filter((t) => t.to === to).slice(0, 1))
}

/** Every Inbox kind the desk deals with: its pages' kinds and its leads'
 *  (never partner requests, which are the super admin's). */
export function deskInboxKinds(d: Desk): InboxKind[] {
  const all = ADMIN_GROUPS.flatMap((g) => g.items)
  const kinds = d.pages.flatMap((to) => all.filter((t) => t.to === to).flatMap((t) => t.inbox ?? []))
  // Leads is on every desk, so its due follow-ups are too (the SQL lists only
  // the follow-ups of desks the person works).
  return [...new Set([...kinds, ...(d.leadKinds ?? []), 'crm-follow-up' as const].filter((k) => !PARTNER_KINDS.includes(k)))]
}

/** The desks this person is on: any desk with a page of its own they can open,
 *  in its menu or not (Leads is on every desk, so it doesn't count). */
export function myDesks(isAdmin: boolean, sections: StaffSection[]): Desk[] {
  const visible = visibleGroups(isAdmin, sections).flatMap((g) => g.items)
  return DESKS.filter((d) => deskPaths(d).some((to) => to !== CRM && visible.some((t) => t.to === to)))
}

/** Which desk an admin address belongs to, if any. */
export function deskOfPath(pathname: string): Desk | undefined {
  const m = /^\/hq\/desk\/([a-z-]+)/.exec(pathname)
  if (m) return deskById(m[1])
  const on = DESKS.filter((d) => deskPaths(d).some((p) => pathname === p || pathname.startsWith(`${p}/`)))
  // A page on every desk (Leads) stays on the desk they came from;
  // from the control centre it belongs to none.
  return on.length > 1 ? on.find((d) => d.id === lastDesk()) : on[0]
}

/** Who gets the control centre rather than one desk: the super admin only,
 *  founder@myskills.org.in (Paul, 10 Dec 2026; docs/supabase-one-super-admin.sql).
 *  Everyone else, whatever their role, works from their desks. */
export const isChief = (isAdmin: boolean) => isAdmin

const LAST = 'myskills.lastDesk'

function lastDesk(): string | null {
  try {
    return localStorage.getItem(LAST)
  } catch {
    return null
  }
}

export function rememberDesk(id: DeskId) {
  try {
    localStorage.setItem(LAST, id)
  } catch {
    /* private mode: only the default desk changes */
  }
}

/** Forget the last desk: the super admin went back to the control centre or
 *  their own menu, so a shared page (Leads) opens there, not
 *  inside the desk they happened to visit before. */
export function forgetDesk() {
  try {
    localStorage.removeItem(LAST)
  } catch {
    /* private mode: nothing remembered */
  }
}

/** Whether an address is one of any desk's pages (or a desk's home). */
export const isDeskPath = (pathname: string) =>
  /^\/hq\/desk\//.test(pathname) || DESKS.some((d) => deskPaths(d).some((p) => pathname === p || pathname.startsWith(`${p}/`)))

/** The desk a desk person returns to: the last one they used, else their first. */
export function homeDesk(desks: Desk[]): Desk | undefined {
  const last = lastDesk()
  return desks.find((d) => d.id === last) ?? desks[0]
}

/**
 * The super admin's menu (Paul, 10 Dec 2026): six areas. Desk work is reached
 * through each desk's home; everything else that isn't one desk's is here.
 */
export function superAdminGroups(): { label: string; items: NavItem[] }[] {
  const all = ADMIN_GROUPS.flatMap((g) => g.items)
  const pick = (...tos: string[]) => tos.flatMap((to) => all.filter((t) => t.to === to && !t.hideWith).slice(0, 1))
  return [
    { label: 'Dashboard, Inbox & Requests', items: pick('/hq', '/hq/crm', '/hq/inbox', PARTNERS) },
    { label: 'Team & Roles', items: pick('/hq/team', '/hq/activity') },
    {
      label: 'Partner desks',
      items: DESKS.map((d) => ({ to: deskHome(d), label: d.name, icon: d.icon, exact: true, section: 'any' as const, inbox: deskInboxKinds(d) })),
    },
    { label: 'Students', items: pick('/hq/users', '/hq/verification') },
    // Only these for now (Paul, 10 Dec 2026); he'll ask for other pages when needed.
    { label: 'Workbook & AI agents', items: pick('/hq/programmes', '/hq/ai-agents', '/hq/agent-work') },
    { label: 'Blog & feedback', items: pick('/hq/blog', '/hq/feedback') },
  ]
}

/** The desks someone is on, from their access: every desk whose access they
 *  have in full. */
export const desksOfSections = (sections: StaffSection[]): Desk[] =>
  DESKS.filter((d) => d.sections.every((s) => sections.includes(s)))

/** The access for a set of desks. */
export const sectionsOfDesks = (ids: DeskId[]): StaffSection[] => [
  ...new Set(DESKS.filter((d) => ids.includes(d.id)).flatMap((d) => d.sections)),
]
