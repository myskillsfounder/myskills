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
import { Briefcase, Landmark, Plane, Store, UserCheck } from 'lucide-react'
import { ADMIN_GROUPS, visibleGroups, type NavItem } from './adminNav'
import type { InboxKind } from './adminInbox'
import type { StaffSection } from './staffAccess'

export type DeskId = 'internships' | 'study-abroad' | 'study-india' | 'mentoring' | 'agents'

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
}

export const DESKS: Desk[] = [
  {
    id: 'study-india',
    name: 'Study in India',
    purpose: 'Every college, university and training institute in India, and every student who wants to join one.',
    icon: Landmark,
    bar: 'bg-[#9a3412]',
    tint: 'bg-orange-50 text-orange-800',
    pages: ['/admin/study-in-india', '/admin/institution-partners', '/admin/institution-leads'],
  },
  {
    id: 'study-abroad',
    name: 'Study abroad',
    purpose: 'Programmes to study in another country, the students applying, and enquiries about colleges abroad.',
    icon: Plane,
    bar: 'bg-[#86198f]',
    tint: 'bg-fuchsia-50 text-fuchsia-800',
    pages: ['/admin/study-abroad'],
  },
  {
    id: 'internships',
    name: 'Internships',
    purpose: 'Companies, the internship roles they offer, students’ applications and confirmed internships.',
    icon: Briefcase,
    bar: 'bg-[#0f766e]',
    tint: 'bg-teal-50 text-teal-800',
    pages: ['/admin/internship-partners', '/admin/internships'],
  },
  {
    id: 'mentoring',
    name: 'Mentoring',
    purpose: 'Mentors, students’ requests for a mentor, and the sessions that follow.',
    icon: UserCheck,
    bar: 'bg-[#1d4ed8]',
    tint: 'bg-blue-50 text-blue-800',
    pages: ['/admin/mentors', '/admin/mentor-sessions'],
  },
  {
    id: 'agents',
    name: 'Agents',
    purpose: 'Agents, the institutions and products they list, and students’ enquiries about products.',
    icon: Store,
    bar: 'bg-[#4338ca]',
    tint: 'bg-indigo-50 text-indigo-800',
    pages: ['/admin/agents'],
  },
]

export const deskById = (id: string | undefined): Desk | undefined => DESKS.find((d) => d.id === id)

export const deskHome = (d: Desk) => `/admin/desk/${d.id}`

/** The desk's pages this person can open, in the desk's order. */
export function deskItems(d: Desk, isAdmin: boolean, sections: StaffSection[]): NavItem[] {
  const visible = visibleGroups(isAdmin, sections).flatMap((g) => g.items)
  return d.pages.flatMap((to) => visible.filter((t) => t.to === to).slice(0, 1))
}

/** Every Inbox kind the desk deals with. */
export function deskInboxKinds(d: Desk): InboxKind[] {
  const all = ADMIN_GROUPS.flatMap((g) => g.items)
  return [...new Set(d.pages.flatMap((to) => all.filter((t) => t.to === to).flatMap((t) => t.inbox ?? [])))]
}

/** The desks this person is on: any desk with a page they can open. */
export function myDesks(isAdmin: boolean, sections: StaffSection[]): Desk[] {
  return DESKS.filter((d) => deskItems(d, isAdmin, sections).length > 0)
}

/** Which desk an admin address belongs to, if any. */
export function deskOfPath(pathname: string): Desk | undefined {
  const m = /^\/admin\/desk\/([a-z-]+)/.exec(pathname)
  if (m) return deskById(m[1])
  return DESKS.find((d) => d.pages.some((p) => pathname === p || pathname.startsWith(`${p}/`)))
}

/** Who gets the control centre rather than one desk: super admins, and anyone
 *  given the Dashboard numbers (the "Everything" role). */
export const isChief = (isAdmin: boolean, sections: StaffSection[]) => isAdmin || sections.includes('overview')

const LAST = 'myskills.lastDesk'

export function rememberDesk(id: DeskId) {
  try {
    localStorage.setItem(LAST, id)
  } catch {
    /* private mode: only the default desk changes */
  }
}

/** The desk a desk person returns to: the last one they used, else their first. */
export function homeDesk(desks: Desk[]): Desk | undefined {
  let last: string | null = null
  try {
    last = localStorage.getItem(LAST)
  } catch {
    /* ignore */
  }
  return desks.find((d) => d.id === last) ?? desks[0]
}
