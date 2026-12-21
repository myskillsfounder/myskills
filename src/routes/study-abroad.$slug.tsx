import { useCallback, useEffect, useRef, useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock,
  ExternalLink,
  GraduationCap,
  Info,
  Languages,
  MapPin,
  Route as RouteIcon,
  Send,
  UserCheck,
  Wallet,
} from 'lucide-react'
import { requireOnboarded } from '@/lib/guards'
import { errorMessage } from '@/lib/errors'
import {
  APPLICATION_NEXT,
  APPLICATION_STATUS,
  applyStudyAbroad,
  CATEGORY_LABEL,
  COURSE_FILTERS,
  DEGREE_LABEL,
  dateText,
  fetchStudyCatalogue,
  fetchStudyProgramme,
  withdrawStudyAbroad,
  type StudyApplicationForm,
  type StudyProgramme,
  usd,
  usdWithRupees,
  rupees,
  type StudyProgrammeFull,
} from '@/lib/studyAbroad'
import { courseGuide } from '@/lib/studyCourseGuide'
import { AppShell } from '@/components/app/AppShell'
import { BOTTOM_NAV_CLEARANCE } from '@/components/app/MobileBottomNav'
import { Markdown } from '@/components/admin/programme/Markdown'
import { Flag, Illustration, themeOf } from '@/components/studyAbroad/Cards'
import { coursePhoto } from '@/components/studyAbroad/Photos'
import { HowItWorks } from '@/components/studyAbroad/Trending'
import { Alert, Badge, Button, EmptyState, Skeleton } from '@/components/ui'

// Behind sign-in, so not in PAGE_SEO.
export const Route = createFileRoute('/study-abroad/$slug')({
  beforeLoad: requireOnboarded,
  component: StudyProgrammePage,
})

const EMPTY: StudyApplicationForm = { phone: '', education: '', english: '', intake: '', note: '' }

/** One of the key facts in the strip under the top card. */
function Fact({ icon: Icon, label, value, sub }: { icon: typeof Clock; label: string; value: string | null | undefined; sub?: string | null }) {
  if (!value) return null
  return (
    <div className="card flex items-start gap-3 p-4">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-100 text-brand-700">
        <Icon size={17} />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">{label}</p>
        <p className="font-display text-base font-semibold leading-snug text-ink-900">{value}</p>
        {sub && <p className="text-xs text-ink-500">{sub}</p>}
      </div>
    </div>
  )
}

function Panel({ icon: Icon, title, sub, className = '', children }: { icon: typeof Clock; title: string; sub?: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={`card p-5 sm:p-6 ${className}`}>
      <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink-900">
        <Icon size={18} className="text-brand-600" /> {title}
      </h2>
      {sub && <p className="mt-0.5 text-xs text-ink-500">{sub}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}

function Field({ label, hint, className = '', children }: { label: string; hint?: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={`block text-sm font-medium text-ink-800 ${className}`}>
      {label}
      {children}
      {hint && <span className="mt-1 block text-xs font-normal text-ink-500">{hint}</span>}
    </label>
  )
}

function StudyProgrammePage() {
  const { slug } = Route.useParams()
  const [p, setP] = useState<StudyProgrammeFull | null>()
  const [more, setMore] = useState<StudyProgramme[]>([])
  const [form, setForm] = useState<StudyApplicationForm>(EMPTY)
  const [applying, setApplying] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [barVisible, setBarVisible] = useState(false)
  const heroCta = useRef<HTMLDivElement>(null)
  const applyBox = useRef<HTMLElement>(null)

  const load = useCallback(() => {
    fetchStudyProgramme(slug).then(setP, (e) => setError(errorMessage(e)))
  }, [slug])
  useEffect(load, [load])

  // The other courses at the same university, for the "More at" list. Not worth an error if it fails.
  const universityId = p?.university_id
  useEffect(() => {
    if (!universityId) return
    fetchStudyCatalogue().then(
      (c) => setMore((c?.programmes ?? []).filter((o) => o.university_id === universityId && o.slug !== slug && o.status === 'open')),
      () => setMore([]),
    )
  }, [universityId, slug])

  // The Apply bar shows once the top card's button has scrolled away, and hides at the Apply box itself.
  const loaded = Boolean(p)
  useEffect(() => {
    if (!loaded || !heroCta.current || !applyBox.current) return
    const seen = new Map<Element, boolean>()
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => seen.set(e.target, e.isIntersecting))
      setBarVisible(!seen.get(heroCta.current!) && !seen.get(applyBox.current!))
    })
    io.observe(heroCta.current)
    io.observe(applyBox.current)
    return () => io.disconnect()
  }, [loaded])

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

  function startApplying() {
    setApplying(true)
    applyBox.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const put = (k: keyof StudyApplicationForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value })
  const mine = p?.my_application
  const active = mine && mine.status !== 'withdrawn'
  const closed = p ? p.status !== 'open' || Boolean(p.apply_by && p.apply_by < new Date().toISOString().slice(0, 10)) : false
  const canApply = Boolean(p && !active && !closed)

  return (
    <AppShell wide>
      {p?.country_info ? (
        <Link to="/study-abroad/country/$code" params={{ code: p.country_info.code }} className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-600 hover:text-ink-900">
          <ArrowLeft size={16} /> Study in {p.country_info.name}
        </Link>
      ) : (
        <Link to="/study-abroad" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-600 hover:text-ink-900">
          <ArrowLeft size={16} /> Study abroad
        </Link>
      )}

      {p === undefined && !error && <Skeleton className="h-96 w-full" />}
      {p === null && <EmptyState icon={GraduationCap} title="Programme not found" description="It may have closed. See every programme on Study abroad." />}
      {error && !p && (
        <Alert tone="danger" title="Couldn’t load this programme">
          <p>{error}</p>
        </Alert>
      )}

      {p && course(p)}
    </AppShell>
  )

  // A plain function, not a component: a component defined in here would remount, and lose the form's focus, on every keystroke.
  function course(p: StudyProgrammeFull) {
    const t = themeOf(p)
    const photo = coursePhoto(p)
    const guide = courseGuide(p)
    const rate = p.usd_inr
    const uni = p.university_info
    const country = p.country_info
    const website = uni?.website ? (/^https?:/.test(uni.website) ? uni.website : `https://${uni.website}`) : null
    const subjectLabel = COURSE_FILTERS.find((f) => f.match(p))?.label ?? (p.category ? CATEGORY_LABEL[p.category] : null)
    const feeRows = (uni?.fee_rows ?? []).filter((r) => r.usd != null || r.note)

    return (
      <div className="space-y-6">
        {/* The top card: what it is, where, and the Apply button where the eye lands. */}
        <header className={`grid overflow-hidden rounded-3xl border md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] ${t.card}`}>
          <div className="flex flex-col justify-center p-6 sm:p-8">
            <p className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-600">
              <Flag code={p.country_code} className="h-3.5 w-5" /> {[p.country_info?.name ?? p.country, subjectLabel, p.degree ? DEGREE_LABEL[p.degree] : p.level].filter(Boolean).join(' · ')}
            </p>
            {p.badge && <span className={`mt-3 inline-block w-fit rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] ${t.badge}`}>{p.badge}</span>}
            <h1 className="mt-2 font-display text-3xl font-semibold leading-tight text-ink-900 sm:text-4xl">{p.title}</h1>
            {uni ? (
              <p className={`mt-1.5 flex items-center gap-1 text-sm font-semibold ${t.accent}`}>
                <MapPin size={14} /> {[uni.name, uni.city].filter(Boolean).join(', ')}
              </p>
            ) : (
              p.university && <p className={`mt-1.5 text-sm font-semibold ${t.accent}`}>{p.university}</p>
            )}
            {p.summary && <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-700">{p.summary}</p>}
            {p.tags && p.tags.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {p.tags.map((tag) => (
                  <span key={tag} className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${t.chip}`}>
                    {tag}
                  </span>
                ))}
              </div>
            )}
            <div ref={heroCta} className="mt-6 flex flex-wrap items-center gap-3">
              {canApply ? (
                <Button size="lg" icon={Send} onClick={startApplying}>
                  Apply now
                </Button>
              ) : active ? (
                <span className="inline-flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-200">
                  <CheckCircle2 size={17} /> You’ve applied · {APPLICATION_STATUS[mine!.status].label}
                </span>
              ) : (
                <span className="text-sm text-ink-600">{p.status === 'draft' ? 'Not open for applications yet.' : 'Applications are closed for now.'}</span>
              )}
              {canApply && <span className="text-sm text-ink-600">Free · takes two minutes · a mentor calls you</span>}
            </div>
          </div>
          <div className={`relative order-first md:order-none md:min-h-[16rem] ${photo ? 'h-44 sm:h-56 md:h-auto' : 'hidden md:block'}`}>
            {photo ? (
              <>
                <img src={photo.src} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: photo.position }} />
                <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2 py-1 text-[11px] font-semibold text-ink-800 shadow-sm">
                  <Flag code="in" className="h-3.5 w-5" />
                  <ArrowRight size={11} className="text-ink-500" />
                  {p.country_code ? <Flag code={p.country_code} className="h-3.5 w-5" /> : <span>Abroad</span>}
                </span>
              </>
            ) : (
              <div className="grid h-full place-items-center">
                <div className="scale-150">
                  <Illustration p={p} />
                </div>
              </div>
            )}
          </div>
        </header>

        {(p.status === 'draft' || uni?.status === 'draft') && (
          <Alert tone="warning" title="Draft: only the MySkills team can see this">
            <p>
              {p.status === 'draft'
                ? 'Open it in HQ → Study abroad → Courses when it has been checked.'
                : 'Its university is still a draft. Open the university in HQ → Study abroad → Universities when it has been checked.'}
            </p>
          </Alert>
        )}

        {/* The key facts, across the page. */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(13rem,1fr))]">
          <Fact icon={Clock} label="Duration" value={p.duration} />
          <Fact icon={Languages} label="Taught in" value={p.language} />
          <Fact
            icon={Wallet}
            label="Tuition a year"
            value={p.fee_usd_year != null ? usd(p.fee_usd_year) : null}
            sub={p.fee_usd_year != null && rate ? `about ${rupees(p.fee_usd_year * rate)}` : null}
          />
          <Fact
            icon={Wallet}
            label="Whole course"
            value={p.fee_usd_total != null ? usd(p.fee_usd_total) : null}
            sub={p.fee_usd_total != null && rate ? `about ${rupees(p.fee_usd_total * rate)}` : null}
          />
          <Fact icon={CalendarDays} label="Starts" value={p.intake} />
          <Fact icon={Send} label="Apply by" value={p.apply_by ? dateText(p.apply_by) : null} />
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <Panel
            icon={BookOpen}
            title="What you’ll study"
            sub="What a course like this usually covers. The university’s official curriculum has the final list."
            className="lg:col-span-2"
          >
            {guide.subjects.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {guide.subjects.map((s) => (
                  <li key={s} className="rounded-full border border-ink-900/10 bg-ink-50 px-3 py-1.5 text-sm text-ink-800">
                    {s}
                  </li>
                ))}
              </ul>
            )}
            {p.details && (
              <div className="mt-5 border-t border-ink-900/[0.08] pt-5">
                <Markdown text={p.details} />
              </div>
            )}
          </Panel>

          <Panel icon={UserCheck} title="Who can apply">
            <p className="text-sm leading-relaxed text-ink-700">{guide.eligibility}</p>
            {country?.eligibility && (
              <p className="mt-3 rounded-xl bg-ink-50 p-3 text-sm leading-relaxed text-ink-700">
                <span className="font-semibold text-ink-900">In {country.name}: </span>
                {country.eligibility}
              </p>
            )}
          </Panel>

          <Panel icon={Wallet} title="What it costs" className="lg:col-span-2" sub={rate ? `Rupees at USD 1 = ₹${rate.toFixed(2)}, so they move with the exchange rate.` : undefined}>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-ink-50 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">Tuition a year</p>
                <p className="mt-1 font-display text-2xl font-semibold text-ink-900">{p.fee_usd_year != null ? usd(p.fee_usd_year) : 'Ask the team'}</p>
                {p.fee_usd_year != null && rate && <p className="text-sm text-ink-600">about {rupees(p.fee_usd_year * rate)}</p>}
              </div>
              <div className="rounded-2xl bg-ink-50 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">The whole course</p>
                <p className="mt-1 font-display text-2xl font-semibold text-ink-900">{p.fee_usd_total != null ? usd(p.fee_usd_total) : 'Ask the team'}</p>
                {p.fee_usd_total != null && rate && <p className="text-sm text-ink-600">about {rupees(p.fee_usd_total * rate)}</p>}
              </div>
            </div>
            {p.fees && (
              <p className="mt-3 flex gap-2 text-sm leading-relaxed text-ink-700">
                <Info size={15} className="mt-0.5 shrink-0 text-ink-400" /> {p.fees}
              </p>
            )}
            {feeRows.length > 0 && (
              <div className="mt-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">At {uni?.short_name ?? uni?.name}</p>
                <ul className="mt-2 divide-y divide-ink-900/[0.06] rounded-2xl border border-ink-900/[0.08]">
                  {feeRows.map((r) => (
                    <li key={r.label} className="flex items-start justify-between gap-4 px-4 py-2.5 text-sm">
                      <span className="text-ink-700">
                        {r.label}
                        {r.note && <span className="block text-xs text-ink-500">{r.note}</span>}
                      </span>
                      {r.usd != null && <span className="shrink-0 font-semibold text-ink-900">{usdWithRupees(r.usd, rate)}</span>}
                    </li>
                  ))}
                </ul>
                {uni?.fee_note && <p className="mt-2 text-xs text-ink-500">{uni.fee_note}</p>}
              </div>
            )}
          </Panel>

          <Panel icon={RouteIcon} title="Where it leads">
            <ul className="space-y-2.5">
              {p.next_level && (
                <li className="flex gap-2 text-sm text-ink-700">
                  <GraduationCap size={16} className="mt-0.5 shrink-0 text-brand-600" />
                  <span>
                    <span className="font-semibold text-ink-900">Next: </span>
                    {p.next_level}
                  </span>
                </li>
              )}
              {guide.leadsTo.map((l) => (
                <li key={l} className="flex gap-2 text-sm text-ink-700">
                  <ArrowRight size={16} className="mt-0.5 shrink-0 text-brand-600" /> {l}
                </li>
              ))}
            </ul>
            {guide.goodToKnow && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm leading-relaxed text-amber-900 ring-1 ring-amber-200">{guide.goodToKnow}</p>}
          </Panel>
        </div>

        {uni && (
          <section className="card grid gap-6 p-5 sm:p-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">The university</p>
              <h2 className="mt-1 font-display text-2xl font-semibold leading-snug text-ink-900">{uni.name}</h2>
              <p className="mt-1 flex flex-wrap items-center gap-x-1 text-sm text-ink-600">
                <MapPin size={13} /> {[uni.city, country?.name ?? p.country].filter(Boolean).join(', ')}
                {uni.kind && ` · ${uni.kind === 'public' ? 'Public' : 'Private'}`}
                {uni.founded && ` · Founded ${uni.founded}`}
                {uni.students && ` · ${uni.students} students`}
              </p>
              {uni.ranking && <p className="mt-2 text-sm font-medium text-ink-800">{uni.ranking}</p>}
              {uni.about && <p className="mt-3 text-sm leading-relaxed text-ink-700">{uni.about}</p>}
              {uni.scholarships && <p className="mt-3 text-sm text-emerald-800">Scholarships: {uni.scholarships}</p>}
              {website && (
                <a href={website} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline">
                  Official website <ExternalLink size={13} />
                </a>
              )}
            </div>
            {more.length > 0 && (
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">More courses here</p>
                <ul className="mt-2 space-y-2">
                  {more.slice(0, 6).map((o) => (
                    <li key={o.slug}>
                      <Link
                        to="/study-abroad/$slug"
                        params={{ slug: o.slug }}
                        className="flex items-center justify-between gap-3 rounded-xl border border-ink-900/[0.08] px-3 py-2.5 text-sm hover:border-brand-300 hover:bg-brand-50"
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-ink-900">{o.title}</span>
                          <span className="text-xs text-ink-500">{[o.duration, o.fee_usd_year != null ? `${usd(o.fee_usd_year)} a year` : null].filter(Boolean).join(' · ')}</span>
                        </span>
                        <ArrowRight size={15} className="shrink-0 text-ink-400" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {country && (country.facts.length > 0 || country.intro) && (
          <section className="card p-5 sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink-900">
                <Flag code={country.code} className="h-4 w-6" /> Living in {country.name}
              </h2>
              <Link to="/study-abroad/country/$code" params={{ code: country.code }} className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline">
                Study in {country.name} <ArrowRight size={14} />
              </Link>
            </div>
            {country.intro && <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-700">{country.intro}</p>}
            {country.facts.length > 0 && (
              <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                {country.facts.map((f) => (
                  <li key={f} className="flex gap-2 rounded-xl bg-ink-50 px-3 py-2.5 text-sm text-ink-700">
                    <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600" /> {f}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        <section>
          <h2 className="mb-3 font-display text-lg font-semibold text-ink-900">How applying works</h2>
          <HowItWorks />
        </section>

        {/* The Apply box: the whole width, so the form has room. */}
        <section ref={applyBox} id="apply" className="scroll-mt-6 rounded-3xl border border-brand-200 bg-gradient-to-br from-brand-50 to-white p-5 sm:p-8">
          {error && <p className="mb-3 text-sm text-red-700">{error}</p>}
          {active ? (
            <div>
              <p className="flex items-center gap-2 font-display text-xl font-semibold text-ink-900">
                <CheckCircle2 size={20} className="text-emerald-600" /> You’ve applied
              </p>
              <div className="mt-2">
                <Badge tone={APPLICATION_STATUS[mine!.status].tone}>{APPLICATION_STATUS[mine!.status].label}</Badge>
              </div>
              <p className="mt-2 text-sm text-ink-600">{APPLICATION_NEXT[mine!.status]}</p>
              <p className="mt-2 text-xs text-ink-500">Applied {dateText(mine!.created_at)}</p>
              {['applied', 'in_review', 'shortlisted', 'offered'].includes(mine!.status) && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm('Withdraw your application? You can apply again while the programme is open.')) void run(() => withdrawStudyAbroad(p.id))
                  }}
                  className="mt-3 text-xs font-medium text-ink-500 underline underline-offset-2 hover:text-ink-900"
                >
                  Withdraw my application
                </button>
              )}
            </div>
          ) : closed ? (
            <p className="text-sm text-ink-600">{p.status === 'draft' ? 'Not open for applications yet.' : 'Applications are closed for now.'}</p>
          ) : !applying ? (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-display text-xl font-semibold text-ink-900">Ready to apply for {p.title}?</p>
                <p className="mt-1 max-w-xl text-sm text-ink-600">It takes two minutes and it’s free. The MySkills team contacts you, and a mentor guides you through every step.</p>
                {mine?.status === 'withdrawn' && <p className="mt-2 text-xs text-ink-500">{APPLICATION_NEXT.withdrawn}</p>}
              </div>
              <Button size="lg" icon={Send} onClick={() => setApplying(true)}>
                Apply now
              </Button>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void run(async () => {
                  await applyStudyAbroad(p.id, form)
                  setApplying(false)
                  setForm(EMPTY)
                })
              }}
            >
              <p className="font-display text-xl font-semibold text-ink-900">Apply for {p.title}</p>
              <p className="mt-1 text-sm text-ink-600">{[uni?.name ?? p.university, country?.name ?? p.country].filter(Boolean).join(', ')}</p>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <Field label="Phone (WhatsApp)">
                  <input value={form.phone} onChange={put('phone')} required minLength={7} maxLength={30} inputMode="tel" className="field mt-1" placeholder="+91 98765 43210" />
                </Field>
                <Field label="Your education now" hint="Class 12 stream and year, or your degree">
                  <input value={form.education} onChange={put('education')} required minLength={3} maxLength={300} className="field mt-1" placeholder="Class 12 Science (PCB), 2026" />
                </Field>
                <Field label="English (optional)" hint="A test score, or how comfortable you are">
                  <input value={form.english} onChange={put('english')} maxLength={120} className="field mt-1" placeholder="IELTS 6.5, or not taken yet" />
                </Field>
                <Field label="When do you want to start? (optional)">
                  <input value={form.intake} onChange={put('intake')} maxLength={120} className="field mt-1" placeholder="September 2027" />
                </Field>
                <Field label="Anything else? (optional)" className="sm:col-span-2">
                  <textarea value={form.note} onChange={put('note')} maxLength={2000} rows={3} className="field mt-1" />
                </Field>
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Button type="submit" size="lg" disabled={busy}>
                  {busy ? 'Sending…' : 'Send application'}
                </Button>
                <Button type="button" variant="ghost" onClick={() => setApplying(false)}>
                  Cancel
                </Button>
                <p className="text-xs text-ink-500">The MySkills team sees your name, email and these answers.</p>
              </div>
            </form>
          )}
        </section>

        {/* Pinned Apply bar, once the top button has scrolled away. Above the phone's tab bar. */}
        {canApply && barVisible && !applying && (
          <div className="pointer-events-none fixed inset-x-0 bottom-[var(--clear)] z-30 px-3 lg:bottom-5 lg:left-64" style={{ "--clear": BOTTOM_NAV_CLEARANCE } as React.CSSProperties}>
            <div className="pointer-events-auto mx-auto flex max-w-3xl items-center justify-between gap-3 rounded-2xl border border-ink-900/10 bg-white/95 p-3 pl-4 shadow-e2 backdrop-blur lg:mb-0">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink-900">{p.title}</p>
                <p className="truncate text-xs text-ink-600">
                  {[uni?.short_name ?? uni?.name, p.fee_usd_year != null ? `${usd(p.fee_usd_year)} a year` : null].filter(Boolean).join(' · ')}
                </p>
              </div>
              <Button icon={Send} onClick={startApplying}>
                Apply now
              </Button>
            </div>
          </div>
        )}
      </div>
    )
  }
}
