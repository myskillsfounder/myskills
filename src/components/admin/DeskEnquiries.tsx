import { useCallback, useEffect, useState } from 'react'
import { Inbox } from 'lucide-react'
import { fetchEnquiries, type Enquiry, type EnquiryDesk } from '@/lib/agents'
import { EnquiryCard } from '@/components/admin/AgentsAdmin'
import { Chip, EmptyState } from '@/components/ui'

/**
 * Enquiries from students about agents' institutions, routed to a desk by
 * where the institution is (docs/supabase-enquiry-routing.sql). Empty, not an
 * error, until that SQL is run or for someone without the desk.
 */
export function useDeskEnquiries(desk: Exclude<EnquiryDesk, 'agents'>) {
  const [enquiries, setEnquiries] = useState<Enquiry[]>()
  const reload = useCallback(() => {
    fetchEnquiries().then(
      (all) => setEnquiries((all ?? []).filter((e) => e.desk === desk)),
      () => setEnquiries([]),
    )
  }, [desk])
  useEffect(reload, [reload])
  return { enquiries, reload, open: enquiries?.filter((e) => e.status !== 'closed').length ?? 0 }
}

export function DeskEnquiries({ enquiries, onSaved }: { enquiries: Enquiry[] | undefined; onSaved: () => void }) {
  const [filter, setFilter] = useState<'open' | 'closed'>('open')
  const open = enquiries?.filter((e) => e.status !== 'closed') ?? []
  const closed = enquiries?.filter((e) => e.status === 'closed') ?? []
  const list = filter === 'open' ? open : closed

  return (
    <>
      <p className="mb-3 max-w-2xl text-sm text-ink-600">
        Students asking about institutions our agents list. Call the student, then mark it Contacted or Closed; the agent can see what you write in the team note.
      </p>
      <div className="mb-4 flex flex-wrap gap-2">
        <Chip active={filter === 'open'} onClick={() => setFilter('open')}>
          To follow up · {open.length}
        </Chip>
        <Chip active={filter === 'closed'} onClick={() => setFilter('closed')}>
          Closed · {closed.length}
        </Chip>
      </div>
      {enquiries === undefined ? (
        <p className="text-sm text-ink-500">Loading enquiries…</p>
      ) : list.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title={filter === 'open' ? 'No enquiries to follow up' : 'Nothing closed yet'}
          description="When a student taps Enquire on an institution listed for this desk, it comes here, to the Inbox and to the team’s email."
        />
      ) : (
        <ul className="space-y-4">
          {list.map((e) => (
            <EnquiryCard key={e.id} e={e} onSaved={onSaved} />
          ))}
        </ul>
      )}
    </>
  )
}
