/**
 * Requests to partner with MySkills (docs/supabase-partner-requests.sql).
 * Partners no longer make portal accounts (Paul, 8 Dec 2026): a mentor,
 * counsellor, career guide, company or institution sends a request, and the
 * team follows it up. Only the team signs in to the portal.
 */
import { supabase } from './supabase'
import type { PortalRole } from './portalAccess'

function fail(error: { message?: string }): never {
  throw new Error(error.message?.trim() || 'Something went wrong.')
}

const NOT_READY = 'This isn’t ready yet. Please try again in a little while.'

export interface PartnerRequestInput {
  role: PortalRole
  name: string
  organisation: string
  email: string
  phone: string
  message: string
}

export async function submitPartnerRequest(r: PartnerRequestInput): Promise<void> {
  const { error } = await supabase.rpc('submit_partner_request', {
    p_role: r.role,
    p_name: r.name.trim(),
    p_organisation: r.organisation.trim() || null,
    p_email: r.email.trim(),
    p_phone: r.phone.trim(),
    p_message: r.message.trim() || null,
  })
  if (error) {
    if (error.code === 'PGRST202') throw new Error(NOT_READY)
    fail(error)
  }
}

/* -- the team -------------------------------------------------------------- */

export type PartnerRequestStatus = 'new' | 'contacted' | 'partnered' | 'declined'

export const PARTNER_STATUS: Record<PartnerRequestStatus, { label: string; tone: 'brand' | 'warning' | 'success' | 'neutral' }> = {
  new: { label: 'New', tone: 'brand' },
  contacted: { label: 'Contacted', tone: 'warning' },
  partnered: { label: 'Partnered', tone: 'success' },
  declined: { label: 'Declined', tone: 'neutral' },
}

export interface PartnerRequest {
  id: string
  created_at: string
  updated_at: string
  role: PortalRole
  name: string
  organisation: string | null
  email: string
  phone: string | null
  message: string | null
  status: PartnerRequestStatus
  team_note: string | null
  /** 'form', or 'portal sign-up' for someone who signed up before the form. */
  source: string
  handled_by_name: string | null
}

/** Null (not an error) until the SQL is run. */
export async function fetchPartnerRequests(): Promise<PartnerRequest[] | null> {
  const { data, error } = await supabase.rpc('admin_partner_requests')
  if (error) {
    if (error.code === 'PGRST202') return null
    fail(error)
  }
  return (data ?? []) as PartnerRequest[]
}

export async function updatePartnerRequest(id: string, status: PartnerRequestStatus, note: string): Promise<void> {
  const { error } = await supabase.rpc('admin_update_partner_request', { p_id: id, p_status: status, p_note: note })
  if (error) fail(error)
}
