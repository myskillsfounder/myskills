import { useEffect, useRef, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { ArrowLeft, Flame, Globe2, Plane, Sparkles, Stethoscope } from 'lucide-react'
import { glimpseOrOnboarded } from '@/lib/guards'
import { Glimpse } from '@/components/landing/Glimpse'
import { STUDY_ABROAD_GLIMPSE } from '@/content/glimpses'
import { errorMessage } from '@/lib/errors'
import { COURSE_FILTERS, fetchStudyCatalogue, fetchStudyGlimpse, usdWithRupees, type StudyCatalogue, type StudyGlimpse } from '@/lib/studyAbroad'
import { GuestSections } from '@/components/studyAbroad/GuestSections'
import { AppShell } from '@/components/app/AppShell'
import { GlobalHero } from '@/components/studyAbroad/Global'
import { CountryCard, CourseRow, filterCourses, MbbsCompare, RateNote } from '@/components/studyAbroad/Catalogue'
import { Flag } from '@/components/studyAbroad/Cards'
import { CourseFinder, HowItWorks, matchesQuery, SubjectTiles, TopPicks } from '@/components/studyAbroad/Trending'
import { Alert, EmptyState, Skeleton } from '@/components/ui'

// The programmes are behind sign-in; a visitor sees a glimpse of them first
// (Paul, 27 Oct 2026).
export const Route = createFileRoute('/study-abroad/')({
  beforeLoad: (ctx) => glimpseOrOnboarded(ctx),
  component: StudyAbroadRoute,
})

function StudyAbroadRoute() {
  const { guest } = Route.useRouteContext()
  return guest ? <GuestStudyAbroad /> : <StudyAbroadPage />
}

/**
 * A visitor's Study abroad (Paul, 16 Dec 2026): the trending programme, the
 * trending subjects and the countries, from the visitors' summary. Until its
 * SQL is run, the words alone.
 */
function GuestStudyAbroad() {
  // Undefined while loading, null if the summary isn't there.
  const [data, setData] = useState<StudyGlimpse | null | undefined>(undefined)
  useEffect(() => {
    let live = true
    fetchStudyGlimpse().then((d) => live && setData(d))
    return () => {
      live = false
    }
  }, [])
  const g = STUDY_ABROAD_GLIMPSE
  const rate = data?.usd_inr ?? null
  // The trending course's fee, found by its country and subject.
  const spot = data?.programmes.find((p) => p.country_code === g.trending?.country && p.category === 'nursing')
  const fee = spot?.fee_usd_year != null ? `${usdWithRupees(spot.fee_usd_year, rate)} a year` : null
  // With the courses on the page, the general cards and the locked look
  // inside give way to them (Paul, 17 Dec 2026).
  const full = Boolean(data && data.programmes.length > 0)
  // The trending programmes open the page (Paul, 17 Dec 2026: "make this as
  // the top of the page, change the old style completely"); the old Albania
  // card is only for when the summary can't load.
  return (
    <Glimpse
      {...g}
      trending={g.trending && { ...g.trending, fee }}
      noTop={data === undefined || full}
      extra={data === undefined ? <GuestLoading /> : data && <GuestSections data={data} />}
      features={full ? [] : g.features}
      peek={full ? undefined : g.peek}
    />
  )
}

function GuestLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 sm:pt-16 lg:px-8" aria-busy="true">
      <span className="block h-4 w-48 animate-pulse rounded bg-white/10" />
      <span className="mt-3 block h-10 w-80 max-w-full animate-pulse rounded bg-white/10" />
      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} className="block h-44 animate-pulse rounded-3xl bg-white/[0.06] sm:h-52" />
        ))}
      </div>
    </div>
  )
}

/**
 * Study abroad (Paul, 16 Dec 2026: "show top trending programmes such as
 * Nursing, Medicine, Cyber security and Countries. dont forget to include
 * albania"): the world hero, trending subjects, a course to start with in
 * each, every country, MBBS compared, and how applying works. A subject or a
 * search lists every matching course, country by country, instead.
 */
function StudyAbroadPage() {
  const [cat, setCat] = useState<StudyCatalogue | null | undefined>(undefined)
  const [error, setError] = useState<string>()
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const finder = useRef<HTMLDivElement>(null)
  useEffect(() => {
    fetchStudyCatalogue().then(setCat, (e) => setError(errorMessage(e)))
  }, [])

  const all = cat?.programmes ?? []
  const rate = cat?.usd_inr ?? null
  const countries = cat?.countries ?? []
  // Courses whose country has no row yet still show, under their own name.
  const orphans = all.filter((p) => !countries.some((c) => c.code === p.country_code))
  const listing = filter !== 'all' || query.trim() !== ''
  const shown = filterCourses(all, filter).filter((p) => matchesQuery(p, query))
  const subject = COURSE_FILTERS.find((f) => f.id === filter)

  // A subject tile lists its courses and brings the list into view.
  const pick = (id: string) => {
    setFilter(id)
    setQuery('')
    requestAnimationFrame(() => finder.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }
  const reset = () => {
    setFilter('all')
    setQuery('')
  }

  return (
    <AppShell wide>
      {cat !== undefined && <GlobalHero rows={all} />}

      {error && (
        <Alert tone="danger" title="Couldn’t load the programmes">
          <p>{error}</p>
        </Alert>
      )}
      {cat === undefined && !error && <Skeleton className="h-48 w-full" />}
      {(cat === null || (cat && all.length === 0)) && (
        <EmptyState icon={Plane} title="Coming soon" description="The first study-abroad programmes are being prepared. Check back soon." />
      )}

      {cat && all.length > 0 && (
        <>
          {!listing && (
            <>
              <Section icon={Flame} iconClass="text-orange-500" title="Trending programmes" sub="What students are choosing this year. Tap one to see every course.">
                <SubjectTiles programmes={all} rate={rate} onPick={pick} />
              </Section>

              <Section icon={Sparkles} iconClass="text-brand-600" title="Top picks" sub="A course to start with in each trending subject.">
                <TopPicks programmes={all} rate={rate} />
              </Section>

              <Section icon={Globe2} iconClass="text-cyan-600" title="Trending countries" sub="Where each country is strongest, and what it costs.">
                <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {countries.map((c) => (
                    <CountryCard
                      key={c.code}
                      country={c}
                      rate={rate}
                      programmes={all.filter((p) => p.country_code === c.code)}
                      universities={cat.universities.filter((u) => u.country_code === c.code).length}
                    />
                  ))}
                </div>
              </Section>

              <MbbsCompare programmes={all} universities={cat.universities} rate={rate} />
            </>
          )}

          <div ref={finder} className="scroll-mt-24">
            {!listing && (
              <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-semibold text-ink-900">
                <Stethoscope size={20} className="text-brand-600" /> Find your course
              </h2>
            )}
            {listing && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-ink-900">{subject ? subject.label : 'Search results'}</h2>
                  <p className="text-sm text-ink-600">
                    {shown.length} {shown.length === 1 ? 'course' : 'courses'}
                    {subject ? ` · ${subject.blurb}` : ''}
                  </p>
                </div>
                <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-brand-700 hover:bg-brand-50">
                  <ArrowLeft size={15} /> All of Study abroad
                </button>
              </div>
            )}
            <CourseFinder programmes={all} filter={filter} onFilter={setFilter} query={query} onQuery={setQuery} />
          </div>

          {listing ? (
            shown.length === 0 ? (
              <EmptyState icon={Plane} title="No courses match" description="Try another subject or a shorter search." />
            ) : (
              // Every matching course, country by country.
              <div className="space-y-8">
                {[...new Set(shown.map((p) => p.country))].sort((a, b) => a.localeCompare(b)).map((country) => {
                  const rows = shown.filter((p) => p.country === country)
                  return (
                    <section key={country}>
                      <h3 className="mb-3 flex items-center gap-2 font-display text-xl font-semibold text-ink-900">
                        <Flag code={rows[0].country_code} className="h-5 w-7" /> {country}
                      </h3>
                      <ul className="space-y-3">
                        {rows.map((p) => (
                          <li key={p.slug}>
                            <CourseRow p={p} rate={rate} showUniversity />
                          </li>
                        ))}
                      </ul>
                    </section>
                  )
                })}
              </div>
            )
          ) : (
            <>
              {orphans.length > 0 && (
                <ul className="mb-10 space-y-3">
                  {orphans.map((p) => (
                    <li key={p.slug}>
                      <CourseRow p={p} rate={rate} showUniversity />
                    </li>
                  ))}
                </ul>
              )}
              <Section title="How it works" sub="Apply here, and a mentor guides you all the way.">
                <HowItWorks />
              </Section>
            </>
          )}

          <RateNote rate={rate} date={cat.rate_date} />
        </>
      )}
    </AppShell>
  )
}

function Section({
  icon: Icon,
  iconClass = '',
  title,
  sub,
  children,
}: {
  icon?: typeof Flame
  iconClass?: string
  title: string
  sub?: string
  children: React.ReactNode
}) {
  return (
    <section className="mb-10">
      <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-ink-900">
        {Icon && <Icon size={20} className={iconClass} />} {title}
      </h2>
      {sub && <p className="mb-4 mt-0.5 text-sm text-ink-600">{sub}</p>}
      {children}
    </section>
  )
}
