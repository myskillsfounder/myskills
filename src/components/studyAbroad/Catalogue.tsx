import { Link } from '@tanstack/react-router'
import { ArrowRight, Clock, GraduationCap, Wallet } from 'lucide-react'
import {
  APPLICATION_STATUS,
  CATEGORY_LABEL,
  COURSE_FILTERS,
  DEGREE_LABEL,
  rupees,
  usd,
  usdWithRupees,
  type StudyCategory,
  type StudyCountry,
  type StudyProgramme,
  type StudyUniversity,
} from '@/lib/studyAbroad'
import { Flag } from './Cards'
import { cityPhoto, countryTint } from './Photos'

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** One course, one tap from its page: what it is, how long, what it costs. */
export function CourseRow({ p, rate, showUniversity = false }: { p: StudyProgramme; rate: number | null; showUniversity?: boolean }) {
  const kind = [p.degree ? DEGREE_LABEL[p.degree] : p.level, p.category ? CATEGORY_LABEL[p.category] : p.field].filter(Boolean)
  const fee = p.fee_usd_year != null ? `${usdWithRupees(p.fee_usd_year, rate)} a year` : p.fees
  return (
    <Link
      to="/study-abroad/$slug"
      params={{ slug: p.slug }}
      className="group flex items-center gap-4 rounded-2xl border border-ink-900/[0.08] bg-white p-4 transition-colors hover:border-brand-300"
    >
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-display text-lg font-semibold text-ink-900">{p.title}</span>
          {p.my_status ? (
            <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[11px] font-semibold text-brand-800">{APPLICATION_STATUS[p.my_status].label}</span>
          ) : p.status === 'closed' ? (
            <span className="rounded-full bg-ink-100 px-2 py-0.5 text-[11px] font-semibold text-ink-600">Closed</span>
          ) : null}
        </span>
        {showUniversity && p.university && (
          <span className="mt-0.5 flex items-center gap-1.5 text-sm font-medium text-ink-700">
            <Flag code={p.country_code} className="h-3 w-[18px]" /> {p.university}
          </span>
        )}
        {kind.length > 0 && <span className="block text-sm text-ink-600">{kind.join(' · ')}</span>}
        <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-600">
          {p.duration && (
            <span className="inline-flex items-center gap-1">
              <Clock size={12} /> {p.duration}
            </span>
          )}
          {fee && (
            <span className="inline-flex items-center gap-1">
              <Wallet size={12} /> {fee}
            </span>
          )}
          {p.next_level && (
            <span className="inline-flex items-center gap-1">
              <GraduationCap size={12} /> Then: {p.next_level}
            </span>
          )}
        </span>
      </span>
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-e1 transition-colors group-hover:bg-brand-700">
        {p.my_status ? 'View' : 'Explore'} <ArrowRight size={15} />
      </span>
    </Link>
  )
}

/** The subjects a country is known for, most courses first. */
function topCategories(programmes: StudyProgramme[], n = 4): StudyCategory[] {
  const counts = new Map<StudyCategory, number>()
  for (const p of programmes) if (p.category) counts.set(p.category, (counts.get(p.category) ?? 0) + 1)
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([c]) => c)
}

/** A country on Study abroad: where it is, what it is known for, and what MBBS costs there. */
export function CountryCard({ country, universities, programmes, rate }: { country: StudyCountry; universities: number; programmes: StudyProgramme[]; rate: number | null }) {
  const photo = cityPhoto(country.code)
  const mbbs = programmes.filter((p) => p.category === 'medicine' && p.fee_usd_total != null).map((p) => p.fee_usd_total as number)
  const from = mbbs.length > 0 ? Math.min(...mbbs) : null
  const open = programmes.filter((p) => p.status === 'open').length
  const yearly = programmes.map((p) => p.fee_usd_year).filter((n): n is number => n != null)
  const yearFrom = yearly.length > 0 ? Math.min(...yearly) : null
  const highlight = programmes.find((p) => p.highlight)?.highlight ?? null
  return (
    <Link
      to="/study-abroad/country/$code"
      params={{ code: country.code }}
      className="card group flex flex-col overflow-hidden transition-shadow hover:shadow-e2"
    >
      <div className={`theme-light relative h-40 bg-gradient-to-br ${countryTint(country.code)}`}>
        {photo && <img src={photo} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />}
        <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 text-white">
          <span className="flex items-center gap-2.5">
            <Flag code={country.code} className="h-6 w-9 rounded-sm" />
            <span className="font-display text-2xl font-semibold">{country.name}</span>
          </span>
          {open > 0 && <span className="rounded-full bg-emerald-400 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-950">Open</span>}
        </div>
      </div>
      <div className="flex flex-1 flex-col p-5">
        {country.tagline && <p className="text-sm text-ink-600">{country.tagline}</p>}
        <p className="mt-2 text-sm font-semibold text-ink-900">
          {plural(universities, 'university', 'universities')} · {plural(programmes.length, 'course', 'courses')}
        </p>
        {topCategories(programmes).length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {topCategories(programmes).map((c) => (
              <span key={c} className="rounded-full bg-ink-100 px-2.5 py-1 text-[11px] font-medium text-ink-700">
                {CATEGORY_LABEL[c]}
              </span>
            ))}
          </div>
        )}
        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
          {from != null ? (
            <p className="text-xs text-ink-600">
              MBBS from <strong className="text-sm font-semibold text-ink-900">{usd(from)}</strong>
              {rate ? ` (${rupees(from * rate)})` : ''} for the whole course
            </p>
          ) : yearFrom != null ? (
            <p className="text-xs text-ink-600">
              Courses from <strong className="text-sm font-semibold text-ink-900">{usd(yearFrom)}</strong>
              {rate ? ` (${rupees(yearFrom * rate)})` : ''} a year
            </p>
          ) : highlight ? (
            // A country without dollar fees yet (Albania) says what it is known for.
            <p className="text-xs font-semibold text-ink-700">{highlight}</p>
          ) : (
            <span />
          )}
          <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-brand-700">
            See courses <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </Link>
  )
}

/** The course filters with something behind them, and "All". */
export function CourseFilters({ programmes, value, onChange }: { programmes: StudyProgramme[]; value: string; onChange: (id: string) => void }) {
  const live = COURSE_FILTERS.map((f) => ({ ...f, n: programmes.filter(f.match).length })).filter((f) => f.n > 0)
  if (live.length < 2) return null
  const chip = (id: string, label: string, n: number) => (
    <button
      key={id}
      type="button"
      aria-pressed={value === id}
      onClick={() => onChange(id)}
      className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${value === id ? 'bg-ink-900 text-white' : 'bg-white text-ink-700 ring-1 ring-ink-200 hover:ring-ink-400'}`}
    >
      {label} <span className="opacity-60">{n}</span>
    </button>
  )
  return (
    <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Filter courses">
      {chip('all', 'All', programmes.length)}
      {live.map((f) => chip(f.id, f.label, f.n))}
    </div>
  )
}

export const filterCourses = (programmes: StudyProgramme[], filter: string) => {
  const f = COURSE_FILTERS.find((x) => x.id === filter)
  return f ? programmes.filter(f.match) : programmes
}

/**
 * What MBBS costs at each university, side by side: the question every family
 * asks first. Shown when at least two have a total.
 */
export function MbbsCompare({ programmes, universities, rate }: { programmes: StudyProgramme[]; universities: StudyUniversity[]; rate: number | null }) {
  const rows = programmes
    .filter((p) => p.category === 'medicine' && p.fee_usd_total != null)
    .sort((a, b) => (a.fee_usd_total as number) - (b.fee_usd_total as number))
  if (rows.length < 2) return null
  const nameOf = (p: StudyProgramme) => universities.find((u) => u.id === p.university_id)?.name ?? p.university ?? p.title
  return (
    <section className="card mb-8 overflow-hidden">
      <div className="px-5 pt-5">
        <h2 className="font-display text-lg font-semibold text-ink-900">MBBS: the whole course compared</h2>
        <p className="text-sm text-ink-600">Tuition and the university’s other charges for all the years, before travel and visa.</p>
      </div>
      <div className="overflow-x-auto">
        <table className="mt-3 w-full min-w-[34rem] text-sm">
          <thead>
            <tr className="border-y border-ink-900/[0.06] bg-ink-50 text-left text-xs uppercase tracking-wide text-ink-500">
              <th className="px-5 py-2 font-semibold">University</th>
              <th className="px-3 py-2 font-semibold">Duration</th>
              <th className="px-3 py-2 text-right font-semibold">Tuition a year</th>
              <th className="px-5 py-2 text-right font-semibold">Whole course</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-900/[0.06]">
            {rows.map((p) => (
              <tr key={p.slug}>
                <td className="px-5 py-2.5">
                  <Link to="/study-abroad/$slug" params={{ slug: p.slug }} className="font-medium text-ink-900 hover:text-brand-700">
                    {nameOf(p)}
                  </Link>
                </td>
                <td className="px-3 py-2.5 text-ink-600">{p.duration ?? '—'}</td>
                <td className="px-3 py-2.5 text-right tabular-nums text-ink-700">{p.fee_usd_year != null ? usd(p.fee_usd_year) : '—'}</td>
                <td className="px-5 py-2.5 text-right tabular-nums">
                  <span className="font-semibold text-ink-900">{usd(p.fee_usd_total as number)}</span>
                  {rate && <span className="block text-xs text-ink-500">{rupees((p.fee_usd_total as number) * rate)}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

/** The rate behind every rupee figure, so nobody takes it as a quote. */
export function RateNote({ rate, date }: { rate: number | null; date: string | null }) {
  if (!rate) return null
  const when = date ? new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : null
  return (
    <p className="mt-8 text-xs text-ink-500">
      Rupee figures are approximate, at USD 1 = ₹{rate}
      {when ? ` (${when})` : ''}. Universities set their fees in dollars and can change them; the team confirms the latest before you apply.
    </p>
  )
}
