import { useCallback, useEffect, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { CalendarCheck, Check, Mail, MessageSquare, Pencil, ShieldCheck, Trash2, UserCheck, UserPlus } from 'lucide-react'
import { errorMessage } from '@/lib/errors'
import {
  fetchListedMentors,
  fetchMentorApplications,
  removeMentor,
  type ListedMentor,
  type MentorApplication,
} from '@/lib/mentors'
import { RequireSection } from '@/components/admin/AdminSectionGate'
import { MentorEditor } from '@/components/admin/MentorEditor'
import { Alert, Badge, Button, ButtonLink, EmptyState, PageHeader, Skeleton } from '@/components/ui'
import { ExportButton } from '@/components/admin/ExportButton'
import { csvDate } from '@/lib/csv'

/**
 * Mentors, run by the team. MySkills has no external partners in the portal
 * (Paul, 8 Dec 2026): the team agrees to work with a mentor, adds them here
 * (no account needed, docs/supabase-team-mentor-tools.sql), and handles their
 * students' requests and sessions under Requests & sessions. Mentors who
 * signed up before then keep their account and portal for now.
 */
export const Route = createFileRoute('/admin/_layout/mentors')({
  component: () => (
    <RequireSection section="mentors">
      <MentorsPage />
    </RequireSection>
  ),
})

const MISSING_LABEL: Record<string, string> = {
  headline: 'a professional title',
  bio: 'a bio',
  expertise: 'areas of expertise',
  linkedin: 'their LinkedIn',
  phone: 'a phone number',
}

/** How a mentor works with MySkills now, so nobody has to remember it. */
function TheRule() {
  const steps = [
    { icon: MessageSquare, title: 'Asks to partner', body: 'Through the partner request form, or the team asks them.' },
    { icon: ShieldCheck, title: 'Agreed with the team', body: 'You talk to them and decide to work together.' },
    { icon: UserPlus, title: 'Added here', body: 'With a full profile: bio, skills, LinkedIn and phone. Then students see them.' },
    { icon: CalendarCheck, title: 'The team runs it', body: 'Answer requests and log sessions under Requests & sessions.' },
  ]
  return (
    <ol className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {steps.map(({ icon: Icon, title, body }, i) => (
        <li key={title} className="flex items-start gap-3 rounded-2xl border border-ink-900/[0.07] bg-white p-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
            <Icon size={17} />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink-900">
              {i + 1}. {title}
            </p>
            <p className="text-xs leading-relaxed text-ink-600">{body}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}

function MentorCard({ mentor, busy, onRemove, onEdited }: { mentor: ListedMentor; busy: boolean; onRemove: () => void; onEdited: () => void }) {
  const [editing, setEditing] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const live = mentor.ready && mentor.accepting !== false

  return (
    <article className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-xl font-semibold text-ink-900">{mentor.full_name}</h3>
          <p className="mt-0.5 text-sm font-medium text-brand-600">{mentor.headline}</p>
          {mentor.account_email && (
            <p className="mt-1 inline-flex items-center gap-1.5 break-all text-sm text-ink-600">
              <Mail size={13} className="shrink-0" /> {mentor.account_email}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {!mentor.linked && <Badge tone="neutral">Run by the team</Badge>}
          {live ? (
            <Badge tone="success" icon={Check}>
              Live for students
            </Badge>
          ) : mentor.ready ? (
            <Badge tone="neutral">Paused</Badge>
          ) : (
            <Badge tone="warning">Profile not finished</Badge>
          )}
        </div>
      </div>

      {mentor.ready === false && (
        <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          Students can’t see them yet. Their profile still needs{' '}
          {mentor.missing && mentor.missing.length > 0
            ? mentor.missing.map((k) => MISSING_LABEL[k] ?? k).join(', ')
            : 'the rest of its details'}
          : use Edit Profile.
        </p>
      )}

      {mentor.expertise.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {mentor.expertise.map((e) => (
            <span key={e} className="rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700">
              {e}
            </span>
          ))}
        </div>
      )}

      {editing ? (
        <MentorEditor
          mentorId={mentor.id}
          onCancel={() => setEditing(false)}
          onSaved={() => {
            setEditing(false)
            onEdited()
          }}
        />
      ) : confirming ? (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-red-50 p-3">
          <p className="min-w-0 flex-1 text-sm text-red-900">
            Remove {mentor.full_name} as a mentor? Their card goes{mentor.linked ? '; their account stays' : ''}. This
            can’t be undone.
          </p>
          <Button size="sm" variant="danger" disabled={busy} onClick={onRemove}>
            {busy ? 'Removing…' : 'Yes, remove'}
          </Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => setConfirming(false)}>
            Keep
          </Button>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2 border-t border-ink-900/[0.06] pt-4">
          <Button size="sm" variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>
            Edit Profile
          </Button>
          <Button size="sm" variant="ghost" icon={Trash2} onClick={() => setConfirming(true)}>
            Remove
          </Button>
        </div>
      )}
    </article>
  )
}

/** People who applied through the retired form and never got an answer: not
 *  a way in any more, just a list of who to contact. Gone once there are none. */
function EarlierApplications({ apps }: { apps: MentorApplication[] }) {
  if (apps.length === 0) return null
  return (
    <section className="mt-8">
      <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">
        Applied through the old form · {apps.length}
      </h2>
      <p className="mt-1 text-sm text-ink-600">
        That form is retired. Contact them directly if you would like to work with them.
      </p>
      <ul className="mt-3 space-y-2">
        {apps.map((a) => (
          <li key={a.id} className="card p-4">
            <p className="font-semibold text-ink-900">
              {a.full_name} <span className="font-normal text-ink-500">· {a.headline}</span>
            </p>
            <a href={`mailto:${a.email}`} className="break-all text-sm text-brand-700 hover:underline">
              {a.email}
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

function MentorsPage() {
  const [adding, setAdding] = useState(false)
  const [mentors, setMentors] = useState<ListedMentor[]>([])
  const [apps, setApps] = useState<MentorApplication[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string>()
  const [busyId, setBusyId] = useState<string>()

  const load = useCallback(async () => {
    try {
      setMentors(await fetchListedMentors())
      setError(undefined)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setLoading(false)
    }
    // Only as a list of who to invite: never a reason for the page to fail.
    fetchMentorApplications('pending').then(setApps, () => setApps([]))
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function remove(id: string) {
    setBusyId(id)
    setError(undefined)
    try {
      await removeMentor(id)
      await load()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusyId(undefined)
    }
  }

  // The ones needing something first: an unfinished profile.
  const rank = (m: ListedMentor) => (m.ready === false ? 0 : 1)
  const ordered = [...mentors].sort((a, b) => rank(a) - rank(b))
  const live = mentors.filter((m) => m.ready && m.accepting !== false).length

  return (
    <>
      <PageHeader
        eyebrow="Mentors"
        title="Mentors"
        subtitle="Mentors the team has agreed to work with. Students see a mentor once their profile is complete."
        actions={
          <>
          <ButtonLink to="/admin/mentor-sessions" variant="secondary" size="sm" icon={CalendarCheck}>
            Requests &amp; Sessions
          </ButtonLink>
          <Button size="sm" icon={UserPlus} onClick={() => setAdding(true)} disabled={adding}>
            Add a Mentor
          </Button>
          <ExportButton<ListedMentor>
            name="mentors"
            rows={mentors}
            columns={[
              { header: 'Name', value: (m) => m.full_name },
              { header: 'Headline', value: (m) => m.headline },
              { header: 'Expertise', value: (m) => m.expertise.join(', ') },
              { header: 'Account email', value: (m) => m.account_email },
              { header: 'Linked to an account', value: (m) => m.linked },
              { header: 'Profile complete', value: (m) => m.ready },
              { header: 'Taking students', value: (m) => m.accepting },
              { header: 'Missing from profile', value: (m) => (m.missing ?? []).join(', ') },
              { header: 'Listed on', value: (m) => csvDate(m.created_at) },
            ]}
          />
          </>
        }
      />

      <TheRule />

      {adding && (
        <div className="mb-6">
          <MentorEditor
            mentorId={null}
            onCancel={() => setAdding(false)}
            onSaved={() => {
              setAdding(false)
              void load()
            }}
          />
        </div>
      )}


      {error && (
        <div className="mt-5">
          <Alert tone="danger" title="Something went wrong">
            <p>{error}</p>
          </Alert>
        </div>
      )}

      <h2 className="mb-3 mt-8 flex items-center gap-2 font-display text-lg font-semibold text-ink-900">
        <UserCheck size={18} className="text-ink-500" /> Mentors · {mentors.length}
        {mentors.length > 0 && <span className="text-sm font-normal text-ink-500">({live} live for students)</span>}
      </h2>
      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-36 w-full" />
        </div>
      ) : mentors.length === 0 ? (
        <EmptyState
          icon={UserCheck}
          title="No mentors yet"
          description="Add a mentor once the team has agreed to work with them. Partner requests come in under Partner requests."
        />
      ) : (
        <div className="space-y-4">
          {ordered.map((m) => (
            <MentorCard key={m.id} mentor={m} busy={busyId === m.id} onRemove={() => void remove(m.id)} onEdited={() => void load()} />
          ))}
        </div>
      )}

      <EarlierApplications apps={apps} />
    </>
  )
}
