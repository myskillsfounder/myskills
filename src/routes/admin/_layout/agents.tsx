import { useCallback, useEffect, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Inbox, Plus, Store } from 'lucide-react'
import { errorMessage } from '@/lib/errors'
import { fetchAgents, fetchEnquiries, type Agent, type Enquiry } from '@/lib/agents'
import { RequireSection } from '@/components/admin/AdminSectionGate'
import { useStaffAccessContext } from '@/lib/staffAccess'
import { AgentCard, AgentForm, EnquiryCard, NoAgents } from '@/components/admin/AgentsAdmin'
import { Alert, Button, Chip, EmptyState, PageHeader, Skeleton } from '@/components/ui'

/**
 * Agents (Paul, 9 Dec 2026): team members who represent several institutions
 * and products. A manager ('agents') adds each agent, links their login and
 * sees everything; an agent ('agent-listings') sees only their own listings
 * and enquiries here. Students see the listings on Community > Institutions &
 * products, never the agent (docs/supabase-agent-partners.sql).
 */
export const Route = createFileRoute('/admin/_layout/agents')({
  component: () => (
    <RequireSection section={['agents', 'agent-listings']}>
      <AgentsPage />
    </RequireSection>
  ),
})

type Tab = 'agents' | 'enquiries'
type EnqFilter = 'open' | 'closed'

function AgentsPage() {
  const { isAdmin, sections } = useStaffAccessContext()
  const manager = isAdmin === true || (sections?.includes('agents') ?? false)
  const [agents, setAgents] = useState<Agent[] | null>()
  const [enquiries, setEnquiries] = useState<Enquiry[] | null>()
  const [error, setError] = useState('')
  const [tab, setTab] = useState<Tab>()
  const [filter, setFilter] = useState<EnqFilter>('open')
  const [adding, setAdding] = useState(false)

  const load = useCallback(async () => {
    try {
      const [a, e] = await Promise.all([fetchAgents(), fetchEnquiries()])
      setAgents(a)
      setEnquiries(e)
      setError('')
    } catch (err) {
      setError(errorMessage(err))
      setAgents([])
      setEnquiries([])
    }
  }, [])
  useEffect(() => {
    void load()
  }, [load])

  const open = enquiries?.filter((e) => e.status !== 'closed') ?? []
  const closed = enquiries?.filter((e) => e.status === 'closed') ?? []
  // Opens on enquiries when any are waiting.
  const shown: Tab = tab ?? (open.some((e) => e.status === 'new') ? 'enquiries' : 'agents')
  const list = filter === 'open' ? open : closed

  return (
    <>
      <PageHeader
        eyebrow="Agents"
        title={manager ? 'Agents & listings' : 'My listings'}
        subtitle={
          manager
            ? 'Agents represent several institutions and products. Add an agent and link their login, and they manage their own listings.'
            : 'Your institutions and products, as students see them, and the enquiries about them. Students never see your name or contact details.'
        }
        actions={
          manager && shown === 'agents' && agents ? (
            <Button size="sm" icon={Plus} disabled={adding} onClick={() => setAdding(true)}>
              Add an Agent
            </Button>
          ) : undefined
        }
      />

      {error && (
        <div className="mb-5">
          <Alert tone="danger" title="Something went wrong">
            <p>{error}</p>
          </Alert>
        </div>
      )}

      {agents === undefined ? (
        <div className="space-y-4">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : agents === null ? (
        <Alert tone="warning" title="Not set up yet">
          <p>Run docs/supabase-agent-partners.sql in Supabase, then reload this page.</p>
        </Alert>
      ) : (
        <>
          <div className="mb-5 flex flex-wrap gap-2">
            <Chip active={shown === 'agents'} icon={Store} onClick={() => setTab('agents')}>
              {manager ? `Agents · ${agents.length}` : 'Listings'}
            </Chip>
            <Chip active={shown === 'enquiries'} icon={Inbox} onClick={() => setTab('enquiries')}>
              Enquiries · {open.length} open
            </Chip>
          </div>

          {shown === 'agents' ? (
            <div className="space-y-4">
              {adding && (
                <AgentForm
                  onCancel={() => setAdding(false)}
                  onSaved={() => {
                    setAdding(false)
                    void load()
                  }}
                />
              )}
              {agents.length === 0 && !adding ? (
                <NoAgents manager={manager} />
              ) : (
                agents.map((a) => <AgentCard key={a.id} agent={a} manager={manager} onChanged={() => void load()} />)
              )}
            </div>
          ) : (
            <>
              <div className="mb-4 flex flex-wrap gap-2">
                <Chip active={filter === 'open'} onClick={() => setFilter('open')}>
                  To follow up · {open.length}
                </Chip>
                <Chip active={filter === 'closed'} onClick={() => setFilter('closed')}>
                  Closed · {closed.length}
                </Chip>
              </div>
              {list.length === 0 ? (
                <EmptyState
                  icon={Inbox}
                  title={filter === 'open' ? 'No enquiries to follow up' : 'Nothing closed yet'}
                  description="When a student taps Enquire on a listing, it comes here and to the team’s email."
                />
              ) : (
                <ul className="space-y-4">
                  {list.map((e) => (
                    <EnquiryCard key={e.id} e={e} onSaved={() => void load()} />
                  ))}
                </ul>
              )}
            </>
          )}
        </>
      )}
    </>
  )
}
