/**
 * Study in India (docs/supabase-study-in-india.sql): courses at colleges and
 * universities in India, added by the Study in India desk, and students'
 * applications to them. It works like Study abroad, and shares its steps.
 */
import { supabase } from './supabase'
import type { ApplicationStatus, StudyStatus, StudyTheme } from './studyAbroad'

export { APPLICATION_STATUS, dateText } from './studyAbroad'
export type { ApplicationStatus } from './studyAbroad'

export interface IndiaCourse {
  id: string
  slug: string
  /** The course, e.g. "B.Com (Honours)". */
  title: string
  /** The college or university that runs it. */
  college: string
  city: string | null
  state: string
  field: string | null
  level: string | null
  summary: string | null
  duration: string | null
  /** The entrance exams or route in, e.g. "CUET-UG, or Class 12 marks". */
  entrance: string | null
  intake: string | null
  fees: string | null
  apply_by: string | null
  status: StudyStatus
  tags?: string[]
  badge?: string | null
  highlight?: string | null
  featured?: boolean
  theme?: StudyTheme
  my_status?: ApplicationStatus | null
}

export interface MyIndiaApplication {
  id: string
  status: ApplicationStatus
  created_at: string
  phone: string | null
  education: string | null
  marks: string | null
  entrance: string | null
  note: string | null
}

export interface IndiaCourseFull extends IndiaCourse {
  details: string | null
  my_application: MyIndiaApplication | null
}

export interface AdminIndiaCourse extends IndiaCourseFull {
  created_at: string
  updated_at: string
  applications: number
  new: number
}

export interface AdminIndiaApplication {
  id: string
  created_at: string
  updated_at: string
  status: ApplicationStatus
  course_id: string
  course: string
  college: string
  state: string
  student_id: string
  name: string
  email: string
  phone: string | null
  education: string | null
  marks: string | null
  entrance: string | null
  note: string | null
  team_note: string | null
  reviewed_at: string | null
}

/** What each step means for the student, for a college in India. */
export const INDIA_NEXT: Record<ApplicationStatus, string> = {
  applied: 'We have your application. The MySkills team will call you within two working days.',
  in_review: 'The team is checking your marks, entrance exams and eligibility with the college.',
  shortlisted: 'You’re shortlisted. The team will help you with the college’s application and any entrance exam or interview.',
  offered: 'You have an offer. Next: confirm your seat and pay the admission fee by the college’s date.',
  enrolled: 'You’re enrolled. Congratulations!',
  not_selected: 'This time it didn’t work out. Talk to the team about other colleges and courses.',
  withdrawn: 'You withdrew this application. You can apply again while the course is open.',
}

function fail(error: { message?: string }): never {
  throw new Error(error.message?.trim() || 'Something went wrong.')
}

/** Null until the SQL is run. */
export async function fetchIndiaCourses(): Promise<IndiaCourse[] | null> {
  const { data, error } = await supabase.rpc('study_india_courses')
  if (error) {
    if (error.code === 'PGRST202') return null
    fail(error)
  }
  return (data ?? []) as IndiaCourse[]
}

export async function fetchIndiaCourse(slug: string): Promise<IndiaCourseFull | null> {
  const { data, error } = await supabase.rpc('study_india_course', { p_slug: slug })
  if (error) {
    if (error.code === 'PGRST202') return null
    fail(error)
  }
  return (data as IndiaCourseFull | null) ?? null
}

export interface IndiaApplicationForm {
  phone: string
  education: string
  marks: string
  entrance: string
  note: string
}

export async function applyStudyIndia(courseId: string, f: IndiaApplicationForm): Promise<void> {
  const { error } = await supabase.rpc('apply_study_india', {
    p_course: courseId,
    p_phone: f.phone,
    p_education: f.education,
    p_marks: f.marks,
    p_entrance: f.entrance,
    p_note: f.note,
  })
  if (error) fail(error)
}

export async function withdrawStudyIndia(courseId: string): Promise<void> {
  const { error } = await supabase.rpc('withdraw_study_india', { p_course: courseId })
  if (error) fail(error)
}

/* ------------------------------------------------------------ the desk */

/** Null until the SQL is run. */
export async function fetchAdminStudyIndia(): Promise<{ courses: AdminIndiaCourse[]; applications: AdminIndiaApplication[] } | null> {
  const { data, error } = await supabase.rpc('admin_study_india')
  if (error) {
    if (error.code === 'PGRST202') return null
    fail(error)
  }
  return data as { courses: AdminIndiaCourse[]; applications: AdminIndiaApplication[] }
}

export type IndiaCourseDraft = Omit<IndiaCourseFull, 'id' | 'my_application' | 'my_status'> & { id: string | null }

export async function saveIndiaCourse(p: IndiaCourseDraft): Promise<string> {
  const { data, error } = await supabase.rpc('admin_save_study_india_course', { p })
  if (error) fail(error)
  return data as string
}

export async function setIndiaApplication(id: string, status: Exclude<ApplicationStatus, 'withdrawn'>, note: string): Promise<void> {
  const { error } = await supabase.rpc('admin_set_study_india_application', { p_id: id, p_status: status, p_note: note })
  if (error) fail(error)
}

/** Where a course is: "Bengaluru, Karnataka". */
export const placeOf = (c: Pick<IndiaCourse, 'city' | 'state'>) => [c.city, c.state].filter(Boolean).join(', ')
