/**
 * Institution partner onboarding: public applications, admin review, public
 * listing. Mirrors src/lib/mentors.ts — see docs/supabase-institution-partner-onboarding.sql.
 *
 * Applications and the published listing are separate tables on purpose —
 * applications carry an email and phone number, and RLS can only filter rows,
 * not columns, so anything readable by the public would expose those too.
 */
import { supabase } from './supabase'

/** A published, approved institution partner. Everything here is
 *  world-readable by design. */
export interface InstitutionPartner {
  id: string
  legal_name: string
  courses_offered: string[]
  years_in_education: number
  city: string | null
  google_profile_url: string | null
  google_rating: number | null
  website_url: string | null
  logo_url: string | null
  /** Checked by the MySkills team (an approved partner). False for an academy
   *  listed without applying (docs/supabase-institutions-calicut-dm.sql);
   *  missing before that SQL, when every listing was a partner. */
  verified?: boolean
}

export type InstitutionApplicationStatus = 'pending' | 'approved' | 'rejected'

/** An application, as an admin sees it — includes the private contact fields. */
export interface InstitutionPartnerApplication {
  id: string
  created_at: string
  status: InstitutionApplicationStatus
  reviewed_at: string | null
  review_note: string | null
  legal_name: string
  courses_offered: string[]
  years_in_education: number
  city: string | null
  google_profile_url: string | null
  google_rating: number | null
  website_url: string | null
  contact_name: string
  contact_role: string | null
  email: string
  phone: string | null
  additional_info: string | null
}

export interface InstitutionPartnerApplicationInput {
  legal_name: string
  courses_offered: string[]
  years_in_education: number
  city?: string
  google_profile_url?: string
  google_rating?: number
  website_url?: string
  contact_name: string
  contact_role?: string
  email: string
  phone?: string
  additional_info?: string
}

const blankToNull = (v: string | undefined) => {
  const t = (v ?? '').trim()
  return t === '' ? null : t
}

/** Supabase rejects with a plain `{ message, details, hint, code }` object,
 *  not an Error — normalise here so every caller gets a readable message. */
function raise(error: { message?: string; hint?: string | null } | null): never {
  const message = error?.message?.trim()
  throw new Error(
    message ? (error?.hint ? `${message} (${error.hint})` : message) : 'Something went wrong.',
  )
}

/**
 * Submit an application. Works signed out — an applying institution is an
 * outside party who shouldn't need a learner account first.
 *
 * No `.select()` on the way out: the insert policy lets anyone write, but only
 * admins can read the table back, so asking for the inserted row would fail.
 */
export async function submitInstitutionPartnerApplication(
  input: InstitutionPartnerApplicationInput,
): Promise<void> {
  const { error } = await supabase.from('institution_partner_applications').insert({
    legal_name: input.legal_name.trim(),
    courses_offered: input.courses_offered.map((c) => c.trim()).filter(Boolean).slice(0, 15),
    years_in_education: input.years_in_education,
    city: blankToNull(input.city),
    google_profile_url: blankToNull(input.google_profile_url),
    google_rating: input.google_rating ?? null,
    website_url: blankToNull(input.website_url),
    contact_name: input.contact_name.trim(),
    contact_role: blankToNull(input.contact_role),
    email: input.email.trim(),
    phone: blankToNull(input.phone),
    additional_info: blankToNull(input.additional_info),
  })
  if (error) raise(error)
}

const PARTNER_COLUMNS = 'id, legal_name, courses_offered, years_in_education, city, google_profile_url, google_rating, website_url, logo_url'

export async function fetchInstitutionPartners(): Promise<InstitutionPartner[]> {
  const list = (columns: string) =>
    supabase.from('institution_partners').select(columns).order('sort_order', { ascending: true }).order('created_at', { ascending: true })
  let { data, error } = await list(`${PARTNER_COLUMNS}, verified`)
  // Before docs/supabase-institutions-calicut-dm.sql there is no `verified`.
  if (error && /verified/.test(error.message ?? '')) ({ data, error } = await list(PARTNER_COLUMNS))
  if (error) raise(error)
  return (data ?? []) as unknown as InstitutionPartner[]
}

/** Admin only — returns nothing for everyone else, since RLS filters the rows. */
export async function fetchInstitutionPartnerApplications(
  status?: InstitutionApplicationStatus,
): Promise<InstitutionPartnerApplication[]> {
  let query = supabase
    .from('institution_partner_applications')
    .select(
      'id, created_at, status, reviewed_at, review_note, legal_name, courses_offered, years_in_education, city, google_profile_url, google_rating, website_url, contact_name, contact_role, email, phone, additional_info',
    )
    .order('created_at', { ascending: false })
  if (status) query = query.eq('status', status)

  const { data, error } = await query
  if (error) raise(error)
  return (data ?? []) as InstitutionPartnerApplication[]
}

/** Flips the status and publishes the listing in one transaction. */
export async function approveInstitutionPartnerApplication(id: string): Promise<void> {
  const { error } = await supabase.rpc('approve_institution_partner_application', { app_id: id })
  if (error) raise(error)
}

/** Also unpublishes, so reversing an approval is a single action. */
export async function rejectInstitutionPartnerApplication(id: string, note?: string): Promise<void> {
  const { error } = await supabase.rpc('reject_institution_partner_application', {
    app_id: id,
    note: blankToNull(note),
  })
  if (error) raise(error)
}

/* ========================================================================== */
/* COURSES                                                                    */
/* ========================================================================== */

/** Per-course detail (name + duration) for a listing — separate from the
 *  flat courses_offered names on InstitutionPartner, which come straight
 *  from an application and don't carry duration. Populated per-institution
 *  by an admin curating that listing (see docs/supabase-institution-partner-courses.sql).
 *  A partner with no rows here just has no detailed course list yet. */
export interface InstitutionPartnerCourse {
  id: string
  institution_id: string
  name: string
  duration: string | null
  sort_order: number
}

export async function fetchInstitutionCourses(
  institutionIds: string[],
): Promise<InstitutionPartnerCourse[]> {
  if (institutionIds.length === 0) return []
  const { data, error } = await supabase
    .from('institution_partner_courses')
    .select('id, institution_id, name, duration, sort_order')
    .in('institution_id', institutionIds)
    .order('sort_order', { ascending: true })
  if (error) raise(error)
  return (data ?? []) as InstitutionPartnerCourse[]
}

/* ========================================================================== */
/* RATINGS                                                                    */
/* ========================================================================== */

/** One student's rating of one institution. Raw rows rather than a
 *  pre-aggregated stats call — the caller (a card showing several
 *  institutions at once) needs both the per-institution average AND
 *  whether the current viewer already rated it, and both are cheap to
 *  derive client-side from the same small row set. */
export interface InstitutionPartnerRating {
  institution_id: string
  profile_id: string
  rating: number
}

export async function fetchInstitutionRatings(
  institutionIds: string[],
): Promise<InstitutionPartnerRating[]> {
  if (institutionIds.length === 0) return []
  const { data, error } = await supabase
    .from('institution_partner_ratings')
    .select('institution_id, profile_id, rating')
    .in('institution_id', institutionIds)
  if (error) raise(error)
  return (data ?? []) as InstitutionPartnerRating[]
}

/** Upsert — rating again updates the student's existing row (RLS only lets
 *  them touch their own) rather than adding a second one. */
export async function rateInstitutionPartner(
  institutionId: string,
  userId: string,
  rating: number,
): Promise<void> {
  const { error } = await supabase.from('institution_partner_ratings').upsert(
    {
      institution_id: institutionId,
      profile_id: userId,
      rating,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'institution_id,profile_id' },
  )
  if (error) raise(error)
}

/* ========================================================================== */
/* THE TEAM ADDS OR EDITS A LISTING                                           */
/* ========================================================================== */

/** What the team fills in to list an institute directly, without an
 *  application (Paul, 9 Dec 2026: the Study in India desk handles every
 *  institute). The table's policy lets anyone with 'institution-partners'
 *  write it (docs/supabase-staff-permissions.sql), so no new SQL. */
export interface InstitutionDraft {
  legal_name: string
  city: string
  years_in_education: string
  /** One per line: "Digital Marketing, 3 months" (the duration is optional). */
  courses: string
  google_rating: string
  google_profile_url: string
  website_url: string
  logo_url: string
  verified: boolean
}

export function institutionDraftOf(p?: InstitutionPartner, courses?: InstitutionPartnerCourse[]): InstitutionDraft {
  const lines = courses?.length
    ? courses.map((c) => (c.duration ? `${c.name}, ${c.duration}` : c.name))
    : (p?.courses_offered ?? [])
  return {
    legal_name: p?.legal_name ?? '',
    city: p?.city ?? '',
    years_in_education: p && p.years_in_education > 0 ? String(p.years_in_education) : '',
    courses: lines.join('\n'),
    google_rating: p?.google_rating != null ? String(p.google_rating) : '',
    google_profile_url: p?.google_profile_url ?? '',
    website_url: p?.website_url ?? '',
    logo_url: p?.logo_url ?? '',
    verified: p?.verified ?? true,
  }
}

/** "Name, duration" per line; the last comma splits off the duration. */
export function parseCourses(text: string): { name: string; duration: string | null }[] {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 15)
    .map((l) => {
      const i = l.lastIndexOf(',')
      const name = (i > 0 ? l.slice(0, i) : l).trim().slice(0, 120)
      const duration = i > 0 ? l.slice(i + 1).trim().slice(0, 40) || null : null
      return { name, duration }
    })
}

const httpsOrBlank = (v: string) => !v.trim() || /^https:\/\//i.test(v.trim())

export function institutionProblem(d: InstitutionDraft): string | null {
  if (d.legal_name.trim().length < 2) return 'Enter the institute’s name.'
  if (!d.city.trim()) return 'Enter the city.'
  if (parseCourses(d.courses).length === 0) return 'Add at least one course.'
  const years = d.years_in_education.trim()
  if (years && !(/^\d{1,3}$/.test(years) && Number(years) <= 150)) return 'Years in education should be a whole number.'
  const rating = d.google_rating.trim()
  if (rating && !(/^\d(\.\d)?$/.test(rating) && Number(rating) <= 5)) return 'The Google rating should be between 0 and 5, like 4.7.'
  if (!httpsOrBlank(d.google_profile_url) || !httpsOrBlank(d.website_url) || !httpsOrBlank(d.logo_url))
    return 'Links should start with https://'
  return null
}

/** Adds or updates the listing, then replaces its course list. */
export async function saveInstitution(id: string | null, d: InstitutionDraft): Promise<string> {
  const courses = parseCourses(d.courses)
  const row = {
    legal_name: d.legal_name.trim(),
    city: d.city.trim(),
    years_in_education: Number(d.years_in_education.trim() || 0),
    courses_offered: courses.map((c) => c.name),
    google_rating: d.google_rating.trim() ? Number(d.google_rating) : null,
    google_profile_url: blankToNull(d.google_profile_url),
    website_url: blankToNull(d.website_url),
    logo_url: blankToNull(d.logo_url),
    verified: d.verified,
  }
  let instId = id
  if (instId) {
    const { error } = await supabase.from('institution_partners').update(row).eq('id', instId)
    if (error) raise(error)
  } else {
    const { data, error } = await supabase.from('institution_partners').insert(row).select('id').single()
    if (error) raise(error)
    instId = (data as { id: string }).id
  }
  const { error: delError } = await supabase.from('institution_partner_courses').delete().eq('institution_id', instId)
  if (delError) raise(delError)
  const { error: insError } = await supabase
    .from('institution_partner_courses')
    .insert(courses.map((c, i) => ({ institution_id: instId, name: c.name, duration: c.duration, sort_order: i })))
  if (insError) raise(insError)
  return instId
}

/** Takes the institute off the site. Its courses and students' ratings go
 *  with it; its leads are kept, without the link. */
export async function removeInstitution(id: string): Promise<void> {
  const { error } = await supabase.from('institution_partners').delete().eq('id', id)
  if (error) raise(error)
}
