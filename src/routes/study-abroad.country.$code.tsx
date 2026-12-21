import { useEffect, useRef, useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowDown, ArrowLeft, ArrowRight, BookOpen, Building2, CheckCircle2, Globe2, GraduationCap, Languages, Sparkles, UserCheck, Wallet } from 'lucide-react'
import { requireOnboarded } from '@/lib/guards'
import { errorMessage } from '@/lib/errors'
import { COURSE_FILTERS, fetchStudyCatalogue, rupees, usd, type StudyCatalogue, type StudyProgramme } from '@/lib/studyAbroad'
import { AppShell } from '@/components/app/AppShell'
import { CountryCard, CourseFilters, filterCourses, MbbsCompare, RateNote } from '@/components/studyAbroad/Catalogue'
import { Flag } from '@/components/studyAbroad/Cards'
import { cityPhoto, countryTint, coursePhoto, subjectPhoto } from '@/components/studyAbroad/Photos'
import { HowItWorks } from '@/components/studyAbroad/Trending'
import { UniversityCard } from '@/components/studyAbroad/UniversityCard'
import { Alert, Button, EmptyState, Skeleton } from '@/components/ui'

// Behind sign-in, so not in PAGE_SEO.
export const Route = createFileRoute('/study-abroad/country/$code')({
  beforeLoad: requireOnboarded,
  component: CountryPage,
})

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** One number in the strip under the top card. */
function Stat({ icon: Icon, label, value, sub }: { icon: typeof Wallet; label: string; value: string | null; sub?: string | null }) {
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

/**
 * One country (Paul, 16 Dec 2026; laid out across the whole page like the
 * course pages, 21 Dec 2026): the top card with the city and a button to the
 * courses, the numbers that matter, why study there and who can apply, the
 * subjects to choose from, MBBS compared, each university with its courses,
 * how applying works, and the other countries.
 */
function CountryPage() {
  const { code } = Route.useParams()
  const [cat, setCat] = useState<StudyCatalogue | null | undefined>(undefined)
  const [error, setError] = useState<string>()
  const [filter, setFilter] = useState('all')
  const courses = useRef<HTMLElement>(null)
  useEffect(() => {
    fetchStudyCatalogue().then(setCat, (e) => setError(errorMessage(e)))
  }, [])
  // A new country starts with every course showing.
  useEffect(() => setFilter('all'), [code])

  const country = cat?.countries.find((c) => c.code === code)
  const mine = (cat?.programmes ?? []).filter((p) => p.country_code === code)
  const shown = filterCourses(mine, filter)
  const rate = cat?.usd_inr ?? null
  const universities = (cat?.universities ?? []).filter((u) => u.country_code === code)
  // Each university with its courses, in the team's order; courses not yet
  // put under a university come last, grouped by the name on them.
  const groups: { key: string; university: (typeof universities)[number] | null; programmes: StudyProgramme[] }[] = [
    ...universities.map((u) => ({ key: u.id, university: u, programmes: shown.filter((p) => p.university_id === u.id) })),
    ...[...new Set(shown.filter((p) => !p.university_id).map((p) => p.university || p.country))].map((name) => ({
      key: name,
      university: null,
      programmes: shown.filter((p) => !p.university_id && (p.university || p.country) === name),
    })),
  ].filter((g) => g.programmes.length > 0)
  const photo = cityPhoto(code, 1400)

  // The numbers for the strip.
  const yearly = mine.map((p) => p.fee_usd_year).filter((n): n is number => n != null)
  const yearFrom = yearly.length > 0 ? Math.min(...yearly) : null
  const mbbsTotals = mine.filter((p) => p.category === 'medicine' && p.fee_usd_total != null).map((p) => p.fee_usd_total as number)
  const mbbsFrom = mbbsTotals.length > 0 ? Math.min(...mbbsTotals) : null
  const universityCount = groups.length > 0 ? new Set(mine.map((p) => p.university_id ?? p.university ?? p.country)).size : 0
  const english = mine.length > 0 && mine.every((p) => !p.language || /english/i.test(p.language))
  // The subjects taught here, with how many courses and the lowest yearly tuition.
  const subjects = COURSE_FILTERS.filter((f) => f.id !== 'masters')
    .map((f) => {
      const list = mine.filter(f.match)
      const fees = list.map((p) => p.fee_usd_year).filter((n): n is number => n != null)
      return { ...f, n: list.length, from: fees.length > 0 ? Math.min(...fees) : null, photo: (list[0] && coursePhoto(list[0])) ?? subjectPhoto(f.id, 600) }
    })
    .filter((s) => s.n > 0)
  const others = (cat?.countries ?? []).filter((c) => c.code !== code)

  function showCourses(id = filter) {
    setFilter(id)
    courses.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <AppShell wide>
      <Link to="/study-abroad" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-600 hover:text-ink-900">
        <ArrowLeft size={16} /> Study abroad
      </Link>

      {error && (
        <Alert tone="danger" title="Couldn’t load this country">
          <p>{error}</p>
        </Alert>
      )}
      {cat === undefined && !error && <Skeleton className="h-72 w-full" />}
      {cat !== undefined && !error && !country && (
        <EmptyState icon={Globe2} title="No courses here yet" description="See every country we work with on Study abroad." />
      )}

      {cat && country && (
        <div className="space-y-6">
          {/* The top card: the country, what it is known for, and the way to its courses. */}
          <header className={`theme-light relative overflow-hidden rounded-3xl bg-gradient-to-br text-white shadow-e2 ${countryTint(code)}`}>
            {photo && <img src={photo} alt="" className="absolute inset-0 h-full w-full object-cover" />}
            <span className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/55 to-black/10" />
            <div className="relative max-w-2xl p-6 sm:p-10">
              <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-white/80">
                <Flag code={code} className="h-4 w-6" /> Study in
              </p>
              <h1 className="mt-2 font-display text-4xl font-bold leading-tight sm:text-6xl">{country.name}</h1>
              {country.tagline && <p className="mt-2 text-base font-medium text-white/90">{country.tagline}</p>}
              {country.intro && <p className="mt-4 text-[15px] leading-relaxed text-white/85">{country.intro}</p>}
              {mine.length > 0 && (
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <Button size="lg" icon={ArrowDown} onClick={() => showCourses('all')}>
                    See the {plural(mine.length, 'course', 'courses')}
                  </Button>
                  <span className="text-sm text-white/80">Apply from any course page · a mentor calls you</span>
                </div>
              )}
            </div>
          </header>

          {/* The numbers that matter, across the page. */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-[repeat(auto-fit,minmax(13rem,1fr))]">
            <Stat icon={Building2} label="Universities" value={universityCount > 0 ? String(universityCount) : null} />
            <Stat icon={BookOpen} label="Courses" value={mine.length > 0 ? String(mine.length) : null} sub={subjects.length > 1 ? `in ${plural(subjects.length, 'subject', 'subjects')}` : null} />
            <Stat icon={Wallet} label="Tuition from" value={yearFrom != null ? usd(yearFrom) : null} sub={rate && yearFrom != null ? `a year · about ${rupees(yearFrom * rate)}` : 'a year'} />
            <Stat
              icon={GraduationCap}
              label="MBBS from"
              value={mbbsFrom != null ? usd(mbbsFrom) : null}
              sub={rate && mbbsFrom != null ? `whole course · about ${rupees(mbbsFrom * rate)}` : 'whole course'}
            />
            <Stat icon={Languages} label="Taught in" value={english ? 'English' : null} />
          </div>

          {(country.facts.length > 0 || country.eligibility) && (
            <div className="grid gap-6 lg:grid-cols-3">
              {country.facts.length > 0 && (
                <section className={`card p-5 sm:p-6 ${country.eligibility ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
                  <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink-900">
                    <Sparkles size={18} className="text-brand-600" /> Good to know about {country.name}
                  </h2>
                  <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                    {country.facts.map((f) => (
                      <li key={f} className="flex gap-2 rounded-xl bg-ink-50 px-3 py-2.5 text-sm text-ink-700">
                        <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600" /> {f}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {country.eligibility && (
                <section className={`card p-5 sm:p-6 ${country.facts.length > 0 ? '' : 'lg:col-span-3'}`}>
                  <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink-900">
                    <UserCheck size={18} className="text-brand-600" /> Who can apply
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-ink-700">{country.eligibility}</p>
                  <p className="mt-3 text-xs text-ink-500">Each course page has the rules for its subject too.</p>
                </section>
              )}
            </div>
          )}

          {/* The subjects to choose from: a tap shows just those courses. */}
          {subjects.length > 1 && (
            <section>
              <h2 className="mb-3 font-display text-xl font-semibold text-ink-900">What you can study in {country.name}</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {subjects.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => showCourses(s.id)}
                    className="card group relative flex h-36 flex-col justify-end overflow-hidden p-4 text-left text-white transition-shadow hover:shadow-e2"
                  >
                    <span className={`theme-light absolute inset-0 bg-gradient-to-br ${countryTint(code)}`} />
                    {s.photo && <img src={s.photo.src} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-70 transition-transform group-hover:scale-105" style={{ objectPosition: s.photo.position }} />}
                    <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                    <span className="relative">
                      <span className="block font-display text-lg font-semibold leading-tight">{s.label}</span>
                      <span className="mt-0.5 flex items-center justify-between gap-2 text-xs text-white/85">
                        <span>
                          {plural(s.n, 'course', 'courses')}
                          {s.from != null ? ` · from ${usd(s.from)} a year` : ''}
                        </span>
                        <ArrowRight size={14} className="shrink-0 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          <MbbsCompare programmes={mine} universities={universities} rate={rate} />

          <section ref={courses} id="courses" className="scroll-mt-6">
            <h2 className="mb-3 font-display text-xl font-semibold text-ink-900">Universities and courses</h2>
            <CourseFilters programmes={mine} value={filter} onChange={setFilter} />
            <div className="space-y-6">
              {groups.map((g) => (
                <UniversityCard key={g.key} university={g.university} programmes={g.programmes} countryName={country.name} rate={rate} />
              ))}
            </div>
          </section>

          <section>
            <h2 className="mb-3 font-display text-xl font-semibold text-ink-900">How applying works</h2>
            <HowItWorks />
          </section>

          {others.length > 0 && (
            <section>
              <h2 className="mb-3 font-display text-xl font-semibold text-ink-900">Compare with other countries</h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {others.map((c) => {
                  const theirs = (cat.programmes ?? []).filter((p) => p.country_code === c.code)
                  return (
                    <CountryCard
                      key={c.code}
                      country={c}
                      universities={cat.universities.filter((u) => u.country_code === c.code).length}
                      programmes={theirs}
                      rate={rate}
                    />
                  )
                })}
              </div>
            </section>
          )}

          <RateNote rate={rate} date={cat.rate_date} />
        </div>
      )}
    </AppShell>
  )
}
