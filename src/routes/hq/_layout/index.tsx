import { useEffect, useState, type ReactNode } from 'react'
import { errorMessage } from '@/lib/errors'
import { createFileRoute, Link, Navigate } from '@tanstack/react-router'
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Briefcase,
  Building2,
  FileText,
  Gauge,
  GraduationCap,
  Minus,
  Repeat,
  UserPlus,
  Users,
} from 'lucide-react'
import { fetchOverviewV2, type AdminOverviewV2 } from '@/lib/adminStudents'
import { fetchDashboardAnalytics, fetchDashboardExtra, type DashboardAnalytics, type DashboardExtra } from '@/lib/adminTeam'
import { useStaffAccessContext } from '@/lib/staffAccess'
import { fetchInternshipOverview, type InternshipOverview } from '@/lib/internships'
import { Alert, PageHeader, Skeleton } from '@/components/ui'
import { DeskBoard } from '@/components/admin/ControlCentre'
import { DESKS, deskHome, homeDesk, isChief, myDesks } from '@/lib/desks'
import { fetchCrmLeads, isDue, isOpen, stageLabel, STAGES, type CrmLead, type CrmStage } from '@/lib/crm'

// The numbers, and only the numbers: how many users, how many come back, and
// how the programmes, partners and internships are growing. What needs doing
// is in the Inbox. Needs the "Dashboard numbers" section (or a full admin);
// whoever handles internships sees that part with their own section.
export const Route = createFileRoute('/hq/_layout/')({
  component: DashboardPage,
})

type IconType = typeof Users

function SectionLabel({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 mt-9 flex items-end justify-between gap-3">
      <h2 className="font-display text-lg font-semibold text-ink-900">{children}</h2>
      {action}
    </div>
  )
}

/** This week against last week: up, down or level, in words a glance can read. */
function Delta({ now, before }: { now: number; before: number | undefined }) {
  if (before === undefined) return null
  const diff = now - before
  const Icon = diff > 0 ? ArrowUpRight : diff < 0 ? ArrowDownRight : Minus
  const tone = diff > 0 ? 'text-emerald-700' : diff < 0 ? 'text-red-600' : 'text-ink-500'
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-semibold ${tone}`}>
      <Icon size={13} />
      {diff === 0 ? 'same as last week' : `${Math.abs(diff)} ${diff > 0 ? 'more' : 'fewer'} than last week`}
    </span>
  )
}

function Kpi({ label, value, icon: Icon, children }: { label: string; value: string | number; icon: IconType; children?: ReactNode }) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-ink-600">{label}</p>
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
          <Icon size={15} />
        </span>
      </div>
      <p className="mt-2 font-display text-3xl font-semibold leading-none tabular-nums text-ink-900">{value}</p>
      <div className="mt-2 min-h-[1rem]">{children}</div>
    </div>
  )
}

/* -------------------------------------------------------------- trends */

/** Thirty days as bars: tall enough to compare, each bar titled with its day. */
function DayBars({ title, total, days, pick, tone }: { title: string; total: string; days: NonNullable<DashboardExtra['days']>; pick: 'signups' | 'active'; tone: string }) {
  const top = Math.max(...days.map((d) => d[pick]), 1)
  const fmt = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
  return (
    <div className="card p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-display text-base font-semibold text-ink-900">{title}</h3>
        <p className="text-sm text-ink-600">{total}</p>
      </div>
      <div className="mt-4 flex h-28 items-end gap-[3px]" role="img" aria-label={`${title}, last 30 days. ${total}.`}>
        {days.map((d) => (
          <div
            key={d.day}
            title={`${fmt(d.day)}: ${d[pick]}`}
            className={`min-w-0 flex-1 rounded-t ${d[pick] > 0 ? tone : 'bg-ink-100'}`}
            style={{ height: `${Math.max((d[pick] / top) * 100, 3)}%` }}
          />
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-ink-400">
        <span>{fmt(days[0].day)}</span>
        <span>Today</span>
      </div>
    </div>
  )
}

type Step = { label: string; count: number }

/** A programme's steps, each bar relative to the biggest step. */
function Funnel({ title, steps }: { title: string; steps: Step[] }) {
  const top = Math.max(...steps.map((x) => x.count), 1)
  return (
    <div className="card p-5 sm:p-6">
      <h3 className="font-display text-base font-semibold text-ink-900">{title}</h3>
      <ol className="mt-4 space-y-3">
        {steps.map((st) => (
          <li key={st.label}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="text-ink-700">{st.label}</span>
              <span className="shrink-0 font-semibold tabular-nums text-ink-900">{st.count}</span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-ink-100">
              <div className="h-full rounded-full bg-brand-500" style={{ width: `${(st.count / top) * 100}%` }} />
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}

/* --------------------------------------------------------------- desks */

const DAY = 86_400_000

/** Each desk's leads from the CRM: how many came in, where they stand, how many converted. */
function DeskInsights() {
  const [leads, setLeads] = useState<CrmLead[] | null | undefined>(undefined)
  const [error, setError] = useState<string>()
  useEffect(() => {
    let active = true
    fetchCrmLeads()
      .then((x) => active && setLeads(x))
      .catch((e) => active && setError(errorMessage(e)))
    return () => {
      active = false
    }
  }, [])

  const since = Date.now() - 30 * DAY
  return (
    <>
      <SectionLabel
        action={
          <Link to="/hq/crm" className="text-sm font-semibold text-brand-700 hover:underline">
            Open Leads
          </Link>
        }
      >
        Leads by desk
      </SectionLabel>
      {error ? (
        <Alert tone="danger" title="Couldn’t load the desks’ leads">
          <p>{error}</p>
        </Alert>
      ) : leads === undefined ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {DESKS.map((d) => (
            <Skeleton key={d.id} className="h-56 w-full" />
          ))}
        </div>
      ) : leads === null ? (
        <Alert tone="info" title="Desk numbers need the Leads SQL">
          <p>
            Run <code>docs/supabase-desk-crm.sql</code> in Supabase.
          </p>
        </Alert>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {DESKS.map((d) => {
            const mine = leads.filter((l) => l.desk === d.id)
            const won = mine.filter((l) => l.stage === 'won').length
            const lost = mine.filter((l) => l.stage === 'lost').length
            const open = mine.length - won - lost
            const recent = mine.filter((l) => new Date(l.created_at).getTime() >= since).length
            const due = mine.filter(isDue).length
            const nobody = mine.filter((l) => isOpen(l) && !l.owner_id).length
            const closed = won + lost
            return (
              <Link key={d.id} to={deskHome(d)} className="card block p-5 transition hover:shadow-md sm:p-6">
                <div className="flex items-center gap-3">
                  <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${d.tint}`}>
                    <d.icon size={17} />
                  </span>
                  <h3 className="font-display text-base font-semibold text-ink-900">{d.name}</h3>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-3">
                  {[
                    { label: 'Leads', n: mine.length, sub: `${recent} in 30 days` },
                    { label: 'Open', n: open, sub: `${nobody} unassigned` },
                    { label: stageLabel('won', d.id), n: won, sub: closed > 0 ? `${pct(won, closed)}% of closed` : 'none closed' },
                  ].map((x) => (
                    <div key={x.label}>
                      <p className="font-display text-2xl font-semibold leading-none tabular-nums text-ink-900">{x.n}</p>
                      <p className="mt-1 text-xs font-medium text-ink-700">{x.label}</p>
                      <p className="text-[11px] text-ink-500">{x.sub}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-ink-100" role="img" aria-label={`${d.name} leads by stage`}>
                  {STAGES.map((st) => {
                    const n = mine.filter((l) => l.stage === st).length
                    return n > 0 ? (
                      <div key={st} className={STAGE_BAR[st]} style={{ width: `${(n / mine.length) * 100}%` }} title={`${stageLabel(st, d.id)}: ${n}`} />
                    ) : null
                  })}
                </div>
                <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-ink-600">
                  {STAGES.map((st) => {
                    const n = mine.filter((l) => l.stage === st).length
                    return n > 0 ? (
                      <li key={st} className="flex items-center gap-1">
                        <span className={`h-2 w-2 rounded-full ${STAGE_BAR[st]}`} />
                        {stageLabel(st, d.id)} {n}
                      </li>
                    ) : null
                  })}
                </ul>
                <p className={`mt-3 text-xs font-semibold ${due > 0 ? 'text-red-700' : 'text-ink-500'}`}>
                  {due > 0 ? `${due} follow-up${due === 1 ? '' : 's'} due` : 'No follow-ups due'}
                </p>
              </Link>
            )
          })}
        </div>
      )}
    </>
  )
}

const STAGE_BAR: Record<CrmStage, string> = {
  new: 'bg-sky-400',
  contacted: 'bg-violet-500',
  interested: 'bg-amber-400',
  in_progress: 'bg-orange-500',
  won: 'bg-emerald-500',
  lost: 'bg-ink-300',
}

/* ---------------------------------------------------------------- page */

const num = (n: number | null | undefined) => (n === null || n === undefined ? '—' : n.toLocaleString('en-IN'))
const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0)

function Sub({ children }: { children: ReactNode }) {
  return <span className="text-xs text-ink-500">{children}</span>
}

function DashboardPage() {
  const { isAdmin, sections } = useStaffAccessContext()
  const canSeeNumbers = isAdmin === true || (sections?.includes('overview') ?? false)

  const [stats, setStats] = useState<AdminOverviewV2 | null>(null)
  const [extra, setExtra] = useState<DashboardExtra | null | undefined>(undefined)
  const [more, setMore] = useState<DashboardAnalytics | null>(null)
  // Null until docs/supabase-admin-internships.sql is in: the section is left out.
  const [interns, setInterns] = useState<InternshipOverview | null>(null)
  const [error, setError] = useState<string>()

  useEffect(() => {
    if (!canSeeNumbers) return
    let active = true
    fetchOverviewV2()
      .then((s) => active && setStats(s))
      .catch((e) => active && setError(errorMessage(e)))
    // Trends and the extra totals are extras: without them the cards show a dash.
    fetchDashboardExtra().then(
      (x) => active && setExtra(x),
      () => active && setExtra(null),
    )
    void fetchDashboardAnalytics().then((x) => active && setMore(x))
    return () => {
      active = false
    }
  }, [canSeeNumbers])

  // Whoever handles internship companies and roles sees this part, with or
  // without the rest of the numbers.
  const canSeeInternships = canSeeNumbers || (sections?.includes('partner-leads') ?? false)
  useEffect(() => {
    if (!canSeeInternships) return
    let active = true
    void fetchInternshipOverview().then((x) => active && setInterns(x))
    return () => {
      active = false
    }
  }, [canSeeInternships])

  // From applying to a confirmed internship, in students.
  const internSteps: Step[] = interns
    ? [
        { label: 'Applied for a role', count: interns.students_applied },
        { label: 'Got an offer', count: interns.funnel_offered },
        { label: 'Started an internship', count: interns.funnel_interned },
        { label: 'Internship confirmed', count: interns.students_confirmed },
      ]
    : []
  const w = extra?.weeks
  const u = more?.users
  const grid = 'grid gap-3 sm:grid-cols-2 xl:grid-cols-4'

  const internshipsSection = interns && (
    <>
      <SectionLabel>Internships</SectionLabel>
      <div className={grid}>
        <Kpi label="Companies" value={num(interns.companies_interested ?? interns.companies_posting)} icon={Building2}>
          {interns.companies_in_portal !== undefined && (
            <Sub>
              {num(interns.companies_in_portal)} working with us · {num(interns.companies_new ?? 0)} not contacted
            </Sub>
          )}
        </Kpi>
        <Kpi label="Live roles" value={num(interns.roles_live)} icon={Briefcase}>
          <Sub>
            {num(interns.companies_posting)} {interns.companies_posting === 1 ? 'company' : 'companies'} posting
            {interns.roles_pending > 0 ? ` · ${interns.roles_pending} to approve` : ''}
          </Sub>
        </Kpi>
        <Kpi label="Applications" value={num(interns.applications)} icon={FileText}>
          <Sub>
            {num(interns.applications_30d)} in 30 days · {num(interns.students_applied)} students
          </Sub>
        </Kpi>
        <Kpi label="Interning now" value={num(interns.interns_now)} icon={GraduationCap}>
          <Sub>{num(interns.confirmed)} internships confirmed</Sub>
        </Kpi>
      </div>
      <div className="mt-4">
        <Funnel title="From applying to a confirmed internship" steps={internSteps} />
      </div>
    </>
  )

  // A desk person's home is their desk (a super admin stays here).
  const chief = isAdmin !== null && sections !== null && isChief(isAdmin)
  const desk = isAdmin === false && sections && !chief ? homeDesk(myDesks(false, sections)) : undefined
  if (desk) return <Navigate to={deskHome(desk)} replace />

  return (
    <>
      <PageHeader
        eyebrow={isAdmin ? 'Super admin' : 'Headquarters'}
        title={chief ? 'Control centre' : 'Dashboard'}
        subtitle={
          chief
            ? 'Every desk and what is waiting on it, then users and each desk’s leads.'
            : 'Users and each desk’s leads.'
        }
      />
      {chief && <DeskBoard />}

      {!canSeeNumbers ? (
        <>
          <div className="card flex items-start gap-4 p-5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink-100 text-ink-600">
              <Gauge size={19} />
            </span>
            <div>
              <p className="font-semibold text-ink-900">The numbers aren’t part of your access</p>
              <p className="mt-0.5 text-sm text-ink-600">
                They need the “Dashboard numbers” section, which a super admin can add under Team &amp; roles. Your work is in
                the{' '}
                <Link to="/hq/inbox" className="font-semibold text-brand-700 hover:underline">
                  Inbox
                </Link>
                .{canSeeInternships && ' The internship numbers below come with your Internships section.'}
              </p>
            </div>
          </div>
          {internshipsSection}
        </>
      ) : error ? (
        <Alert tone="danger" title="Couldn’t load the numbers">
          <p>{error}</p>
          <p className="mt-1 text-xs">
            First run? Apply <code>docs/supabase-admin-v2.sql</code> in Supabase.
          </p>
        </Alert>
      ) : !stats ? (
        <div className="space-y-4">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <>
          <SectionLabel>Users</SectionLabel>
          <div className={grid}>
            <Kpi label="Total users" value={num(stats.activity.total_users)} icon={Users}>
              {u && (
                <Sub>
                  {num(u.students)} students · {num(stats.activity.total_users - u.students)} partners
                </Sub>
              )}
            </Kpi>
            <Kpi label="Returning users" value={num(u?.returning)} icon={Repeat}>
              {u && <Sub>{pct(u.returning, u.students)}% of students came back on another day</Sub>}
            </Kpi>
            <Kpi label="Active users" value={num(u?.active_30d)} icon={Activity}>
              <Sub>
                in 30 days · {num(stats.activity.active_today)} today · {num(w?.active_this_week ?? stats.activity.active_this_week)} this week
              </Sub>
            </Kpi>
            <Kpi label="New this week" value={num(w?.new_this_week ?? stats.activity.new_this_week)} icon={UserPlus}>
              {w && <Delta now={w.new_this_week} before={w.new_last_week} />}
            </Kpi>
          </div>
          {extra?.days && extra.days.length > 0 && (
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <DayBars
                title="New students"
                total={`${extra.days.reduce((n, d) => n + d.signups, 0)} in 30 days`}
                days={extra.days}
                pick="signups"
                tone="bg-brand-500"
              />
              <DayBars
                title="Students signing in"
                total={`up to ${Math.max(...extra.days.map((d) => d.active))} in a day`}
                days={extra.days}
                pick="active"
                tone="bg-emerald-500"
              />
            </div>
          )}

          <DeskInsights />
        </>
      )}
    </>
  )
}
