import { useCallback, useEffect, useState } from 'react'
import { Check, Crown, Inbox, KeyRound, LayoutGrid, Pencil, ShieldCheck, Trash2, UserPlus, Users } from 'lucide-react'
import { errorMessage } from '@/lib/errors'
import { TEAM_DOMAIN, fetchTeamMembers, removeTeamMember, sectionLabel, setTeamMember, type TeamMemberV2 } from '@/lib/adminTeam'
import { DESKS, deskInboxKinds, desksOfSections, sectionsOfDesks, type Desk, type DeskId } from '@/lib/desks'
import { INBOX_KINDS } from '@/lib/adminInbox'
import { Alert, Avatar, Badge, Button, Chip, EmptyState, Input, PageHeader } from '@/components/ui'

const day = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'never'

/** Access someone has that no desk of theirs covers (given before desks). */
function otherAccess(m: TeamMemberV2) {
  const covered = new Set(desksOfSections(m.sections).flatMap((d) => d.sections))
  return m.sections.filter((s) => !covered.has(s))
}

/* ----------------------------------------------------------- the choice */

/** Tick the desks someone works on: each card says what lands there. */
function DeskPicker({ value, onChange }: { value: DeskId[]; onChange: (v: DeskId[]) => void }) {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-ink-800">Desks</legend>
      <p className="mt-0.5 text-sm text-ink-600">They handle the enquiries and applications that arrive on each desk they’re on.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {DESKS.map((d) => {
          const on = value.includes(d.id)
          return (
            <button
              key={d.id}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? value.filter((x) => x !== d.id) : [...value, d.id])}
              className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-colors ${
                on ? 'border-brand-500 bg-brand-50/60 ring-1 ring-brand-500' : 'border-ink-900/[0.08] bg-white hover:border-ink-900/20'
              }`}
            >
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${d.tint}`}>
                <d.icon size={17} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-ink-900">{d.name} desk</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-ink-600">{d.handles}</span>
              </span>
              <span
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                  on ? 'border-brand-600 bg-brand-600 text-white' : 'border-ink-300 bg-white'
                }`}
              >
                {on && <Check size={13} strokeWidth={3} />}
              </span>
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

function DeskBadges({ desks }: { desks: Desk[] }) {
  return (
    <ul className="mt-3 flex flex-wrap gap-1.5">
      {desks.map((d) => (
        <li key={d.id} className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${d.tint}`}>
          <d.icon size={12} /> {d.name} desk
        </li>
      ))}
    </ul>
  )
}

/* ------------------------------------------------------------- members */

function MemberCard({ m, onChanged }: { m: TeamMemberV2; onChanged: () => Promise<void> }) {
  const desks = desksOfSections(m.sections)
  const other = otherAccess(m)
  const [editing, setEditing] = useState(false)
  const [picked, setPicked] = useState<DeskId[]>(desks.map((d) => d.id))
  const [removing, setRemoving] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const name = m.full_name?.trim() || m.email.split('@')[0]

  async function run(fn: () => Promise<void>) {
    setBusy(true)
    setError(undefined)
    try {
      await fn()
      await onChanged()
      setEditing(false)
      setRemoving(false)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const unchanged = other.length === 0 && picked.length === desks.length && picked.every((id) => desks.some((d) => d.id === id))

  return (
    <li className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={name} size={40} />
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 font-semibold text-ink-900">
              <span className="truncate">{name}</span>
              {m.is_admin && (
                <Badge tone="gold" icon={Crown}>
                  Super admin
                </Badge>
              )}
            </p>
            <p className="truncate text-sm text-ink-600">{m.email}</p>
            <p className="text-xs text-ink-500">
              {!m.has_account
                ? 'No account yet: their access starts when they sign up with this email.'
                : `Last signed in ${day(m.last_sign_in_at)}`}
            </p>
          </div>
        </div>
        {!m.is_admin && !editing && !removing && (
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>
              Change desks
            </Button>
            <Button size="sm" variant="ghost" icon={Trash2} onClick={() => setRemoving(true)}>
              Remove
            </Button>
          </div>
        )}
      </div>

      {m.is_admin ? (
        <p className="mt-3 text-sm text-ink-600">Opens everything: the control centre, every desk and this page.</p>
      ) : editing ? (
        <div className="mt-4 border-t border-ink-900/[0.06] pt-4">
          <DeskPicker value={picked} onChange={setPicked} />
          {other.length > 0 && (
            <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
              Saving gives {name} only the desks ticked above. Their other access ends: {other.map(sectionLabel).join(', ')}.
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              disabled={busy || picked.length === 0 || unchanged}
              onClick={() => void run(() => setTeamMember(m.email, null, sectionsOfDesks(picked)))}
            >
              {busy ? 'Saving…' : 'Save desks'}
            </Button>
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => {
                setPicked(desks.map((d) => d.id))
                setEditing(false)
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <>
          {desks.length > 0 ? (
            <DeskBadges desks={desks} />
          ) : (
            <p className="mt-3 text-sm font-medium text-amber-800">Not on a desk yet. Choose their desks with Change desks.</p>
          )}
          {other.length > 0 && (
            <div className="mt-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Other access, from before desks</p>
              <ul className="mt-1.5 flex flex-wrap gap-1.5">
                {other.map((s) => (
                  <li key={s} className="rounded-full bg-ink-100 px-2.5 py-1 text-xs font-medium text-ink-600">
                    {sectionLabel(s)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}

      {removing && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-red-50 p-3">
          <p className="min-w-0 flex-1 text-sm text-red-900">
            Take {m.email} off the team? Their account stays; they just can’t open Headquarters.
          </p>
          <Button size="sm" variant="danger" disabled={busy} onClick={() => void run(() => removeTeamMember(m.email))}>
            {busy ? 'Removing…' : 'Yes, remove'}
          </Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => setRemoving(false)}>
            Keep
          </Button>
        </div>
      )}
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
    </li>
  )
}

function AddMember({ team, onChanged }: { team: TeamMemberV2[]; onChanged: () => Promise<void> }) {
  const [email, setEmail] = useState('')
  const [picked, setPicked] = useState<DeskId[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [added, setAdded] = useState<string>()

  const clean = email.trim().toLowerCase()
  const problem = !clean
    ? null
    : !clean.endsWith(TEAM_DOMAIN)
      ? `Team members need a ${TEAM_DOMAIN} email.`
      : team.some((m) => m.email === clean)
        ? 'They’re already on the team: change their desks below.'
        : null
  const ready = clean && !problem && picked.length > 0

  async function add() {
    setBusy(true)
    setError(undefined)
    setAdded(undefined)
    try {
      await setTeamMember(clean, null, sectionsOfDesks(picked))
      await onChanged()
      setAdded(clean)
      setEmail('')
      setPicked([])
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card p-5 sm:p-6">
      <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink-900">
        <UserPlus size={18} className="text-brand-700" /> Add a team member
      </h2>
      <p className="mt-0.5 text-sm text-ink-600">
        Any {TEAM_DOMAIN} email, even before they have an account: their access starts the moment they sign up with it.
      </p>
      <div className="mt-4 max-w-md">
        <Input
          label="Work email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={problem ?? undefined}
          placeholder={`name${TEAM_DOMAIN}`}
          autoComplete="off"
        />
      </div>
      <div className="mt-5">
        <DeskPicker value={picked} onChange={setPicked} />
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button icon={UserPlus} disabled={busy || !ready} onClick={() => void add()}>
          {busy ? 'Adding…' : 'Add to the team'}
        </Button>
        {added && (
          <span className="text-sm font-medium text-emerald-700">
            {added} is on the team. They sign in at myskills.org.in/hq/login, or sign up with that email first.
          </span>
        )}
      </div>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
    </section>
  )
}

/* --------------------------------------------------------------- desks */

/** Each desk: what arrives there, and who handles it. */
function DeskCard({ d, team }: { d: Desk; team: TeamMemberV2[] }) {
  const people = team.filter((m) => !m.is_admin && desksOfSections(m.sections).some((x) => x.id === d.id))
  const arrives = deskInboxKinds(d).map((k) => INBOX_KINDS[k].plural)
  return (
    <li className="card p-5">
      <div className="flex items-start gap-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${d.tint}`}>
          <d.icon size={19} />
        </span>
        <div className="min-w-0">
          <h3 className="font-display text-lg font-semibold text-ink-900">{d.name} desk</h3>
          <p className="mt-0.5 text-sm leading-relaxed text-ink-600">{d.handles}</p>
        </div>
      </div>
      <div className="mt-4 grid gap-4 border-t border-ink-900/[0.06] pt-4 sm:grid-cols-2">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-500">
            <Inbox size={12} /> What arrives here
          </p>
          <ul className="mt-2 space-y-1 text-sm text-ink-700">
            {[...new Set(arrives)].map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </div>
        <div>
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-500">
            <Users size={12} /> Who handles it · {people.length}
          </p>
          {people.length === 0 ? (
            <p className="mt-2 text-sm font-medium text-amber-800">Nobody yet. Only you see what arrives.</p>
          ) : (
            <ul className="mt-2 space-y-1 text-sm text-ink-700">
              {people.map((m) => (
                <li key={m.email} className="truncate">
                  {m.full_name?.trim() || m.email}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </li>
  )
}

/* ---------------------------------------------------------------- page */

/**
 * The super admin's page (Paul, 10 Dec 2026): every team member works on one
 * or more desks, handling the enquiries and applications that arrive there.
 * Adding someone is an email and their desks; a desk's access comes from
 * src/lib/desks.ts. The super admin is founder@myskills.org.in only
 * (docs/supabase-one-super-admin.sql), never set here.
 */
export function TeamAndRoles({ initial }: { initial: TeamMemberV2[] }) {
  const [team, setTeam] = useState<TeamMemberV2[]>(initial)
  const [error, setError] = useState<string>()
  const [tab, setTab] = useState<'members' | 'desks'>('members')

  const load = useCallback(async () => {
    try {
      const t = await fetchTeamMembers()
      if (t) setTeam(t)
      setError(undefined)
    } catch (e) {
      setError(errorMessage(e))
    }
  }, [])
  useEffect(() => {
    void load()
  }, [load])

  const admins = team.filter((m) => m.is_admin)
  const members = team.filter((m) => !m.is_admin)

  return (
    <>
      <PageHeader
        eyebrow="Team"
        title="Team & roles"
        subtitle="Everyone on the team works on a desk, handling the enquiries and applications that arrive there. Add people by their work email and choose their desks."
      />

      <div className="mb-6 grid gap-3 md:grid-cols-3">
        {[
          { icon: Crown, tone: 'bg-gold-50 text-gold-700', title: 'Super admin', body: 'founder@myskills.org.in only: the control centre, every desk and this page.' },
          { icon: ShieldCheck, tone: 'bg-brand-50 text-brand-700', title: 'Desk member', body: `A ${TEAM_DOMAIN} email on one or more desks. They see only their desks.` },
          { icon: KeyRound, tone: 'bg-ink-100 text-ink-600', title: 'Partner', body: 'No Headquarters login. Their requests arrive on the right desk.' },
        ].map(({ icon: Icon, tone, title, body }) => (
          <div key={title} className="flex items-start gap-3 rounded-2xl border border-ink-900/[0.07] bg-white p-4">
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tone}`}>
              <Icon size={17} />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink-900">{title}</p>
              <p className="text-xs leading-relaxed text-ink-600">{body}</p>
            </div>
          </div>
        ))}
      </div>

      {error && (
        <div className="mb-5">
          <Alert tone="danger" title="That didn’t work">
            <p>{error}</p>
          </Alert>
        </div>
      )}

      <div className="mb-5 flex flex-wrap gap-2">
        <Chip active={tab === 'members'} icon={Users} onClick={() => setTab('members')}>
          Team members · {members.length}
        </Chip>
        <Chip active={tab === 'desks'} icon={LayoutGrid} onClick={() => setTab('desks')}>
          Desks · {DESKS.length}
        </Chip>
      </div>

      {tab === 'members' ? (
        <div className="space-y-8">
          <AddMember team={team} onChanged={load} />

          <section>
            <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold text-ink-900">
              <Crown size={18} className="text-gold-600" /> Super admin
            </h2>
            <ul className="space-y-3">
              {admins.map((m) => (
                <MemberCard key={m.email} m={m} onChanged={load} />
              ))}
            </ul>
          </section>

          <section>
            <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold text-ink-900">
              <Users size={18} className="text-ink-500" /> Team members · {members.length}
            </h2>
            {members.length === 0 ? (
              <EmptyState icon={Users} title="Nobody yet" description="Add a team member above." />
            ) : (
              <ul className="space-y-3">
                {members.map((m) => (
                  <MemberCard key={m.email} m={m} onChanged={load} />
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {DESKS.map((d) => (
            <DeskCard key={d.id} d={d} team={team} />
          ))}
        </ul>
      )}
    </>
  )
}
