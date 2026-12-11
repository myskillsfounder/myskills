/**
 * Agents (docs/supabase-agent-partners.sql): team members who represent
 * several institutions and products. A manager adds each agent and links
 * their @myskills.org.in login; the agent then manages their own listings and
 * enquiries in Admin. Students see the listings as MySkills offers (never the
 * agent) and send an enquiry (Paul, 9 Dec 2026).
 */
import { supabase } from './supabase'

function fail(error: { message?: string; code?: string }): never {
  if (error.code === 'PGRST202') throw new Error('This isn’t ready yet. Please try again in a little while.')
  throw new Error(error.message?.trim() || 'Something went wrong.')
}

export type ListingKind = 'institution' | 'product'

/** Where an institution is; it decides which desk follows up its enquiries
 *  (docs/supabase-enquiry-routing.sql). Products have none. */
export type Destination = 'india' | 'abroad' | 'academy'

export const DESTINATION_LABEL: Record<Destination, string> = {
  india: 'In India',
  abroad: 'Abroad',
  academy: 'Academy in India',
}

/** Who follows up an enquiry. */
export type EnquiryDesk = 'agents' | 'study-india' | 'study-abroad' | 'institutions'

export const DESK_LABEL: Record<EnquiryDesk, string> = {
  agents: 'Agent',
  'study-india': 'Study in India desk',
  'study-abroad': 'Study abroad desk',
  institutions: 'Academies & institutions desk',
}

export const KIND_LABEL: Record<ListingKind, { one: string; many: string }> = {
  institution: { one: 'Institution', many: 'Institutions' },
  product: { one: 'Product', many: 'Products' },
}

/** A listing as students see it. */
export interface Listing {
  id: string
  kind: ListingKind
  title: string
  provider: string | null
  category: string | null
  location: string | null
  summary: string
  details: string | null
  highlights: string[]
  price: string | null
  link: string | null
  image_url: string | null
}

/* -- students -------------------------------------------------------------- */

/** Empty (not an error) until the SQL is run. */
export async function fetchListings(): Promise<Listing[]> {
  const { data, error } = await supabase.rpc('public_agent_listings')
  if (error) {
    if (error.code === 'PGRST202') return []
    fail(error)
  }
  return (data ?? []) as Listing[]
}

/** The listings this student has an open enquiry on. */
export async function fetchMyEnquiries(): Promise<Set<string>> {
  const { data, error } = await supabase.rpc('my_agent_enquiries')
  if (error) return new Set()
  return new Set(((data ?? []) as (string | { my_agent_enquiries: string })[]).map((x) => (typeof x === 'string' ? x : x.my_agent_enquiries)))
}

export async function sendEnquiry(listingId: string, phone: string, message: string): Promise<void> {
  const { error } = await supabase.rpc('submit_agent_enquiry', { p_listing: listingId, p_phone: phone.trim(), p_message: message.trim() || null })
  if (error) fail(error)
}

/* -- the team -------------------------------------------------------------- */

const TEAM_NOT_READY = 'Run docs/supabase-agent-partners.sql in Supabase to use this.'
function teamFail(error: { message?: string; code?: string }): never {
  if (error.code === 'PGRST202') throw new Error(TEAM_NOT_READY)
  fail(error)
}

export type AgentStatus = 'active' | 'paused'

export interface Agent {
  id: string
  created_at: string
  name: string
  organisation: string | null
  email: string | null
  phone: string | null
  city: string | null
  team_note: string | null
  status: AgentStatus
  listings: number
  published: number
  open_enquiries: number
  /** The agent's own team login, if linked. */
  login_email: string | null
}

export interface AgentDraft {
  name: string
  organisation: string
  email: string
  phone: string
  city: string
  team_note: string
  status: AgentStatus
  /** Their @myskills.org.in email, to sign in and manage their own listings. */
  login: string
}

/** Null (not an error) until the SQL is run. */
export async function fetchAgents(): Promise<Agent[] | null> {
  const { data, error } = await supabase.rpc('admin_agents')
  if (error) {
    if (error.code === 'PGRST202') return null
    fail(error)
  }
  return (data ?? []) as Agent[]
}

export async function saveAgent(id: string | null, d: AgentDraft): Promise<string> {
  const { data, error } = await supabase.rpc('admin_save_agent', {
    p_id: id,
    p_name: d.name,
    p_organisation: d.organisation,
    p_email: d.email,
    p_phone: d.phone,
    p_city: d.city,
    p_note: d.team_note,
    p_status: d.status,
    p_login: d.login,
  })
  if (error) teamFail(error)
  return data as string
}

export interface AdminListing extends Listing {
  agent_id: string
  /** Null for products, and until docs/supabase-enquiry-routing.sql is run. */
  destination?: Destination | null
  published: boolean
  created_at: string
}

export async function fetchAgentListings(agentId: string): Promise<AdminListing[]> {
  const { data, error } = await supabase.rpc('admin_agent_listings', { p_agent: agentId })
  if (error) teamFail(error)
  return (data ?? []) as AdminListing[]
}

export interface ListingDraft {
  kind: ListingKind
  /** Institutions only. */
  destination: Destination | null
  title: string
  provider: string
  category: string
  location: string
  summary: string
  details: string
  /** One per line, as typed. */
  highlights: string
  price: string
  link: string
  image_url: string
  published: boolean
}

export const SUMMARY_MAX = 240

export function listingProblem(d: ListingDraft): string | null {
  if (d.kind === 'institution' && !d.destination) return 'Choose whether the institution is in India, abroad, or an academy in India.'
  if (d.title.trim().length < 2) return 'Enter the name.'
  const s = d.summary.trim().length
  if (s < 10) return 'Write a short description (at least 10 characters).'
  if (s > SUMMARY_MAX) return `Keep the short description under ${SUMMARY_MAX} characters.`
  if (d.link.trim() && !/^https:\/\//i.test(d.link.trim())) return 'The website link should start with https://'
  if (d.image_url.trim() && !/^https:\/\//i.test(d.image_url.trim())) return 'The image link should start with https://'
  return null
}

export async function saveListing(id: string | null, agentId: string, d: ListingDraft): Promise<string> {
  const { data, error } = await supabase.rpc('admin_save_agent_listing', {
    p_id: id,
    p_agent: agentId,
    p_kind: d.kind,
    p_title: d.title,
    p_provider: d.provider,
    p_category: d.category,
    p_location: d.location,
    p_summary: d.summary,
    p_details: d.details,
    p_highlights: d.highlights
      .split('\n')
      .map((h) => h.trim())
      .filter(Boolean)
      .slice(0, 6),
    p_price: d.price,
    p_link: d.link,
    p_image: d.image_url,
    p_published: d.published,
    p_destination: d.kind === 'institution' ? d.destination : null,
  })
  if (error) teamFail(error)
  return data as string
}

export async function deleteListing(id: string): Promise<void> {
  const { error } = await supabase.rpc('admin_delete_agent_listing', { p_id: id })
  if (error) teamFail(error)
}

export type EnquiryStatus = 'new' | 'contacted' | 'closed'

export const ENQUIRY_STATUS: Record<EnquiryStatus, { label: string; tone: 'brand' | 'warning' | 'neutral' }> = {
  new: { label: 'New', tone: 'brand' },
  contacted: { label: 'Contacted', tone: 'warning' },
  closed: { label: 'Closed', tone: 'neutral' },
}

export interface Enquiry {
  id: string
  created_at: string
  updated_at: string
  listing_id: string | null
  listing_title: string
  listing_kind: ListingKind
  /** Who follows it up; 'agents' until docs/supabase-enquiry-routing.sql is run. */
  desk?: EnquiryDesk
  agent_id: string | null
  agent_name: string | null
  agent_phone: string | null
  agent_email: string | null
  student_id: string | null
  name: string
  email: string
  phone: string | null
  message: string | null
  status: EnquiryStatus
  team_note: string | null
  handled_by_name: string | null
}

export async function fetchEnquiries(): Promise<Enquiry[] | null> {
  const { data, error } = await supabase.rpc('admin_agent_enquiries')
  if (error) {
    if (error.code === 'PGRST202') return null
    fail(error)
  }
  return (data ?? []) as Enquiry[]
}

export async function updateEnquiry(id: string, status: EnquiryStatus, note: string): Promise<void> {
  const { error } = await supabase.rpc('admin_update_agent_enquiry', { p_id: id, p_status: status, p_note: note })
  if (error) teamFail(error)
}
