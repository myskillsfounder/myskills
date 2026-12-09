import { useEffect, useMemo, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Flame, Landmark, Search } from 'lucide-react'
import { requireOnboarded } from '@/lib/guards'
import { errorMessage } from '@/lib/errors'
import { fetchIndiaCourses, type IndiaCourse } from '@/lib/studyIndia'
import { AppShell } from '@/components/app/AppShell'
import { CollegeCard, IndiaFeaturedCard, IndiaHero } from '@/components/studyIndia/Cards'
import { Alert, EmptyState, Skeleton } from '@/components/ui'

// Behind sign-in, so not in PAGE_SEO.
export const Route = createFileRoute('/study-in-india/')({
  beforeLoad: requireOnboarded,
  component: StudyInIndiaPage,
})

/**
 * Every course at a college in India that the Study in India desk has opened
 * (Paul, 9 Dec 2026): the featured ones first, then each college with its
 * courses, filtered by state or a search.
 */
function StudyInIndiaPage() {
  const [rows, setRows] = useState<IndiaCourse[] | null | undefined>(undefined)
  const [error, setError] = useState<string>()
  const [state, setState] = useState('all')
  const [query, setQuery] = useState('')
  useEffect(() => {
    fetchIndiaCourses().then(setRows, (e) => setError(errorMessage(e)))
  }, [])

  const all = useMemo(() => rows ?? [], [rows])
  const states = useMemo(() => [...new Set(all.map((r) => r.state))].sort((a, b) => a.localeCompare(b)), [all])
  const q = query.trim().toLowerCase()
  const shown = all.filter(
    (r) =>
      (state === 'all' || r.state === state) &&
      (!q || [r.title, r.college, r.city, r.state, r.field, r.level].some((x) => x?.toLowerCase().includes(q))),
  )
  const featured = all.filter((r) => r.featured)
  // One card per college, in name order.
  const byCollege = new Map<string, IndiaCourse[]>()
  for (const r of shown) byCollege.set(r.college, [...(byCollege.get(r.college) ?? []), r])
  const colleges = [...byCollege.entries()].sort(([a], [b]) => a.localeCompare(b))

  return (
    <AppShell wide>
      {rows !== undefined && <IndiaHero rows={all} />}

      {error && (
        <Alert tone="danger" title="Couldn’t load the courses">
          <p>{error}</p>
        </Alert>
      )}
      {rows === undefined && !error && <Skeleton className="h-48 w-full" />}
      {(rows === null || (rows && rows.length === 0)) && (
        <EmptyState icon={Landmark} title="Coming soon" description="The first colleges and courses are being checked. Check back soon." />
      )}

      {rows && rows.length > 0 && (
        <>
          {featured.length > 0 && (
            <section className="mb-10">
              <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-semibold text-ink-900">
                <Flame size={20} className="text-orange-500" /> Popular now
              </h2>
              <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 xl:grid-cols-3">
                {featured.map((c) => (
                  <IndiaFeaturedCard key={c.slug} c={c} />
                ))}
              </div>
            </section>
          )}

          <section>
            <h2 className="mb-3 font-display text-xl font-semibold text-ink-900">Colleges</h2>
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
              <label className="relative block sm:w-72">
                <span className="sr-only">Search courses and colleges</span>
                <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="B.Com, nursing, a college…"
                  className="field"
                  style={{ paddingLeft: '2.25rem' }}
                />
              </label>
              {states.length > 1 && (
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="State">
                  {['all', ...states].map((s) => (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={state === s}
                      onClick={() => setState(s)}
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold ${state === s ? 'bg-ink-900 text-white' : 'bg-white text-ink-700 ring-1 ring-ink-200 hover:bg-ink-50'}`}
                    >
                      {s === 'all' ? 'All states' : s}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {colleges.length === 0 ? (
              <EmptyState icon={Search} title="Nothing matches" description="Try another state or a different word." />
            ) : (
              <div className="space-y-6">
                {colleges.map(([name, courses]) => (
                  <CollegeCard key={name} college={name} courses={courses} />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </AppShell>
  )
}
