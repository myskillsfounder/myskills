/**
 * Study abroad (docs/supabase-study-abroad.sql): programmes to study in
 * another country, added by the team by country, and students' applications.
 */
import { supabase } from './supabase'

export type StudyStatus = 'draft' | 'open' | 'closed'
export type ApplicationStatus = 'applied' | 'in_review' | 'shortlisted' | 'offered' | 'enrolled' | 'not_selected' | 'withdrawn'

export type StudyTheme = 'violet' | 'orange' | 'teal' | 'pink' | 'blue' | 'amber'

export interface StudyProgramme {
  id: string
  slug: string
  title: string
  country: string
  /** Two letters, for the flag (docs/supabase-study-abroad-v2.sql). */
  country_code?: string | null
  /** The partner university. */
  university?: string | null
  /** Short chips on the card. */
  tags?: string[]
  /** An optional ribbon: "Most popular", "New". */
  badge?: string | null
  /** One line at the foot of the card: "Low fees". */
  highlight?: string | null
  /** Shown large at the top. */
  featured?: boolean
  theme?: StudyTheme
  field: string | null
  level: string | null
  summary: string | null
  duration: string | null
  language: string | null
  intake: string | null
  fees: string | null
  apply_by: string | null
  status: StudyStatus
  my_status?: ApplicationStatus | null
  /* By country, university and course (docs/supabase-study-abroad-countries.sql). */
  university_id?: string | null
  category?: StudyCategory | null
  degree?: StudyDegree | null
  /** What a student can study after it: "MBA, 2 years". */
  next_level?: string | null
  /** Tuition a year, and the whole course with the extras, in US dollars. */
  fee_usd_year?: number | null
  fee_usd_total?: number | null
}

export type StudyCategory = 'medicine' | 'dentistry' | 'nursing' | 'engineering' | 'computing' | 'business' | 'architecture' | 'design' | 'science' | 'other'
export type StudyDegree = 'bachelor' | 'master' | 'integrated' | 'doctoral' | 'diploma'

export const CATEGORY_LABEL: Record<StudyCategory, string> = {
  medicine: 'Medicine (MBBS)',
  dentistry: 'Dentistry',
  nursing: 'Nursing',
  engineering: 'Engineering',
  computing: 'Computing & IT',
  business: 'Business',
  architecture: 'Architecture',
  design: 'Design',
  science: 'Science',
  other: 'Other',
}
export const DEGREE_LABEL: Record<StudyDegree, string> = {
  bachelor: 'Bachelor’s',
  master: 'Master’s',
  integrated: 'Integrated degree',
  doctoral: 'Doctorate',
  diploma: 'Diploma',
}

/** What the subject filters look at, so the visitors' summary can use them too. */
export type CourseLike = Pick<StudyProgramme, 'title' | 'category' | 'degree' | 'country_code' | 'fee_usd_year'>

const isCyber = (p: CourseLike) => /cyber/i.test(p.title)

/**
 * The subjects on Study abroad: what students look for, not every category.
 * The trending ones lead the page as tiles (Paul, 16 Dec 2026: "show top
 * trending programmes such as Nursing, Medicine, Cyber security").
 */
export const COURSE_FILTERS: { id: string; label: string; blurb: string; trending?: boolean; match: (p: CourseLike) => boolean }[] = [
  { id: 'mbbs', label: 'Medicine (MBBS)', blurb: 'Become a doctor, taught in English', trending: true, match: (p) => p.category === 'medicine' },
  { id: 'nursing', label: 'Nursing', blurb: 'A nursing degree, and a career in Europe', trending: true, match: (p) => p.category === 'nursing' },
  { id: 'cyber', label: 'Cyber security', blurb: 'Defend networks, systems and data', trending: true, match: isCyber },
  {
    id: 'computing',
    label: 'Computer science & AI',
    blurb: 'Software, data and artificial intelligence',
    trending: true,
    match: (p) => p.category === 'computing' && !isCyber(p),
  },
  { id: 'dentistry', label: 'Dentistry', blurb: 'Dental surgery, taught in English', trending: true, match: (p) => p.category === 'dentistry' },
  { id: 'business', label: 'Business & MBA', blurb: 'BBA, MBA, finance and economics', trending: true, match: (p) => p.category === 'business' },
  { id: 'engineering', label: 'Engineering', blurb: 'Mechanical, electrical, chemical and more', match: (p) => p.category === 'engineering' },
  { id: 'architecture-design', label: 'Architecture & design', blurb: 'Buildings, cities and design', match: (p) => p.category === 'architecture' || p.category === 'design' },
  { id: 'masters', label: 'Master’s', blurb: 'After your bachelor’s', match: (p) => p.degree === 'master' },
]

export interface StudyCountry {
  code: string
  name: string
  tagline: string | null
  intro: string | null
  facts: string[]
  eligibility: string | null
  sort: number
}

export interface FeeRow {
  label: string
  usd: number | null
  note: string | null
}

export interface StudyUniversity {
  id: string
  slug: string
  country_code: string
  name: string
  short_name: string | null
  city: string | null
  kind: 'public' | 'private' | null
  founded: number | null
  students: string | null
  ranking: string | null
  about: string | null
  website: string | null
  scholarships: string | null
  fee_rows: FeeRow[]
  fee_note: string | null
  status: 'draft' | 'open'
  sort: number
}

export interface StudyCatalogue {
  countries: StudyCountry[]
  universities: StudyUniversity[]
  programmes: StudyProgramme[]
  usd_inr: number
  rate_date: string
}

export interface MyStudyApplication {
  id: string
  status: ApplicationStatus
  created_at: string
  phone: string | null
  education: string | null
  english_level: string | null
  intake: string | null
  note: string | null
}

export interface StudyProgrammeFull extends StudyProgramme {
  details: string | null
  my_application: MyStudyApplication | null
  university_info?: StudyUniversity | null
  country_info?: StudyCountry | null
  usd_inr?: number | null
  rate_date?: string | null
}

export interface AdminStudyProgramme extends StudyProgrammeFull {
  created_at: string
  updated_at: string
  applications: number
  new: number
}

export interface AdminStudyApplication {
  id: string
  created_at: string
  updated_at: string
  status: ApplicationStatus
  programme_id: string
  programme: string
  country: string
  student_id: string
  name: string
  email: string
  phone: string | null
  education: string | null
  english_level: string | null
  intake: string | null
  note: string | null
  team_note: string | null
  reviewed_at: string | null
}

export const APPLICATION_STATUS: Record<ApplicationStatus, { label: string; tone: 'neutral' | 'brand' | 'success' | 'warning' | 'danger' }> = {
  applied: { label: 'Applied', tone: 'brand' },
  in_review: { label: 'In review', tone: 'warning' },
  shortlisted: { label: 'Shortlisted', tone: 'warning' },
  offered: { label: 'Offer', tone: 'success' },
  enrolled: { label: 'Enrolled', tone: 'success' },
  not_selected: { label: 'Not selected', tone: 'neutral' },
  withdrawn: { label: 'Withdrawn', tone: 'neutral' },
}

/** What each step means for the student. */
export const APPLICATION_NEXT: Record<ApplicationStatus, string> = {
  applied: 'We have your application. The MySkills team will contact you within a few working days.',
  in_review: 'The team is reviewing your documents and eligibility.',
  shortlisted: 'You’re shortlisted. Your mentor will help you prepare the university application and admission test.',
  offered: 'You have an offer. Next: pre-enrolment, then your study visa.',
  enrolled: 'You’re enrolled. Congratulations!',
  not_selected: 'This time it didn’t work out. Talk to a mentor about other options.',
  withdrawn: 'You withdrew this application. You can apply again while the programme is open.',
}

function fail(error: { message?: string }): never {
  throw new Error(error.message?.trim() || 'Something went wrong.')
}

/** Null until the SQL is run. */
export async function fetchStudyProgrammes(): Promise<StudyProgramme[] | null> {
  const { data, error } = await supabase.rpc('study_abroad_programmes')
  if (error) {
    if (error.code === 'PGRST202') return null
    fail(error)
  }
  return (data ?? []) as StudyProgramme[]
}

/** Countries, universities and courses in one call. Null until the SQL is run. */
export async function fetchStudyCatalogue(): Promise<StudyCatalogue | null> {
  const { data, error } = await supabase.rpc('study_abroad_catalogue')
  if (error) {
    if (error.code === 'PGRST202') return null
    fail(error)
  }
  return data as StudyCatalogue
}

/** One course as a visitor sees it; the newer fields arrive once the SQL is re-run. */
export type GlimpseCourse = Pick<StudyProgramme, 'title' | 'country' | 'country_code' | 'university' | 'category' | 'degree' | 'duration' | 'fee_usd_year' | 'status' | 'featured'> &
  Partial<Pick<StudyProgramme, 'slug' | 'summary' | 'highlight' | 'language' | 'intake' | 'fee_usd_total'>>

/** What a visitor who hasn't signed in sees (docs/supabase-study-abroad-glimpse.sql). */
export interface StudyGlimpse {
  countries: Pick<StudyCountry, 'code' | 'name' | 'tagline'>[]
  programmes: GlimpseCourse[]
  usd_inr: number
  rate_date: string
}

/** Null until the SQL is run, or if it fails: the page then shows its words only. */
export async function fetchStudyGlimpse(): Promise<StudyGlimpse | null> {
  const { data, error } = await supabase.rpc('study_abroad_glimpse')
  if (error) return null
  return data as StudyGlimpse
}

/** "USD 4,000". */
export const usd = (n: number) => `USD ${Math.round(n).toLocaleString('en-US')}`

/** "₹3.7 lakh", "₹92,000", "₹1.2 crore": how Indian families say it. */
export function rupees(n: number): string {
  if (n >= 1e7) return `₹${(n / 1e7).toFixed(n >= 1e8 ? 0 : 1).replace(/\.0$/, '')} crore`
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(1).replace(/\.0$/, '')} lakh`
  return `₹${(Math.round(n / 100) * 100).toLocaleString('en-IN')}`
}

/** "USD 4,000 (about ₹3.7 lakh)" (Paul, 16 Dec 2026: "show USD with rupees"). */
export function usdWithRupees(n: number | null | undefined, rate: number | null | undefined): string | null {
  if (n == null) return null
  return rate ? `${usd(n)} (about ${rupees(n * rate)})` : usd(n)
}

export async function fetchStudyProgramme(slug: string): Promise<StudyProgrammeFull | null> {
  const { data, error } = await supabase.rpc('study_abroad_programme', { p_slug: slug })
  if (error) {
    if (error.code === 'PGRST202') return null
    fail(error)
  }
  return (data as StudyProgrammeFull | null) ?? null
}

export interface StudyApplicationForm {
  phone: string
  education: string
  english: string
  intake: string
  note: string
}

export async function applyStudyAbroad(programmeId: string, f: StudyApplicationForm): Promise<void> {
  const { error } = await supabase.rpc('apply_study_abroad', {
    p_programme: programmeId,
    p_phone: f.phone,
    p_education: f.education,
    p_english: f.english,
    p_intake: f.intake,
    p_note: f.note,
  })
  if (error) fail(error)
}

export async function withdrawStudyAbroad(programmeId: string): Promise<void> {
  const { error } = await supabase.rpc('withdraw_study_abroad', { p_programme: programmeId })
  if (error) fail(error)
}

/* ------------------------------------------------------------ the team */

/** Null until the SQL is run. */
export async function fetchAdminStudyAbroad(): Promise<{ programmes: AdminStudyProgramme[]; applications: AdminStudyApplication[] } | null> {
  const { data, error } = await supabase.rpc('admin_study_abroad')
  if (error) {
    if (error.code === 'PGRST202') return null
    fail(error)
  }
  return data as { programmes: AdminStudyProgramme[]; applications: AdminStudyApplication[] }
}

export type StudyProgrammeDraft = Omit<StudyProgrammeFull, 'id' | 'my_application' | 'my_status' | 'university_info' | 'country_info' | 'usd_inr' | 'rate_date'> & { id: string | null }

export interface AdminStudyPlaces {
  countries: StudyCountry[]
  universities: (StudyUniversity & { courses: number; open_courses: number })[]
  usd_inr: number
  rate_date: string
}

/** Null until the SQL is run. */
export async function fetchAdminStudyPlaces(): Promise<AdminStudyPlaces | null> {
  const { data, error } = await supabase.rpc('admin_study_abroad_places')
  if (error) {
    if (error.code === 'PGRST202') return null
    fail(error)
  }
  return data as AdminStudyPlaces
}

export async function saveStudyCountry(c: StudyCountry): Promise<void> {
  const { error } = await supabase.rpc('admin_save_study_abroad_country', { p: c })
  if (error) fail(error)
}

export type StudyUniversityDraft = Omit<StudyUniversity, 'id'> & { id: string | null }

export async function saveStudyUniversity(u: StudyUniversityDraft): Promise<string> {
  const { error, data } = await supabase.rpc('admin_save_study_abroad_university', { p: u })
  if (error) fail(error)
  return data as string
}

export async function setStudyRate(usdInr: number): Promise<void> {
  const { error } = await supabase.rpc('admin_set_study_abroad_rate', { p_usd_inr: usdInr })
  if (error) fail(error)
}

export async function saveStudyProgramme(p: StudyProgrammeDraft): Promise<string> {
  const { data, error } = await supabase.rpc('admin_save_study_abroad_programme', { p })
  if (error) fail(error)
  return data as string
}

export async function setStudyApplication(id: string, status: Exclude<ApplicationStatus, 'withdrawn'>, note: string): Promise<void> {
  const { error } = await supabase.rpc('admin_set_study_abroad_application', { p_id: id, p_status: status, p_note: note })
  if (error) fail(error)
}

export const dateText = (d: string | null) =>
  d ? new Date(`${d.length === 10 ? `${d}T00:00:00` : d}`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : ''

/*
 * Destinations that aren't open yet, and who wants them
 * (docs/supabase-study-abroad-interest.sql). The list is what students most
 * often ask about; a country with a live programme shows as open instead.
 */
export const COMING_SOON: { code: string; country: string; note: string }[] = [
  { code: 'de', country: 'Germany', note: 'Low or no tuition at public universities' },
  { code: 'ie', country: 'Ireland', note: 'English-taught, strong in tech and health' },
  { code: 'gb', country: 'United Kingdom', note: 'One-year master’s degrees' },
  { code: 'ca', country: 'Canada', note: 'Work while you study' },
  { code: 'au', country: 'Australia', note: 'Post-study work options' },
  { code: 'nz', country: 'New Zealand', note: 'Small classes, high quality of life' },
  { code: 'fr', country: 'France', note: 'Business and design schools' },
  { code: 'nl', country: 'Netherlands', note: 'Hundreds of courses in English' },
  { code: 'ae', country: 'United Arab Emirates', note: 'Close to home, global campuses' },
  { code: 'sg', country: 'Singapore', note: 'Asia’s education hub' },
]

/** For the team: students wanting each country, most first. Null before the SQL is run. */
export async function fetchStudyInterestCounts(): Promise<{ country_code: string; students: number }[] | null> {
  const { data, error } = await supabase.rpc('admin_study_abroad_interest')
  if (error) return null
  return (data ?? []) as { country_code: string; students: number }[]
}
