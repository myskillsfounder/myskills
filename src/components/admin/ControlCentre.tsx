import { Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { useInboxItems } from '@/lib/adminInbox'
import { DESKS, deskHome, deskInboxKinds } from '@/lib/desks'

/**
 * The super admin's view of the desks (Paul, 9 Dec 2026): every desk side by
 * side with what is waiting on it, and the way into its portal, so a glance
 * says which desk is behind.
 */
export function DeskBoard() {
  const inbox = useInboxItems()
  return (
    <section aria-labelledby="desks" className="mb-2">
      <div className="mb-3 flex items-end justify-between gap-3">
        <h2 id="desks" className="font-display text-lg font-semibold text-ink-900">
          Desks
        </h2>
        <Link to="/admin/team" className="text-sm font-medium text-brand-700 hover:underline">
          Who is on which desk
        </Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {DESKS.map((d) => {
          const kinds = deskInboxKinds(d)
          const waiting = inbox?.filter((i) => kinds.includes(i.kind)) ?? null
          const oldest = waiting?.[0]
          return (
            <Link key={d.id} to={deskHome(d)} className="card lift group flex flex-col overflow-hidden">
              <span className={`h-1.5 ${d.bar}`} />
              <span className="flex flex-1 flex-col p-5">
                <span className="flex items-center gap-3">
                  <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${d.tint}`}>
                    <d.icon size={18} />
                  </span>
                  <span className="min-w-0 flex-1 font-display text-lg font-semibold text-ink-900">{d.name}</span>
                  <ArrowRight size={16} className="text-ink-400 transition-transform group-hover:translate-x-0.5" />
                </span>
                <span className="mt-3 text-sm text-ink-600">
                  {waiting === null ? (
                    '…'
                  ) : waiting.length === 0 ? (
                    'Nothing waiting in the Inbox.'
                  ) : (
                    <>
                      <strong className="text-ink-900">{waiting.length} waiting</strong>
                      {oldest && <>, the oldest since {new Date(oldest.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</>}
                    </>
                  )}
                </span>
                <span className="mt-auto pt-3 text-xs font-semibold text-brand-700">Open the desk portal</span>
              </span>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
