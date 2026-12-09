import { useCallback, useEffect, useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight, CheckCircle2, ShieldAlert } from 'lucide-react'
import { INBOX_KINDS, daysWaiting, fetchInbox, inboxLink, waitedLabel, type InboxItem } from '@/lib/adminInbox'
import { deskById, deskInboxKinds, deskItems, myDesks } from '@/lib/desks'
import { useStaffAccessContext } from '@/lib/staffAccess'
import { useAuthUser } from '@/lib/useAuth'
import { ClaimControl, ageTone } from '@/components/admin/ClaimControl'
import { EmptyState, PageHeader, Skeleton } from '@/components/ui'

/**
 * A desk's home in Headquarters (Paul, 9 Dec 2026), the same three parts on
 * every desk: the queue, the desk's numbers, then its pages.
 *
 * The queue is everything waiting for the desk, oldest first: applications,
 * enquiries and requests, all from the Inbox (docs/supabase-hq-queues.sql adds
 * the applications). Each row says who is on it, or offers "I'm on it", and
 * how long it has waited. Desk people land here after signing in; a super
 * admin opens it from the control centre.
 */
export const Route = createFileRoute('/hq/_layout/desk/$desk')({
  component: DeskHome,
})

type Who = 'all' | 'nobody' | 'mine'

function DeskHome() {
  const { desk: id } = Route.useParams()
  const desk = deskById(id)
  const { user } = useAuthUser()
  const { isAdmin, sections } = useStaffAccessContext()
  const [inbox, setInbox] = useState<InboxItem[] | null>(null)
  const [who, setWho] = useState<Who>('all')

  const load = useCallback(async () => {
    try {
      setInbox((await fetchInbox()) ?? [])
    } catch {
      setInbox([])
    }
  }, [])
  useEffect(() => {
    void load()
  }, [load])

  const mine = isAdmin !== null && sections !== null && desk ? myDesks(isAdmin === true, sections).some((d) => d.id === desk.id) : false
  if (!desk || !mine) {
    return <EmptyState icon={ShieldAlert} title="Not your desk" description="Ask a super admin to put you on this desk in Team & roles." />
  }

  const kinds = deskInboxKinds(desk)
  const queue = (inbox ?? []).filter((i) => kinds.includes(i.kind))
  const claims = queue.some((i) => i.claim !== undefined)
  const shown = queue.filter((i) => (who === 'all' ? true : who === 'mine' ? i.claim?.by === user?.id : !i.claim))
  const pages = deskItems(desk, isAdmin === true, sections ?? [])
  const countFor = (to: string) => queue.filter((i) => INBOX_KINDS[i.kind].to === to).length

  const filters: { id: Who; label: string; count: number }[] = [
    { id: 'all', label: 'Everything', count: queue.length },
    { id: 'nobody', label: 'Nobody on it', count: queue.filter((i) => !i.claim).length },
    { id: 'mine', label: 'Mine', count: queue.filter((i) => i.claim?.by === user?.id).length },
  ]

  return (
    <>
      <PageHeader eyebrow="Desk home" title={`${desk.name} desk`} subtitle={desk.purpose} />

      <section aria-labelledby="queue">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 id="queue" className="font-display text-lg font-semibold text-ink-900">
            The desk’s queue {inbox !== null && <span className="text-ink-400">· {queue.length}</span>}
          </h2>
          {inbox !== null && claims && queue.length > 0 && (
            <div role="group" aria-label="Show" className="flex gap-1.5">
              {filters.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={who === f.id}
                  onClick={() => setWho(f.id)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    who === f.id ? 'bg-ink-900 text-white' : 'bg-white text-ink-700 ring-1 ring-ink-200 hover:bg-ink-50'
                  }`}
                >
                  {f.label} · {f.count}
                </button>
              ))}
            </div>
          )}
        </div>
        {inbox === null ? (
          <Skeleton className="h-24 w-full" />
        ) : queue.length === 0 ? (
          <div className="card flex items-center gap-3 p-5 text-sm text-ink-700">
            <CheckCircle2 size={18} className="text-emerald-600" /> Nothing is waiting. New applications, enquiries and requests appear here, oldest first.
          </div>
        ) : shown.length === 0 ? (
          <div className="card p-5 text-sm text-ink-600">{who === 'mine' ? 'You aren’t on anything here.' : 'Someone is on every item.'}</div>
        ) : (
          <ul className="card divide-y divide-ink-900/[0.06] overflow-hidden">
            {shown.map((i) => {
              const link = inboxLink(i)
              const days = daysWaiting(i.created_at)
              return (
                <li key={`${i.kind}-${i.ref}`} className="flex items-center gap-3 px-5 py-3.5 hover:bg-ink-50/60">
                  <Link to={link.to} search={link.search} className="group flex min-w-0 flex-1 items-center gap-3">
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-semibold uppercase tracking-[0.08em] text-ink-500">{INBOX_KINDS[i.kind].label}</span>
                      <span className="block truncate text-sm font-semibold text-ink-900 group-hover:text-brand-700">{i.title}</span>
                      {i.detail && <span className="block truncate text-sm text-ink-600">{i.detail}</span>}
                    </span>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${ageTone(days)}`}>{waitedLabel(i.created_at)}</span>
                    <ArrowRight size={15} className="shrink-0 text-ink-400" />
                  </Link>
                  <ClaimControl item={i} me={user?.id} onChange={() => void load()} />
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {inbox !== null && <DeskNumbers queue={queue} />}

      <section aria-labelledby="pages" className="mt-9">
        <h2 id="pages" className="mb-3 font-display text-lg font-semibold text-ink-900">
          The desk’s pages
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {pages.map((t) => (
            <Link key={t.to} to={t.to} className="card lift flex items-center gap-3 p-5">
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${desk.tint}`}>
                <t.icon size={18} />
              </span>
              <span className="min-w-0 flex-1 font-semibold text-ink-900">{t.label}</span>
              {countFor(t.to) > 0 && <span className="rounded-full bg-amber-500 px-2 py-0.5 text-xs font-bold text-white">{countFor(t.to)}</span>}
            </Link>
          ))}
        </div>
      </section>
    </>
  )
}

/** The desk's numbers, from its queue right now. "Over a day" is the promise
 *  in the Headquarters plan: every student is called within one working day. */
function DeskNumbers({ queue }: { queue: InboxItem[] }) {
  const ages = queue.map((i) => daysWaiting(i.created_at))
  const oldest = ages.length ? Math.max(...ages) : 0
  const nobody = queue.filter((i) => i.claim === null).length
  const stats = [
    { label: 'Waiting now', value: String(queue.length) },
    { label: 'Nobody on it', value: String(nobody), warn: nobody > 0 },
    { label: 'Over a day', value: String(ages.filter((d) => d > 1).length), warn: ages.some((d) => d > 1) },
    { label: 'Oldest wait', value: ages.length ? (oldest === 0 ? 'today' : `${oldest} ${oldest === 1 ? 'day' : 'days'}`) : 'none' },
  ]
  return (
    <section aria-labelledby="numbers" className="mt-9">
      <h2 id="numbers" className="mb-3 font-display text-lg font-semibold text-ink-900">
        The desk’s numbers
      </h2>
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="card p-5">
            <dt className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-500">{s.label}</dt>
            <dd className={`mt-1 font-display text-2xl font-semibold ${s.warn ? 'text-amber-600' : 'text-ink-900'}`}>{s.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
