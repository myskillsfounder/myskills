import { useCallback, useEffect, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { CalendarCheck, CalendarPlus, Check, Mail, UserCheck, X } from 'lucide-react'
import { errorMessage } from '@/lib/errors'
import {
  fetchTeamMatches,
  teamDecideRequest,
  teamEndMatch,
  teamLogSession,
  type MatchProgramme,
  type TeamMatch,
} from '@/lib/mentorMatches'
import { RequireSection } from '@/components/admin/AdminSectionGate'
import { Alert, Badge, Button, Chip, EmptyState, PageHeader, Skeleton, Textarea } from '@/components/ui'

/**
 * Mentor requests and sessions, run by the team (docs/supabase-team-mentor-tools.sql).
 * MySkills has no external partners in the portal (Paul, 8 Dec 2026): a
 * student asks a mentor, and the team answers for the mentor, logs each
 * session the mentor holds, and ends the match when it's done. Logged
 * sessions count in the Global Readiness Score like any other.
 */
export const Route = createFileRoute('/admin/_layout/mentor-sessions')({
  component: () => (
    <RequireSection section="mentors">
      <MentorSessionsPage />
    </RequireSection>
  ),
})

const PROGRAMME: Record<MatchProgramme, string> = {
  'digital-marketing': 'Digital Marketing',
  'career-readiness': 'Global Leadership',
}

/** Sessions that count towards the Global Readiness Score, per programme. */
const COUNTED = 5

const todayIso = () => {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
const field = 'mt-1 h-10 w-full rounded-lg border border-ink-300 bg-white px-3 text-sm text-ink-900'

function Answer({ m, onChanged }: { m: TeamMatch; onChanged: () => void }) {
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState<'yes' | 'no'>()
  const [error, setError] = useState('')
  async function decide(accept: boolean) {
    setBusy(accept ? 'yes' : 'no')
    setError('')
    try {
      await teamDecideRequest(m.id, accept, note)
      onChanged()
    } catch (e) {
      setError(errorMessage(e))
      setBusy(undefined)
    }
  }
  return (
    <div className="mt-4 border-t border-ink-900/[0.06] pt-4">
      <p className="text-sm font-semibold text-ink-900">Answer for {m.mentor_name ?? 'the mentor'}</p>
      <Textarea
        aria-label="A note to the student"
        rows={2}
        maxLength={1000}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="A note to the student (optional): when to expect the first session, or why not this time."
        className="mt-2"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" icon={Check} disabled={busy !== undefined} onClick={() => void decide(true)}>
          {busy === 'yes' ? 'Accepting…' : 'Accept'}
        </Button>
        <Button size="sm" variant="secondary" icon={X} disabled={busy !== undefined} onClick={() => void decide(false)}>
          {busy === 'no' ? 'Declining…' : 'Decline'}
        </Button>
      </div>
      <p className="mt-2 text-xs text-ink-500">The student is emailed either way. Check with the mentor before you accept.</p>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  )
}

function Sessions({ m, onChanged }: { m: TeamMatch; onChanged: () => void }) {
  const [title, setTitle] = useState('')
  const [held, setHeld] = useState(todayIso())
  const [busy, setBusy] = useState(false)
  const [ending, setEnding] = useState(false)
  const [error, setError] = useState('')
  async function run(fn: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await fn()
      setTitle('')
      onChanged()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  const n = m.sessions.length
  return (
    <div className="mt-4 border-t border-ink-900/[0.06] pt-4">
      <p className="text-sm font-semibold text-ink-900">
        Sessions · {n}{' '}
        <span className="font-normal text-ink-500">
          ({Math.min(n, COUNTED)} of {COUNTED} counted towards the Global Readiness Score)
        </span>
      </p>
      {n > 0 && (
        <ul className="mt-2 space-y-1">
          {m.sessions.map((s) => (
            <li key={`${s.held_on}-${s.title}`} className="flex flex-wrap items-baseline gap-x-2 text-sm text-ink-700">
              <span className="font-medium text-ink-900">{day(s.held_on)}</span>
              <span className="min-w-0">{s.title}</span>
              {!s.by_team && <span className="text-xs text-ink-500">(logged by the mentor)</span>}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_11rem]">
        <label className="text-xs font-medium text-ink-700">
          What the session was about
          <input
            value={title}
            maxLength={160}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Reviewing their first campaign plan"
            className={field}
          />
        </label>
        <label className="text-xs font-medium text-ink-700">
          Held on
          <input type="date" value={held} max={todayIso()} onChange={(e) => setHeld(e.target.value)} className={field} />
        </label>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          icon={CalendarPlus}
          disabled={busy || title.trim().length < 2 || !held}
          onClick={() => void run(() => teamLogSession(m.id, title, held))}
        >
          Log Session
        </Button>
        {ending ? (
          <span className="flex flex-wrap items-center gap-2 rounded-lg bg-red-50 px-3 py-1.5 text-sm text-red-900">
            End this match? The student can then ask another mentor.
            <Button size="sm" variant="danger" disabled={busy} onClick={() => void run(() => teamEndMatch(m.id))}>
              Yes, End It
            </Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => setEnding(false)}>
              Keep
            </Button>
          </span>
        ) : (
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => setEnding(true)}>
            End Match
          </Button>
        )}
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  )
}

function MatchCard({ m, onChanged }: { m: TeamMatch; onChanged: () => void }) {
  return (
    <article className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-xl font-semibold text-ink-900">{m.student_name ?? 'A student'}</h3>
          <a href={`mailto:${m.student_email}`} className="mt-0.5 inline-flex items-center gap-1.5 break-all text-sm text-brand-700 hover:underline">
            <Mail size={13} className="shrink-0" /> {m.student_email}
          </a>
          <p className="mt-1 text-sm text-ink-600">
            {PROGRAMME[m.programme] ?? m.programme} · with <strong className="text-ink-800">{m.mentor_name ?? 'a mentor'}</strong>
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {m.status === 'requested' ? <Badge tone="warning">Waiting for an answer</Badge> : <Badge tone="success">Working together</Badge>}
          {m.mentor_has_account && <Badge tone="neutral">Mentor can also answer in the portal</Badge>}
        </div>
      </div>
      <p className="mt-2 text-xs text-ink-500">
        Asked on {day(m.created_at)}
        {m.decided_at ? ` · accepted on ${day(m.decided_at)}` : ''}
        {m.aptitude?.completed_at ? ` · aptitude assessment taken on ${day(m.aptitude.completed_at)}` : ''}
      </p>
      {m.student_note && (
        <p className="mt-3 rounded-xl bg-ink-50 p-3 text-sm text-ink-800">
          <span className="font-semibold">Their note: </span>
          {m.student_note}
        </p>
      )}
      {m.aptitude?.reflection && (
        <p className="mt-2 rounded-xl bg-brand-50 p-3 text-sm text-ink-800">
          <span className="font-semibold">From their aptitude reflection: </span>
          {m.aptitude.reflection}
        </p>
      )}
      {m.status === 'requested' ? <Answer m={m} onChanged={onChanged} /> : <Sessions m={m} onChanged={onChanged} />}
    </article>
  )
}

function MentorSessionsPage() {
  const [rows, setRows] = useState<TeamMatch[] | null>()
  const [error, setError] = useState('')
  const [tab, setTab] = useState<'requested' | 'active'>()

  const load = useCallback(async () => {
    try {
      setRows(await fetchTeamMatches())
      setError('')
    } catch (e) {
      setError(errorMessage(e))
      setRows([])
    }
  }, [])
  useEffect(() => {
    void load()
  }, [load])

  const requests = rows?.filter((r) => r.status === 'requested') ?? []
  const active = rows?.filter((r) => r.status === 'active') ?? []
  // Opens on requests when any are waiting.
  const shown = tab ?? (requests.length > 0 ? 'requested' : 'active')
  const list = shown === 'requested' ? requests : active

  return (
    <>
      <PageHeader
        eyebrow="Mentors"
        title="Requests & sessions"
        subtitle="Students ask a mentor; the team answers for the mentor, logs each session they hold, and ends the match when it’s done."
      />

      {error && (
        <div className="mb-5">
          <Alert tone="danger" title="Something went wrong">
            <p>{error}</p>
          </Alert>
        </div>
      )}

      {rows === undefined ? (
        <div className="space-y-4">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : rows === null ? (
        <Alert tone="warning" title="Not set up yet">
          <p>Run docs/supabase-team-mentor-tools.sql in Supabase, then reload this page.</p>
        </Alert>
      ) : (
        <>
          <div className="mb-5 flex flex-wrap gap-2">
            <Chip active={shown === 'requested'} icon={UserCheck} onClick={() => setTab('requested')}>
              Requests · {requests.length}
            </Chip>
            <Chip active={shown === 'active'} icon={CalendarCheck} onClick={() => setTab('active')}>
              Working together · {active.length}
            </Chip>
          </div>
          {list.length === 0 ? (
            <EmptyState
              icon={shown === 'requested' ? UserCheck : CalendarCheck}
              title={shown === 'requested' ? 'No requests waiting' : 'Nobody is working with a mentor yet'}
              description={
                shown === 'requested'
                  ? 'When a student asks a mentor, the request comes here and to the team’s email.'
                  : 'Accepted requests come here, so you can log each session.'
              }
            />
          ) : (
            <div className="space-y-4">
              {list.map((m) => (
                <MatchCard key={m.id} m={m} onChanged={() => void load()} />
              ))}
            </div>
          )}
        </>
      )}
    </>
  )
}
