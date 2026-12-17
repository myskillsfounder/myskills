import { useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowRight, BookOpen, Calendar, Clock, Flame, Globe2, Languages, Sparkles, Wallet } from 'lucide-react'
import { trackEvent } from '@/lib/analytics'
import { COURSE_FILTERS, DEGREE_LABEL, usdWithRupees, type GlimpseCourse, type StudyGlimpse } from '@/lib/studyAbroad'
import { Flag } from './Cards'
import { cityPhoto, countryTint } from './Photos'
import { SubjectTiles, trendingSubjects } from './Trending'

/*
 * Study abroad for a visitor who hasn't signed in (Paul, 16-17 Dec 2026:
 * "this should have all the trending programmes, countries and information
 * about the programmes"): trending subjects, a course to start with in each,
 * the countries, and every course by country, from the visitors' summary
 * (docs/supabase-study-abroad-glimpse.sql), on the glimpse page's navy.
 * Applying, and a course's full page, ask them to log in first.
 */

const eyebrow = 'text-[11px] font-semibold uppercase tracking-[0.32em] text-[#b9a6ff]'
const glass =
  'rounded-2xl border border-[#6d7bff]/20 bg-gradient-to-br from-[#1b2470]/45 via-[#0b1438]/40 to-[#060b24]/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_16px_44px_-18px_rgba(76,86,240,0.7)] backdrop-blur-xl'
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
const nextFor = (p: GlimpseCourse) => (p.slug ? `/study-abroad/${p.slug}` : '/study-abroad')

/** The team's pick in a subject, else the lowest yearly fee. */
function pickFor(rows: GlimpseCourse[]) {
  const featured = rows.find((p) => p.featured)
  if (featured) return featured
  const priced = rows.filter((p) => p.fee_usd_year != null).sort((a, b) => (a.fee_usd_year as number) - (b.fee_usd_year as number))
  return priced[0] ?? rows[0]
}

function Heading({ icon: Icon, kicker, title, aside, first = false }: { icon: typeof Flame; kicker: string; title: string; aside?: string; first?: boolean }) {
  // The first section is the page's heading.
  const H = first ? 'h1' : 'h2'
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className={`${eyebrow} flex items-center gap-2`}>
          <Icon size={13} /> {kicker}
        </p>
        <H className={`mt-2 font-display font-bold text-white ${first ? 'text-3xl sm:text-5xl' : 'text-2xl sm:text-3xl'}`}>{title}</H>
      </div>
      {aside && <p className="text-sm text-white/60">{aside}</p>}
    </div>
  )
}

/** The facts of a course, small, in one line. */
function Facts({ p }: { p: GlimpseCourse }) {
  const facts = [
    p.degree && { icon: BookOpen, text: DEGREE_LABEL[p.degree] },
    p.duration && { icon: Clock, text: p.duration },
    p.language && { icon: Languages, text: p.language },
    p.intake && { icon: Calendar, text: p.intake },
  ].filter(Boolean) as { icon: typeof Clock; text: string }[]
  if (facts.length === 0) return null
  return (
    <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-white/65">
      {facts.map((f) => (
        <span key={f.text} className="inline-flex items-center gap-1">
          <f.icon size={12} className="text-white/45" /> {f.text}
        </span>
      ))}
    </p>
  )
}

function Fee({ p, rate }: { p: GlimpseCourse; rate: number | null }) {
  if (p.fee_usd_year == null) return p.highlight ? <p className="mt-2 text-xs font-semibold text-[#f7c79c]">{p.highlight}</p> : null
  return (
    <p className="mt-2 flex items-start gap-1.5 text-xs text-white/70">
      <Wallet size={13} className="mt-px shrink-0 text-[#f7c79c]" />
      <span>
        <strong className="font-semibold text-white">{usdWithRupees(p.fee_usd_year, rate)}</strong> a year
        {p.fee_usd_total != null && <> · {usdWithRupees(p.fee_usd_total, rate)} for the whole course</>}
      </span>
    </p>
  )
}

export function GuestSections({ data }: { data: StudyGlimpse }) {
  const [filter, setFilter] = useState('all')
  const list = useRef<HTMLElement>(null)
  const rate = data.usd_inr ?? null
  const rows = data.programmes
  if (rows.length === 0) return null

  const picks = trendingSubjects(rows)
    .slice(0, 4)
    .map((s) => ({ subject: s, p: pickFor(s.rows) }))
  const chips = COURSE_FILTERS.map((f) => ({ ...f, n: rows.filter(f.match).length })).filter((f) => f.n > 0)
  const active = COURSE_FILTERS.find((f) => f.id === filter)
  const shown = active ? rows.filter(active.match) : rows
  const byCountry = data.countries.map((c) => ({ c, rows: shown.filter((p) => p.country_code === c.code) })).filter((g) => g.rows.length > 0)

  const pick = (id: string) => {
    setFilter(id)
    trackEvent('glimpse_cta', { page: 'study-abroad', cta: `subject_${id}` })
    list.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <>
      <section className="mx-auto max-w-7xl px-4 pb-10 pt-12 sm:px-6 sm:pt-16 lg:px-8">
        <Heading
          first
          icon={Flame}
          kicker="Study abroad · trending programmes"
          title="What students are choosing"
          aside={`${plural(rows.length, 'course', 'courses')} in ${plural(data.countries.length, 'country', 'countries')}, fees from the universities’ own websites`}
        />
        <div className="mt-6">
          <SubjectTiles programmes={rows} rate={rate} onPick={pick} />
        </div>
      </section>

      {picks.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <Heading icon={Sparkles} kicker="Top picks" title="A course to start with in each" />
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {picks.map(({ subject, p }) => (
              <li key={subject.id} className={`${glass} flex flex-col p-5`}>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#c9b8ff]">{subject.label}</p>
                <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-white/70">
                  <Flag code={p.country_code} className="h-3 w-[18px]" /> {p.country}
                </p>
                <h3 className="mt-1 font-display text-lg font-semibold leading-snug text-white">{p.title}</h3>
                {p.university && <p className="mt-0.5 text-sm text-white/65">{p.university}</p>}
                {p.summary && <p className="mt-2 line-clamp-3 text-[13px] leading-relaxed text-white/70">{p.summary}</p>}
                <Facts p={p} />
                <Fee p={p} rate={rate} />
                <Link
                  to="/login"
                  search={{ next: nextFor(p) }}
                  onClick={() => trackEvent('glimpse_cta', { page: 'study-abroad', cta: `pick_${subject.id}` })}
                  className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold text-[#c9b8ff] hover:text-white"
                >
                  Log in to apply <ArrowRight size={14} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <Heading icon={Globe2} kicker="Countries" title="Where you can study" />
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.countries.map((c) => {
            const mine = rows.filter((p) => p.country_code === c.code)
            const fees = mine.map((p) => p.fee_usd_year).filter((n): n is number => n != null)
            const from = fees.length > 0 ? Math.min(...fees) : null
            const unis = new Set(mine.map((p) => p.university).filter(Boolean)).size
            const photo = cityPhoto(c.code, 800)
            return (
              <li key={c.code}>
                <Link
                  to="/login"
                  search={{ next: `/study-abroad/country/${c.code}` }}
                  onClick={() => trackEvent('glimpse_cta', { page: 'study-abroad', cta: `country_${c.code}` })}
                  className={`${glass} group flex h-full flex-col overflow-hidden transition-transform hover:-translate-y-0.5`}
                >
                  <div className={`relative h-32 bg-gradient-to-br ${countryTint(c.code)}`}>
                    {photo && <img src={photo} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />}
                    <span className="absolute inset-0 bg-gradient-to-t from-[#060b24] via-[#060b24]/30 to-transparent" />
                    <span className="absolute bottom-3 left-4 flex items-center gap-2.5 text-white">
                      <Flag code={c.code} className="h-5 w-8 rounded-sm" />
                      <span className="font-display text-xl font-semibold">{c.name}</span>
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    {c.tagline && <p className="text-sm text-white/70">{c.tagline}</p>}
                    <p className="mt-2 text-sm font-semibold text-white">
                      {unis > 0 && `${plural(unis, 'university', 'universities')} · `}
                      {plural(mine.length, 'course', 'courses')}
                    </p>
                    {from != null && (
                      <p className="mt-1 text-xs text-white/65">
                        From <strong className="font-semibold text-white">{usdWithRupees(from, rate)}</strong> a year
                      </p>
                    )}
                    <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold text-[#c9b8ff]">
                      Log in to see the country <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      </section>

      <section ref={list} className="mx-auto max-w-7xl scroll-mt-24 px-4 py-10 sm:px-6 lg:px-8">
        <Heading icon={BookOpen} kicker="Every course" title={active ? active.label : 'All the programmes'} aside={plural(shown.length, 'course', 'courses')} />
        <div className="-mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {[{ id: 'all', label: 'All', n: rows.length }, ...chips].map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${filter === f.id ? 'bg-white text-[#0b1438]' : 'border border-white/20 bg-white/[0.05] text-white/80 hover:bg-white/10'}`}
            >
              {f.label} <span className="opacity-60">{f.n}</span>
            </button>
          ))}
        </div>
        <div className="mt-6 space-y-8">
          {byCountry.map(({ c, rows: mine }) => (
            <div key={c.code}>
              <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-white">
                <Flag code={c.code} className="h-4 w-6 rounded-sm" /> {c.name}
                <span className="text-sm font-normal text-white/50">{plural(mine.length, 'course', 'courses')}</span>
              </h3>
              <ul className="mt-3 grid gap-3 md:grid-cols-2">
                {mine.map((p) => (
                  <li key={p.slug ?? `${p.title}-${p.university}`} className={`${glass} flex flex-col p-4`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-display text-base font-semibold leading-snug text-white">{p.title}</p>
                        {p.university && <p className="mt-0.5 text-[13px] text-white/60">{p.university}</p>}
                      </div>
                      {p.featured && <span className="shrink-0 rounded-full bg-orange-400 px-2 py-0.5 text-[10px] font-bold uppercase text-orange-950">Trending</span>}
                    </div>
                    {p.summary && <p className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-white/65">{p.summary}</p>}
                    <Facts p={p} />
                    <Fee p={p} rate={rate} />
                    <Link
                      to="/login"
                      search={{ next: nextFor(p) }}
                      onClick={() => trackEvent('glimpse_cta', { page: 'study-abroad', cta: 'course' })}
                      className="mt-3 inline-flex items-center gap-1 self-start text-sm font-semibold text-[#c9b8ff] hover:text-white"
                    >
                      Log in to apply <ArrowRight size={14} />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {rate && (
          <p className="mt-6 text-xs text-white/45">
            Rupees are approximate, at USD 1 = ₹{rate}
            {data.rate_date ? ` (${new Date(data.rate_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })})` : ''}.
          </p>
        )}
      </section>
    </>
  )
}
