import { useEffect, useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowLeft, CheckCircle2, Globe2, UserCheck } from 'lucide-react'
import { requireOnboarded } from '@/lib/guards'
import { errorMessage } from '@/lib/errors'
import { fetchStudyCatalogue, type StudyCatalogue, type StudyProgramme } from '@/lib/studyAbroad'
import { AppShell } from '@/components/app/AppShell'
import { CourseFilters, filterCourses, MbbsCompare, RateNote } from '@/components/studyAbroad/Catalogue'
import { Flag } from '@/components/studyAbroad/Cards'
import { cityPhoto, countryTint } from '@/components/studyAbroad/Photos'
import { UniversityCard } from '@/components/studyAbroad/UniversityCard'
import { Alert, EmptyState, Skeleton } from '@/components/ui'

// Behind sign-in, so not in PAGE_SEO.
export const Route = createFileRoute('/study-abroad/country/$code')({
  beforeLoad: requireOnboarded,
  component: CountryPage,
})

/**
 * One country (Paul, 16 Dec 2026): what it is like to study there and who can
 * apply, what MBBS costs at each university, then each university with its
 * courses.
 */
function CountryPage() {
  const { code } = Route.useParams()
  const [cat, setCat] = useState<StudyCatalogue | null | undefined>(undefined)
  const [error, setError] = useState<string>()
  const [filter, setFilter] = useState('all')
  useEffect(() => {
    fetchStudyCatalogue().then(setCat, (e) => setError(errorMessage(e)))
  }, [])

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
  const photo = cityPhoto(code)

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
        <>
          <header className={`theme-light relative mb-6 overflow-hidden rounded-3xl bg-gradient-to-br p-6 text-white shadow-e2 sm:p-9 ${countryTint(code)}`}>
            {photo && <img src={photo} alt="" className="absolute inset-0 h-full w-full object-cover opacity-40" />}
            <div className="relative max-w-3xl">
              <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-white/80">
                <Flag code={code} className="h-4 w-6" /> Study in
              </p>
              <h1 className="mt-2 font-display text-4xl font-bold leading-tight sm:text-5xl">{country.name}</h1>
              {country.tagline && <p className="mt-2 text-base text-white/85">{country.tagline}</p>}
              {country.intro && <p className="mt-4 text-[15px] leading-relaxed text-white/85">{country.intro}</p>}
            </div>
          </header>

          {(country.facts.length > 0 || country.eligibility) && (
            <div className="mb-8 grid gap-4 lg:grid-cols-2">
              {country.facts.length > 0 && (
                <section className="card p-5">
                  <h2 className="font-display text-base font-semibold text-ink-900">Good to know</h2>
                  <ul className="mt-3 space-y-2">
                    {country.facts.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-sm text-ink-700">
                        <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-600" /> {f}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {country.eligibility && (
                <section className="card p-5">
                  <h2 className="flex items-center gap-2 font-display text-base font-semibold text-ink-900">
                    <UserCheck size={18} className="text-brand-600" /> Who can apply
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-ink-700">{country.eligibility}</p>
                </section>
              )}
            </div>
          )}

          <CourseFilters programmes={mine} value={filter} onChange={setFilter} />
          <MbbsCompare programmes={shown} universities={universities} rate={rate} />

          <h2 className="mb-3 font-display text-xl font-semibold text-ink-900">Universities</h2>
          <div className="space-y-6">
            {groups.map((g) => (
              <UniversityCard key={g.key} university={g.university} programmes={g.programmes} countryName={country.name} rate={rate} />
            ))}
          </div>

          <RateNote rate={rate} date={cat.rate_date} />
        </>
      )}
    </AppShell>
  )
}
