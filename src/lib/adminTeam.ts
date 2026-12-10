/**
 * The internal team's access to /admin, managed from the admin panel — see
 * docs/supabase-admin-team.sql. Only a full admin can read or change it; the
 * database checks that, and that access only goes to @myskills.org.in accounts.
 */
import { supabase } from './supabase'
import type { StaffSection } from './staffAccess'

export const TEAM_DOMAIN = '@myskills.org.in'

/** Every section a team member can be given, grouped as the sidebar is, with
 *  what it opens in plain words. */
export const SECTION_GROUPS: { label: string; sections: { id: StaffSection; label: string; opens: string }[] }[] = [
  {
    label: 'Home',
    sections: [{ id: 'overview', label: 'Dashboard numbers', opens: 'Scores, trends and programme progress on the Dashboard' }],
  },
  {
    label: 'Team & access',
    sections: [
      { id: 'portal-access', label: 'All partner requests', opens: 'Partner requests from every desk (each desk already sees its own)' },
    ],
  },
  {
    label: 'Students',
    sections: [
      { id: 'users', label: 'Students', opens: 'All students and their records, aptitude, practice and foundation results' },
      { id: 'verification', label: 'Verification', opens: 'Checking a student’s identity and their verified items' },
    ],
  },
  {
    label: 'Courses',
    sections: [
      { id: 'programmes', label: 'Course engine', opens: 'Building, checking and publishing programmes such as Data Analytics, the course agents and their work' },
      { id: 'assessment', label: 'Question sets', opens: 'Question health, and the Foundation and practice question sets' },
    ],
  },
  {
    label: 'Teaching & grading',
    sections: [
      { id: 'mentor-reviews', label: 'Projects & sessions', opens: 'Projects to grade, modules and answers, live sessions' },
      { id: 'certificates', label: 'Certificates', opens: 'Certificates issued' },
    ],
  },
  {
    label: 'Admissions',
    sections: [
      { id: 'leads', label: 'Admissions', opens: 'Global Leadership leads, and Study abroad programmes and applications' },
      { id: 'study-abroad', label: 'Study abroad only', opens: 'Study abroad programmes and the students applying, without the Global Leadership leads' },
    ],
  },
  {
    label: 'Internships',
    sections: [
      {
        id: 'partner-leads',
        label: 'Internships',
        opens: 'Every company, their roles, applications and sign-offs; approving roles and confirming internships',
      },
    ],
  },
  {
    label: 'Mentors',
    sections: [{ id: 'mentors', label: 'Mentors', opens: 'Mentor applications, listings and profiles' }],
  },
  {
    label: 'Study in India',
    sections: [
      { id: 'study-india', label: 'Colleges & courses', opens: 'Courses at colleges and universities in India, and the students applying' },
      { id: 'institution-partners', label: 'Institutions', opens: 'Institution applications and listings' },
      { id: 'demo-requests', label: 'Institution leads', opens: 'Students interested in an institution: calls, visits, enrolment' },
    ],
  },
  {
    label: 'Agents',
    sections: [
      { id: 'agents', label: 'Agents (all)', opens: 'Every agent, their institutions and products, and every enquiry; adding agents and linking their logins' },
      { id: 'agent-listings', label: 'Own listings', opens: 'For an agent: only their own institutions, products and enquiries. Given automatically when you link their login' },
    ],
  },
  {
    label: 'Wellness',
    sections: [{ id: 'wellness', label: 'Wellness & career guidance', opens: 'Students’ private support requests' }],
  },
  {
    label: 'Site',
    sections: [
      { id: 'blog', label: 'Blog', opens: 'Writing and publishing posts' },
      { id: 'feedback', label: 'Feedback', opens: 'What students said about the app' },
    ],
  },
]

export const ALL_SECTIONS: StaffSection[] = SECTION_GROUPS.flatMap((g) => g.sections.map((s) => s.id))

export const sectionLabel = (id: string) =>
  SECTION_GROUPS.flatMap((g) => g.sections).find((s) => s.id === id)?.label ?? id

/** The team's desks (see the Team Playbook): each is also a role in Team &
 *  roles, made by docs/supabase-team-desks.sql. */
export const DESK_PRESETS: { label: string; hint: string; sections: StaffSection[] }[] = [
  { label: 'Internships desk', hint: 'Companies, internship roles, applications, offers and completions', sections: ['partner-leads'] },
  { label: 'Study abroad desk', hint: 'Programmes abroad by country, and the students applying', sections: ['study-abroad'] },
  { label: 'Study in India desk', hint: 'Colleges and universities in India, and students applying to them', sections: ['study-india'] },
  {
    label: 'Academies & institutions desk',
    hint: 'Academies and training institutes, and students interested in them',
    sections: ['institution-partners', 'demo-requests'],
  },
  { label: 'Mentoring desk', hint: 'Mentors, students’ requests for them, and their sessions', sections: ['mentors'] },
  { label: 'Agents manager', hint: 'Every agent, their listings and enquiries', sections: ['agents'] },
  { label: 'Wellness & guidance desk', hint: 'Counsellors, career guides and students’ private support requests', sections: ['wellness'] },
]

/** Starting points, so giving access is one click for the usual cases. */
export const PRESETS: { label: string; hint: string; sections: StaffSection[] }[] = [
  ...DESK_PRESETS,
  {
    label: 'Operations',
    hint: 'Day-to-day: students, verification, partners, internships, leads, blog and feedback',
    sections: ['overview', 'users', 'verification', 'portal-access', 'partner-leads', 'leads', 'demo-requests', 'blog', 'feedback'],
  },
  {
    label: 'Programmes',
    hint: 'Grading and content: students, projects, certificates, foundation questions',
    sections: ['overview', 'users', 'mentor-reviews', 'certificates', 'assessment'],
  },
  {
    label: 'Content',
    hint: 'The site only: blog and feedback',
    sections: ['blog', 'feedback'],
  },
  { label: 'Everything', hint: 'Every desk and section (not the super admin: no control centre or Team & roles)', sections: ALL_SECTIONS },
]

export interface TeamMember {
  user_id: string
  email: string
  full_name: string | null
  is_admin: boolean
  sections: StaffSection[]
  last_sign_in_at: string | null
}

function fail(error: { message?: string }): never {
  throw new Error(error.message?.trim() || 'Something went wrong.')
}

/** Null (not an error) until docs/supabase-admin-team.sql is run. */
export async function fetchTeam(): Promise<TeamMember[] | null> {
  const { data, error } = await supabase.rpc('admin_team')
  if (error) {
    if (error.code === 'PGRST202') return null
    fail(error)
  }
  return (data ?? []) as TeamMember[]
}

/** Replaces what this person can open. An empty list removes their access. */
export async function setStaffAccess(email: string, sections: StaffSection[]): Promise<void> {
  const { error } = await supabase.rpc('admin_set_staff_access', { p_email: email.trim(), p_sections: sections })
  if (error) fail(error)
}

/* -- team members and roles (docs/supabase-team-and-roles.sql) ------------- */

/** A named set of sections, given to team members as one. */
export interface StaffRole {
  id: string
  name: string
  description: string | null
  sections: StaffSection[]
  /** How many team members have it. */
  members: number
}

/** A full admin, or a team member, including an email with no account yet. */
export interface TeamMemberV2 {
  email: string
  user_id: string | null
  full_name: string | null
  is_admin: boolean
  /** False until they sign up with this email; their access starts then. */
  has_account: boolean
  role_id: string | null
  role_name: string | null
  sections: StaffSection[]
  last_sign_in_at: string | null
  added_at: string | null
}

/** Null (not an error) until the SQL is run: the page then works as before. */
export async function fetchTeamMembers(): Promise<TeamMemberV2[] | null> {
  const { data, error } = await supabase.rpc('admin_team_members')
  if (error) {
    if (error.code === 'PGRST202') return null
    fail(error)
  }
  return (data ?? []) as TeamMemberV2[]
}

export async function fetchStaffRoles(): Promise<StaffRole[]> {
  const { data, error } = await supabase.rpc('admin_staff_roles')
  if (error) fail(error)
  return (data ?? []) as StaffRole[]
}

/** Create a role (id null) or change one; everyone with it follows. */
export async function saveStaffRole(id: string | null, name: string, description: string, sections: StaffSection[]): Promise<void> {
  const { error } = await supabase.rpc('admin_save_staff_role', {
    p_id: id,
    p_name: name,
    p_description: description,
    p_sections: sections,
  })
  if (error) fail(error)
}

/** Its members keep exactly what they had, as their own sections. */
export async function deleteStaffRole(id: string): Promise<void> {
  const { error } = await supabase.rpc('admin_delete_staff_role', { p_id: id })
  if (error) fail(error)
}

/** Add someone, or change them: a role, or (roleId null) their own sections. */
export async function setTeamMember(email: string, roleId: string | null, sections: StaffSection[]): Promise<void> {
  const { error } = await supabase.rpc('admin_set_team_member', {
    p_email: email.trim(),
    p_role: roleId,
    p_sections: sections,
  })
  if (error) fail(error)
}

export async function removeTeamMember(email: string): Promise<void> {
  const { error } = await supabase.rpc('admin_remove_team_member', { p_email: email.trim() })
  if (error) fail(error)
}

/* -- the Dashboard's trends ------------------------------------------------ */

export interface DashboardExtra {
  days: { day: string; signups: number; active: number }[] | null
  weeks: { new_this_week: number; new_last_week: number; active_this_week: number; active_last_week: number } | null
  community: {
    mentors_listed: number
    mentors_taking: number
    institutions_listed: number
    partner_accounts: number
    signups_waiting: number
    students_with_mentor: number
    mentor_requests_waiting: number
    students_with_provider: number
    sessions_30d: number
  } | null
  recent: { id: string; name: string | null; created_at: string }[] | null
}

/** Null when the SQL isn't run yet, or the account has no Dashboard numbers. */
export async function fetchDashboardExtra(): Promise<DashboardExtra | null> {
  const { data, error } = await supabase.rpc('admin_dashboard_extra')
  if (error) {
    if (error.code === 'PGRST202') return null
    fail(error)
  }
  return (data as DashboardExtra | null) ?? null
}

export interface DashboardAnalytics {
  users: { students: number; returning: number; returning_30d: number; active_30d: number } | null
  programmes: { dm: number; gl: number } | null
  leads: { institution_total: number; institution_open: number; institution_enrolled: number; gl_total: number } | null
}

/** Returning users and the other Dashboard totals (docs/supabase-admin-analytics.sql); null until that is run. */
export async function fetchDashboardAnalytics(): Promise<DashboardAnalytics | null> {
  const { data, error } = await supabase.rpc('admin_dashboard_analytics')
  if (error) return null
  return (data as DashboardAnalytics | null) ?? null
}
