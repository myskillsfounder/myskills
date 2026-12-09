import { useCallback, useEffect, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { ExternalLink, Eye, Landmark, Plus, Save } from 'lucide-react'
import { errorMessage } from '@/lib/errors'
import { slugify } from '@/lib/programmeEngine'
import type { StudyTheme } from '@/lib/studyAbroad'
import {
  APPLICATION_STATUS,
  dateText,
  fetchAdminStudyIndia,
  placeOf,
  saveIndiaCourse,
  setIndiaApplication,
  type AdminIndiaApplication,
  type AdminIndiaCourse,
  type ApplicationStatus,
  type IndiaCourseDraft,
} from '@/lib/studyIndia'
import { DeskEnquiries, useDeskEnquiries } from '@/components/admin/DeskEnquiries'
import { RequireSection } from '@/components/admin/AdminSectionGate'
import { Markdown } from '@/components/admin/programme/Markdown'
import { THEMES } from '@/components/studyAbroad/Cards'
import { IndiaFeaturedCard } from '@/components/studyIndia/Cards'
import { Alert, Badge, Button, EmptyState, PageHeader, Skeleton } from '@/components/ui'

// The Study in India desk: courses at colleges and universities in India, and
// the students applying (docs/supabase-study-in-india.sql, the 'study-india'
// section).
export const Route = createFileRoute('/admin/_layout/study-in-india')({
  component: () => (
    <RequireSection section="study-india">
      <StudyInIndiaAdmin />
    </RequireSection>
  ),
})

const COURSE_STATUS = {
  draft: { label: 'Draft', tone: 'warning' as const, hint: 'Only the team sees it' },
  open: { label: 'Open', tone: 'success' as const, hint: 'Students can apply' },
  closed: { label: 'Closed', tone: 'neutral' as const, hint: 'Shown, no new applications' },
}
const TEAM_STEPS: Exclude<ApplicationStatus, 'withdrawn'>[] = ['applied', 'in_review', 'shortlisted', 'offered', 'enrolled', 'not_selected']

const blank = (): IndiaCourseDraft => ({
  id: null, slug: '', title: '', college: '', city: '', state: '', field: '', level: '', summary: '', details: '',
  duration: '', entrance: '', intake: '', fees: '', apply_by: null, status: 'draft',
  tags: [], badge: '', highlight: '', featured: false, theme: 'teal',
})

function Input({ label, value, onChange, placeholder, type = 'text' }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string }) {
  return (
    <label className="block text-sm font-medium text-ink-800">
      {label}
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="field mt-1" />
    </label>
  )
}

/** Add or edit one course. */
function CourseEditor({ start, onSaved, onCancel }: { start: IndiaCourseDraft; onSaved: () => void; onCancel: () => void }) {
  const [p, setP] = useState(start)
  const [touchedSlug, setTouchedSlug] = useState(Boolean(start.id))
  const [preview, setPreview] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const put = <K extends keyof IndiaCourseDraft>(k: K, v: IndiaCourseDraft[K]) => setP((x) => ({ ...x, [k]: v }))
  // The web address follows the course and college until someone edits it.
  const autoSlug = (title: string, college: string) => slugify(`${title} ${college}`).slice(0, 60).replace(/-+$/, '')

  async function save() {
    setBusy(true)
    setError(undefined)
    try {
      await saveIndiaCourse(p)
      onSaved()
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  return (
    <div className="card space-y-4 p-5 sm:p-6">
      <h2 className="font-display text-lg font-semibold text-ink-900">{p.id ? `Edit ${start.title}` : 'New course'}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          label="Course"
          value={p.title}
          onChange={(v) => {
            put('title', v)
            if (!touchedSlug) put('slug', autoSlug(v, p.college))
          }}
          placeholder="B.Com (Honours)"
        />
        <Input
          label="College or university"
          value={p.college}
          onChange={(v) => {
            put('college', v)
            if (!touchedSlug) put('slug', autoSlug(p.title, v))
          }}
          placeholder="St. Joseph’s University"
        />
        <Input label="City" value={p.city ?? ''} onChange={(v) => put('city', v)} placeholder="Bengaluru" />
        <Input label="State" value={p.state} onChange={(v) => put('state', v)} placeholder="Karnataka" />
        <label className="block text-sm font-medium text-ink-800 sm:col-span-2">
          Web address
          <input
            value={p.slug}
            onChange={(e) => {
              setTouchedSlug(true)
              put('slug', slugify(e.target.value))
            }}
            className="field mt-1"
            placeholder="bcom-honours-st-josephs-university"
          />
          <span className="mt-1 block text-xs font-normal text-ink-500">myskills.org.in/study-in-india/{p.slug || '…'}</span>
        </label>
        <Input label="Subject" value={p.field ?? ''} onChange={(v) => put('field', v)} placeholder="Commerce" />
        <Input label="Level" value={p.level ?? ''} onChange={(v) => put('level', v)} placeholder="Undergraduate degree" />
        <Input label="Duration" value={p.duration ?? ''} onChange={(v) => put('duration', v)} placeholder="3 years" />
        <Input label="Entrance" value={p.entrance ?? ''} onChange={(v) => put('entrance', v)} placeholder="CUET-UG, or Class 12 marks" />
        <Input label="Starts" value={p.intake ?? ''} onChange={(v) => put('intake', v)} placeholder="July each year" />
        <Input label="Fees" value={p.fees ?? ''} onChange={(v) => put('fees', v)} placeholder="About ₹90,000 a year" />
        <Input label="Apply by (optional)" type="date" value={p.apply_by ?? ''} onChange={(v) => put('apply_by', v || null)} />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Input label="Chips (comma-separated)" value={(p.tags ?? []).join(', ')} onChange={(v) => put('tags', v.split(',').map((x) => x.trimStart()))} placeholder="NAAC A++, Hostel" />
        <Input label="Ribbon (optional)" value={p.badge ?? ''} onChange={(v) => put('badge', v)} placeholder="New" />
        <Input label="Card footer line (optional)" value={p.highlight ?? ''} onChange={(v) => put('highlight', v)} placeholder="Scholarships available" />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <span className="text-sm font-medium text-ink-800">Colour</span>
        {(Object.keys(THEMES) as StudyTheme[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => put('theme', t)}
            aria-label={t}
            className={`h-7 w-7 rounded-full border-2 bg-gradient-to-br ${THEMES[t].disc} ${p.theme === t ? 'border-ink-900' : 'border-white shadow'}`}
          />
        ))}
        <label className="flex items-center gap-2 text-sm text-ink-700">
          <input type="checkbox" checked={Boolean(p.featured)} onChange={(e) => put('featured', e.target.checked)} className="h-4 w-4 accent-brand-600" />
          Featured (large, at the top)
        </label>
      </div>
      <label className="block text-sm font-medium text-ink-800">
        Summary (on the card)
        <textarea value={p.summary ?? ''} onChange={(e) => put('summary', e.target.value)} rows={2} maxLength={600} className="field mt-1" />
      </label>
      <div>
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-ink-800">The full page</span>
          <button type="button" onClick={() => setPreview((x) => !x)} className="inline-flex items-center gap-1 text-xs font-medium text-brand-700">
            <Eye size={13} /> {preview ? 'Edit' : 'Preview'}
          </button>
        </div>
        {preview ? (
          <div className="mt-1 rounded-xl bg-ink-50 p-4">
            <Markdown text={p.details ?? ''} />
          </div>
        ) : (
          <textarea
            value={p.details ?? ''}
            onChange={(e) => put('details', e.target.value)}
            rows={14}
            className="field mt-1 font-mono text-xs"
            placeholder={'## Who it’s for\n…\n\n## Eligibility\n- …\n\n## How to get in\n1. …'}
          />
        )}
        <p className="mt-1 text-xs text-ink-500">“## ” starts a heading, “- ” a bullet, **bold**, [link](https://…).</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(COURSE_STATUS) as (keyof typeof COURSE_STATUS)[]).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => put('status', s)}
            className={`rounded-xl border px-3 py-2 text-left text-sm ${p.status === s ? 'border-brand-500 bg-brand-50 text-brand-800' : 'border-ink-200 bg-white text-ink-700'}`}
          >
            <span className="font-semibold">{COURSE_STATUS[s].label}</span>
            <span className="block text-xs opacity-80">{COURSE_STATUS[s].hint}</span>
          </button>
        ))}
      </div>
      <div>
        <p className="mb-2 text-sm font-medium text-ink-800">How the featured card looks</p>
        <div className="pointer-events-none max-w-[22rem]">
          <IndiaFeaturedCard c={{ ...p, id: p.id ?? 'new', slug: p.slug || 'new', tags: (p.tags ?? []).filter(Boolean) }} />
        </div>
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-2">
        <Button icon={Save} disabled={busy} onClick={() => void save()}>
          {busy ? 'Saving…' : 'Save'}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  )
}

/** One student's application, opened. */
function ApplicationRow({ a, onSaved }: { a: AdminIndiaApplication; onSaved: () => void }) {
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState(a.status)
  const [note, setNote] = useState(a.team_note ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const st = APPLICATION_STATUS[a.status]
  const phone = (a.phone ?? '').replace(/[^\d+]/g, '')

  async function save() {
    if (status === 'withdrawn') return
    setBusy(true)
    setError(undefined)
    try {
      await setIndiaApplication(a.id, status, note)
      onSaved()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <li>
      <button type="button" onClick={() => setOpen((x) => !x)} className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5 text-left hover:bg-ink-50">
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-ink-900">{a.name}</span>
            <Badge tone={st.tone}>{st.label}</Badge>
          </span>
          <span className="mt-0.5 block text-xs text-ink-500">
            {a.course}, {a.college} · applied {dateText(a.created_at)}
            {a.education ? ` · ${a.education}` : ''}
          </span>
        </span>
      </button>
      {open && (
        <div className="space-y-3 border-t border-ink-900/[0.06] bg-ink-50/50 px-5 py-4 text-sm">
          <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
            <div>
              <dt className="text-xs text-ink-500">Email</dt>
              <dd>
                <a href={`mailto:${a.email}`} className="text-brand-700 underline underline-offset-2">
                  {a.email}
                </a>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-500">Phone</dt>
              <dd>
                {a.phone}
                {phone && (
                  <a href={`https://wa.me/${phone.replace(/^\+/, '')}`} target="_blank" rel="noreferrer" className="ml-2 inline-flex items-center gap-0.5 text-xs text-brand-700">
                    WhatsApp <ExternalLink size={11} />
                  </a>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-500">Education</dt>
              <dd>{a.education || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-500">Marks</dt>
              <dd>{a.marks || '—'}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-ink-500">Entrance exams</dt>
              <dd>{a.entrance || '—'}</dd>
            </div>
          </dl>
          {a.note && <p className="rounded-lg bg-white p-3 text-ink-700">“{a.note}”</p>}
          {a.status === 'withdrawn' ? (
            <p className="text-ink-500">The student withdrew this application.</p>
          ) : (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {TEAM_STEPS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStatus(s)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${status === s ? 'bg-ink-900 text-white' : 'bg-white text-ink-700 ring-1 ring-ink-200'}`}
                  >
                    {APPLICATION_STATUS[s].label}
                  </button>
                ))}
              </div>
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={2000} className="field text-sm" placeholder="Team note (only the team sees it)" />
              {error && <p className="text-red-700">{error}</p>}
              <Button size="sm" disabled={busy} onClick={() => void save()}>
                {busy ? 'Saving…' : 'Save'}
              </Button>
              <p className="text-xs text-ink-500">The student sees the step (Applied, In review, Shortlisted…), never the note.</p>
            </div>
          )}
        </div>
      )}
    </li>
  )
}

function StudyInIndiaAdmin() {
  const [data, setData] = useState<{ courses: AdminIndiaCourse[]; applications: AdminIndiaApplication[] } | null>()
  const [error, setError] = useState<string>()
  const [tab, setTab] = useState<'applications' | 'courses' | 'enquiries'>('applications')
  const [editing, setEditing] = useState<IndiaCourseDraft | null>(null)
  const [course, setCourse] = useState('all')

  const load = useCallback(() => {
    fetchAdminStudyIndia().then(setData, (e) => setError(errorMessage(e)))
  }, [])
  useEffect(load, [load])

  const desk = useDeskEnquiries('study-india')
  const newCount = data?.applications.filter((a) => a.status === 'applied').length ?? 0
  const apps = (data?.applications ?? []).filter((a) => course === 'all' || a.course_id === course)

  return (
    <>
      <PageHeader
        eyebrow="Study in India"
        title="Colleges & courses"
        subtitle="Courses at colleges and universities in India, and the students applying. A course is a draft until you open it; students then see it under Study in India and apply."
        actions={
          data && !editing ? (
            <Button
              icon={Plus}
              onClick={() => {
                setTab('courses')
                setEditing(blank())
              }}
            >
              New course
            </Button>
          ) : undefined
        }
      />

      {error && (
        <Alert tone="danger" title="Couldn’t load Study in India">
          <p>{error}</p>
        </Alert>
      )}
      {data === null && (
        <Alert tone="info" title="Study in India isn’t set up yet">
          <p>Run docs/supabase-study-in-india.sql in Supabase.</p>
        </Alert>
      )}
      {data === undefined && !error && <Skeleton className="h-64 w-full" />}

      {data && (
        <>
          <div className="mb-4 flex gap-1.5" role="tablist">
            {(['applications', 'courses'] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium ${tab === t ? 'bg-ink-900 text-white' : 'text-ink-600 hover:bg-ink-100'}`}
              >
                {t === 'applications' ? 'Applications' : 'Courses'}{' '}
                <span className="opacity-60">{t === 'applications' ? data.applications.length : data.courses.length}</span>
                {t === 'applications' && newCount > 0 && <span className="ml-1.5 rounded-full bg-amber-500 px-1.5 py-0.5 text-[11px] font-bold text-white">{newCount} new</span>}
              </button>
            ))}
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'enquiries'}
              onClick={() => setTab('enquiries')}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${tab === 'enquiries' ? 'bg-ink-900 text-white' : 'text-ink-600 hover:bg-ink-100'}`}
            >
              Enquiries <span className="opacity-60">{desk.enquiries?.length ?? 0}</span>
              {desk.open > 0 && <span className="ml-1.5 rounded-full bg-amber-500 px-1.5 py-0.5 text-[11px] font-bold text-white">{desk.open} open</span>}
            </button>
          </div>

          {tab === 'courses' &&
            (editing ? (
              <CourseEditor
                start={editing}
                onCancel={() => setEditing(null)}
                onSaved={() => {
                  setEditing(null)
                  load()
                }}
              />
            ) : data.courses.length === 0 ? (
              <EmptyState icon={Landmark} title="No courses yet" description="Add the first with “New course”." />
            ) : (
              <ul className="card divide-y divide-ink-900/[0.06] overflow-hidden">
                {data.courses.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-ink-900">{c.title}</span>
                        <Badge tone={COURSE_STATUS[c.status].tone}>{COURSE_STATUS[c.status].label}</Badge>
                      </span>
                      <span className="mt-0.5 block text-xs text-ink-500">
                        {c.college}, {placeOf(c)} · {c.applications} {c.applications === 1 ? 'application' : 'applications'}
                        {c.new ? ` (${c.new} new)` : ''}
                        {c.apply_by ? ` · apply by ${dateText(c.apply_by)}` : ''}
                      </span>
                    </span>
                    <a href={`/study-in-india/${c.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-ink-600 hover:text-ink-900">
                      <Eye size={13} /> View
                    </a>
                    <Button size="sm" variant="secondary" onClick={() => setEditing({ ...c, details: c.details ?? '' })}>
                      Edit
                    </Button>
                  </li>
                ))}
              </ul>
            ))}

          {tab === 'enquiries' && <DeskEnquiries enquiries={desk.enquiries} onSaved={desk.reload} />}

          {tab === 'applications' && (
            <>
              {data.courses.length > 1 && (
                <select value={course} onChange={(e) => setCourse(e.target.value)} className="field mb-3 max-w-xs text-sm">
                  <option value="all">All courses</option>
                  {data.courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}, {c.college}
                    </option>
                  ))}
                </select>
              )}
              {apps.length === 0 ? (
                <EmptyState icon={Landmark} title="No applications yet" description="When students apply to an open course, they appear here, newest first." />
              ) : (
                <ul className="card divide-y divide-ink-900/[0.06] overflow-hidden">
                  {apps.map((a) => (
                    <ApplicationRow key={a.id} a={a} onSaved={load} />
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
