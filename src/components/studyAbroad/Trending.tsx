import { Link } from '@tanstack/react-router'
import {
  ArrowRight,
  Briefcase,
  ClipboardCheck,
  Clock,
  Cog,
  Cpu,
  GraduationCap,
  HeartPulse,
  type LucideIcon,
  MessageCircle,
  Plane,
  Ruler,
  Search,
  ShieldCheck,
  Smile,
  Stethoscope,
  Wallet,
  X,
} from 'lucide-react'
import { COURSE_FILTERS, usdWithRupees, type CourseLike, type StudyProgramme } from '@/lib/studyAbroad'
import { Flag } from './Cards'
import { programmePhoto } from './Photos'

/** Each subject's look: an icon and a gradient dark enough for white text. */
const SUBJECT_LOOK: Record<string, { icon: LucideIcon; tint: string }> = {
  mbbs: { icon: Stethoscope, tint: 'from-[#0f4c5c] to-[#06142e]' },
  nursing: { icon: HeartPulse, tint: 'from-[#8a1f4c] to-[#2b0a1c]' },
  cyber: { icon: ShieldCheck, tint: 'from-[#14532d] to-[#04140c]' },
  computing: { icon: Cpu, tint: 'from-[#3b1f8a] to-[#0c0a2b]' },
  dentistry: { icon: Smile, tint: 'from-[#0b5c8a] to-[#071a2e]' },
  business: { icon: Briefcase, tint: 'from-[#8a5a0b] to-[#2b1a04]' },
  engineering: { icon: Cog, tint: 'from-[#5c3a06] to-[#1f1f1f]' },
  'architecture-design': { icon: Ruler, tint: 'from-[#5c0f12] to-[#1f1f1f]' },
  masters: { icon: GraduationCap, tint: 'from-[#0b2a4a] to-[#0f4c5c]' },
}
const lookOf = (id: string) => SUBJECT_LOOK[id] ?? { icon: GraduationCap, tint: 'from-[#0b2a4a] to-[#0f4c5c]' }

const countryCodes = (rows: CourseLike[]) => [...new Set(rows.map((p) => p.country_code).filter((c): c is string => !!c))]
const lowestYear = (rows: CourseLike[]) => {
  const fees = rows.map((p) => p.fee_usd_year).filter((n): n is number => n != null)
  return fees.length > 0 ? Math.min(...fees) : null
}

/** The trending subjects with courses behind them, in the order the team chose. */
export function trendingSubjects<T extends CourseLike>(programmes: T[]) {
  return COURSE_FILTERS.filter((f) => f.trending)
    .map((f) => ({ ...f, rows: programmes.filter(f.match) }))
    .filter((f) => f.rows.length > 0)
}

/**
 * The trending subjects as big tiles: what it is, how many courses, where,
 * and where the fees start. Tapping one lists its courses.
 */
export function SubjectTiles({ programmes, rate, onPick }: { programmes: CourseLike[]; rate: number | null; onPick: (id: string) => void }) {
  const subjects = trendingSubjects(programmes)
  if (subjects.length === 0) return null
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
      {subjects.map((s, i) => {
        const { icon: Icon, tint } = lookOf(s.id)
        // The nursing tile has a real photo (Paul, 4 Nov 2026: real images).
        const photo = s.id === 'nursing' ? programmePhoto({ field: 'Nursing', title: 'Nursing' }, 700) : null
        const from = lowestYear(s.rows)
        const codes = countryCodes(s.rows)
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => onPick(s.id)}
            className={`theme-light group relative flex min-h-[11rem] flex-col overflow-hidden rounded-3xl bg-gradient-to-br p-4 text-left text-white shadow-e1 transition-shadow hover:shadow-e2 sm:min-h-[13rem] sm:p-5 ${tint}`}
          >
            {photo && (
              <>
                <img src={photo} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-60" style={{ objectPosition: 'center 22%' }} />
                <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/10" />
              </>
            )}
            <Icon aria-hidden size={120} strokeWidth={1} className="pointer-events-none absolute -bottom-6 -right-6 text-white/10" />
            <span className="relative flex items-center justify-between gap-2">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/25">
                <Icon size={20} />
              </span>
              {i < 3 && <span className="rounded-full bg-orange-400 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-orange-950">Trending</span>}
            </span>
            <span className="relative mt-auto pt-4">
              <span className="block font-display text-lg font-semibold leading-tight sm:text-xl">{s.label}</span>
              <span className="mt-0.5 hidden text-sm text-white/75 sm:block">{s.blurb}</span>
              <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/85">
                <span className="font-semibold text-white">
                  {s.rows.length} {s.rows.length === 1 ? 'course' : 'courses'}
                </span>
                <span className="flex items-center gap-1">
                  {codes.slice(0, 5).map((c) => (
                    <Flag key={c} code={c} className="h-3 w-[18px] rounded-[2px]" />
                  ))}
                </span>
              </span>
              {from != null && (
                <span className="mt-1 block text-xs text-white/80">
                  From <strong className="font-semibold text-white">{usdWithRupees(from, rate)}</strong> a year
                </span>
              )}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/** One course to start with in a subject: the team's pick, else the lowest fee open now. */
function pickFor(rows: StudyProgramme[]) {
  const featured = rows.find((p) => p.featured)
  if (featured) return featured
  const open = rows.filter((p) => p.status === 'open')
  const priced = open.filter((p) => p.fee_usd_year != null).sort((a, b) => (a.fee_usd_year as number) - (b.fee_usd_year as number))
  return priced[0] ?? open[0] ?? rows[0]
}

/** A course to start with in each of the top trending subjects. */
export function TopPicks({ programmes, rate }: { programmes: StudyProgramme[]; rate: number | null }) {
  const picks = trendingSubjects(programmes)
    .slice(0, 4)
    .map((s) => ({ subject: s, p: pickFor(s.rows) }))
  if (picks.length === 0) return null
  return (
    <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 xl:grid-cols-4">
      {picks.map(({ subject, p }) => {
        const { icon: Icon, tint } = lookOf(subject.id)
        const fee = p.fee_usd_year != null ? `${usdWithRupees(p.fee_usd_year, rate)} a year` : p.fees || p.highlight
        return (
          <Link
            key={p.slug}
            to="/study-abroad/$slug"
            params={{ slug: p.slug }}
            className="card group flex w-[min(18rem,80vw)] shrink-0 snap-start flex-col overflow-hidden transition-shadow hover:shadow-e2 sm:w-auto"
          >
            <div className={`theme-light flex items-center gap-2 bg-gradient-to-r px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-white ${tint}`}>
              <Icon size={14} /> {subject.label}
            </div>
            <div className="flex flex-1 flex-col p-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-600">
                <Flag code={p.country_code} className="h-3 w-[18px]" /> {p.country}
              </p>
              <h3 className="mt-1 font-display text-lg font-semibold leading-snug text-ink-900">{p.title}</h3>
              {p.university && <p className="mt-0.5 line-clamp-2 text-sm text-ink-600">{p.university}</p>}
              <div className="mt-3 space-y-1 text-xs text-ink-700">
                {p.duration && (
                  <p className="flex items-center gap-1.5">
                    <Clock size={12} className="text-ink-400" /> {p.duration}
                  </p>
                )}
                {fee && (
                  <p className="flex items-center gap-1.5">
                    <Wallet size={12} className="text-ink-400" /> <span className="line-clamp-1">{fee}</span>
                  </p>
                )}
              </div>
              <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold text-brand-700">
                Explore <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
              </span>
            </div>
          </Link>
        )
      })}
    </div>
  )
}

/** The subject chips and a search box, for listing courses. */
export function CourseFinder({
  programmes,
  filter,
  onFilter,
  query,
  onQuery,
}: {
  programmes: StudyProgramme[]
  filter: string
  onFilter: (id: string) => void
  query: string
  onQuery: (q: string) => void
}) {
  const live = COURSE_FILTERS.map((f) => ({ ...f, n: programmes.filter(f.match).length })).filter((f) => f.n > 0)
  const chip = (id: string, label: string, n: number) => (
    <button
      key={id}
      type="button"
      aria-pressed={filter === id}
      onClick={() => onFilter(id)}
      className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${filter === id ? 'bg-ink-900 text-white' : 'bg-white text-ink-700 ring-1 ring-ink-200 hover:ring-ink-400'}`}
    >
      {label} <span className="opacity-60">{n}</span>
    </button>
  )
  return (
    <div className="mb-6 space-y-3">
      <label className="relative block">
        <span className="sr-only">Search courses, universities or countries</span>
        <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-400" />
        <input
          type="search"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder="Search a course, university or country"
          className="w-full rounded-2xl border border-ink-200 bg-white py-3 pl-11 pr-11 text-[15px] text-ink-900 placeholder:text-ink-400 focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-200"
        />
        {query && (
          <button type="button" onClick={() => onQuery('')} aria-label="Clear the search" className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-500 hover:bg-ink-100">
            <X size={16} />
          </button>
        )}
      </label>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0" role="group" aria-label="Filter courses">
        {chip('all', 'All', programmes.length)}
        {live.map((f) => chip(f.id, f.label, f.n))}
      </div>
    </div>
  )
}

/** Matches a search against a course's name, university, country and subject. */
export function matchesQuery(p: StudyProgramme, query: string) {
  const q = query.trim().toLowerCase()
  if (!q) return true
  return [p.title, p.university, p.country, p.category, p.field].some((s) => s?.toLowerCase().includes(q))
}

const STEPS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Search, title: 'Choose a course', text: 'Compare countries, universities and the whole cost, in dollars and rupees.' },
  { icon: ClipboardCheck, title: 'Apply here', text: 'Send your application in a few minutes, from the course’s page.' },
  { icon: MessageCircle, title: 'A mentor calls you', text: 'They check you’re eligible and help with documents and the admission letter.' },
  { icon: Plane, title: 'Visa and travel', text: 'Help with the visa and getting there, until you start.' },
]

/** How applying works, in four steps. */
export function HowItWorks() {
  return (
    <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {STEPS.map((s, i) => (
        <li key={s.title} className="card flex gap-3 p-4">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-100 text-brand-700">
            <s.icon size={18} />
          </span>
          <span>
            <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-400">Step {i + 1}</span>
            <span className="block font-display text-base font-semibold text-ink-900">{s.title}</span>
            <span className="mt-0.5 block text-sm leading-relaxed text-ink-600">{s.text}</span>
          </span>
        </li>
      ))}
    </ol>
  )
}
