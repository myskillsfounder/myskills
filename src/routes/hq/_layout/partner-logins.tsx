import { useEffect, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { KeyRound, Send, Users } from 'lucide-react'
import { errorMessage } from '@/lib/errors'
import { fetchCommunityUsage, type CommunityUsage } from '@/lib/communityPortal'
import { fetchListedMentors, type ListedMentor } from '@/lib/mentors'
import { fetchPartnerProfiles, type AdminPartnerProfile } from '@/lib/partnerProfile'
import {
  ADDABLE_KINDS,
  PARTNER_DESK,
  addPartnerLogin,
  fetchPartnerLogins,
  removePartnerLogin,
  type PartnerKind,
  type PartnerLogin,
} from '@/lib/partnerDesk'
import { RequireSection } from '@/components/admin/AdminSectionGate'
import { Alert, Badge, Button, EmptyState, Input, PageHeader, Skeleton } from '@/components/ui'

/**
 * Partner logins (Paul, 9 Dec 2026): the team gives each partner a login to
 * their own desk in Headquarters. Nobody signs themselves up. Add the
 * partner's email here; if they already have an account they can sign in at
 * once, otherwise they're emailed a link to set up their login (/hq/setup).
 * See docs/supabase-partner-logins.sql. Needs the portal-access section.
 */
export const Route = createFileRoute('/hq/_layout/partner-logins')({
  component: () => (
    <RequireSection section="portal-access">
      <PartnerLoginsPage />
    </RequireSection>
  ),
})

const keyOf = (l: PartnerLogin) => `${l.kind}:${l.user_id ?? ''}:${l.mentor_id ?? ''}:${l.invite_id ?? ''}`

function PartnerLoginsPage() {
  const [logins, setLogins] = useState<PartnerLogin[]>([])
  const [usage, setUsage] = useState<CommunityUsage[]>([])
  const [profiles, setProfiles] = useState<Record<string, AdminPartnerProfile>>({})
  const [mentors, setMentors] = useState<ListedMentor[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string>()

  const [kind, setKind] = useState<PartnerKind>('internships')
  const [email, setEmail] = useState('')
  const [organisation, setOrganisation] = useState('')
  const [mentorId, setMentorId] = useState('')
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState<string>()
  const [done, setDone] = useState<string>()
  const [confirm, setConfirm] = useState<string>()

  async function load() {
    try {
      const [l, u, p] = await Promise.all([fetchPartnerLogins(), fetchCommunityUsage().catch(() => []), fetchPartnerProfiles()])
      setLogins(l)
      setUsage(u)
      setProfiles(p)
      setError(undefined)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // Choosing a mentor needs the mentor listings (the Mentors section).
    fetchListedMentors().then(setMentors, () => setMentors(null))
  }, [])

  const needsOrg = kind === 'internships' || kind === 'institutions'
  const canAdd =
    /^\S+@\S+\.\S+$/.test(email.trim()) && (kind !== 'mentor' || Boolean(mentorId)) && (!needsOrg || Boolean(organisation.trim()))

  async function add() {
    setBusy(true)
    setFormError(undefined)
    setDone(undefined)
    try {
      const result = await addPartnerLogin({
        email: email.trim(),
        kind,
        organisation: needsOrg ? organisation.trim() : undefined,
        mentorId: kind === 'mentor' ? mentorId : undefined,
      })
      setDone(
        result === 'active'
          ? `${email.trim()} already had an account, so their desk is open now. We emailed them to say so.`
          : `We emailed ${email.trim()} a link to set up their login. Their desk opens the first time they sign in.`,
      )
      setEmail('')
      setOrganisation('')
      setMentorId('')
      await load()
    } catch (e) {
      setFormError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  async function remove(l: PartnerLogin) {
    setBusy(true)
    setFormError(undefined)
    try {
      await removePartnerLogin(l)
      await load()
    } catch (e) {
      setFormError(errorMessage(e))
    } finally {
      setBusy(false)
      setConfirm(undefined)
    }
  }

  const unlinked = (mentors ?? []).filter((m) => !m.linked)

  return (
    <>
      <PageHeader
        eyebrow="Team & access"
        title="Partner logins"
        subtitle="Mentors, counsellors, companies and colleges sign in at myskills.org.in/hq/login to their own desk, where they see only their own students. Nobody signs themselves up: add them here."
      />

      {error && (
        <div className="mb-5">
          <Alert tone="danger" title="Couldn’t load partner logins">
            <p>{error}</p>
          </Alert>
        </div>
      )}

      <section className="card p-5 sm:p-6">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink-900">
          <KeyRound size={18} className="text-brand-600" /> Give a partner a login
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block text-sm font-medium text-ink-800">
            They are
            <select value={kind} onChange={(e) => setKind(e.target.value as PartnerKind)} className="field mt-1.5 block w-full">
              {ADDABLE_KINDS.map((k) => (
                <option key={k} value={k}>
                  {PARTNER_DESK[k].what}
                </option>
              ))}
            </select>
          </label>
          <Input label="Their email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" />
          {kind === 'mentor' ? (
            <label className="block text-sm font-medium text-ink-800">
              Mentor listing
              <select value={mentorId} onChange={(e) => setMentorId(e.target.value)} className="field mt-1.5 block w-full" disabled={!mentors}>
                <option value="">{mentors ? (unlinked.length ? 'Choose…' : 'Every listing has a login') : 'Needs the Mentors section'}</option>
                {unlinked.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name}
                  </option>
                ))}
              </select>
            </label>
          ) : needsOrg ? (
            <Input
              label={kind === 'internships' ? 'Company' : 'College or institute'}
              value={organisation}
              onChange={(e) => setOrganisation(e.target.value)}
            />
          ) : (
            <div className="hidden lg:block" />
          )}
          <div className="flex items-end">
            <Button icon={Send} disabled={busy || !canAdd} onClick={() => void add()}>
              {busy ? 'Adding…' : 'Add and email them'}
            </Button>
          </div>
        </div>
        {done && <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{done}</p>}
        {formError && <p className="mt-3 text-sm text-red-700">{formError}</p>}
      </section>

      <section className="mt-6">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">Partners with a login</h2>
        {loading ? (
          <Skeleton className="mt-3 h-32 w-full" />
        ) : logins.length === 0 ? (
          <div className="mt-3">
            <EmptyState icon={KeyRound} title="No partner logins yet" description="Partners you add appear here, with whether they have set up their login." />
          </div>
        ) : (
          <div className="card mt-3 overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-ink-200 text-xs uppercase tracking-wide text-ink-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Partner</th>
                  <th className="px-4 py-3 font-semibold">Desk</th>
                  <th className="px-4 py-3 font-semibold">Login</th>
                  <th className="px-4 py-3 font-semibold">Students now</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {logins.map((l) => {
                  const key = keyOf(l)
                  const prof = l.user_id ? profiles[l.user_id] : undefined
                  const look = PARTNER_DESK[l.kind]
                  return (
                    <tr key={key}>
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink-900">{prof?.display_name || l.organisation || l.full_name || l.email}</p>
                        <p className="text-xs text-ink-500">
                          {l.email}
                          {prof?.phone ? ` · ${prof.phone}` : ''}
                          {prof?.city ? ` · ${prof.city}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${look.tint}`}>
                          <look.icon size={12} /> {look.name}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {l.status === 'active' ? <Badge tone="success">Set up</Badge> : <Badge tone="warning">Waiting for them</Badge>}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-ink-800">{l.status === 'active' ? l.active : '—'}</td>
                      <td className="px-4 py-3 text-right">
                        {confirm === key ? (
                          <span className="inline-flex items-center gap-2 text-xs text-ink-700">
                            {l.status === 'waiting' ? 'Withdraw?' : 'Close their desk?'}
                            <button type="button" disabled={busy} onClick={() => void remove(l)} className="font-semibold text-red-700 hover:underline">
                              Yes
                            </button>
                            <button type="button" onClick={() => setConfirm(undefined)} className="font-medium text-ink-500 hover:underline">
                              No
                            </button>
                          </span>
                        ) : (
                          <button type="button" onClick={() => setConfirm(key)} className="text-xs font-semibold text-ink-600 hover:text-red-700">
                            {l.status === 'waiting' ? 'Withdraw' : 'Remove'}
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">
          What students are using
        </h2>
        <p className="mt-1 text-sm text-ink-600">
          One row per student working with at least one partner. Counselling and guidance show only whether it is
          under way and how many sessions were logged — never what was discussed.
        </p>
        {loading ? (
          <Skeleton className="mt-3 h-32 w-full" />
        ) : usage.length === 0 ? (
          <div className="mt-3">
            <EmptyState icon={Users} title="Nothing to show yet" description="Students appear here once they have a mentor, a counsellor or guide, or are with a partner organisation." />
          </div>
        ) : (
          <div className="card mt-3 overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-ink-200 text-xs uppercase tracking-wide text-ink-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Student</th>
                  <th className="px-4 py-3 font-semibold">Mentors</th>
                  <th className="px-4 py-3 font-semibold">Wellness</th>
                  <th className="px-4 py-3 font-semibold">Career Guidance</th>
                  <th className="px-4 py-3 font-semibold">Internship</th>
                  <th className="px-4 py-3 font-semibold">Institution</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {usage.map((u) => (
                  <tr key={u.student_id}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink-900">{u.full_name || '—'}</p>
                      <p className="text-xs text-ink-500">{u.email}</p>
                    </td>
                    <td className="px-4 py-3 text-ink-800">
                      {u.mentors ? (
                        <>
                          {u.mentors}
                          <span className="block text-xs text-ink-500">{u.mentor_sessions} sessions</span>
                        </>
                      ) : (
                        <span className="text-ink-400">—</span>
                      )}
                    </td>
                    <Support active={u.wellness_active} sessions={u.wellness_sessions} />
                    <Support active={u.guidance_active} sessions={u.guidance_sessions} />
                    <td className="px-4 py-3 text-ink-800">{u.internship || <span className="text-ink-400">—</span>}</td>
                    <td className="px-4 py-3 text-ink-800">{u.institution || <span className="text-ink-400">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}

function Support({ active, sessions }: { active: boolean; sessions: number }) {
  if (!active && sessions === 0) {
    return (
      <td className="px-4 py-3">
        <span className="text-ink-400">—</span>
      </td>
    )
  }
  return (
    <td className="px-4 py-3 text-ink-800">
      {active ? 'Under way' : 'Finished'}
      <span className="block text-xs text-ink-500">
        {sessions} {sessions === 1 ? 'session' : 'sessions'}
      </span>
    </td>
  )
}
