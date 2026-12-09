import { useEffect, useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight, CheckCircle2, Clock, ShieldAlert } from 'lucide-react'
import { INBOX_KINDS, daysWaiting, inboxLink, useInboxItems, waitedLabel } from '@/lib/adminInbox'
import { deskById, deskInboxKinds, deskItems, myDesks, type Desk } from '@/lib/desks'
import { useStaffAccessContext } from '@/lib/staffAccess'
import { fetchAdminStudyAbroad } from '@/lib/studyAbroad'
import { fetchAdminStudyIndia } from '@/lib/studyIndia'
import { EmptyState, PageHeader, Skeleton } from '@/components/ui'

/**
 * A desk's home in Headquarters (Paul, 9 Dec 2026), the same three parts on
 * every desk: the queue (what is waiting, oldest first), the desk's numbers,
 * then its pages. Desk people land here after signing in; a
 * super admin opens it from the control centre.
 */
export const Route = createFileRoute('/hq/_layout/desk/$desk')({
  component: DeskHome,
})

type Waiting = { key: string; label: string; detail: string | null; when: string | null; to: string; search?: { lead: string } }

/** New applications on the two admissions desks, which aren't Inbox items. */
function useNewApplications(desk: Desk | undefined): Waiting[] {
  const [rows, setRows] = useState<Waiting[]>([])
  useEffect(() => {
    let active = true
    if (desk?.id === 'study-india') {
      fetchAdminStudyIndia().then(
        (d) =>
          active &&
          setRows(
            (d?.applications ?? [])
              .filter((a) => a.status === 'applied')
              .map((a) => ({ key: `app-${a.id}`, label: 'New application', detail: `${a.name}, ${a.course} at ${a.college}`, when: a.created_at, to: '/hq/study-in-india' })),
          ),
        () => {},
      )
    } else if (desk?.id === 'study-abroad') {
      fetchAdminStudyAbroad().then(
        (d) =>
          active &&
          setRows(
            (d?.applications ?? [])
              .filter((a) => a.status === 'applied')
              .map((a) => ({ key: `app-${a.id}`, label: 'New application', detail: `${a.name}, ${a.programme}`, when: a.created_at, to: '/hq/study-abroad' })),
          ),
        () => {},
      )
    } else {
      setRows([])
    }
    return () => {
      active = false
    }
  }, [desk?.id])
  return rows
}

function DeskHome() {
  const { desk: id } = Route.useParams()
  const desk = deskById(id)
  const { isAdmin, sections } = useStaffAccessContext()
  const inbox = useInboxItems()
  const apps = useNewApplications(desk)

  const mine = isAdmin !== null && sections !== null && desk ? myDesks(isAdmin === true, sections).some((d) => d.id === desk.id) : false
  if (!desk || !mine) {
    return <EmptyState icon={ShieldAlert} title="Not your desk" description="Ask a super admin to put you on this desk in Team & roles." />
  }

  const kinds = deskInboxKinds(desk)
  const fromInbox: Waiting[] = (inbox ?? [])
    .filter((i) => kinds.includes(i.kind))
    .map((i) => {
      const link = inboxLink(i)
      return { key: `${i.kind}-${i.ref}`, label: INBOX_KINDS[i.kind].label, detail: i.title + (i.detail ? `, ${i.detail}` : ''), when: i.created_at, ...link }
    })
  const waiting = [...fromInbox, ...apps].sort((a, b) => (a.when ?? '').localeCompare(b.when ?? ''))
  const pages = deskItems(desk, isAdmin === true, sections ?? [])
  const countFor = (to: string) => waiting.filter((w) => w.to === to).length

  return (
    <>
      <PageHeader eyebrow="Desk home" title={`${desk.name} desk`} subtitle={desk.purpose} />

      <section aria-labelledby="waiting">
        <h2 id="waiting" className="mb-3 font-display text-lg font-semibold text-ink-900">
          Waiting for the desk {inbox !== null && <span className="text-ink-400">· {waiting.length}</span>}
        </h2>
        {inbox === null ? (
          <Skeleton className="h-24 w-full" />
        ) : waiting.length === 0 ? (
          <div className="card flex items-center gap-3 p-5 text-sm text-ink-700">
            <CheckCircle2 size={18} className="text-emerald-600" /> Nothing is waiting. New applications, enquiries and requests appear here, oldest first.
          </div>
        ) : (
          <ul className="card divide-y divide-ink-900/[0.06] overflow-hidden">
            {waiting.slice(0, 12).map((w) => (
              <li key={w.key}>
                <Link to={w.to} search={w.search} className="flex items-center gap-3 px-5 py-3.5 hover:bg-ink-50">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-ink-900">{w.label}</span>
                    {w.detail && <span className="block truncate text-sm text-ink-600">{w.detail}</span>}
                  </span>
                  {w.when && (
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs text-ink-500">
                      <Clock size={12} /> {waitedLabel(w.when)}
                    </span>
                  )}
                  <ArrowRight size={15} className="shrink-0 text-ink-400" />
                </Link>
              </li>
            ))}
            {waiting.length > 12 && <li className="px-5 py-3 text-sm text-ink-500">And {waiting.length - 12} more, on the desk’s pages.</li>}
          </ul>
        )}
      </section>

      {inbox !== null && <DeskNumbers waiting={waiting} />}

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

/** The desk's numbers, from what is in its queue right now. "Over a day" is
 *  the promise in the Headquarters plan: every student is called within one
 *  working day. */
function DeskNumbers({ waiting }: { waiting: Waiting[] }) {
  const ages = waiting.flatMap((w) => (w.when ? [daysWaiting(w.when)] : []))
  const oldest = ages.length ? Math.max(...ages) : 0
  const stats = [
    { label: 'Waiting now', value: String(waiting.length) },
    { label: 'New this week', value: String(ages.filter((d) => d < 7).length) },
    { label: 'Oldest wait', value: ages.length ? (oldest === 0 ? 'today' : `${oldest} ${oldest === 1 ? 'day' : 'days'}`) : 'none' },
    { label: 'Over a day', value: String(ages.filter((d) => d > 1).length), warn: ages.some((d) => d > 1) },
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
