import { useCallback, useEffect, useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowLeft, CalendarDays, CheckCircle2, ClipboardCheck, Clock, Landmark, MapPin, Send, Wallet } from 'lucide-react'
import { requireOnboarded } from '@/lib/guards'
import { errorMessage } from '@/lib/errors'
import {
  APPLICATION_STATUS,
  INDIA_NEXT,
  applyStudyIndia,
  dateText,
  fetchIndiaCourse,
  placeOf,
  withdrawStudyIndia,
  type IndiaApplicationForm,
  type IndiaCourseFull,
} from '@/lib/studyIndia'
import { AppShell } from '@/components/app/AppShell'
import { Markdown } from '@/components/admin/programme/Markdown'
import { subjectIcon, themeOf } from '@/components/studyAbroad/Cards'
import { Alert, Badge, Button, EmptyState, Skeleton } from '@/components/ui'

// Behind sign-in, so not in PAGE_SEO.
export const Route = createFileRoute('/study-in-india/$slug')({
  beforeLoad: requireOnboarded,
  component: IndiaCoursePage,
})

const EMPTY: IndiaApplicationForm = { phone: '', education: '', marks: '', entrance: '', note: '' }

function Fact({ icon: Icon, label, value }: { icon: typeof Clock; label: string; value: string | null }) {
  if (!value) return null
  return (
    <div className="flex items-start gap-2.5">
      <Icon size={16} className="mt-0.5 shrink-0 text-brand-600" />
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">{label}</p>
        <p className="text-sm text-ink-800">{value}</p>
      </div>
    </div>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm font-medium text-ink-800">
      {label}
      {children}
      {hint && <span className="mt-1 block text-xs font-normal text-ink-500">{hint}</span>}
    </label>
  )
}

function IndiaCoursePage() {
  const { slug } = Route.useParams()
  const [c, setC] = useState<IndiaCourseFull | null>()
  const [form, setForm] = useState<IndiaApplicationForm>(EMPTY)
  const [applying, setApplying] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  const load = useCallback(() => {
    fetchIndiaCourse(slug).then(setC, (e) => setError(errorMessage(e)))
  }, [slug])
  useEffect(load, [load])

  async function run(fn: () => Promise<void>) {
    setBusy(true)
    setError(undefined)
    try {
      await fn()
      load()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const put = (k: keyof IndiaApplicationForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value })
  const mine = c?.my_application
  const active = mine && mine.status !== 'withdrawn'
  const closed = c ? c.status !== 'open' || Boolean(c.apply_by && c.apply_by < new Date().toISOString().slice(0, 10)) : false
  const t = c ? themeOf(c) : null
  const Icon = c ? subjectIcon(c) : Landmark

  return (
    <AppShell wide>
      <Link to="/study-in-india" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-600 hover:text-ink-900">
        <ArrowLeft size={16} /> Study in India
      </Link>

      {c === undefined && !error && <Skeleton className="h-96 w-full" />}
      {c === null && <EmptyState icon={Landmark} title="Course not found" description="It may have closed. See every course on Study in India." />}
      {error && !c && (
        <Alert tone="danger" title="Couldn’t load this course">
          <p>{error}</p>
        </Alert>
      )}

      {c && t && (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <article>
            <header className={`flex items-center gap-4 overflow-hidden rounded-3xl border p-5 sm:p-6 ${t.card}`}>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-600">{[c.field, c.state].filter(Boolean).join(' · ')}</p>
                {c.badge && <span className={`mt-2 inline-block rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] ${t.badge}`}>{c.badge}</span>}
                <h1 className="mt-1.5 font-display text-3xl font-semibold leading-tight text-ink-900">{c.title}</h1>
                <p className={`mt-1 text-sm font-semibold ${t.accent}`}>{c.college}</p>
                <p className="mt-0.5 flex items-center gap-1 text-sm text-ink-600">
                  <MapPin size={14} /> {placeOf(c)}
                </p>
                {c.level && <p className="mt-1 text-sm text-ink-600">{c.level}</p>}
                {c.tags && c.tags.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {c.tags.map((tag) => (
                      <span key={tag} className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${t.chip}`}>
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <span className={`hidden h-24 w-24 shrink-0 items-center justify-center rounded-3xl sm:flex ${t.tile}`}>
                <Icon size={44} strokeWidth={1.6} />
              </span>
            </header>
            {c.status === 'draft' && (
              <div className="mt-3">
                <Alert tone="warning" title="Draft: only the MySkills team can see this">
                  <p>Open it in Admin → Study in India when it has been checked.</p>
                </Alert>
              </div>
            )}
            {c.summary && <p className="mt-4 text-base leading-relaxed text-ink-700">{c.summary}</p>}
            {c.details && (
              <div className="card mt-5 p-5 sm:p-6">
                <Markdown text={c.details} />
              </div>
            )}
          </article>

          <aside className="space-y-4 lg:sticky lg:top-6">
            <div className="card space-y-3 p-5">
              <Fact icon={Clock} label="Duration" value={c.duration} />
              <Fact icon={ClipboardCheck} label="Entrance" value={c.entrance} />
              <Fact icon={CalendarDays} label="Starts" value={c.intake} />
              <Fact icon={Wallet} label="Fees" value={c.fees} />
              <Fact icon={Send} label="Apply by" value={c.apply_by ? dateText(c.apply_by) : null} />
            </div>

            <div className="card p-5">
              {error && c && <p className="mb-3 text-sm text-red-700">{error}</p>}
              {active ? (
                <div>
                  <p className="flex items-center gap-2 font-semibold text-ink-900">
                    <CheckCircle2 size={18} className="text-emerald-600" /> You’ve applied
                  </p>
                  <div className="mt-2">
                    <Badge tone={APPLICATION_STATUS[mine.status].tone}>{APPLICATION_STATUS[mine.status].label}</Badge>
                  </div>
                  <p className="mt-2 text-sm text-ink-600">{INDIA_NEXT[mine.status]}</p>
                  <p className="mt-2 text-xs text-ink-500">Applied {dateText(mine.created_at)}</p>
                  {['applied', 'in_review', 'shortlisted', 'offered'].includes(mine.status) && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        if (window.confirm('Withdraw your application? You can apply again while the course is open.')) void run(() => withdrawStudyIndia(c.id))
                      }}
                      className="mt-3 text-xs font-medium text-ink-500 underline underline-offset-2 hover:text-ink-900"
                    >
                      Withdraw my application
                    </button>
                  )}
                </div>
              ) : closed ? (
                <p className="text-sm text-ink-600">{c.status === 'draft' ? 'Not open for applications yet.' : 'Applications are closed for now.'}</p>
              ) : !applying ? (
                <div>
                  <p className="font-semibold text-ink-900">Interested?</p>
                  <p className="mt-1 text-sm text-ink-600">Apply in two minutes. The MySkills team will call you and help with every step of the admission.</p>
                  {mine?.status === 'withdrawn' && <p className="mt-2 text-xs text-ink-500">{INDIA_NEXT.withdrawn}</p>}
                  <Button full className="mt-3" icon={Send} onClick={() => setApplying(true)}>
                    Apply
                  </Button>
                </div>
              ) : (
                <form
                  className="space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault()
                    void run(async () => {
                      await applyStudyIndia(c.id, form)
                      setApplying(false)
                      setForm(EMPTY)
                    })
                  }}
                >
                  <p className="font-semibold text-ink-900">Apply</p>
                  <Field label="Phone (WhatsApp)">
                    <input value={form.phone} onChange={put('phone')} required minLength={7} maxLength={30} inputMode="tel" className="field mt-1" placeholder="+91 98765 43210" />
                  </Field>
                  <Field label="Your education now" hint="Class 12 stream and year, or your degree">
                    <input value={form.education} onChange={put('education')} required minLength={3} maxLength={300} className="field mt-1" placeholder="Class 12 Commerce, 2026" />
                  </Field>
                  <Field label="Your marks (optional)" hint="Class 12 percentage, or expected">
                    <input value={form.marks} onChange={put('marks')} maxLength={120} className="field mt-1" placeholder="82%, or expected 85%" />
                  </Field>
                  <Field label="Entrance exams (optional)" hint="Exams taken or planned, with scores if you have them">
                    <input value={form.entrance} onChange={put('entrance')} maxLength={200} className="field mt-1" placeholder="CUET-UG 2026, score 610" />
                  </Field>
                  <Field label="Anything else? (optional)">
                    <textarea value={form.note} onChange={put('note')} maxLength={2000} rows={3} className="field mt-1" />
                  </Field>
                  <div className="flex gap-2">
                    <Button type="submit" disabled={busy}>
                      {busy ? 'Sending…' : 'Send application'}
                    </Button>
                    <Button type="button" variant="ghost" onClick={() => setApplying(false)}>
                      Cancel
                    </Button>
                  </div>
                  <p className="text-xs text-ink-500">The MySkills team sees your name, email and these answers.</p>
                </form>
              )}
            </div>
          </aside>
        </div>
      )}
    </AppShell>
  )
}
