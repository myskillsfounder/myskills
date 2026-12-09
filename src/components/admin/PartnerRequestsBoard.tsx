import { useCallback, useEffect, useMemo, useState } from 'react'
import { Mail, Phone, Users } from 'lucide-react'
import { errorMessage } from '@/lib/errors'
import { DESKS, deskById, type DeskId } from '@/lib/desks'
import {
  PARTNER_STATUS,
  fetchPartnerRequests,
  partnerKindLabel,
  updatePartnerRequest,
  type PartnerRequest,
  type PartnerRequestStatus,
} from '@/lib/partnerRequests'
import { csvDate } from '@/lib/csv'
import { ExportButton } from '@/components/admin/ExportButton'
import { Alert, Badge, Chip, EmptyState, Skeleton, Textarea } from '@/components/ui'


const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

type Filter = 'open' | PartnerRequestStatus | 'all'
const FILTERS: { key: Filter; label: string; test: (r: PartnerRequest) => boolean }[] = [
  { key: 'open', label: 'To follow up', test: (r) => r.status === 'new' || r.status === 'contacted' },
  { key: 'partnered', label: 'Partnered', test: (r) => r.status === 'partnered' },
  { key: 'declined', label: 'Declined', test: (r) => r.status === 'declined' },
  { key: 'all', label: 'All', test: () => true },
]
const STAGES: PartnerRequestStatus[] = ['new', 'contacted', 'partnered', 'declined']

/** One request: who, as what, how to reach them, and where the team has got to. */
function RequestCard({ r, onSaved }: { r: PartnerRequest; onSaved: () => void }) {
  const [status, setStatus] = useState<PartnerRequestStatus>(r.status)
  const [note, setNote] = useState(r.team_note ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const changed = status !== r.status || note.trim() !== (r.team_note ?? '').trim()

  async function save() {
    setBusy(true)
    setError('')
    try {
      await updatePartnerRequest(r.id, status, note)
      onSaved()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-ink-900">
            {r.organisation ? (
              <>
                {r.organisation} <span className="font-normal text-ink-500">· {r.name}</span>
              </>
            ) : (
              r.name
            )}
          </p>
          <p className="mt-0.5 text-sm text-ink-600">
            {partnerKindLabel(r)} · {deskById(r.desk)?.name ?? r.desk} desk · {day(r.created_at)}
            {r.source !== 'form' && <span className="text-ink-500"> · from the old sign-up</span>}
          </p>
        </div>
        <Badge tone={PARTNER_STATUS[r.status].tone}>{PARTNER_STATUS[r.status].label}</Badge>
      </div>

      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <a href={`mailto:${r.email}`} className="inline-flex items-center gap-1.5 text-brand-700 hover:underline">
          <Mail size={14} /> {r.email}
        </a>
        {r.phone && (
          <a href={`tel:${r.phone}`} className="inline-flex items-center gap-1.5 text-brand-700 hover:underline">
            <Phone size={14} /> {r.phone}
          </a>
        )}
      </p>
      {r.message && <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink-700">“{r.message}”</p>}

      <div className="mt-4 border-t border-ink-900/[0.06] pt-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Stage">
          {STAGES.map((s) => (
            <Chip key={s} active={status === s} onClick={() => setStatus(s)}>
              {PARTNER_STATUS[s].label}
            </Chip>
          ))}
        </div>
        <div className="mt-3">
          <Textarea
            label="Team note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            maxLength={2000}
            hint="Only the team sees this. What was agreed, or why not."
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!changed || busy}
            onClick={() => void save()}
            className="press inline-flex h-10 items-center rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {busy ? 'Saving…' : 'Save'}
          </button>
          {r.handled_by_name && r.status !== 'new' && (
            <span className="text-xs text-ink-500">
              Last updated by {r.handled_by_name}, {day(r.updated_at)}
            </span>
          )}
          {error && <span className="text-sm text-red-600">{error}</span>}
        </div>
      </div>
    </li>
  )
}

/**
 * Requests to partner with MySkills (Paul, 8 Dec 2026): partners don't make
 * accounts; they ask, and the team follows up and works with them directly.
 * Each request belongs to a desk (9 Dec): the list holds only the desks this
 * person works, so a desk person sees their own and 'portal-access' sees all.
 */
export function PartnerRequestsBoard() {
  const [rows, setRows] = useState<PartnerRequest[] | null | undefined>(undefined)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<Filter>('open')
  const [desk, setDesk] = useState<DeskId | 'all'>('all')

  const load = useCallback(async () => {
    try {
      setRows(await fetchPartnerRequests())
    } catch (e) {
      setError(errorMessage(e))
    }
  }, [])
  useEffect(() => {
    void load()
  }, [load])

  // The desks in this person's list; a choice only when there is more than one.
  const desks = useMemo(() => DESKS.filter((d) => (rows ?? []).some((r) => r.desk === d.id)), [rows])
  const onDesk = useMemo(() => (rows ?? []).filter((r) => desk === 'all' || r.desk === desk), [rows, desk])
  const counts = useMemo(
    () => Object.fromEntries(FILTERS.map((f) => [f.key, onDesk.filter(f.test).length])) as Record<Filter, number>,
    [onDesk],
  )

  if (error) {
    return (
      <Alert tone="danger" title="Couldn’t load partner requests">
        <p>{error}</p>
      </Alert>
    )
  }
  if (rows === undefined) return <Skeleton className="h-64 w-full" />
  if (rows === null) {
    return (
      <Alert tone="warning" title="Not set up yet">
        <p>Run docs/supabase-partner-requests.sql in Supabase, then reload this page.</p>
      </Alert>
    )
  }
  const shown = onDesk.filter(FILTERS.find((f) => f.key === filter)!.test)

  return (
    <div>
      {desks.length > 1 && (
        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Desk">
          <Chip active={desk === 'all'} onClick={() => setDesk('all')}>
            Every desk
          </Chip>
          {desks.map((d) => (
            <Chip key={d.id} active={desk === d.id} onClick={() => setDesk(d.id)}>
              {d.name} · {rows.filter((r) => r.desk === d.id && (r.status === 'new' || r.status === 'contacted')).length}
            </Chip>
          ))}
        </div>
      )}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <Chip key={f.key} active={filter === f.key} onClick={() => setFilter(f.key)}>
              {f.label} · {counts[f.key]}
            </Chip>
          ))}
        </div>
        <ExportButton<PartnerRequest>
          name="partner-requests"
          label="Export"
          rows={onDesk}
          columns={[
            { header: 'Received', value: (r) => csvDate(r.created_at) },
            { header: 'As', value: (r) => partnerKindLabel(r) },
            { header: 'Desk', value: (r) => deskById(r.desk)?.name ?? r.desk },
            { header: 'Name', value: (r) => r.name },
            { header: 'Organisation', value: (r) => r.organisation },
            { header: 'Email', value: (r) => r.email },
            { header: 'Phone', value: (r) => r.phone },
            { header: 'Message', value: (r) => r.message },
            { header: 'Stage', value: (r) => PARTNER_STATUS[r.status].label },
            { header: 'Team note', value: (r) => r.team_note },
          ]}
        />
      </div>
      {shown.length === 0 ? (
        <EmptyState
          icon={Users}
          title={filter === 'open' ? 'Nothing to follow up' : 'None here'}
          description="Requests from the “Partner With Us” form arrive here and in their desk’s queue, and the team is emailed."
        />
      ) : (
        <ul className="space-y-3">
          {shown.map((r) => (
            <RequestCard key={`${r.id}-${r.updated_at}`} r={r} onSaved={() => void load()} />
          ))}
        </ul>
      )}
    </div>
  )
}
