import { useCallback, useEffect, useState } from 'react'
import { Building2, ChevronDown, Eye, EyeOff, GraduationCap, Landmark, Mail, MapPin, Package, Pencil, Phone, Plane, Plus, Store, Trash2 } from 'lucide-react'
import { errorMessage } from '@/lib/errors'
import {
  deleteListing,
  DESK_LABEL,
  DESTINATION_LABEL,
  ENQUIRY_STATUS,
  fetchAgentListings,
  KIND_LABEL,
  listingProblem,
  saveAgent,
  saveListing,
  SUMMARY_MAX,
  updateEnquiry,
  type AdminListing,
  type Agent,
  type AgentDraft,
  type Destination,
  type Enquiry,
  type EnquiryStatus,
  type ListingDraft,
  type ListingKind,
} from '@/lib/agents'
import { Badge, Button, Chip, EmptyState, Input, Textarea } from '@/components/ui'

const DESTINATION_ICON = { india: Landmark, academy: GraduationCap, abroad: Plane } as const satisfies Record<Destination, unknown>

const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

/* -- An agent ---------------------------------------------------------------- */

const EMPTY_AGENT: AgentDraft = { name: '', organisation: '', email: '', phone: '', city: '', team_note: '', status: 'active', login: '' }

export function AgentForm({ agent, onSaved, onCancel }: { agent?: Agent; onSaved: () => void; onCancel: () => void }) {
  const [d, setD] = useState<AgentDraft>(
    agent
      ? {
          name: agent.name,
          organisation: agent.organisation ?? '',
          email: agent.email ?? '',
          phone: agent.phone ?? '',
          city: agent.city ?? '',
          team_note: agent.team_note ?? '',
          status: agent.status,
          login: agent.login_email ?? '',
        }
      : EMPTY_AGENT,
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k: keyof AgentDraft) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setD((x) => ({ ...x, [k]: e.target.value }))

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (d.name.trim().length < 2) return setError('Enter the agent’s name.')
    if (d.login.trim() && !/@myskills\.org\.in$/i.test(d.login.trim())) return setError('The login must be their @myskills.org.in email.')
    setBusy(true)
    setError('')
    try {
      await saveAgent(agent?.id ?? null, d)
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={(e) => void save(e)} className="card space-y-4 p-5 sm:p-6">
      <h3 className="font-display text-lg font-semibold text-ink-900">{agent ? `Edit ${agent.name}` : 'Add an agent'}</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Agent’s name" value={d.name} onChange={set('name')} maxLength={120} />
        <Input label="Agency name" required={false} value={d.organisation} onChange={set('organisation')} maxLength={160} />
        <Input label="Phone" required={false} value={d.phone} onChange={set('phone')} maxLength={32} />
        <Input label="Email" type="email" required={false} value={d.email} onChange={set('email')} maxLength={320} />
        <Input label="City" required={false} value={d.city} onChange={set('city')} maxLength={80} />
        <Input
          label="Their team login"
          type="email"
          required={false}
          value={d.login}
          onChange={set('login')}
          maxLength={320}
          placeholder="name@myskills.org.in"
          hint="So they can sign in to Admin and manage their own listings. They must have signed in once with this Google account."
        />
      </div>
      <Textarea
        label="Team note"
        required={false}
        rows={2}
        maxLength={2000}
        value={d.team_note}
        onChange={set('team_note')}
        hint="Only the team sees this: what was agreed, commission, who to call."
      />
      {agent && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Status">
          <Chip active={d.status === 'active'} onClick={() => setD((x) => ({ ...x, status: 'active' }))}>
            Active
          </Chip>
          <Chip active={d.status === 'paused'} onClick={() => setD((x) => ({ ...x, status: 'paused' }))}>
            Paused (listings hidden)
          </Chip>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" disabled={busy}>
          {busy ? 'Saving…' : agent ? 'Save Changes' : 'Add the Agent'}
        </Button>
        <Button size="sm" variant="ghost" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
        {error && <span className="text-sm text-red-600">{error}</span>}
      </div>
    </form>
  )
}

/* -- A listing --------------------------------------------------------------- */

const draftOf = (kind: ListingKind, l?: AdminListing): ListingDraft => ({
  kind: l?.kind ?? kind,
  destination: l?.destination ?? null,
  title: l?.title ?? '',
  provider: l?.provider ?? '',
  category: l?.category ?? '',
  location: l?.location ?? '',
  summary: l?.summary ?? '',
  details: l?.details ?? '',
  highlights: (l?.highlights ?? []).join('\n'),
  price: l?.price ?? '',
  link: l?.link ?? '',
  image_url: l?.image_url ?? '',
  published: l?.published ?? true,
})

function ListingForm({
  agentId,
  kind,
  listing,
  onSaved,
  onCancel,
}: {
  agentId: string
  kind: ListingKind
  listing?: AdminListing
  onSaved: () => void
  onCancel: () => void
}) {
  const [d, setD] = useState<ListingDraft>(draftOf(kind, listing))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k: keyof ListingDraft) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setD((x) => ({ ...x, [k]: e.target.value }))
  const inst = d.kind === 'institution'

  async function save(e: React.FormEvent) {
    e.preventDefault()
    const problem = listingProblem(d)
    if (problem) return setError(problem)
    setBusy(true)
    setError('')
    try {
      await saveListing(listing?.id ?? null, agentId, d)
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={(e) => void save(e)} className="space-y-4 rounded-2xl border border-ink-900/[0.08] bg-ink-50 p-4 sm:p-5">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Kind">
        {(['institution', 'product'] as const).map((k) => (
          <Chip key={k} active={d.kind === k} icon={k === 'institution' ? Building2 : Package} onClick={() => setD((x) => ({ ...x, kind: k }))}>
            {KIND_LABEL[k].one}
          </Chip>
        ))}
      </div>
      {inst && (
        <div>
          <p className="text-sm font-medium text-ink-800">Where is it?</p>
          <div className="mt-1.5 flex flex-wrap gap-2" role="group" aria-label="Where is it?">
            {(['india', 'academy', 'abroad'] as const satisfies readonly Destination[]).map((x) => (
              <Chip key={x} active={d.destination === x} icon={DESTINATION_ICON[x]} onClick={() => setD((v) => ({ ...v, destination: x }))}>
                {DESTINATION_LABEL[x]}
              </Chip>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-ink-500">
            {d.destination === 'india'
              ? 'Students’ enquiries go to the Study in India desk.'
              : d.destination === 'abroad'
                ? 'Students’ enquiries go to the Study abroad desk.'
                : d.destination === 'academy'
                  ? 'An academy or training institute: students’ enquiries go to the Academies & institutions desk.'
                  : 'This decides which desk follows up students’ enquiries.'}
          </p>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label={inst ? 'Institution name' : 'Product name'} value={d.title} onChange={set('title')} maxLength={140} />
        <Input
          label={inst ? 'Part of (university or group)' : 'Made by'}
          required={false}
          value={d.provider}
          onChange={set('provider')}
          maxLength={140}
        />
        <Input
          label="Category"
          required={false}
          value={d.category}
          onChange={set('category')}
          maxLength={60}
          placeholder={inst ? 'University, Engineering college…' : 'Test prep, Software, Laptop…'}
        />
        <Input label={inst ? 'City and country' : 'Where it’s available'} required={false} value={d.location} onChange={set('location')} maxLength={100} />
      </div>
      <Textarea
        label="Short description"
        rows={2}
        maxLength={SUMMARY_MAX}
        value={d.summary}
        onChange={set('summary')}
        hint={`Shown on the card. ${d.summary.trim().length}/${SUMMARY_MAX}`}
      />
      <Textarea
        label="More details"
        required={false}
        rows={4}
        maxLength={3000}
        value={d.details}
        onChange={set('details')}
        hint={inst ? 'Courses, fees, intakes, eligibility.' : 'What’s included, who it’s for.'}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Textarea
          label="Highlights"
          required={false}
          rows={3}
          value={d.highlights}
          onChange={set('highlights')}
          hint="One per line, up to 6."
        />
        <div className="space-y-4">
          <Input label="Price" required={false} value={d.price} onChange={set('price')} maxLength={80} placeholder="From ₹45,000 a year" />
          <Input label="Website" required={false} value={d.link} onChange={set('link')} placeholder="https://" />
          <Input label="Image link" required={false} value={d.image_url} onChange={set('image_url')} placeholder="https://" />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm text-ink-800">
        <input type="checkbox" checked={d.published} onChange={(e) => setD((x) => ({ ...x, published: e.target.checked }))} className="h-4 w-4" />
        Show to students
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" disabled={busy}>
          {busy ? 'Saving…' : listing ? 'Save Changes' : 'Add the Listing'}
        </Button>
        <Button size="sm" variant="ghost" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
        {error && <span className="text-sm text-red-600">{error}</span>}
      </div>
    </form>
  )
}

function ListingRow({ l, onEdit, onChanged }: { l: AdminListing; onEdit: () => void; onChanged: () => void }) {
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function remove() {
    setBusy(true)
    try {
      await deleteListing(l.id)
      onChanged()
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-ink-900">
            {l.title}
            {l.category && <span className="font-normal text-ink-500"> · {l.category}</span>}
          </p>
          <p className="text-sm text-ink-600">{l.summary}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone="brand" icon={l.kind === 'institution' ? Building2 : Package}>
            {KIND_LABEL[l.kind].one}
          </Badge>
          {l.kind === 'institution' && l.destination && (
            <Badge tone="neutral" icon={DESTINATION_ICON[l.destination]}>
              {DESTINATION_LABEL[l.destination]}
            </Badge>
          )}
          {l.published ? (
            <Badge tone="success" icon={Eye}>
              Shown
            </Badge>
          ) : (
            <Badge tone="neutral" icon={EyeOff}>
              Hidden
            </Badge>
          )}
        </div>
      </div>
      {confirming ? (
        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-900">
          Delete this listing? Enquiries about it are kept.
          <Button size="sm" variant="danger" disabled={busy} onClick={() => void remove()}>
            Yes, Delete
          </Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => setConfirming(false)}>
            Keep
          </Button>
        </div>
      ) : (
        <div className="mt-2 flex gap-2">
          <Button size="sm" variant="secondary" icon={Pencil} onClick={onEdit}>
            Edit
          </Button>
          <Button size="sm" variant="ghost" icon={Trash2} onClick={() => setConfirming(true)}>
            Delete
          </Button>
        </div>
      )}
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </li>
  )
}

function Listings({ agent, onChanged }: { agent: Agent; onChanged: () => void }) {
  const [rows, setRows] = useState<AdminListing[]>()
  const [error, setError] = useState('')
  // 'new-institution' | 'new-product' | a listing id
  const [editing, setEditing] = useState<string>()

  const load = useCallback(async () => {
    try {
      setRows(await fetchAgentListings(agent.id))
    } catch (e) {
      setError(errorMessage(e))
      setRows([])
    }
  }, [agent.id])
  useEffect(() => {
    void load()
  }, [load])

  const done = () => {
    setEditing(undefined)
    void load()
    onChanged()
  }

  return (
    <div className="mt-4 border-t border-ink-900/[0.06] pt-4">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" icon={Plus} disabled={editing !== undefined} onClick={() => setEditing('new-institution')}>
          Add an Institution
        </Button>
        <Button size="sm" variant="secondary" icon={Plus} disabled={editing !== undefined} onClick={() => setEditing('new-product')}>
          Add a Product
        </Button>
      </div>
      {editing?.startsWith('new-') && (
        <div className="mt-3">
          <ListingForm
            agentId={agent.id}
            kind={editing === 'new-product' ? 'product' : 'institution'}
            onSaved={done}
            onCancel={() => setEditing(undefined)}
          />
        </div>
      )}
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      {rows === undefined ? (
        <p className="mt-3 text-sm text-ink-500">Loading listings…</p>
      ) : rows.length === 0 ? (
        <p className="mt-3 text-sm text-ink-500">No listings yet.</p>
      ) : (
        <ul className="mt-2 divide-y divide-ink-900/[0.06]">
          {rows.map((l) =>
            editing === l.id ? (
              <li key={l.id} className="py-3">
                <ListingForm agentId={agent.id} kind={l.kind} listing={l} onSaved={done} onCancel={() => setEditing(undefined)} />
              </li>
            ) : (
              <ListingRow key={l.id} l={l} onEdit={() => setEditing(l.id)} onChanged={done} />
            ),
          )}
        </ul>
      )}
    </div>
  )
}

export function AgentCard({ agent, manager, onChanged }: { agent: Agent; manager: boolean; onChanged: () => void }) {
  // An agent opens straight onto their listings.
  const [open, setOpen] = useState(!manager)
  const [editing, setEditing] = useState(false)

  if (editing) {
    return (
      <AgentForm
        agent={agent}
        onCancel={() => setEditing(false)}
        onSaved={() => {
          setEditing(false)
          onChanged()
        }}
      />
    )
  }
  return (
    <article className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-xl font-semibold text-ink-900">
            {agent.name}
            {agent.organisation && <span className="font-sans text-base font-normal text-ink-500"> · {agent.organisation}</span>}
          </h3>
          <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {agent.phone && (
              <a href={`tel:${agent.phone}`} className="inline-flex items-center gap-1.5 text-brand-700 hover:underline">
                <Phone size={13} /> {agent.phone}
              </a>
            )}
            {agent.email && (
              <a href={`mailto:${agent.email}`} className="inline-flex items-center gap-1.5 break-all text-brand-700 hover:underline">
                <Mail size={13} /> {agent.email}
              </a>
            )}
            {agent.city && (
              <span className="inline-flex items-center gap-1.5 text-ink-600">
                <MapPin size={13} /> {agent.city}
              </span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {agent.status === 'paused' && <Badge tone="warning">Paused · listings hidden</Badge>}
          {manager && (agent.login_email ? <Badge tone="success">Signs in as {agent.login_email}</Badge> : <Badge tone="neutral">No login</Badge>)}
          {agent.open_enquiries > 0 && <Badge tone="brand">{agent.open_enquiries} open enquiries</Badge>}
        </div>
      </div>
      {manager && agent.team_note && <p className="mt-3 whitespace-pre-line rounded-xl bg-ink-50 p-3 text-sm text-ink-700">{agent.team_note}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" variant={open ? 'primary' : 'secondary'} icon={ChevronDown} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          Listings · {agent.listings}
          {agent.listings > 0 && ` (${agent.published} shown)`}
        </Button>
        {manager && (
          <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEditing(true)}>
            Edit Agent
          </Button>
        )}
      </div>
      {open && <Listings agent={agent} onChanged={onChanged} />}
    </article>
  )
}

export function NoAgents({ manager }: { manager: boolean }) {
  return manager ? (
    <EmptyState
      icon={Store}
      title="No agents yet"
      description="Add an agent, link their team login, then they (or you) add their institutions and products."
    />
  ) : (
    <EmptyState
      icon={Store}
      title="You aren’t set up as an agent yet"
      description="Ask the person who manages agents to link your login to your agent profile."
    />
  )
}

/* -- An enquiry -------------------------------------------------------------- */

const STAGES: EnquiryStatus[] = ['new', 'contacted', 'closed']

export function EnquiryCard({ e, onSaved }: { e: Enquiry; onSaved: () => void }) {
  const [status, setStatus] = useState<EnquiryStatus>(e.status)
  const [note, setNote] = useState(e.team_note ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const changed = status !== e.status || note.trim() !== (e.team_note ?? '').trim()

  async function save() {
    setBusy(true)
    setError('')
    try {
      await updateEnquiry(e.id, status, note)
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-ink-900">{e.name}</p>
          <p className="mt-0.5 text-sm text-ink-600">
            About <strong className="text-ink-800">{e.listing_title}</strong> ({KIND_LABEL[e.listing_kind]?.one.toLowerCase() ?? e.listing_kind}) ·{' '}
            {day(e.created_at)}
          </p>
        </div>
        <span className="flex flex-wrap items-center gap-1.5">
          {e.desk && e.desk !== 'agents' && (
            <Badge tone="neutral" icon={e.desk === 'study-india' ? Landmark : Plane}>
              {DESK_LABEL[e.desk]}
            </Badge>
          )}
          <Badge tone={ENQUIRY_STATUS[e.status].tone}>{ENQUIRY_STATUS[e.status].label}</Badge>
        </span>
      </div>
      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <a href={`mailto:${e.email}`} className="inline-flex items-center gap-1.5 text-brand-700 hover:underline">
          <Mail size={14} /> {e.email}
        </a>
        {e.phone && (
          <a href={`tel:${e.phone}`} className="inline-flex items-center gap-1.5 text-brand-700 hover:underline">
            <Phone size={14} /> {e.phone}
          </a>
        )}
      </p>
      {e.message && <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink-700">“{e.message}”</p>}
      <p className="mt-3 rounded-xl bg-ink-50 p-3 text-sm text-ink-700">
        <span className="font-semibold text-ink-900">Agent: </span>
        {e.agent_name ?? 'removed'}
        {e.agent_phone && <> · {e.agent_phone}</>}
        {e.agent_email && <> · {e.agent_email}</>}
      </p>

      <div className="mt-4 border-t border-ink-900/[0.06] pt-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Stage">
          {STAGES.map((s) => (
            <Chip key={s} active={status === s} onClick={() => setStatus(s)}>
              {ENQUIRY_STATUS[s].label}
            </Chip>
          ))}
        </div>
        <div className="mt-3">
          <Textarea
            label="Team note"
            required={false}
            value={note}
            onChange={(ev) => setNote(ev.target.value)}
            rows={2}
            maxLength={2000}
            hint="Only the team sees this. What happened: passed to the agent, enrolled, not interested."
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button size="sm" disabled={!changed || busy} onClick={() => void save()}>
            {busy ? 'Saving…' : 'Save'}
          </Button>
          {e.handled_by_name && e.status !== 'new' && (
            <span className="text-xs text-ink-500">
              Last updated by {e.handled_by_name}, {day(e.updated_at)}
            </span>
          )}
          {error && <span className="text-sm text-red-600">{error}</span>}
        </div>
      </div>
    </li>
  )
}
