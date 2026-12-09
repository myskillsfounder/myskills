import { useState } from 'react'
import { Hand } from 'lucide-react'
import { errorMessage } from '@/lib/errors'
import { claimInboxItem, type InboxItem } from '@/lib/adminInbox'

/**
 * "I'm on it", or who already is. Claiming someone else's takes it over, for
 * when they're away; the button says so.
 */
export function ClaimControl({ item, me, onChange }: { item: InboxItem; me: string | undefined; onChange: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  if (item.claim === undefined) return null

  async function set(claim: boolean) {
    setBusy(true)
    setError(undefined)
    try {
      await claimInboxItem(item, claim)
      onChange()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const small = 'rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-50'
  const c = item.claim
  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      {!c ? (
        <button type="button" disabled={busy} onClick={() => void set(true)} className={`${small} inline-flex items-center gap-1 border border-brand-200 bg-white text-brand-700 hover:bg-brand-50`}>
          <Hand size={12} /> I’m on it
        </button>
      ) : c.by === me ? (
        <div className="flex items-center gap-1.5">
          <span className="rounded-full bg-brand-600 px-2.5 py-1 text-xs font-semibold text-white">You’re on it</span>
          <button type="button" disabled={busy} onClick={() => void set(false)} className={`${small} text-ink-500 hover:bg-ink-100 hover:text-ink-800`}>
            Let go
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-1.5">
          <span className="max-w-[10rem] truncate rounded-full bg-ink-100 px-2.5 py-1 text-xs font-semibold text-ink-700" title={`Since ${new Date(c.at).toLocaleString()}`}>
            {c.name} is on it
          </span>
          <button type="button" disabled={busy} onClick={() => void set(true)} className={`${small} text-ink-500 hover:bg-ink-100 hover:text-ink-800`}>
            Take over
          </button>
        </div>
      )}
      {error && <span className="text-[11px] text-red-700">{error}</span>}
    </div>
  )
}
/** Amber after three days, red after a week: how long someone has been left waiting. */
export function ageTone(days: number): string {
  if (days >= 7) return 'bg-red-50 text-red-700 ring-red-200'
  if (days >= 3) return 'bg-amber-50 text-amber-800 ring-amber-200'
  return 'bg-ink-100 text-ink-600 ring-ink-200'
}
