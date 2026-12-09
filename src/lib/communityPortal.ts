/**
 * Labels for the kinds of partner a student can be with, and the team's view
 * of who a student was with. The Community portal itself was removed
 * (Paul, 9 Dec 2026); its database tables keep the history these read.
 */
import { supabase } from './supabase'

export type CommunityResource = 'mentors' | 'wellness' | 'guidance' | 'internships' | 'institutions'

export const RESOURCE_LABEL: Record<CommunityResource, string> = {
  mentors: 'Mentors',
  wellness: 'Wellness',
  guidance: 'Career Guidance',
  internships: 'Internships',
  institutions: 'Institutions',
}

export type GrantedResource = Exclude<CommunityResource, 'mentors'>

function fail(error: { message?: string }): never {
  throw new Error(error.message?.trim() || 'Something went wrong.')
}

/** A partner a student is with, was with, or has been asked by: for the team. */
export interface StudentConnection {
  id: string
  resource: GrantedResource
  /** The company or institution, or the counsellor's or guide's name. */
  partner: string
  status: 'invited' | 'declined' | 'active' | 'ended'
  started_on: string
  ended_on: string | null
  asked_on: string
}

/** Null before docs/supabase-admin-internships.sql; an error otherwise. */
export async function fetchStudentConnections(studentId: string): Promise<StudentConnection[] | null> {
  const { data, error } = await supabase.rpc('admin_student_connections', { p_student: studentId })
  if (error) {
    if (error.code === 'PGRST202') return null
    fail(error)
  }
  return (data ?? []) as StudentConnection[]
}
