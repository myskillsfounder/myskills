import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, createFileRoute, useRouterState } from '@tanstack/react-router'
import {
  AlarmClock,
  ArrowUpRight,
  CalendarClock,
  FileText,
  Mail,
  MessageCircle,
  Phone,
  Search,
  UserRound,
  UserX,
  Users,
  X,
} from 'lucide-react'
import { RequireSection } from '@/components/admin/AdminSectionGate'
import { Alert, Button, Chip, EmptyState, PageHeader, Skeleton, Textarea } from '@/components/ui'
import { CRM_SECTIONS } from '@/lib/adminNav'
import { useAuthUser } from '@/lib/useAuth'
import { errorMessage } from '@/lib/errors'
import { DESKS, deskById, deskOfPath, type DeskId } from '@/lib/desks'
import {
  ACTIVITY_LABEL,
  KIND,
  STAGES,
  STAGE_TONE,
  fetchCrmLeads,
  fetchDeskOwners,
  fetchDeskPeople,
  fetchTimeline,
  isDue,
  leadCvLink,
  isOpen,
  logActivity,
  setDeskOwner,
  stageLabel,
  today,
  updateLead,
  whatsappLink,
  type CrmActivity,
  type CrmActivityType,
  type CrmLead,
  type CrmStage,
  type DeskOwner,
} from '@/lib/crm'
import { useStaffAccessContext } from '@/lib/staffAccess'

// The desks' CRM (Paul, 10 Dec 2026): the super admin sees every desk's
// leads; on a desk, only that desk's. docs/supabase-desk-crm.sql.
export const Route = createFileRoute('/hq/_layout/crm')({
  component: () => (
    <RequireSection section={CRM_SECTIONS}>
      <CrmPage />
    </RequireSection>
  ),
})

const key = (l: Pick<CrmLead, 'kind' | 'ref'>) => `${l.kind}:${l.ref}`

const dayText = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
const dateOnly = (ymd: string) => new Date(`${ymd}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

function ago(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
  return days <= 0 ? 'today' : days === 1 ? '1 day ago' : `${days} days ago`
}

function addDays(n: number): string {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

type View = 'open' | 'mine' | 'due' | 'new' | 'won' | 'lost' | 'all'

function StagePill({ stage, desk }: { stage: CrmStage; desk: DeskId }) {
  return <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${STAGE_TONE[stage]}`}>{stageLabel(stage, desk)}</span>
}

function FollowUp({ l }: { l: CrmLead }) {
  if (!isOpen(l)) return <span className="text-ink-400">—</span>
  if (!l.next_follow_up) return <span className="text-amber-700">Not set</span>
  const t = today()
  const tone = l.next_follow_up < t ? 'font-semibold text-red-700' : l.next_follow_up === t ? 'font-semibold text-amber-700' : 'text-ink-700'
  return <span className={tone}>{l.next_follow_up < t ? `Overdue · ${dateOnly(l.next_follow_up)}` : l.next_follow_up === t ? 'Today' : dateOnly(l.next_follow_up)}</span>
}

/* ------------------------------------------------------------ the panel */

function LeadPanel({ lead, onClose, onChanged }: { lead: CrmLead; onClose: () => void; onChanged: () => Promise<void> }) {
  const desk = deskById(lead.desk)!
  const [timeline, setTimeline] = useState<CrmActivity[] | null>(null)
  const [type, setType] = useState<CrmActivityType>('call')
  const [body, setBody] = useState('')
  const [losing, setLosing] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  const loadTimeline = useCallback(() => {
    fetchTimeline(lead).then(setTimeline, (e) => setError(errorMessage(e)))
  }, [lead])
  useEffect(() => {
    setTimeline(null)
    setLosing(false)
    setError(undefined)
    loadTimeline()
  }, [lead.kind, lead.ref, lead.desk, loadTimeline])

  async function openCv() {
    setBusy(true)
    setError(undefined)
    try {
      window.open(await leadCvLink(lead.ref), '_blank', 'noopener,noreferrer')
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  async function run(fn: () => Promise<void>) {
    setBusy(true)
    setError(undefined)
    try {
      await fn()
      await onChanged()
      loadTimeline()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <aside
      role="dialog"
      aria-label={`Lead: ${lead.name}`}
      className="fixed inset-y-0 right-0 z-40 flex w-full max-w-lg flex-col border-l border-ink-900/10 bg-white shadow-2xl"
    >
      <div className={`flex items-start justify-between gap-3 px-5 py-4 text-white ${desk.bar}`}>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-white/75">
            {desk.name} · {KIND[lead.kind].label}
          </p>
          <h2 className="truncate font-display text-xl font-semibold">{lead.name}</h2>
          {lead.about && <p className="truncate text-sm text-white/85">{lead.about}</p>}
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 hover:bg-white/15">
          <X size={18} />
        </button>
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
        {/* Reach them */}
        <div className="flex flex-wrap gap-2">
          {lead.phone && (
            <>
              <a href={`tel:${lead.phone}`} className="inline-flex items-center gap-1.5 rounded-xl border border-ink-900/10 px-3 py-2 text-sm font-medium text-ink-800 hover:bg-ink-50">
                <Phone size={14} /> {lead.phone}
              </a>
              <a href={whatsappLink(lead.phone)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-ink-900/10 px-3 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-50">
                <MessageCircle size={14} /> WhatsApp
              </a>
            </>
          )}
          {lead.email && (
            <a href={`mailto:${lead.email}`} className="inline-flex max-w-full items-center gap-1.5 rounded-xl border border-ink-900/10 px-3 py-2 text-sm font-medium text-ink-800 hover:bg-ink-50">
              <Mail size={14} /> <span className="truncate">{lead.email}</span>
            </a>
          )}
          {lead.kind === 'internship-interest' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void openCv()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-ink-900/10 px-3 py-2 text-sm font-medium text-teal-800 hover:bg-teal-50 disabled:opacity-50"
            >
              <FileText size={14} /> Open CV
            </button>
          )}
          {!lead.phone && !lead.email && <p className="text-sm text-ink-500">No contact details.</p>}
        </div>

        {lead.message && (
          <div className="rounded-xl bg-ink-50 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">What they wrote</p>
            <p className="mt-1 whitespace-pre-line text-sm text-ink-800">{lead.message}</p>
          </div>
        )}

        {/* Stage */}
        <section>
          <h3 className="text-sm font-semibold text-ink-900">Stage</h3>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {STAGES.map((s) => (
              <button
                key={s}
                type="button"
                disabled={busy}
                onClick={() => (s === 'lost' ? setLosing(true) : s !== lead.stage && void run(() => updateLead(lead, { stage: s })))}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  s === lead.stage ? `${STAGE_TONE[s]} ring-2 ring-current` : 'bg-ink-50 text-ink-600 hover:bg-ink-100'
                }`}
              >
                {stageLabel(s, lead.desk)}
              </button>
            ))}
          </div>
          {lead.stage === 'lost' && lead.lost_reason && <p className="mt-2 text-sm text-ink-600">Lost: {lead.lost_reason}</p>}
          {losing && (
            <div className="mt-3 space-y-2 rounded-xl bg-ink-50 p-3">
              <Textarea label="Why was it lost?" rows={2} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Chose another college; fees too high; not reachable…" />
              <div className="flex gap-2">
                <Button size="sm" variant="danger" disabled={busy || !reason.trim()} onClick={() => void run(() => updateLead(lead, { stage: 'lost', lostReason: reason.trim() })).then(() => setLosing(false))}>
                  Mark lost
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setLosing(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
          <p className="mt-2 text-xs text-ink-500">
            Its own status: <span className="font-medium text-ink-700">{lead.source_status.replace(/_/g, ' ')}</span>. What the student sees is changed on{' '}
            <Link to={KIND[lead.kind].to} className="font-medium text-brand-700 hover:underline">
              its page <ArrowUpRight size={11} className="inline" />
            </Link>
          </p>
        </section>

        {/* Owner and follow-up */}
        <section className="grid gap-4 sm:grid-cols-2">
          <div className="text-sm">
            <p className="font-semibold text-ink-900">Owner</p>
            <p className="mt-1.5 text-ink-800">{lead.owner_name ?? <span className="text-amber-700">No desk owner yet</span>}</p>
            <p className="mt-1 text-xs text-ink-500">The {desk.name} desk’s owner owns every lead on it.</p>
          </div>
          <div>
            <label className="block text-sm font-semibold text-ink-900">
              Next follow-up
              <input
                type="date"
                className="field mt-1.5 block w-full font-normal"
                disabled={busy}
                value={lead.next_follow_up ?? ''}
                onChange={(e) => void run(() => updateLead(lead, { followUp: e.target.value || null }))}
              />
            </label>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {[
                ['Tomorrow', 1],
                ['In 3 days', 3],
                ['Next week', 7],
              ].map(([label, n]) => (
                <button key={label} type="button" disabled={busy} onClick={() => void run(() => updateLead(lead, { followUp: addDays(n as number) }))} className="rounded-full bg-ink-50 px-2 py-0.5 text-xs text-ink-700 hover:bg-ink-100">
                  {label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Log what was done */}
        <section>
          <h3 className="text-sm font-semibold text-ink-900">Log what you did</h3>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {(['call', 'whatsapp', 'email', 'meeting', 'note'] as CrmActivityType[]).map((t) => (
              <Chip key={t} active={type === t} onClick={() => setType(t)}>
                {ACTIVITY_LABEL[t]}
              </Chip>
            ))}
          </div>
          <div className="mt-2">
            <Textarea
              label="What happened"
              rows={3}
              maxLength={2000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={type === 'note' ? 'Anything the desk should know.' : 'Spoke to them about… They want… Next step…'}
            />
          </div>
          <Button className="mt-2" size="sm" disabled={busy || !body.trim()} onClick={() => void run(() => logActivity(lead, type, body)).then(() => setBody(''))}>
            {busy ? 'Saving…' : `Save ${ACTIVITY_LABEL[type].toLowerCase()}`}
          </Button>
          {lead.stage === 'new' && type !== 'note' && <p className="mt-1.5 text-xs text-ink-500">Logging a call, message or meeting moves a new lead to Contacted.</p>}
        </section>

        {error && <p className="text-sm text-red-700">{error}</p>}

        {/* Timeline */}
        <section>
          <h3 className="text-sm font-semibold text-ink-900">Timeline</h3>
          {timeline === null ? (
            <Skeleton className="mt-2 h-20 w-full" />
          ) : (
            <ol className="mt-3 space-y-3 border-l border-ink-900/10 pl-4">
              {timeline.map((a) => (
                <li key={a.id} className="relative">
                  <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-ink-300" />
                  <p className="text-xs text-ink-500">
                    <span className="font-semibold text-ink-700">{ACTIVITY_LABEL[a.type]}</span> · {a.by_name} · {dayText(a.at)}
                  </p>
                  {a.body && (
                    <p className="mt-0.5 whitespace-pre-line text-sm text-ink-800">
                      {a.type === 'stage' ? stageLabel((a.body.split(':')[0] as CrmStage) ?? 'new', lead.desk) + (a.body.includes(':') ? `: ${a.body.split(':').slice(1).join(':').trim()}` : '') : a.type === 'follow_up' && a.body !== 'none' ? dateOnly(a.body) : a.body}
                    </p>
                  )}
                </li>
              ))}
              <li className="relative">
                <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-brand-500" />
                <p className="text-xs text-ink-500">
                  <span className="font-semibold text-ink-700">Came in</span> · {KIND[lead.kind].label} · {dayText(lead.created_at)}
                </p>
              </li>
            </ol>
          )}
        </section>
      </div>
    </aside>
  )
}

/* ------------------------------------------------------- desk owners */

// The super admin picks one owner per desk; they own every lead on it
// (Paul, 11 Dec 2026). docs/supabase-remove-agents-desk-owners.sql.
function DeskOwners({ onChanged }: { onChanged: () => Promise<void> }) {
  const [owners, setOwners] = useState<DeskOwner[] | null>()
  const [people, setPeople] = useState<Partial<Record<DeskId, { user_id: string; name: string }[]>>>({})
  const [busy, setBusy] = useState<DeskId>()
  const [error, setError] = useState<string>()

  const load = useCallback(() => {
    fetchDeskOwners().then(setOwners, () => setOwners(null))
  }, [])
  useEffect(() => {
    load()
    for (const d of DESKS) {
      fetchDeskPeople(d.id).then(
        (p) => setPeople((x) => ({ ...x, [d.id]: p })),
        () => setPeople((x) => ({ ...x, [d.id]: [] })),
      )
    }
  }, [load])

  async function change(desk: DeskId, userId: string) {
    setBusy(desk)
    setError(undefined)
    try {
      await setDeskOwner(desk, userId || null)
      load()
      await onChanged()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(undefined)
    }
  }

  if (owners === null) {
    return (
      <div className="mb-5">
        <Alert tone="info" title="Desk owners aren’t set up yet">
          <p>Run docs/supabase-remove-agents-desk-owners.sql in Supabase, then reload this page.</p>
        </Alert>
      </div>
    )
  }

  return (
    <section className="card mb-5 p-4 sm:p-5">
      <h2 className="font-display text-lg font-semibold text-ink-900">Desk owners</h2>
      <p className="mt-0.5 text-sm text-ink-600">Each desk’s owner owns every lead on it. Change the owner and all the desk’s leads move to them.</p>
      {error && <p className="mt-2 text-sm font-medium text-red-700">{error}</p>}
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {DESKS.map((d) => {
          const owner = owners?.find((o) => o.desk === d.id)
          const list = people[d.id] ?? []
          return (
            <label key={d.id} className="block text-sm">
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${d.tint}`}>
                <d.icon size={12} /> {d.name}
              </span>
              <select
                className="field mt-1.5 block w-full"
                disabled={owners === undefined || busy === d.id}
                value={owner?.user_id ?? ''}
                onChange={(e) => void change(d.id, e.target.value)}
                aria-label={`Owner of the ${d.name} desk`}
              >
                <option value="">No owner yet</option>
                {list.map((p) => (
                  <option key={p.user_id} value={p.user_id}>
                    {p.name}
                  </option>
                ))}
                {owner && !list.some((p) => p.user_id === owner.user_id) && <option value={owner.user_id}>{owner.name}</option>}
              </select>
            </label>
          )
        })}
      </div>
    </section>
  )
}

/* ------------------------------------------------------------- the page */

function CrmPage() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const { user } = useAuthUser()
  const { isAdmin } = useStaffAccessContext()
  // Inside a desk, only that desk's leads; from the control centre, every desk.
  const onDesk = deskOfPath(pathname)
  const [leads, setLeads] = useState<CrmLead[] | null | undefined>(undefined)
  const [error, setError] = useState<string>()
  const [deskFilter, setDeskFilter] = useState<DeskId | 'all'>('all')
  const [view, setView] = useState<View>('open')
  const [q, setQ] = useState('')
  const [openKey, setOpenKey] = useState<string>()

  const load = useCallback(async () => {
    try {
      setLeads(await fetchCrmLeads(onDesk?.id))
      setError(undefined)
    } catch (e) {
      setError(errorMessage(e))
    }
  }, [onDesk?.id])
  useEffect(() => {
    void load()
  }, [load])

  const inDesk = useMemo(
    () => (leads ?? []).filter((l) => (onDesk ? l.desk === onDesk.id : deskFilter === 'all' || l.desk === deskFilter)),
    [leads, onDesk, deskFilter],
  )
  const tests: Record<View, (l: CrmLead) => boolean> = {
    open: isOpen,
    mine: (l) => isOpen(l) && l.owner_id === user?.id,
    due: isDue,
    new: (l) => l.stage === 'new',
    won: (l) => l.stage === 'won',
    lost: (l) => l.stage === 'lost',
    all: () => true,
  }
  const term = q.trim().toLowerCase()
  const shown = inDesk
    .filter(tests[view])
    .filter((l) => !term || [l.name, l.email, l.phone, l.about].some((v) => v?.toLowerCase().includes(term)))
    // Due first, then the newest.
    .sort((a, b) => Number(isDue(b)) - Number(isDue(a)) || b.created_at.localeCompare(a.created_at))
  const open = leads?.find((l) => key(l) === openKey)

  const count = (v: View) => inDesk.filter(tests[v]).length
  const wonMonth = inDesk.filter((l) => l.stage === 'won' && l.created_at.slice(0, 7) === today().slice(0, 7)).length
  const deskCounts = DESKS.map((d) => ({ d, n: (leads ?? []).filter((l) => l.desk === d.id && isOpen(l)).length }))

  return (
    <>
      <PageHeader
        eyebrow={onDesk ? `${onDesk.name} desk` : 'Every desk'}
        title="Leads"
        subtitle={
          onDesk
            ? `Every student lead on the ${onDesk.name} desk: call them, log it, set the next follow-up, and move them along until they’re ${stageLabel('won', onDesk.id).toLowerCase()} or lost.`
            : 'Every desk’s student leads in one place: who has them, where they stand, and which follow-ups are due.'
        }
      />

      {error && (
        <div className="mb-4">
          <Alert tone="danger" title="Couldn’t load the leads">
            <p>{error}</p>
          </Alert>
        </div>
      )}

      {leads === undefined ? (
        <Skeleton className="h-64 w-full" />
      ) : leads === null ? (
        <Alert tone="info" title="The CRM isn’t set up yet">
          <p>Run docs/supabase-desk-crm.sql in Supabase, then reload this page.</p>
        </Alert>
      ) : (
        <>
          {/* Today */}
          <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: AlarmClock, tone: 'bg-red-50 text-red-700', label: 'Follow-ups due', n: count('due'), v: 'due' as View },
              { icon: UserX, tone: 'bg-amber-50 text-amber-700', label: 'New, not contacted yet', n: count('new'), v: 'new' as View },
              { icon: Users, tone: 'bg-sky-50 text-sky-700', label: 'Open leads', n: count('open'), v: 'open' as View },
              { icon: CalendarClock, tone: 'bg-emerald-50 text-emerald-700', label: 'Won, came in this month', n: wonMonth, v: 'won' as View },
            ].map((t) => (
              <button key={t.label} type="button" onClick={() => setView(t.v)} className="card flex items-center gap-3 p-4 text-left transition-shadow hover:shadow-e2">
                <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${t.tone}`}>
                  <t.icon size={18} />
                </span>
                <span>
                  <span className="block font-display text-2xl font-semibold text-ink-900">{t.n}</span>
                  <span className="block text-xs text-ink-600">{t.label}</span>
                </span>
              </button>
            ))}
          </div>

          {isAdmin && !onDesk && <DeskOwners onChanged={load} />}

          {/* Desks (only from the control centre) */}
          {!onDesk && (
            <div className="mb-3 flex flex-wrap gap-2">
              <Chip active={deskFilter === 'all'} onClick={() => setDeskFilter('all')}>
                Every desk · {(leads ?? []).filter(isOpen).length}
              </Chip>
              {deskCounts.map(({ d, n }) => (
                <Chip key={d.id} active={deskFilter === d.id} icon={d.icon} onClick={() => setDeskFilter(d.id)}>
                  {d.name} · {n}
                </Chip>
              ))}
            </div>
          )}

          <div className="mb-4 flex flex-wrap items-center gap-2">
            {(
              [
                ['open', 'Open'],
                ['mine', 'Mine'],
                ['due', 'Due'],
                ['new', 'New'],
                ['won', stageLabel('won', onDesk?.id)],
                ['lost', 'Lost'],
                ['all', 'All'],
              ] as [View, string][]
            ).map(([v, label]) => (
              <Chip key={v} active={view === v} onClick={() => setView(v)}>
                {label} · {count(v)}
              </Chip>
            ))}
            <label className="relative ml-auto w-full sm:w-64">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, phone, email…" className="field w-full" style={{ paddingLeft: "2.25rem" }} />
            </label>
          </div>

          {shown.length === 0 ? (
            <EmptyState icon={Users} title="No leads here" description={view === 'due' ? 'No follow-ups due. Nice.' : 'Leads arrive here as students apply and enquire.'} />
          ) : (
            <div className="card overflow-hidden">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-ink-900/[0.06] bg-ink-50/60 text-xs uppercase tracking-wide text-ink-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Lead</th>
                    {!onDesk && <th className="px-4 py-3 font-semibold">Desk</th>}
                    <th className="hidden px-4 py-3 font-semibold md:table-cell">About</th>
                    <th className="px-4 py-3 font-semibold">Stage</th>
                    <th className="hidden px-4 py-3 font-semibold lg:table-cell">Owner</th>
                    <th className="hidden px-4 py-3 font-semibold sm:table-cell">Follow-up</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-900/[0.05]">
                  {shown.map((l) => {
                    const d = deskById(l.desk)
                    return (
                      <tr
                        key={key(l)}
                        onClick={() => setOpenKey(key(l))}
                        className={`cursor-pointer hover:bg-ink-50/70 ${openKey === key(l) ? 'bg-brand-50/50' : ''}`}
                      >
                        <td className="px-4 py-3">
                          <p className="font-semibold text-ink-900">{l.name}</p>
                          <p className="text-xs text-ink-500">
                            {KIND[l.kind].label} · {ago(l.created_at)}
                          </p>
                        </td>
                        {!onDesk && (
                          <td className="px-4 py-3">
                            {d && (
                              <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${d.tint}`}>
                                <d.icon size={12} /> {d.name}
                              </span>
                            )}
                          </td>
                        )}
                        <td className="hidden max-w-xs truncate px-4 py-3 text-ink-700 md:table-cell">{l.about}</td>
                        <td className="px-4 py-3">
                          <StagePill stage={l.stage} desk={l.desk} />
                        </td>
                        <td className="hidden px-4 py-3 text-ink-700 lg:table-cell">
                          {l.owner_name ?? (
                            <span className="inline-flex items-center gap-1 text-amber-700">
                              <UserRound size={13} /> No desk owner
                            </span>
                          )}
                        </td>
                        <td className="hidden px-4 py-3 sm:table-cell">
                          <FollowUp l={l} />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {open && (
        <>
          <button type="button" aria-label="Close the lead" className="fixed inset-0 z-30 bg-ink-900/20" onClick={() => setOpenKey(undefined)} />
          <LeadPanel lead={open} onClose={() => setOpenKey(undefined)} onChanged={load} />
        </>
      )}
    </>
  )
}
