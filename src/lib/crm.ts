/**
 * The desks' CRM (docs/supabase-desk-crm.sql): every student lead on a desk
 * in one list, with a stage, an owner, a next follow-up and a timeline. The
 * super admin sees every desk; everyone else only their desks'.
 */
import { supabase } from './supabase'
import type { DeskId } from './desks'

export type CrmStage = 'new' | 'contacted' | 'interested' | 'in_progress' | 'won' | 'lost'
export type CrmKind =
  | 'india-application'
  | 'abroad-application'
  | 'institution-lead'
  | 'cr-lead'
  | 'internship-application'
  | 'mentor-request'
  | 'support-request'
  | 'internship-interest'
export type CrmActivityType = 'call' | 'whatsapp' | 'email' | 'meeting' | 'note' | 'stage' | 'owner' | 'follow_up'

export interface CrmLead {
  kind: CrmKind
  ref: string
  desk: DeskId
  name: string
  email: string | null
  phone: string | null
  about: string | null
  message: string | null
  source_status: string
  created_at: string
  stage: CrmStage
  owner_id: string | null
  owner_name: string | null
  next_follow_up: string | null
  lost_reason: string | null
  last_activity_at: string | null
  activities: number
  student_id: string | null
}

export interface CrmActivity {
  id: string
  at: string
  by_name: string
  type: CrmActivityType
  body: string | null
}

export const STAGES: CrmStage[] = ['new', 'contacted', 'interested', 'in_progress', 'won', 'lost']

/** "Won" in each desk's own words. */
const WON: Record<DeskId, string> = {
  'study-india': 'Enrolled',
  institutions: 'Enrolled',
  'study-abroad': 'Enrolled',
  internships: 'Placed',
  mentoring: 'Matched',
  wellness: 'Supported',
}

export function stageLabel(s: CrmStage, desk?: DeskId): string {
  if (s === 'won') return desk ? WON[desk] : 'Won'
  return { new: 'New', contacted: 'Contacted', interested: 'Interested', in_progress: 'In progress', lost: 'Lost' }[s]
}

export const STAGE_TONE: Record<CrmStage, string> = {
  new: 'bg-sky-50 text-sky-800',
  contacted: 'bg-violet-50 text-violet-800',
  interested: 'bg-amber-50 text-amber-800',
  in_progress: 'bg-orange-50 text-orange-800',
  won: 'bg-emerald-50 text-emerald-800',
  lost: 'bg-ink-100 text-ink-600',
}

/** Where the lead came from, and the page that has its own record. */
export const KIND: Record<CrmKind, { label: string; to: string }> = {
  'india-application': { label: 'Application', to: '/hq/study-in-india' },
  'abroad-application': { label: 'Application', to: '/hq/study-abroad' },
  'institution-lead': { label: 'Institute enquiry', to: '/hq/institution-leads' },
  'cr-lead': { label: 'Programme lead', to: '/hq/cr-leads' },
  'internship-application': { label: 'Internship application', to: '/hq/internships' },
  'mentor-request': { label: 'Mentor request', to: '/hq/mentor-sessions' },
  'support-request': { label: 'Support request', to: '/hq/wellness' },
  // Applied with a CV from Home (docs/supabase-internship-cv-leads.sql).
  'internship-interest': { label: 'Internship application (CV)', to: '/hq/internships' },
}

export const ACTIVITY_LABEL: Record<CrmActivityType, string> = {
  call: 'Call',
  whatsapp: 'WhatsApp',
  email: 'Email',
  meeting: 'Meeting',
  note: 'Note',
  stage: 'Stage',
  owner: 'Owner',
  follow_up: 'Follow-up',
}

export const isOpen = (l: Pick<CrmLead, 'stage'>) => l.stage !== 'won' && l.stage !== 'lost'

/** Today as YYYY-MM-DD, in the browser's own time zone. */
export const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const isDue = (l: CrmLead) => isOpen(l) && !!l.next_follow_up && l.next_follow_up <= today()

function fail(error: { message?: string }): never {
  throw new Error(error.message?.trim() || 'Something went wrong.')
}

/** Null until the SQL is run. */
export async function fetchCrmLeads(desk?: DeskId): Promise<CrmLead[] | null> {
  const { data, error } = await supabase.rpc('crm_desk_leads', { p_desk: desk ?? null })
  if (error) {
    if (error.code === 'PGRST202' || error.code === '42883') return null
    fail(error)
  }
  return (data ?? []) as CrmLead[]
}

export async function fetchTimeline(l: Pick<CrmLead, 'kind' | 'ref'>): Promise<CrmActivity[]> {
  const { data, error } = await supabase.rpc('crm_lead_timeline', { p_kind: l.kind, p_ref: l.ref })
  if (error) fail(error)
  return (data ?? []) as CrmActivity[]
}

export interface CrmChange {
  stage?: CrmStage
  followUp?: string | null
  lostReason?: string
}

export async function updateLead(l: Pick<CrmLead, 'kind' | 'ref'>, c: CrmChange): Promise<void> {
  const { error } = await supabase.rpc('crm_update_lead', {
    p_kind: l.kind,
    p_ref: l.ref,
    p_stage: c.stage ?? null,
    p_follow_up: c.followUp ?? null,
    p_clear_follow_up: c.followUp === null,
    p_lost_reason: c.lostReason ?? null,
  })
  if (error) fail(error)
}

export async function logActivity(l: Pick<CrmLead, 'kind' | 'ref'>, type: CrmActivityType, body: string): Promise<void> {
  const { error } = await supabase.rpc('crm_log_activity', { p_kind: l.kind, p_ref: l.ref, p_type: type, p_body: body })
  if (error) fail(error)
}

/** Each desk's owner, who owns every lead on it (super admin only).
 *  docs/supabase-remove-agents-desk-owners.sql. */
export interface DeskOwner {
  desk: DeskId
  user_id: string
  name: string
}

export async function fetchDeskOwners(): Promise<DeskOwner[]> {
  const { data, error } = await supabase.rpc('crm_desk_owners_list')
  if (error) fail(error)
  return (data ?? []) as DeskOwner[]
}

export async function setDeskOwner(desk: DeskId, userId: string | null): Promise<void> {
  const { error } = await supabase.rpc('crm_set_desk_owner', { p_desk: desk, p_user: userId })
  if (error) fail(error)
}

export async function fetchDeskPeople(desk: DeskId): Promise<{ user_id: string; name: string }[]> {
  const { data, error } = await supabase.rpc('crm_desk_people', { p_desk: desk })
  if (error) fail(error)
  return (data ?? []) as { user_id: string; name: string }[]
}

/** A short-lived link to the CV of an 'internship-interest' lead (Internships desk only). */
export async function leadCvLink(ref: string): Promise<string> {
  const { data, error } = await supabase.rpc('admin_internship_interest_cv', { p_id: ref })
  if (error) fail(error)
  if (!data) throw new Error('This application has no CV any more.')
  const signed = await supabase.storage.from('cvs').createSignedUrl(data as string, 300)
  if (signed.error || !signed.data?.signedUrl) throw new Error('Couldn’t open that CV.')
  return signed.data.signedUrl
}

/** A phone number as WhatsApp wants it: digits only, India's code if missing. */
export function whatsappLink(phone: string): string {
  let d = phone.replace(/\D/g, '')
  if (d.length === 10) d = `91${d}`
  return `https://wa.me/${d}`
}
