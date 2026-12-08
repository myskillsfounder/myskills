import { useCallback, useEffect, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Inbox, Plus, Store } from 'lucide-react'
import { errorMessage } from '@/lib/errors'
import { fetchAgents, fetchEnquiries, type Agent, type Enquiry } from '@/lib/agents'
import { RequireSection } from '@/components/admin/AdminSectionGate'
import { AgentCard, AgentForm, EnquiryCard, NoAgents } from '@/components/admin/AgentsAdmin'
import { Alert, Button, Chip, EmptyState, PageHeader, Skeleton } from '@/components/ui'

/**
 * Agents (Paul, 9 Dec 2026): partners who represent several institutions and
 * products. The team adds the agent and each listing; students see the
 * listings on Community > Institutions & products, never the agent, and their
 * enquiries come here for the team to follow up (docs/supabase-agent-partners.sql).
 */
export const Route = createFileRoute('/admin/_layout/agents')({
  component: () => (
    <RequireSection section="agents">
      <AgentsPage />
    </RequireSection>
  ),
})

type Tab = 'agents' | 'enquiries'
type EnqFilter = 'open' | 'closed'

function AgentsPage() {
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
        title="Agents & listings"
        subtitle="Agents represent several institutions and products. The team lists them for students, and follows up every enquiry."
        actions={
          shown === 'agents' && agents ? (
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
              Agents · {agents.length}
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
              {agents.length === 0 && !adding ? <NoAgents /> : agents.map((a) => <AgentCard key={a.id} agent={a} onChanged={() => void load()} />)}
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
