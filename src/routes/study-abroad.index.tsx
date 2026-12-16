import { useEffect, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Flame, Plane } from 'lucide-react'
import { glimpseOrOnboarded } from '@/lib/guards'
import { Glimpse } from '@/components/landing/Glimpse'
import { STUDY_ABROAD_GLIMPSE } from '@/content/glimpses'
import { errorMessage } from '@/lib/errors'
import { fetchStudyCatalogue, type StudyCatalogue } from '@/lib/studyAbroad'
import { AppShell } from '@/components/app/AppShell'
import { GlobalHero } from '@/components/studyAbroad/Global'
import { CountryCard, CourseFilters, CourseRow, filterCourses, MbbsCompare, RateNote } from '@/components/studyAbroad/Catalogue'
import { FeaturedCard, Flag } from '@/components/studyAbroad/Cards'
import { Alert, EmptyState, Skeleton } from '@/components/ui'

// The programmes are behind sign-in; a visitor sees a glimpse of them first
// (Paul, 27 Oct 2026).
export const Route = createFileRoute('/study-abroad/')({
  beforeLoad: (ctx) => glimpseOrOnboarded(ctx),
  component: StudyAbroadRoute,
})

function StudyAbroadRoute() {
  const { guest } = Route.useRouteContext()
  return guest ? <Glimpse {...STUDY_ABROAD_GLIMPSE} /> : <StudyAbroadPage />
}

/**
 * Study abroad by country (Paul, 16 Dec 2026: "We have countries, courses
 * and universities"): the world hero, what is trending, then a card for each
 * country. A course filter (MBBS, Engineering & IT…) lists every matching
 * course across the countries instead.
 */
function StudyAbroadPage() {
  const [cat, setCat] = useState<StudyCatalogue | null | undefined>(undefined)
  const [error, setError] = useState<string>()
  const [filter, setFilter] = useState('all')
  useEffect(() => {
    fetchStudyCatalogue().then(setCat, (e) => setError(errorMessage(e)))
  }, [])

  const all = cat?.programmes ?? []
  const rate = cat?.usd_inr ?? null
  // Trending: the programmes the team features, or, while none is, the ones
  // open now, so the page always opens on something to apply to (Paul, 28 Oct 2026).
  const featured = all.filter((r) => r.featured)
  const trending = featured.length > 0 ? featured : all.filter((r) => r.status === 'open')
  const shown = filterCourses(all, filter)
  const countries = cat?.countries ?? []
  // Courses whose country has no row yet still show, under their own name.
  const orphans = all.filter((p) => !countries.some((c) => c.code === p.country_code))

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
          <CourseFilters programmes={all} value={filter} onChange={setFilter} />

          {filter === 'all' ? (
            <>
              {trending.length > 0 && trending.length < all.length && (
                <section className="mb-10">
                  <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-semibold text-ink-900">
                    <Flame size={20} className="text-orange-500" /> Trending now
                  </h2>
                  <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 xl:grid-cols-3">
                    {trending.slice(0, 6).map((p) => (
                      <FeaturedCard key={p.slug} p={p} />
                    ))}
                  </div>
                </section>
              )}

              <section>
                <h2 className="mb-3 font-display text-xl font-semibold text-ink-900">Choose a country</h2>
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
              </section>

              {orphans.length > 0 && (
                <section className="mt-10">
                  <h2 className="mb-3 font-display text-xl font-semibold text-ink-900">More courses</h2>
                  <ul className="space-y-3">
                    {orphans.map((p) => (
                      <li key={p.slug}>
                        <CourseRow p={p} rate={rate} showUniversity />
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          ) : (
            // One filter: every matching course, country by country.
            <div className="space-y-8">
              {[...new Set(shown.map((p) => p.country))].sort((a, b) => a.localeCompare(b)).map((country) => {
                const rows = shown.filter((p) => p.country === country)
                return (
                  <section key={country}>
                    <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-semibold text-ink-900">
                      <Flag code={rows[0].country_code} className="h-5 w-7" /> {country}
                    </h2>
                    <MbbsCompare programmes={rows} universities={cat.universities} rate={rate} />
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
          )}

          <RateNote rate={rate} date={cat.rate_date} />
        </>
      )}
    </AppShell>
  )
}
